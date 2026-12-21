use const_struct::*;
use std::any::TypeId;
use std::cell::{Cell, RefCell};
use std::collections::{HashMap, VecDeque};
use std::ffi::OsStr;
use std::ops::Deref;
use std::path::{Component, Path, PathBuf};
#[cfg(feature = "stdio-profiling")]
use std::sync::atomic::AtomicU64;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicUsize, Ordering};
use wasi_virt_layer::__private::wasip1::{self, Ciovec, Dircookie, Fd, Size};
use wasi_virt_layer::memory::{
    WasmAccess, WasmAccessName, WasmPathAccess, WasmPathComponent, WasmPathComponentCommon,
};
use wasi_virt_layer::wasi::file::Wasip1LFSBase;
use wasi_virt_layer::{file::*, poll::*, prelude::*, thread::VirtualThreadPool};

mod debug_state;
mod filesystem_sync;
pub mod memory_manager;
mod rust_src_squashfs;
mod stdlib_cache_file;
#[cfg(feature = "debugging")]
use debug_state::ThreadPoolState;
use debug_state::{DebugState, PipeKind, is_lifecycle_event};
use memory_manager::*;

wit_bindgen::generate!({
    world: "vfs-host",
});

const LSP_SESSION_ID: u32 = 0xFFFFFFFF;
// Output only. Keep in sync with LSP_STDERR_SESSION_ID in page/src/lsp_protocol.ts.
const LSP_STDERR_SESSION_ID: u32 = 0xffff_fffe;
const EVENT_TYPE_LSP: u32 = 6;
const EVENT_TYPE_WRITE_FILE: u32 = 7;
const EVENT_TYPE_BOOTSTRAP_RUST_SRC: u32 = 8;
const EVENT_TYPE_BOOTSTRAP_TARGET: u32 = 9;
const EVENT_TYPE_RUST_SRC_FS_RPC: u32 = 10;
const EVENT_TYPE_INSTALL_STD_CACHE: u32 = 11;
const RUST_SRC_FS_RPC_HEADER_LEN: usize = 48;
const RUST_SRC_FS_RPC_STAT: u32 = 1;
const RUST_SRC_FS_RPC_READ: u32 = 2;
const RUST_SRC_FS_RPC_READDIR: u32 = 3;
const RUST_SRC_FS_RPC_OK: u32 = 0;
const RUST_SRC_FS_RPC_INVALID: u32 = 1;
const RUST_SRC_FS_RPC_NOT_MOUNTED: u32 = 2;
const RUST_SRC_FS_RPC_ERROR: u32 = 3;
const RUST_SRC_FS_RPC_BUFFER_TOO_SMALL: u32 = 4;
const RUST_SRC_FS_RPC_KIND_FILE: u32 = 1;
const RUST_SRC_FS_RPC_KIND_DIRECTORY: u32 = 2;
const RUST_SRC_FS_RPC_KIND_SYMLINK: u32 = 3;
const SHELL_EVENT_BOOTSTRAP_RUST_SRC: u32 = 6;
const SHELL_EVENT_BOOTSTRAP_TARGET: u32 = 7;
const EVENT_TYPE_DEBUG_FIXED_RUSTC: u32 = 1007;
const EVENT_TYPE_DEBUG_RESERVE_SELF: u32 = 1008;
const EVENT_TYPE_DEBUG_RESERVE_RUSTC: u32 = 1009;

fn startup_sysroot_shell_event(event_type: u32) -> Option<u32> {
    match event_type {
        EVENT_TYPE_BOOTSTRAP_RUST_SRC => Some(SHELL_EVENT_BOOTSTRAP_RUST_SRC),
        EVENT_TYPE_BOOTSTRAP_TARGET => Some(SHELL_EVENT_BOOTSTRAP_TARGET),
        _ => None,
    }
}

static LSP_STDIN: std::sync::LazyLock<(parking_lot::Mutex<Vec<u8>>, parking_lot::Condvar)> =
    std::sync::LazyLock::new(|| {
        (
            parking_lot::Mutex::new(Vec::new()),
            parking_lot::Condvar::new(),
        )
    });

static DEBUG_TERMINAL_CAPTURE: AtomicBool = AtomicBool::new(false);
static DEBUG_INVOCATION_ID: AtomicUsize = AtomicUsize::new(1);
static DEBUG_RA_BOUNDARY_DROPPED: AtomicUsize = AtomicUsize::new(0);
static DEBUG_TERMINAL_OUTPUT: std::sync::LazyLock<parking_lot::Mutex<DebugState>> =
    std::sync::LazyLock::new(|| parking_lot::Mutex::new(DebugState::new(64 * 1024)));
#[cfg(test)]
static DEBUG_RA_BOUNDARY_AFTER_FIRST_GATE: std::sync::LazyLock<
    parking_lot::Mutex<Option<std::sync::Arc<dyn Fn() + Send + Sync>>>,
> = std::sync::LazyLock::new(|| parking_lot::Mutex::new(None));

#[derive(Default)]
struct CargoOutput {
    stdout: Vec<u8>,
    stderr: Vec<u8>,
}

#[derive(Default)]
struct VirtualPipe {
    buffer: VecDeque<u8>,
    write_closed: bool,
}

impl VirtualPipe {
    fn closed_with(data: Vec<u8>) -> Self {
        Self {
            buffer: VecDeque::from(data),
            write_closed: true,
        }
    }

    fn read(&mut self, buf: &mut [u8]) -> usize {
        if self.buffer.is_empty() && !self.write_closed {
            return 0;
        }
        let len = std::cmp::min(buf.len(), self.buffer.len());
        for slot in &mut buf[..len] {
            *slot = self.buffer.pop_front().unwrap_or_default();
        }
        len
    }

    fn write(&mut self, buf: &[u8]) -> usize {
        self.buffer.extend(buf.iter().copied());
        buf.len()
    }

    fn drain(&mut self) -> Vec<u8> {
        self.buffer.drain(..).collect()
    }

    fn buffered_len(&self) -> usize {
        self.buffer.len()
    }
}

struct ChildProcessStdio {
    owner: std::thread::ThreadId,
    debug_invocation_id: Option<usize>,
    cwd: Vec<u8>,
    stdin: VirtualPipe,
    stdout: VirtualPipe,
    stderr: VirtualPipe,
}

impl ChildProcessStdio {
    fn new(cwd: Vec<u8>, stdin: Vec<u8>, debug_invocation_id: Option<usize>) -> Self {
        Self {
            owner: std::thread::current().id(),
            debug_invocation_id,
            cwd,
            stdin: VirtualPipe::closed_with(stdin),
            stdout: VirtualPipe::default(),
            stderr: VirtualPipe::default(),
        }
    }

    fn is_owner(&self) -> bool {
        self.owner == std::thread::current().id()
    }

    fn captures_output<Wasm: 'static>(&self) -> bool {
        // Only run_rustc_invocation installs this pipe. Under B, RUSTC_RUN_LOCK
        // and the drain barrier exclude all other rustc epochs until it is
        // collected. The guest type, not the physical thread, owns its writes.
        #[cfg(feature = "guest-lifecycle")]
        {
            TypeId::of::<Wasm>() == TypeId::of::<rustc_opt>()
        }
        #[cfg(not(feature = "guest-lifecycle"))]
        {
            self.is_owner()
        }
    }
}

static CHILD_PROCESS_STDIO: std::sync::LazyLock<parking_lot::Mutex<Option<ChildProcessStdio>>> =
    std::sync::LazyLock::new(|| parking_lot::Mutex::new(None));

struct ChildProcessStdioGuard {
    previous: Option<ChildProcessStdio>,
    debug_invocation_id: Option<usize>,
    active: bool,
}

impl ChildProcessStdioGuard {
    fn new(cwd: Vec<u8>, stdin: Vec<u8>, debug_invocation_id: Option<usize>) -> Self {
        let previous = {
            let mut process = CHILD_PROCESS_STDIO.lock();
            process.replace(ChildProcessStdio::new(cwd, stdin, debug_invocation_id))
        };
        Self {
            previous,
            debug_invocation_id,
            active: true,
        }
    }

    fn finish(mut self) -> CargoOutput {
        let (output, cwd) = self.drain_and_restore();
        if !cwd.is_empty() {
            debug_trace(&format!(
                "child-process:cwd {}",
                String::from_utf8_lossy(&cwd)
            ));
        }
        output
    }

    fn drain_and_restore(&mut self) -> (CargoOutput, Vec<u8>) {
        let mut process = CHILD_PROCESS_STDIO.lock();
        let current =
            process.get_or_insert_with(|| ChildProcessStdio::new(Vec::new(), Vec::new(), None));
        let cwd = std::mem::take(&mut current.cwd);
        let stdout = current.stdout.drain();
        let stderr = current.stderr.drain();
        if let Some(invocation_id) = self.debug_invocation_id {
            with_debug_state(|state| {
                state.set_pipe_state(invocation_id, PipeKind::Stdout, stdout.len(), true);
                state.set_pipe_state(invocation_id, PipeKind::Stderr, stderr.len(), true);
                state.push_event(&format!("stdio:drained id={invocation_id}"));
            });
        }
        *process = self.previous.take();
        self.active = false;
        (CargoOutput { stdout, stderr }, cwd)
    }
}

impl Drop for ChildProcessStdioGuard {
    fn drop(&mut self) {
        if self.active {
            let _ = self.drain_and_restore();
        }
        if let Some(invocation_id) = self.debug_invocation_id {
            with_debug_state(|state| {
                state.push_event(&format!("stdio:restored id={invocation_id}"));
            });
        }
    }
}

fn with_child_process_stdio<T>(
    cwd: Vec<u8>,
    stdin: Vec<u8>,
    debug_invocation_id: Option<usize>,
    f: impl FnOnce() -> T,
) -> (T, CargoOutput) {
    let guard = ChildProcessStdioGuard::new(cwd, stdin, debug_invocation_id);
    if let Some(invocation_id) = debug_invocation_id {
        with_debug_state(|state| {
            state.set_pipe_state(invocation_id, PipeKind::Stdout, 0, false);
            state.set_pipe_state(invocation_id, PipeKind::Stderr, 0, false);
            state.push_event(&format!("stdio:installed id={invocation_id}"));
        });
    }
    let result = f();
    (result, guard.finish())
}

thread_local! {
    static CARGO_OUTPUT: RefCell<Option<CargoOutput>> = const { RefCell::new(None) };
    static RUSTC_ACTIVE: Cell<bool> = const { Cell::new(false) };
}
// The caller holds CARGO_RUN_LOCK for the invocation. Unlike the shell TLS,
// this route is also visible to writes made on Cargo's own worker threads.
enum CargoOutputSink {
    Capture(CargoOutput),
    Streaming {
        session_id: u32,
        run_id: u32,
        context_id: u32,
        write: ShellWriter,
        verbose: bool,
    },
}
static HOST_CARGO_OUTPUT: parking_lot::Mutex<Option<CargoOutputSink>> =
    parking_lot::Mutex::new(None);

struct CargoRoute;

impl CargoRoute {
    fn install(sink: CargoOutputSink) -> Self {
        *HOST_CARGO_OUTPUT.lock() = Some(sink);
        Self
    }

    fn finish_capture(self) -> CargoOutput {
        let Some(CargoOutputSink::Capture(output)) = HOST_CARGO_OUTPUT.lock().take() else {
            unreachable!("capture route missing")
        };
        output
    }
}

impl Drop for CargoRoute {
    fn drop(&mut self) {
        *HOST_CARGO_OUTPUT.lock() = None;
    }
}

pub(crate) static CARGO_RUN_LOCK: parking_lot::Mutex<()> = parking_lot::Mutex::new(());
pub(crate) static CARGO_EXIT_STATUS: AtomicI32 = AtomicI32::new(0);
pub(crate) static RUSTC_RUN_LOCK: parking_lot::Mutex<()> = parking_lot::Mutex::new(());
#[allow(dead_code)]
static RUSTC_STARTED: AtomicBool = AtomicBool::new(false);
pub(crate) static RUSTC_EXIT_STATUS: AtomicI32 = AtomicI32::new(0);

struct RustcInvocationState {
    previous_env: Vec<String>,
    previous_args: Vec<String>,
    previous_output: Option<CargoOutput>,
}

impl RustcInvocationState {
    fn new(env: Vec<String>, args: Vec<String>) -> Self {
        let previous_env = std::mem::replace(&mut VIRTUAL_SHELL_ENV.lock().env, env);
        let previous_args = std::mem::replace(&mut command::VIRTUAL_ARGS.lock().args, args);
        let previous_output =
            CARGO_OUTPUT.with(|output| output.replace(Some(CargoOutput::default())));
        Self {
            previous_env,
            previous_args,
            previous_output,
        }
    }
}

impl Drop for RustcInvocationState {
    fn drop(&mut self) {
        VIRTUAL_SHELL_ENV.lock().env = std::mem::take(&mut self.previous_env);
        command::VIRTUAL_ARGS.lock().args = std::mem::take(&mut self.previous_args);
        CARGO_OUTPUT.with(|output| {
            output.replace(self.previous_output.take());
        });
    }
}

// This exact guest prints its version and then aborts while looking for
// current_dll_path, even with --sysroot. Answer Cargo/RA identity queries from
// its pinned metadata *before* spawning. Never rewrite an actual abort/status.
#[cfg(feature = "native-guest-exit")]
fn bundled_version(args: &[String]) -> Option<&'static [u8]> {
    if env!("RUBRC_RUSTC_ID") != "1ceaffc2692e32d695c52ff71af4c5a1548a2deebb213b6cd3cb04dac6dcc44b" {
        return None;
    }
    let mut version = false;
    let mut verbose = false;
    for arg in args.iter().skip(1) {
        match arg.as_str() {
            "-V" | "--version" if !version => version = true,
            "-v" | "--verbose" if !verbose => verbose = true,
            "-vV" | "-Vv" if !version && !verbose => (version, verbose) = (true, true),
            _ => return None,
        }
    }
    if !version {
        return None;
    }
    Some(if verbose {
        b"rustc 1.83.0-dev\nbinary: rustc\ncommit-hash: unknown\ncommit-date: unknown\nhost: wasm32-wasip1-threads\nrelease: 1.83.0-dev\n"
    } else {
        b"rustc 1.83.0-dev\n"
    })
}

fn run_rustc_invocation(
    env: Vec<String>,
    args: Vec<String>,
    cwd: Vec<u8>,
    stdin: Vec<u8>,
    run: impl FnOnce(),
) -> (CargoOutput, i32) {
    let debug_invocation_id = next_debug_invocation_id();
    if let Some(invocation_id) = debug_invocation_id {
        with_debug_state(|state| {
            state.rustc_enter(invocation_id);
            state.push_event(&format!("rustc:enter id={invocation_id}"));
        });
    }
    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let _invocation_state = RustcInvocationState::new(env.clone(), args.clone());
        crate::debug_trace(&format!("wasi-ext-spawn:run-rustc:enter args={:?}", args));
        debug_trace("wasi-ext-spawn:run-rustc:enter");
        let ((), child_output) = with_child_process_stdio(cwd, stdin, debug_invocation_id, run);
        let status = RUSTC_EXIT_STATUS.load(Ordering::SeqCst);
        debug_trace(&format!("wasi-ext-spawn:run-rustc:return status={status}"));
        (child_output, status)
    }));

    let result = match result {
        Ok(result) => result,
        Err(payload) => {
            let message = if let Some(message) = payload.downcast_ref::<&str>() {
                *message
            } else if let Some(message) = payload.downcast_ref::<String>() {
                message.as_str()
            } else {
                "unknown panic payload"
            };
            debug_trace(&format!("wasi-ext-spawn:run-rustc:panic {message}"));
            (
                CargoOutput {
                    stdout: Vec::new(),
                    stderr: bounded_rustc_panic_error(message),
                },
                RUSTC_PANIC_STATUS,
            )
        }
    };
    if let Some(invocation_id) = debug_invocation_id {
        with_debug_state(|state| {
            state.push_event(&format!(
                "rustc:return id={invocation_id} status={}",
                result.1
            ));
            state.rustc_return(invocation_id);
        });
    }
    result
}

struct RustcActiveGuard;

impl Drop for RustcActiveGuard {
    fn drop(&mut self) {
        RUSTC_ACTIVE.with(|active| active.set(false));
    }
}

pub(crate) fn run_cargo(_admission: process::Admission) {
    let debug_invocation_id = next_debug_invocation_id();
    if let Some(invocation_id) = debug_invocation_id {
        with_debug_state(|state| {
            state.cargo_enter(invocation_id);
            state.push_event(&format!("cargo:enter id={invocation_id}"));
        });
    }
    let _debug_invocation_guard = CargoDebugInvocationGuard(debug_invocation_id);
    CARGO_EXIT_STATUS.store(0, Ordering::SeqCst);
    MEMORY_MANAGER.ensure_once::<cargo_opt>(&CARGO_RESERVE_ONCE, CARGO_CONFIG);
    debug_trace(&format!(
        "cargo:memory:after-ensure pages={}",
        memory_size::<cargo_opt>()
    ));
    debug_trace("cargo:_reset:enter");
    cargo_opt::_reset();
    debug_trace(&format!(
        "cargo:memory:after-reset pages={}",
        memory_size::<cargo_opt>()
    ));
    debug_trace("cargo:_reset:return");
    debug_trace("cargo:_main:enter");
    if let Some(invocation_id) = debug_invocation_id {
        with_debug_state(|state| {
            state.set_wait("cargo-main");
            state.push_event(&format!("wait=cargo-main id={invocation_id}"));
        });
    }
    #[cfg(feature = "guest-lifecycle")]
    CARGO_EXIT_STATUS.store(_admission.invoke(|| { cargo_opt::_main(); }).shell_status(), Ordering::SeqCst);
    #[cfg(all(feature = "native-guest-exit", not(feature = "guest-lifecycle")))]
    CARGO_EXIT_STATUS.store(process::CARGO.invoke(|| { cargo_opt::_main(); }).shell_status(), Ordering::SeqCst);
    #[cfg(not(feature = "native-guest-exit"))]
    cargo_opt::_main();
    debug_trace(&format!(
        "cargo:memory:after-main pages={}",
        memory_size::<cargo_opt>()
    ));
    debug_trace("cargo:_main:return");
}

type ShellWriter = fn(u32, bool, &[u8]) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno>;

// The bundled rustc emits its internal linker command even in quiet builds.
// Only trim complete records from that guest's spawn result, never the
// generated program's streams or analyzer requests.
fn prepare_rustc_output(child: &mut CargoOutput, status: i32) {
    if !matches!(
        *HOST_CARGO_OUTPUT.lock(),
        Some(CargoOutputSink::Streaming { verbose: false, .. })
    ) {
        return;
    }
    // On failure the bundled Cargo prints the child's stderr verbatim instead
    // of processing its JSON messages. Use rustc's own human-readable text.
    if status != 0 {
        let mut rendered = Vec::new();
        for line in child.stderr.split_inclusive(|&b| b == b'\n') {
            if let Ok(record) = serde_json::from_slice::<serde_json::Value>(line) {
                if record["$message_type"] == "artifact" {
                    continue;
                }
                if record["$message_type"] == "diagnostic" {
                    if let Some(text) = record["rendered"].as_str().filter(|s| !s.is_empty()) {
                        rendered.extend_from_slice(text.as_bytes());
                        continue;
                    }
                }
            }
            rendered.extend_from_slice(line);
        }
        child.stderr = rendered;
    }
    const LINK: &[u8] =
        b"Linking using LC_ALL=\"C\" VSLANG=\"1033\" \"wasm-ld\" \"-flavor\" \"wasm\"";
    for bytes in [&mut child.stdout, &mut child.stderr] {
        let mut pos = 0;
        while pos < bytes.len() {
            let Some(end) = bytes[pos..].iter().position(|&b| b == b'\n') else {
                break;
            };
            if bytes[pos..pos + end].starts_with(LINK) {
                bytes.drain(pos..=pos + end);
            } else {
                pos += end + 1;
            }
        }
    }
}

// This rustc guest can emit a fatal JSON diagnostic without calling proc_exit.
// Its synthesized _main also returns 1 on successful builds. Preserve explicit
// failures and only correct false success at the rustc -> Cargo boundary.
fn rustc_spawn_status(status: i32, stderr: &[u8]) -> i32 {
    if status != 0 {
        return status;
    }
    for line in stderr.split(|&b| b == b'\n') {
        if !line.starts_with(b"{") {
            continue;
        }
        if let Ok(record) = serde_json::from_slice::<serde_json::Value>(line) {
            if record["$message_type"] == "diagnostic" && record["level"] == "error" {
                return 1;
            }
        }
    }
    status
}

fn with_interactive_cargo(context_id: u32, write: ShellWriter, run: impl FnOnce(), verbose: bool) {
    let _route = CargoRoute::install(CargoOutputSink::Streaming {
        session_id: shell::CURRENT_SESSION_ID.get(),
        run_id: shell::CURRENT_RUN_ID.get(),
        context_id,
        write,
        verbose,
    });
    run();
}

pub(crate) fn run_cargo_streaming(context_id: u32, admission: process::Admission) -> i32 {
    with_interactive_cargo(
        context_id,
        shell::write_context_output,
        || run_cargo(admission),
        DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed),
    );
    CARGO_EXIT_STATUS.load(Ordering::SeqCst)
}

pub(crate) fn run_cargo_capture_output(admission: process::Admission) -> (CargoOutput, i32) {
    capture_cargo_run(|| run_cargo(admission))
}

fn capture_cargo_run(run: impl FnOnce()) -> (CargoOutput, i32) {
    let route = CargoRoute::install(CargoOutputSink::Capture(CargoOutput::default()));
    run();
    let output = route.finish_capture();
    let status = CARGO_EXIT_STATUS.load(Ordering::SeqCst);
    debug_trace(&format!(
        "host-cargo:capture-return stdout={} stderr={} status={status}",
        output.stdout.len(),
        output.stderr.len(),
    ));
    (output, status)
}

pub(crate) fn run_rustc(_admission: process::Admission) {
    RUSTC_EXIT_STATUS.store(0, Ordering::SeqCst);
    if RUSTC_ACTIVE.with(|active| active.replace(true)) {
        debug_trace("rustc:already-running");
        RUSTC_EXIT_STATUS.store(127, Ordering::SeqCst);
        return;
    }
    let _active_guard = RustcActiveGuard;
    debug_trace(&format!(
        "rustc:memory:before-ensure pages={}",
        memory_size::<rustc_opt>()
    ));
    MEMORY_MANAGER.ensure_once::<rustc_opt>(&RUSTC_RESERVE_ONCE, RUSTC_CONFIG);
    debug_trace(&format!(
        "rustc:memory:after-ensure pages={}",
        memory_size::<rustc_opt>()
    ));
    debug_trace("rustc:_reset:enter");
    rustc_opt::_reset();
    debug_trace(&format!(
        "rustc:memory:after-reset pages={}",
        memory_size::<rustc_opt>()
    ));
    debug_trace("rustc:_reset:return");
    debug_trace("rustc:_main:enter");
    #[cfg(feature = "guest-lifecycle")]
    RUSTC_EXIT_STATUS.store(_admission.invoke(|| { rustc_opt::_main(); }).shell_status(), Ordering::SeqCst);
    #[cfg(all(feature = "native-guest-exit", not(feature = "guest-lifecycle")))]
    RUSTC_EXIT_STATUS.store(process::RUSTC.invoke(|| { rustc_opt::_main(); }).shell_status(), Ordering::SeqCst);
    #[cfg(not(feature = "native-guest-exit"))]
    rustc_opt::_main();
    debug_trace(&format!(
        "rustc:memory:after-main pages={}",
        memory_size::<rustc_opt>()
    ));
    debug_trace("rustc:_main:return");
}

fn capture_cargo_output(stderr: bool, buf: &[u8]) -> bool {
    CARGO_OUTPUT.with(|output| {
        let mut output = output.borrow_mut();
        let Some(output) = output.as_mut() else {
            return false;
        };
        if stderr {
            output.stderr.extend_from_slice(buf);
        } else {
            output.stdout.extend_from_slice(buf);
        }
        true
    })
}

fn route_cargo_output(
    stderr: bool,
    buf: &[u8],
) -> Option<Result<usize, wasi_virt_layer::__private::wasip1::Errno>> {
    let (id, write) = match HOST_CARGO_OUTPUT.lock().as_mut()? {
        CargoOutputSink::Capture(output) => {
            let bytes = if stderr {
                &mut output.stderr
            } else {
                &mut output.stdout
            };
            bytes.extend_from_slice(buf);
            return Some(Ok(buf.len()));
        }
        CargoOutputSink::Streaming {
            context_id,
            write,
            verbose,
            ..
        } => {
            if !*verbose
                && matches!(
                    buf,
                    b"DEBUG: main started\n" | b"DEBUG: logger setup done\n"
                )
            {
                return Some(Ok(buf.len()));
            }
            (*context_id, *write)
        }
    };
    // Shell writes can cross into the host; never hold the routing lock there.
    Some(write(id, stderr, buf))
}

fn next_debug_invocation_id() -> Option<usize> {
    DEBUG_TERMINAL_CAPTURE
        .load(Ordering::Relaxed)
        .then(|| DEBUG_INVOCATION_ID.fetch_add(1, Ordering::Relaxed))
}

struct CargoDebugInvocationGuard(Option<usize>);

impl Drop for CargoDebugInvocationGuard {
    fn drop(&mut self) {
        if let Some(invocation_id) = self.0 {
            with_debug_state(|state| {
                state.push_event(&format!("cargo:return id={invocation_id}"));
                state.cargo_return(invocation_id);
            });
        }
    }
}

fn with_debug_state(f: impl FnOnce(&mut DebugState)) {
    if DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed) {
        let mut state = DEBUG_TERMINAL_OUTPUT.lock();
        if DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed) {
            f(&mut state);
        }
    }
}

pub(crate) fn debug_trace(message: &str) {
    if is_lifecycle_event(message) {
        with_debug_state(|state| state.push_event(message));
    }
}

#[repr(u32)]
enum RaBoundaryStage {
    FfiEnter = 1,
    FfiReturn = 2,
    BuffersBorrowed = 3,
    BuffersCopyEnter = 4,
    BuffersCopied = 5,
    BuffersFreeEnter = 6,
    BuffersFreed = 7,
    InvokeReturn = 8,
    MetadataInvokeEnter = 9,
    MetadataInvokeReturn = 10,
    MetadataUtf8Enter = 11,
    MetadataUtf8Return = 12,
    MetadataParseEnter = 13,
    MetadataParseReturn = 14,
    MetadataFinished = 15,
    WorkspaceCargoSpawnEnter = 16,
    WorkspaceCargoSpawnReturn = 17,
    WorkspaceCargoJoinEnter = 18,
    WorkspaceCargoJoinReturn = 19,
    WorkspaceCargoJoinError = 20,
    WorkspaceCargoMapReturn = 21,
    WorkspaceLoadReturn = 22,
    ScopeUnwind = 23,
    WorkspaceInlineTaskEnter = 24,
    WorkspaceInlineTaskReturn = 25,
    WorkspaceInlineJoinEnter = 26,
    WorkspaceInlineJoinReturn = 27,
    WorkspaceInlineJoinError = 28,
    WorkspaceInlineLoadReturn = 29,
}

fn format_ra_boundary(trace_id: u32, stage: u32, value_1: u32, value_2: u32) -> String {
    let stage = match stage {
        value if value == RaBoundaryStage::FfiEnter as u32 => "ffi:enter",
        value if value == RaBoundaryStage::FfiReturn as u32 => "ffi:return",
        value if value == RaBoundaryStage::BuffersBorrowed as u32 => "buffers:borrowed",
        value if value == RaBoundaryStage::BuffersCopyEnter as u32 => "buffers:copy-enter",
        value if value == RaBoundaryStage::BuffersCopied as u32 => "buffers:copied",
        value if value == RaBoundaryStage::BuffersFreeEnter as u32 => "buffers:free-enter",
        value if value == RaBoundaryStage::BuffersFreed as u32 => "buffers:freed",
        value if value == RaBoundaryStage::InvokeReturn as u32 => "invoke:return",
        value if value == RaBoundaryStage::MetadataInvokeEnter as u32 => "metadata:invoke-enter",
        value if value == RaBoundaryStage::MetadataInvokeReturn as u32 => "metadata:invoke-return",
        value if value == RaBoundaryStage::MetadataUtf8Enter as u32 => "metadata:utf8-enter",
        value if value == RaBoundaryStage::MetadataUtf8Return as u32 => "metadata:utf8-return",
        value if value == RaBoundaryStage::MetadataParseEnter as u32 => "metadata:parse-enter",
        value if value == RaBoundaryStage::MetadataParseReturn as u32 => "metadata:parse-return",
        value if value == RaBoundaryStage::MetadataFinished as u32 => "metadata:finished",
        value if value == RaBoundaryStage::WorkspaceCargoSpawnEnter as u32 => {
            "workspace:cargo-spawn-enter"
        }
        value if value == RaBoundaryStage::WorkspaceCargoSpawnReturn as u32 => {
            "workspace:cargo-spawn-return"
        }
        value if value == RaBoundaryStage::WorkspaceCargoJoinEnter as u32 => {
            "workspace:cargo-join-enter"
        }
        value if value == RaBoundaryStage::WorkspaceCargoJoinReturn as u32 => {
            "workspace:cargo-join-return"
        }
        value if value == RaBoundaryStage::WorkspaceCargoJoinError as u32 => {
            "workspace:cargo-join-error"
        }
        value if value == RaBoundaryStage::WorkspaceCargoMapReturn as u32 => {
            "workspace:cargo-map-return"
        }
        value if value == RaBoundaryStage::WorkspaceLoadReturn as u32 => "workspace:load-return",
        value if value == RaBoundaryStage::ScopeUnwind as u32 => "scope:unwind",
        value if value == RaBoundaryStage::WorkspaceInlineTaskEnter as u32 => {
            "workspace:inline-task-enter"
        }
        value if value == RaBoundaryStage::WorkspaceInlineTaskReturn as u32 => {
            "workspace:inline-task-return"
        }
        value if value == RaBoundaryStage::WorkspaceInlineJoinEnter as u32 => {
            "workspace:inline-join-enter"
        }
        value if value == RaBoundaryStage::WorkspaceInlineJoinReturn as u32 => {
            "workspace:inline-join-return"
        }
        value if value == RaBoundaryStage::WorkspaceInlineJoinError as u32 => {
            "workspace:inline-join-error"
        }
        value if value == RaBoundaryStage::WorkspaceInlineLoadReturn as u32 => {
            "workspace:inline-load-return"
        }
        _ => "unknown",
    };
    format!("[ra-wasi-boundary] id={trace_id} stage={stage} value_1={value_1} value_2={value_2}")
}

#[unsafe(no_mangle)]
pub extern "C" fn host_trace_boundary(
    trace_id: u32,
    stage: u32,
    value_1: u32,
    value_2: u32,
) -> u32 {
    if !DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed) {
        return 0;
    }
    #[cfg(test)]
    if let Some(after_first_gate) = DEBUG_RA_BOUNDARY_AFTER_FIRST_GATE.lock().take() {
        after_first_gate();
    }
    let Some(mut output) = DEBUG_TERMINAL_OUTPUT.try_lock() else {
        DEBUG_RA_BOUNDARY_DROPPED.fetch_add(1, Ordering::Relaxed);
        return 0;
    };
    if !DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed) {
        return 0;
    }
    output.push_event(&format_ra_boundary(trace_id, stage, value_1, value_2));
    0
}

fn set_debug_terminal_capture(enabled: bool, trace_value: Option<&str>) {
    let enabled = enabled && trace_value == Some("1");
    DEBUG_TERMINAL_CAPTURE.store(false, Ordering::SeqCst);
    *DEBUG_TERMINAL_OUTPUT.lock() = DebugState::new(64 * 1024);
    DEBUG_RA_BOUNDARY_DROPPED.store(0, Ordering::Relaxed);
    #[cfg(feature = "stdio-profiling")]
    if enabled {
        reset_stdio_profile();
    }
    if enabled {
        DEBUG_TERMINAL_CAPTURE.store(true, Ordering::SeqCst);
    }
}

struct Wit;

impl Guest for Wit {
    fn init() {}
    fn main() {
        let threads = std::env::var("VFS_THREADS")
            .unwrap_or_else(|_| "8".to_string())
            .parse::<usize>()
            .unwrap_or(8);

        unsafe { THREAD_POOL.init() };
        debug_trace("pool:init");

        for i in 1..=threads {
            println!("$$1");
            MEMORY_MANAGER.reserve_for_thread();
            println!("d = memory_reserved");

            println!("$$2");

            print!(
                "\x1b[2K\r\x1b[36mInitializing Thread Pool: {}/{} ...\x1b[0m",
                i, threads
            );

            println!("$$3");

            let _ = std::io::Write::flush(&mut std::io::stdout());

            println!("$$4");

            THREAD_POOL.set_capacity(i);
            debug_trace(&format!("pool:capacity capacity={i}"));

            println!("$$5");

            THREAD_POOL.flush_capacity().wait();
            debug_trace(&format!("pool:flush-return capacity={i}"));

            println!("$$6");
        }
        eprintln!(
            "\x1b[2K\r\x1b[32mThread Pool Initialized ({} threads)\x1b[0m",
            threads
        );

        let root = initialized_lfs_root();
        if let Err(error) = filesystem_sync::import_host_authoritative(
            &VIRTUAL_FILE_SYSTEM.lfs,
            root,
            Path::new("/"),
            filesystem_sync::DEFAULT_SYNC_LIMITS,
        ) {
            eprintln!("failed to initialize VFS from host: {error}");
        }
        if let Err(error) = filesystem_sync::import_host_sysroot(
            &VIRTUAL_FILE_SYSTEM.lfs,
            root,
            Path::new("."),
            filesystem_sync::DEFAULT_SYNC_LIMITS,
        ) {
            eprintln!("failed to initialize VFS sysroot from host: {error}");
        }
        if let Err(error) = recover_child_process() {
            eprintln!("failed to recover child process: {error}");
            return;
        }

        vfs_shell::_reset();
        println!("###");
        MEMORY_MANAGER.ensure_once::<vfs_shell>(&VFS_SHELL_RESERVE_ONCE, VFS_SHELL_CONFIG);
        println!("###2");
        vfs_shell::_start();
        println!("###3");
        vfs_shell::_main();
        println!("###4");
    }

    fn flush_to_vfs() {
        let root = initialized_lfs_root();
        if let Err(error) = filesystem_sync::import_host_authoritative(
            &VIRTUAL_FILE_SYSTEM.lfs,
            root,
            Path::new("/"),
            filesystem_sync::DEFAULT_SYNC_LIMITS,
        ) {
            eprintln!("failed to flush host files to VFS: {error}");
        }
    }

    fn flush_from_vfs() {
        let root = initialized_lfs_root();
        if let Err(error) = filesystem_sync::sync_vfs_to_host(
            &VIRTUAL_FILE_SYSTEM.lfs,
            root,
            Path::new("."),
            filesystem_sync::DEFAULT_SYNC_LIMITS,
            &[],
        ) {
            eprintln!("failed to flush VFS files to host: {error}");
        }
    }

    fn startup_sysroot_load_state(kind: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_startup_sysroot_load_state(kind) }
    }

    fn startup_sysroot_error_code(kind: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_startup_sysroot_error_code(kind) }
    }

    fn additional_sysroot_register() -> u32 {
        unsafe { crate::shell::vfs_shell_additional_sysroot_register() }
    }

    fn additional_sysroot_state(request_id: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_additional_sysroot_state(request_id) }
    }

    fn additional_sysroot_error_code(request_id: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_additional_sysroot_error_code(request_id) }
    }

    fn additional_sysroot_cancel(request_id: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_additional_sysroot_cancel(request_id) }
    }

    fn additional_sysroot_release(request_id: u32) -> u32 {
        unsafe { crate::shell::vfs_shell_additional_sysroot_release(request_id) }
    }

    fn dispatch(session_id: u32, event_type: u32, arg1: u32, arg2: u32) {
        if session_id == LSP_SESSION_ID {
            if LSP_START_ONCE.try_start() {
                MEMORY_MANAGER.reserve_for_thread();
                std::thread::spawn(move || {
                    crate::debug_trace("lsp:thread:start");
                    crate::shell::vfs_set_current_session_id(LSP_SESSION_ID);
                    crate::command::set_lsp_opt_args(&["rust-analyzer"]);
                    MEMORY_MANAGER.ensure_once::<lsp_opt>(&LSP_RESERVE_ONCE, LSP_CONFIG);
                    crate::debug_trace("lsp:_reset:enter");
                    lsp_opt::_reset();
                    crate::debug_trace("lsp:_reset:return");
                    crate::debug_trace("lsp:_start:enter");
                    lsp_opt::_start();
                    crate::debug_trace("lsp:_start:return");
                    crate::debug_trace("lsp:_main:enter");
                    lsp_opt::_main();
                    crate::debug_trace("lsp:_main:return");
                    crate::debug_trace("lsp:thread:return");
                });
            }
        }

        if event_type == 1 {
            let mut env = VIRTUAL_SHELL_ENV.lock();
            env.env
                .retain(|s| !s.starts_with("COLUMNS=") && !s.starts_with("LINES="));
            env.env.push(format!("COLUMNS={}", arg1));
            env.env.push(format!("LINES={}", arg2));
        } else if event_type == EVENT_TYPE_LSP {
            let ptr = arg1 as *const u8;
            let len = arg2 as usize;
            let data = unsafe { std::slice::from_raw_parts(ptr, len) };
            let (lock, cvar) = &*LSP_STDIN;
            let mut stdin = lock.lock();
            stdin.extend_from_slice(data);
            cvar.notify_all();
            return;
        } else if event_type == EVENT_TYPE_INSTALL_STD_CACHE {
            if arg2 < 4 {
                return;
            }
            let buffer = unsafe { std::slice::from_raw_parts_mut(arg1 as *mut u8, arg2 as usize) };
            let installed = stdlib_cache_file::install(
                &VIRTUAL_FILE_SYSTEM.lfs,
                LFS_ROOT.load(std::sync::atomic::Ordering::Relaxed),
                &buffer[4..],
            );
            buffer[..4].copy_from_slice(&u32::from(installed.is_err()).to_le_bytes());
            if let Err(error) = installed {
                eprintln!("std cache installation failed: {error}");
            }
            return;
        } else if event_type == EVENT_TYPE_WRITE_FILE {
            let ptr = arg1 as *const u8;
            let len = arg2 as usize;
            let data = unsafe { std::slice::from_raw_parts(ptr, len) };
            if let Ok(json) = serde_json::from_slice::<serde_json::Value>(data) {
                if let Some(path_str) = json["path"].as_str() {
                    let mut file_content = None;
                    if let Some(content) = json["content"].as_str() {
                        file_content = Some(content.as_bytes().to_vec());
                    } else if let Some(b64) = json["base64"].as_str() {
                        use base64::Engine as _;
                        file_content = base64::engine::general_purpose::STANDARD.decode(b64).ok();
                    }

                    if let Some(content_bytes) = file_content {
                        let path = Path::new(path_str);
                        let mut current_vfs_parent =
                            LFS_ROOT.load(std::sync::atomic::Ordering::Relaxed);

                        if let Some(parent) = path.parent() {
                            for component in parent.components() {
                                if let std::path::Component::Normal(c) = component {
                                    if VIRTUAL_FILE_SYSTEM.rust_src.read().as_ref().is_some_and(
                                        |mount| mount.is_mounted_inode(current_vfs_parent),
                                    ) {
                                        return;
                                    }
                                    let name = c.to_string_lossy();
                                    let mut existing_id = None;
                                    if let Ok(entries) =
                                        VIRTUAL_FILE_SYSTEM.lfs.read_dir(current_vfs_parent)
                                    {
                                        for (entry_name, id) in entries {
                                            if entry_name == name {
                                                existing_id = Some(id);
                                                break;
                                            }
                                        }
                                    }
                                    if let Some(id) = existing_id {
                                        current_vfs_parent = id;
                                    } else {
                                        current_vfs_parent = VIRTUAL_FILE_SYSTEM
                                            .lfs
                                            .add_dir(current_vfs_parent, &name)
                                            .unwrap_or(current_vfs_parent);
                                    }
                                }
                            }
                        }

                        if VIRTUAL_FILE_SYSTEM
                            .rust_src
                            .read()
                            .as_ref()
                            .is_some_and(|mount| mount.is_mounted_inode(current_vfs_parent))
                        {
                            return;
                        }
                        if let Some(name) = path.file_name() {
                            let name_str = name.to_string_lossy();
                            let mut file_inode = None;
                            if let Ok(entries) =
                                VIRTUAL_FILE_SYSTEM.lfs.read_dir(current_vfs_parent)
                            {
                                for (entry_name, id) in entries {
                                    if entry_name == name_str {
                                        file_inode = Some(id);
                                        break;
                                    }
                                }
                            }

                            if let Some(id) = file_inode {
                                #[cfg(feature = "mutable-file-clock")]
                                let _ = mutable_file_ops::replace(&VIRTUAL_FILE_SYSTEM.lfs, &MUTABLE_FILE_CLOCK, id, content_bytes, mutable_file_now());
                                #[cfg(not(any(feature = "workspace-write-mtime", feature = "mutable-file-clock")))]
                                let _ = VIRTUAL_FILE_SYSTEM.lfs.write_file(id, content_bytes);
                                #[cfg(all(feature = "workspace-write-mtime", not(feature = "mutable-file-clock")))]
                                {
                                    let now = std::time::SystemTime::now()
                                        .duration_since(std::time::UNIX_EPOCH)
                                        .unwrap_or_default().as_nanos().min(u64::MAX as u128) as u64;
                                    let _ = workspace_file_write::write_workspace_file(
                                        &VIRTUAL_FILE_SYSTEM.lfs, id, content_bytes, now,
                                    );
                                }
                            } else {
                                #[cfg(feature = "mutable-file-clock")]
                                let _ = mutable_file_ops::create_file(&VIRTUAL_FILE_SYSTEM.lfs, &MUTABLE_FILE_CLOCK, current_vfs_parent, &name_str, content_bytes, wasip1::RIGHTS_FD_READ | wasip1::RIGHTS_FD_WRITE | wasip1::RIGHTS_FD_FILESTAT_GET, mutable_file_now());
                                #[cfg(not(feature = "mutable-file-clock"))]
                                let _ = VIRTUAL_FILE_SYSTEM.lfs.add_file(
                                    current_vfs_parent,
                                    &name_str,
                                    content_bytes,
                                );
                            }
                        }
                    }
                }
            }
            return;
        } else if event_type == EVENT_TYPE_RUST_SRC_FS_RPC {
            if arg1 != 0 && arg2 as usize >= RUST_SRC_FS_RPC_HEADER_LEN {
                let buffer =
                    unsafe { std::slice::from_raw_parts_mut(arg1 as *mut u8, arg2 as usize) };
                VIRTUAL_FILE_SYSTEM.handle_rust_src_fs_rpc(buffer);
            }
            return;
        } else if let Some(shell_event_type) = startup_sysroot_shell_event(event_type) {
            unsafe {
                crate::shell::vfs_shell_dispatch(session_id, shell_event_type, 0, 0);
            }
            return;
        } else if event_type == EVENT_TYPE_DEBUG_FIXED_RUSTC {
            let run_marker = arg1;
            crate::debug_trace(&format!("debug-rustc:enter run={run_marker}"));
            let fixed_args: &[&str] = &[
                "rustc",
                "/src/main.rs",
                "--sysroot",
                "/sysroot",
                "--target",
                "wasm32-wasip1",
                "-Ccodegen-units=1",
                "-Clinker-flavor=wasm-ld",
                "-Clinker=wasm-ld",
            ];
            std::thread::spawn(move || {
                let _tool_guard = crate::CARGO_RUN_LOCK.lock();
                let _rustc_guard = crate::RUSTC_RUN_LOCK.lock();
                let Ok(admission) = crate::process::admit_rustc() else { return; };
                crate::debug_trace(&format!(
                    "debug-rustc:memory:before-ensure pages={}",
                    crate::memory_size::<rustc_opt>()
                ));
                MEMORY_MANAGER.ensure_once::<rustc_opt>(&RUSTC_RESERVE_ONCE, RUSTC_CONFIG);
                crate::debug_trace(&format!(
                    "debug-rustc:memory:after-ensure pages={}",
                    crate::memory_size::<rustc_opt>()
                ));
                crate::command::set_rustc_opt_args(fixed_args);
                crate::shell::vfs_set_current_session_id(1);
                crate::run_rustc(admission);
                crate::debug_trace(&format!("debug-rustc:return run={run_marker}"));
            })
            .join()
            .unwrap();
            return;
        } else if event_type == EVENT_TYPE_DEBUG_RESERVE_SELF {
            let count = arg1.max(1);
            let pages = arg2.max(1) as i32;
            let before = crate::memory_size_self();
            crate::debug_trace(&format!(
                "debug-reserve-self:enter count={count} pages={pages} before={before}"
            ));
            let mut last_result = 0;
            for _ in 0..count {
                last_result = crate::memory_reserve_self(pages);
            }
            let after = crate::memory_size_self();
            crate::debug_trace(&format!(
                "debug-reserve-self:return count={count} pages={pages} result={last_result} after={after}"
            ));
            return;
        } else if event_type == EVENT_TYPE_DEBUG_RESERVE_RUSTC {
            let count = arg1.max(1);
            let pages = arg2.max(1) as i32;
            let before = crate::memory_size::<rustc_opt>();
            crate::debug_trace(&format!(
                "debug-reserve-rustc:enter count={count} pages={pages} before={before}"
            ));
            let mut last_result = 0;
            for _ in 0..count {
                last_result = crate::memory_reserve::<rustc_opt>(pages);
            }
            let after = crate::memory_size::<rustc_opt>();
            crate::debug_trace(&format!(
                "debug-reserve-rustc:return count={count} pages={pages} result={last_result} after={after}"
            ));
            return;
        }
        unsafe { crate::shell::vfs_shell_dispatch(session_id, event_type, arg1, arg2) };
    }

    fn alloc_buf(len: u32) -> u32 {
        let layout = std::alloc::Layout::from_size_align(len as usize, 8).unwrap();
        let ptr = unsafe { std::alloc::alloc(layout) };
        ptr as u32
    }

    fn free_buf(ptr: u32, len: u32) {
        let layout = std::alloc::Layout::from_size_align(len as usize, 8).unwrap();
        unsafe { std::alloc::dealloc(ptr as *mut u8, layout) };
    }

    fn debug_set_terminal_capture(enabled: bool) {
        let trace_value = std::env::var("VFS_DEBUG_TRACE").ok();
        set_debug_terminal_capture(enabled, trace_value.as_deref());
    }

    fn debug_terminal_output_len() -> u32 {
        DEBUG_TERMINAL_OUTPUT
            .try_lock()
            .map_or(0, |output| output.buffered_len() as u32)
    }

    fn debug_read_terminal_output(ptr: u32, len: u32) -> u32 {
        let Some(mut output) = DEBUG_TERMINAL_OUTPUT.try_lock() else {
            return 0;
        };
        let drained = output.drain(len as usize);
        let read_len = drained.len();
        if read_len != 0 {
            let destination = unsafe { std::slice::from_raw_parts_mut(ptr as *mut u8, read_len) };
            destination.copy_from_slice(&drained);
        }
        read_len as u32
    }

    fn debug_capture_wait_snapshot() {
        if !DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed) {
            return;
        }

        #[cfg(feature = "stdio-profiling")]
        append_stdio_profile_snapshot();

        #[cfg(feature = "debugging")]
        {
            if !THREAD_POOL.is_initialized() {
                let mut state = DEBUG_TERMINAL_OUTPUT.lock();
                state.set_lsp_pages(memory_size::<lsp_opt>() as usize);
                state.set_ra_boundary_dropped(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed));
                let snapshot = state.snapshot_line_thread_pool_uninitialized();
                state.push_snapshot(&snapshot);
                return;
            }
            let mut state = DEBUG_TERMINAL_OUTPUT.lock();
            state.set_lsp_pages(memory_size::<lsp_opt>() as usize);
            state.set_ra_boundary_dropped(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed));
            let snapshot = state.snapshot_line_trace_disabled();
            state.push_snapshot(&snapshot);
        }

        #[cfg(not(feature = "debugging"))]
        {
            let mut state = DEBUG_TERMINAL_OUTPUT.lock();
            state.set_lsp_pages(memory_size::<lsp_opt>() as usize);
            state.set_ra_boundary_dropped(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed));
            let snapshot = state.snapshot_line_trace_disabled();
            state.push_snapshot(&snapshot);
        }
    }
}

#[cfg(not(test))]
export!(Wit);

pub struct VirtualEnvState {
    pub env: Vec<String>,
}

impl<'a> VirtualEnv<'a> for VirtualEnvState {
    type Str = String;
    fn get_environ(&mut self) -> &[Self::Str] {
        &self.env
    }
}

const CARGO_BUILD_TARGET_ENV: &str = "CARGO_BUILD_TARGET=wasm32-wasip1";

fn initial_guest_env() -> parking_lot::Mutex<VirtualEnvState> {
    parking_lot::Mutex::new(VirtualEnvState {
        env: vec![
            "HOME=/".to_string(),
            "CARGO=/cargo".to_string(),
            "CARGO_INCREMENTAL=0".to_string(),
            CARGO_BUILD_TARGET_ENV.to_string(),
            // "RUST_SRC_PATH=/sysroot/lib/rustlib".to_string(),
            "SYSROOT=/sysroot".to_string(),
            "PATH=/bin".to_string(),
        ],
    })
}

pub static VIRTUAL_SHELL_ENV: std::sync::LazyLock<parking_lot::Mutex<VirtualEnvState>> =
    std::sync::LazyLock::new(initial_guest_env);
// Do not snapshot the live shell here: a nested rustc can temporarily replace
// its entire environment between the analyzer's two WASI environ calls.
static LSP_ENV: std::sync::LazyLock<parking_lot::Mutex<VirtualEnvState>> =
    std::sync::LazyLock::new(initial_guest_env);

#[cfg(feature = "stdio-profiling")]
#[derive(Debug)]
enum StdioProfileOperation {
    Read,
    Write,
    Ewrite,
}

#[cfg(feature = "stdio-profiling")]
#[derive(Debug)]
struct StdioProfileCounters {
    read_calls: AtomicU64,
    read_bytes: AtomicU64,
    read_ns: AtomicU64,
    write_calls: AtomicU64,
    write_bytes: AtomicU64,
    write_ns: AtomicU64,
    ewrite_calls: AtomicU64,
    ewrite_bytes: AtomicU64,
    ewrite_ns: AtomicU64,
}

#[cfg(feature = "stdio-profiling")]
impl StdioProfileCounters {
    const fn new() -> Self {
        Self {
            read_calls: AtomicU64::new(0),
            read_bytes: AtomicU64::new(0),
            read_ns: AtomicU64::new(0),
            write_calls: AtomicU64::new(0),
            write_bytes: AtomicU64::new(0),
            write_ns: AtomicU64::new(0),
            ewrite_calls: AtomicU64::new(0),
            ewrite_bytes: AtomicU64::new(0),
            ewrite_ns: AtomicU64::new(0),
        }
    }

    fn record(&self, operation: StdioProfileOperation, bytes: usize, elapsed_ns: u64) {
        let bytes = bytes as u64;
        match operation {
            StdioProfileOperation::Read => {
                self.read_calls.fetch_add(1, Ordering::Relaxed);
                self.read_bytes.fetch_add(bytes, Ordering::Relaxed);
                self.read_ns.fetch_add(elapsed_ns, Ordering::Relaxed);
            }
            StdioProfileOperation::Write => {
                self.write_calls.fetch_add(1, Ordering::Relaxed);
                self.write_bytes.fetch_add(bytes, Ordering::Relaxed);
                self.write_ns.fetch_add(elapsed_ns, Ordering::Relaxed);
            }
            StdioProfileOperation::Ewrite => {
                self.ewrite_calls.fetch_add(1, Ordering::Relaxed);
                self.ewrite_bytes.fetch_add(bytes, Ordering::Relaxed);
                self.ewrite_ns.fetch_add(elapsed_ns, Ordering::Relaxed);
            }
        }
    }

    fn reset(&self) {
        self.read_calls.store(0, Ordering::Relaxed);
        self.read_bytes.store(0, Ordering::Relaxed);
        self.read_ns.store(0, Ordering::Relaxed);
        self.write_calls.store(0, Ordering::Relaxed);
        self.write_bytes.store(0, Ordering::Relaxed);
        self.write_ns.store(0, Ordering::Relaxed);
        self.ewrite_calls.store(0, Ordering::Relaxed);
        self.ewrite_bytes.store(0, Ordering::Relaxed);
        self.ewrite_ns.store(0, Ordering::Relaxed);
    }

    fn snapshot_line(&self, target: &str) -> String {
        format!(
            "[stdio-profile] target={target} read_calls={} read_bytes={} read_ns={} write_calls={} write_bytes={} write_ns={} ewrite_calls={} ewrite_bytes={} ewrite_ns={}",
            self.read_calls.load(Ordering::Relaxed),
            self.read_bytes.load(Ordering::Relaxed),
            self.read_ns.load(Ordering::Relaxed),
            self.write_calls.load(Ordering::Relaxed),
            self.write_bytes.load(Ordering::Relaxed),
            self.write_ns.load(Ordering::Relaxed),
            self.ewrite_calls.load(Ordering::Relaxed),
            self.ewrite_bytes.load(Ordering::Relaxed),
            self.ewrite_ns.load(Ordering::Relaxed),
        )
    }
}

#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_LSP: StdioProfileCounters = StdioProfileCounters::new();
#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_CARGO: StdioProfileCounters = StdioProfileCounters::new();
#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_RUSTC: StdioProfileCounters = StdioProfileCounters::new();
#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_LLVM: StdioProfileCounters = StdioProfileCounters::new();
#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_VFS_SHELL: StdioProfileCounters = StdioProfileCounters::new();
#[cfg(feature = "stdio-profiling")]
static STDIO_PROFILE_OTHER: StdioProfileCounters = StdioProfileCounters::new();

#[cfg(feature = "stdio-profiling")]
fn stdio_profile_for<Wasm: 'static>() -> &'static StdioProfileCounters {
    let id = TypeId::of::<Wasm>();
    if id == TypeId::of::<lsp_opt>() {
        &STDIO_PROFILE_LSP
    } else if id == TypeId::of::<cargo_opt>() {
        &STDIO_PROFILE_CARGO
    } else if id == TypeId::of::<rustc_opt>() {
        &STDIO_PROFILE_RUSTC
    } else if id == TypeId::of::<llvm_opt>() {
        &STDIO_PROFILE_LLVM
    } else if id == TypeId::of::<vfs_shell>() {
        &STDIO_PROFILE_VFS_SHELL
    } else {
        &STDIO_PROFILE_OTHER
    }
}

#[cfg(feature = "stdio-profiling")]
fn reset_stdio_profile() {
    for counters in [
        &STDIO_PROFILE_LSP,
        &STDIO_PROFILE_CARGO,
        &STDIO_PROFILE_RUSTC,
        &STDIO_PROFILE_LLVM,
        &STDIO_PROFILE_VFS_SHELL,
        &STDIO_PROFILE_OTHER,
    ] {
        counters.reset();
    }
}

#[cfg(feature = "stdio-profiling")]
fn append_stdio_profile_snapshot() {
    let snapshots = [
        STDIO_PROFILE_LSP.snapshot_line("lsp_opt"),
        STDIO_PROFILE_CARGO.snapshot_line("cargo_opt"),
        STDIO_PROFILE_RUSTC.snapshot_line("rustc_opt"),
        STDIO_PROFILE_LLVM.snapshot_line("llvm_opt"),
        STDIO_PROFILE_VFS_SHELL.snapshot_line("vfs_shell"),
        STDIO_PROFILE_OTHER.snapshot_line("other"),
    ];
    with_debug_state(|state| {
        for snapshot in &snapshots {
            state.push_event(snapshot);
        }
    });
}

#[cfg(feature = "stdio-profiling")]
fn record_stdio_profile<Wasm: 'static>(
    operation: StdioProfileOperation,
    bytes: usize,
    started: std::time::Instant,
) {
    stdio_profile_for::<Wasm>().record(
        operation,
        bytes,
        started.elapsed().as_nanos().min(u64::MAX as u128) as u64,
    );
}

#[derive(Clone, Copy, Debug)]
enum StdioStream {
    Stdout,
    Stderr,
}

fn is_lsp_wasm<Wasm: 'static>() -> bool {
    TypeId::of::<Wasm>() == TypeId::of::<lsp_opt>()
}

#[derive(Debug, PartialEq, Eq)]
enum StdioOutputTarget {
    ShellContext(u32),
    TerminalSession(u32),
    Default,
}

fn stdio_output_target<Wasm: 'static>(
    stream: StdioStream,
    context_id: u32,
    session_id: u32,
) -> StdioOutputTarget {
    // Only LSP stdout carries protocol frames, regardless of the caller's shell state.
    if is_lsp_wasm::<Wasm>() {
        match stream {
            StdioStream::Stdout => StdioOutputTarget::TerminalSession(LSP_SESSION_ID),
            StdioStream::Stderr => StdioOutputTarget::TerminalSession(LSP_STDERR_SESSION_ID),
        }
    } else if context_id != 0 {
        StdioOutputTarget::ShellContext(context_id)
    } else if session_id != 0 {
        StdioOutputTarget::TerminalSession(session_id)
    } else {
        StdioOutputTarget::Default
    }
}

#[cfg(test)]
mod stdio_routing_tests {
    use super::*;

    #[test]
    fn lsp_stdio_keeps_diagnostics_out_of_protocol_sessions() {
        for context in [0, 42] {
            for session in [0, 7, LSP_SESSION_ID] {
                assert_eq!(
                    stdio_output_target::<lsp_opt>(StdioStream::Stdout, context, session),
                    StdioOutputTarget::TerminalSession(LSP_SESSION_ID),
                    "LSP stdout: context={context}, session={session}",
                );
                assert_eq!(
                    stdio_output_target::<lsp_opt>(StdioStream::Stderr, context, session),
                    StdioOutputTarget::TerminalSession(0xffff_fffe),
                    "LSP stderr: context={context}, session={session}",
                );
            }
        }
    }

    #[test]
    fn non_lsp_stdio_preserves_context_session_and_default_routing() {
        for stream in [StdioStream::Stdout, StdioStream::Stderr] {
            assert_eq!(
                stdio_output_target::<cargo_opt>(stream, 42, 7),
                StdioOutputTarget::ShellContext(42),
            );
            assert_eq!(
                stdio_output_target::<rustc_opt>(stream, 42, 7),
                StdioOutputTarget::ShellContext(42),
            );
            assert_eq!(
                stdio_output_target::<rustc_opt>(stream, 0, 7),
                StdioOutputTarget::TerminalSession(7),
            );
            assert_eq!(
                stdio_output_target::<rustc_opt>(stream, 0, 0),
                StdioOutputTarget::Default,
            );
        }
    }
}

fn route_stdio_output<Wasm: WasmAccess + WasmAccessName + 'static>(
    stream: StdioStream,
    buf: &[u8],
) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
    {
        let mut process = CHILD_PROCESS_STDIO.lock();
        if let Some(process) = process.as_mut() {
            if process.captures_output::<Wasm>() {
                let (written, pipe_kind, buffered_len) = match stream {
                    StdioStream::Stdout => {
                        let written = process.stdout.write(buf);
                        (written, PipeKind::Stdout, process.stdout.buffered_len())
                    }
                    StdioStream::Stderr => {
                        let written = process.stderr.write(buf);
                        (written, PipeKind::Stderr, process.stderr.buffered_len())
                    }
                };
                if let Some(invocation_id) = process.debug_invocation_id {
                    with_debug_state(|state| {
                        state.set_pipe_state(invocation_id, pipe_kind, buffered_len, false);
                    });
                }
                return Ok(written);
            }
        }
    }

    let stderr = matches!(stream, StdioStream::Stderr);
    let wasm_id = TypeId::of::<Wasm>();
    if wasm_id == TypeId::of::<cargo_opt>() {
        if let Some(result) = route_cargo_output(stderr, buf) {
            return result;
        }
    }
    if wasm_id == TypeId::of::<rustc_opt>() && capture_cargo_output(stderr, buf) {
        return Ok(buf.len());
    }

    let id = crate::shell::CURRENT_CONTEXT_ID
        .with(|id| id.get())
        .unwrap_or(0);
    let session_id = crate::shell::CURRENT_SESSION_ID.with(|id| id.get());
    // Child-process and cargo captures above take precedence over destination routing.
    match stdio_output_target::<Wasm>(stream, id, session_id) {
        StdioOutputTarget::ShellContext(id) => return shell::write_context_output(id, stderr, buf),
        StdioOutputTarget::TerminalSession(session_id) => {
            crate::vfs::host::bridge::Terminal::terminal_write(
                session_id,
                buf.as_ptr() as i32,
                buf.len() as i32,
            );
            return Ok(buf.len());
        }
        StdioOutputTarget::Default => {}
    }

    match stream {
        StdioStream::Stdout => <wasi_virt_layer::wasi::file::stdio::DefaultStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::write::<Wasm>(buf),
        StdioStream::Stderr => <wasi_virt_layer::wasi::file::stdio::DefaultStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::ewrite::<Wasm>(buf),
    }
}

fn route_stdio_read<Wasm: WasmAccess + WasmAccessName + 'static>(
    buf: &mut [u8],
) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
    {
        let mut process = CHILD_PROCESS_STDIO.lock();
        if let Some(process) = process.as_mut() {
            if process.is_owner() {
                return Ok(process.stdin.read(buf));
            }
        }
    }

    if is_lsp_wasm::<Wasm>() {
        let (lock, cvar) = &*LSP_STDIN;
        let mut stdin = lock.lock();
        while stdin.is_empty() {
            cvar.wait(&mut stdin);
        }
        let len = std::cmp::min(buf.len(), stdin.len());
        buf[..len].copy_from_slice(&stdin[..len]);
        stdin.drain(..len);
        Ok(len)
    } else {
        <wasi_virt_layer::wasi::file::stdio::DefaultStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::read::<Wasm>(buf)
    }
}

#[derive(Debug)]
pub struct ShellVirtualStdIO;

impl wasi_virt_layer::wasi::file::stdio::StdIO for ShellVirtualStdIO {
    fn write<Wasm: WasmAccess + WasmAccessName + 'static>(
        buf: &[u8],
    ) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
        #[cfg(feature = "stdio-profiling")]
        let started = std::time::Instant::now();
        let result = route_stdio_output::<Wasm>(StdioStream::Stdout, buf);
        #[cfg(feature = "stdio-profiling")]
        record_stdio_profile::<Wasm>(
            StdioProfileOperation::Write,
            result.as_ref().copied().unwrap_or(0),
            started,
        );
        result
    }

    fn ewrite<Wasm: WasmAccess + WasmAccessName + 'static>(
        buf: &[u8],
    ) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
        #[cfg(feature = "stdio-profiling")]
        let started = std::time::Instant::now();
        let result = route_stdio_output::<Wasm>(StdioStream::Stderr, buf);
        #[cfg(feature = "stdio-profiling")]
        record_stdio_profile::<Wasm>(
            StdioProfileOperation::Ewrite,
            result.as_ref().copied().unwrap_or(0),
            started,
        );
        result
    }

    fn read<Wasm: WasmAccess + WasmAccessName + 'static>(
        buf: &mut [u8],
    ) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
        #[cfg(feature = "stdio-profiling")]
        let started = std::time::Instant::now();
        let result = route_stdio_read::<Wasm>(buf);
        #[cfg(feature = "stdio-profiling")]
        record_stdio_profile::<Wasm>(
            StdioProfileOperation::Read,
            result.as_ref().copied().unwrap_or(0),
            started,
        );
        result
    }
}

type LFS = StandardDynamicLFS<ShellVirtualStdIO>;

#[derive(Debug)]
struct TargetCwdEntry {
    target_name: &'static str,
    cwd_fd: Fd,
    root_path_hints: Vec<Vec<String>>,
}

#[derive(Debug)]
pub struct CwdAwareFileSystem<F> {
    inner: F,
    root_inode: InodeId,
    root_fd: Fd,
    target_cwds: parking_lot::RwLock<HashMap<TypeId, TargetCwdEntry>>,
    fd_allocation: parking_lot::Mutex<()>,
    append_write: parking_lot::Mutex<()>,
    rust_src: parking_lot::RwLock<Option<rust_src_squashfs::RustSrcMount>>,
}

impl<F> CwdAwareFileSystem<F> {
    fn new(inner: F, root_inode: InodeId, root_fd: Fd) -> Self {
        Self {
            inner,
            root_inode,
            root_fd,
            target_cwds: parking_lot::RwLock::new(HashMap::new()),
            fd_allocation: parking_lot::Mutex::new(()),
            append_write: parking_lot::Mutex::new(()),
            rust_src: parking_lot::RwLock::new(None),
        }
    }
}

impl<F> Deref for CwdAwareFileSystem<F> {
    type Target = F;

    fn deref(&self) -> &Self::Target {
        &self.inner
    }
}

pub struct TargetCwdGuard<'a, F> {
    fs: &'a CwdAwareFileSystem<F>,
    target_id: Option<TypeId>,
    cwd_fd: Option<Fd>,
    remove_fd: fn(&F, Fd),
}

impl<F> Drop for TargetCwdGuard<'_, F> {
    fn drop(&mut self) {
        let Some(target_id) = self.target_id.take() else {
            return;
        };
        let cwd_fd = self.cwd_fd.take().expect("active cwd guard has an fd");
        let mut target_cwds = self.fs.target_cwds.write();
        let entry = target_cwds
            .remove(&target_id)
            .expect("active cwd guard has a target mapping");
        assert_eq!(
            entry.cwd_fd, cwd_fd,
            "cwd descriptor changed for target {}",
            entry.target_name
        );
        (self.remove_fd)(&self.fs.inner, cwd_fd);
    }
}

fn remove_dynamic_fd(inner: &StandardDynamicFileSystem<LFS>, fd: Fd) {
    inner.remove_fd(fd);
}

impl CwdAwareFileSystem<StandardDynamicFileSystem<LFS>> {
    pub fn enter_target_cwd<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        cwd: &[u8],
        root_path_hints: Vec<Vec<String>>,
    ) -> Result<TargetCwdGuard<'_, StandardDynamicFileSystem<LFS>>, String> {
        if cwd.is_empty() {
            return Ok(TargetCwdGuard {
                fs: self,
                target_id: None,
                cwd_fd: None,
                remove_fd: remove_dynamic_fd,
            });
        }
        let cwd = std::str::from_utf8(cwd).map_err(|_| "cwd is not valid UTF-8".to_string())?;

        let mut components = Vec::new();
        for component in Path::new(cwd).components() {
            match component {
                Component::RootDir | Component::CurDir => {}
                Component::Normal(component) => components.push(
                    component
                        .to_str()
                        .ok_or_else(|| "cwd component is not valid UTF-8".to_string())?
                        .to_string(),
                ),
                Component::ParentDir => {
                    components
                        .pop()
                        .ok_or_else(|| "cwd escapes the filesystem root".to_string())?;
                }
                Component::Prefix(_) => return Err("cwd contains a path prefix".to_string()),
            }
        }

        let target_id = TypeId::of::<Wasm>();
        let mut target_cwds = self.target_cwds.write();
        if target_cwds.contains_key(&target_id) {
            return Err(format!("target {} already has an active cwd", Wasm::NAME));
        }

        let mut inode = self.root_inode;
        for component in &components {
            let entries = self
                .lfs
                .read_dir(inode)
                .map_err(|_| format!("cannot read cwd component {component}"))?;
            let child = entries
                .into_iter()
                .find_map(|(name, inode)| (name == component.as_str()).then_some(inode))
                .ok_or_else(|| format!("cwd component does not exist: {component}"))?;
            let metadata = self
                .lfs
                .metadata(child)
                .map_err(|_| format!("cannot inspect cwd component {component}"))?;
            if metadata.filetype == wasip1::FILETYPE_SYMBOLIC_LINK {
                return Err(format!("cwd component is a symbolic link: {component}"));
            }
            if metadata.filetype != wasip1::FILETYPE_DIRECTORY {
                return Err(format!("cwd component is not a directory: {component}"));
            }
            inode = child;
        }

        if inode == self.root_inode {
            return Ok(TargetCwdGuard {
                fs: self,
                target_id: None,
                cwd_fd: None,
                remove_fd: remove_dynamic_fd,
            });
        }

        let _allocation = self.fd_allocation.lock();
        self.prepare_fd_allocation()
            .map_err(|()| "file descriptor table exhausted".to_string())?;
        let cwd_fd = self.add_fd(inode, !0, !0);
        target_cwds.insert(
            target_id,
            TargetCwdEntry {
                target_name: Wasm::NAME,
                cwd_fd,
                root_path_hints,
            },
        );
        Ok(TargetCwdGuard {
            fs: self,
            target_id: Some(target_id),
            cwd_fd: Some(cwd_fd),
            remove_fd: remove_dynamic_fd,
        })
    }

    fn mount_rust_src(&self, bytes: Vec<u8>) -> Result<(usize, usize, u64), String> {
        let mut slot = self.rust_src.write();
        if let Some(mount) = slot.as_ref() {
            return Ok((
                mount.file_count(),
                mount.directory_count(),
                mount.total_bytes(),
            ));
        }
        let mount =
            rust_src_squashfs::RustSrcMount::mount(&self.inner.lfs, self.root_inode, bytes)?;
        let summary = (
            mount.file_count(),
            mount.directory_count(),
            mount.total_bytes(),
        );
        *slot = Some(mount);
        Ok(summary)
    }

    fn inode_for_fd(&self, fd: Fd) -> Option<InodeId> {
        self.inner.fd_map.get(&fd).map(|entry| *entry.inode_id())
    }

    fn rust_src_fd_is_mounted(&self, fd: Fd) -> bool {
        let Some(inode) = self.inode_for_fd(fd) else {
            return false;
        };
        self.rust_src
            .read()
            .as_ref()
            .is_some_and(|mount| mount.is_mounted_inode(inode))
    }

    fn rust_src_path_inode<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> Option<InodeId> {
        let dir_inode = self.inode_for_fd(fd)?;
        self.inner
            .lfs
            .get_inode_for_path::<Wasm>(&dir_inode, path_ptr, path_len)
    }

    fn rust_src_path_touches_mount<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> bool {
        let mount = self.rust_src.read();
        let Some(mount) = mount.as_ref() else {
            return false;
        };
        let Some(mut inode) = self.inode_for_fd(fd) else {
            return false;
        };
        if mount.is_mounted_inode(inode) {
            return true;
        }
        for component in WasmPathAccess::<Wasm>::new(path_ptr, path_len).components() {
            if component.as_cur_dir() {
                continue;
            }
            if component.as_root_dir() {
                inode = self.root_inode;
            } else if component.as_parent_dir() {
                let Ok(entries) = self.inner.lfs.read_dir(inode) else {
                    return false;
                };
                let Some(parent) = entries
                    .into_iter()
                    .find_map(|(name, inode)| (name == "..").then_some(inode))
                else {
                    return false;
                };
                inode = parent;
            } else if let Some(normal) = component.as_normal() {
                let name = normal.into_iter().collect::<Vec<_>>();
                let Ok(entries) = self.inner.lfs.read_dir(inode) else {
                    return false;
                };
                let Some(child) = entries.into_iter().find_map(|(entry_name, inode)| {
                    (entry_name.as_bytes() == name.as_slice()).then_some(inode)
                }) else {
                    return mount.is_mounted_inode(inode);
                };
                inode = child;
            } else {
                return false;
            }
            if mount.is_mounted_inode(inode) {
                return true;
            }
        }
        false
    }

    fn rust_src_filestat<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        inode: InodeId,
    ) -> Option<wasip1::Filestat> {
        let mount = self.rust_src.read();
        let mount = mount.as_ref()?;
        let size = mount.file_size(inode)?;
        let mtime = mount.file_mtime_secs(inode)? as u64 * 1_000_000_000;
        let stat = self.inner.lfs.fd_filestat_get_raw::<Wasm>(&inode).ok()?;
        Some(wasip1::Filestat {
            dev: 0,
            ino: stat.ino,
            filetype: stat.filetype,
            nlink: stat.nlink,
            size,
            atim: mtime,
            mtim: mtime,
            ctim: mtime,
        })
    }

    fn handle_rust_src_fs_rpc(&self, buffer: &mut [u8]) {
        fn read_u32(buffer: &[u8], offset: usize) -> Option<u32> {
            Some(u32::from_le_bytes(
                buffer.get(offset..offset + 4)?.try_into().ok()?,
            ))
        }
        fn read_u64(buffer: &[u8], offset: usize) -> Option<u64> {
            Some(u64::from_le_bytes(
                buffer.get(offset..offset + 8)?.try_into().ok()?,
            ))
        }
        fn write_u32(buffer: &mut [u8], offset: usize, value: u32) {
            if let Some(slot) = buffer.get_mut(offset..offset + 4) {
                slot.copy_from_slice(&value.to_le_bytes());
            }
        }
        fn write_u64(buffer: &mut [u8], offset: usize, value: u64) {
            if let Some(slot) = buffer.get_mut(offset..offset + 8) {
                slot.copy_from_slice(&value.to_le_bytes());
            }
        }

        if buffer.len() < RUST_SRC_FS_RPC_HEADER_LEN {
            return;
        }
        write_u32(buffer, 20, RUST_SRC_FS_RPC_INVALID);
        write_u32(buffer, 24, 0);
        write_u32(buffer, 28, 0);
        write_u64(buffer, 32, 0);
        write_u64(buffer, 40, 0);

        let Some(operation) = read_u32(buffer, 0) else {
            return;
        };
        let Some(path_len) = read_u32(buffer, 4).map(|value| value as usize) else {
            return;
        };
        let Some(offset) = read_u64(buffer, 8) else {
            return;
        };
        let Some(output_capacity) = read_u32(buffer, 16).map(|value| value as usize) else {
            return;
        };
        let Some(path_end) = RUST_SRC_FS_RPC_HEADER_LEN.checked_add(path_len) else {
            return;
        };
        let Some(output_end) = path_end.checked_add(output_capacity) else {
            return;
        };
        if output_end > buffer.len() {
            return;
        }
        let path = match std::str::from_utf8(&buffer[RUST_SRC_FS_RPC_HEADER_LEN..path_end]) {
            Ok(path) => path.to_owned(),
            Err(_) => return,
        };

        let mount = self.rust_src.read();
        let Some(mount) = mount.as_ref() else {
            write_u32(buffer, 20, RUST_SRC_FS_RPC_NOT_MOUNTED);
            return;
        };

        match operation {
            RUST_SRC_FS_RPC_STAT => match mount.stat_path(&path) {
                Ok(stat) => {
                    let kind = match stat.kind {
                        rust_src_squashfs::RustSrcNodeKind::File => RUST_SRC_FS_RPC_KIND_FILE,
                        rust_src_squashfs::RustSrcNodeKind::Directory => {
                            RUST_SRC_FS_RPC_KIND_DIRECTORY
                        }
                        rust_src_squashfs::RustSrcNodeKind::Symlink => RUST_SRC_FS_RPC_KIND_SYMLINK,
                    };
                    write_u32(buffer, 20, RUST_SRC_FS_RPC_OK);
                    write_u32(buffer, 24, kind);
                    write_u64(buffer, 32, stat.size);
                    write_u64(buffer, 40, stat.mtime_secs as u64 * 1_000);
                }
                Err(_) => write_u32(buffer, 20, RUST_SRC_FS_RPC_ERROR),
            },
            RUST_SRC_FS_RPC_READ => {
                let output = &mut buffer[path_end..output_end];
                match mount.read_path(&path, offset, output) {
                    Ok(read) => {
                        write_u32(buffer, 20, RUST_SRC_FS_RPC_OK);
                        write_u32(buffer, 28, read as u32);
                    }
                    Err(_) => write_u32(buffer, 20, RUST_SRC_FS_RPC_ERROR),
                }
            }
            RUST_SRC_FS_RPC_READDIR => match mount.read_dir_path(&path) {
                Ok(entries) => match serde_json::to_vec(&entries) {
                    Ok(encoded) => {
                        let required = match u32::try_from(encoded.len()) {
                            Ok(required) => required,
                            Err(_) => {
                                write_u32(buffer, 20, RUST_SRC_FS_RPC_ERROR);
                                return;
                            }
                        };
                        write_u32(buffer, 28, required);
                        if encoded.len() > output_capacity {
                            write_u32(buffer, 20, RUST_SRC_FS_RPC_BUFFER_TOO_SMALL);
                        } else {
                            buffer[path_end..path_end + encoded.len()].copy_from_slice(&encoded);
                            write_u32(buffer, 20, RUST_SRC_FS_RPC_OK);
                        }
                    }
                    Err(_) => write_u32(buffer, 20, RUST_SRC_FS_RPC_ERROR),
                },
                Err(_) => write_u32(buffer, 20, RUST_SRC_FS_RPC_ERROR),
            },
            _ => {}
        }
    }

    fn prepare_fd_allocation(&self) -> Result<(), ()> {
        let mut next_fd = self.inner.next_fd.load(Ordering::SeqCst);
        while next_fd != u32::MAX && self.inner.fd_map.contains_key(&next_fd) {
            next_fd += 1;
        }
        self.inner.next_fd.store(next_fd, Ordering::SeqCst);
        (next_fd != u32::MAX).then_some(()).ok_or(())
    }

    fn routed_fd<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        target_cwds: &parking_lot::RwLockReadGuard<'_, HashMap<TypeId, TargetCwdEntry>>,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> Fd {
        if fd != self.root_fd {
            return fd;
        }
        let Some(entry) = target_cwds.get(&TypeId::of::<Wasm>()) else {
            return fd;
        };
        let mut path_components = WasmPathAccess::<Wasm>::new(path_ptr, path_len).components();
        let Some(first_component) = path_components.next() else {
            return fd;
        };
        if matches!(first_component, WasmPathComponent::RootDir) {
            return fd;
        }
        let mut normalized_path = Vec::new();
        for component in std::iter::once(first_component).chain(path_components) {
            if component.as_cur_dir() {
                continue;
            }
            if component.as_parent_dir() {
                if normalized_path.pop().is_none() {
                    return entry.cwd_fd;
                }
                continue;
            }
            let Some(normal) = component.as_normal() else {
                return entry.cwd_fd;
            };
            normalized_path.push(normal.into_iter().collect::<Vec<_>>());
        }
        if entry.root_path_hints.iter().any(|hint| {
            hint.len() <= normalized_path.len()
                && hint
                    .iter()
                    .zip(&normalized_path)
                    .all(|(hint, component)| hint.as_bytes() == component)
        }) {
            fd
        } else {
            entry.cwd_fd
        }
    }

    fn is_protected_fd(
        &self,
        target_cwds: &parking_lot::RwLockReadGuard<'_, HashMap<TypeId, TargetCwdEntry>>,
        fd: Fd,
    ) -> bool {
        fd == self.root_fd || target_cwds.values().any(|entry| entry.cwd_fd == fd)
    }
}

impl Wasip1FileSystem for CwdAwareFileSystem<StandardDynamicFileSystem<LFS>> {
    fn fd_write_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        iovs_ptr: *const Ciovec,
        iovs_len: usize,
        nwritten: *mut Size,
    ) -> wasip1::Errno {
        if fd <= 2 {
            return self
                .inner
                .fd_write_raw::<Wasm>(fd, iovs_ptr, iovs_len, nwritten);
        }
        if self.rust_src_fd_is_mounted(fd) {
            return wasip1::ERRNO_ROFS;
        }

        #[cfg(feature = "mutable-file-clock")]
        {
            let bytes = match copy_mutable_iovecs::<Wasm>(iovs_ptr, iovs_len) {
                Ok(bytes) => bytes, Err(error) => return error,
            };
            let Some(mut entry) = self.inner.fd_map.get_mut(&fd) else { return wasip1::ERRNO_BADF; };
            let open_fd = entry.value_mut();
            let offset = if open_fd.fd_flags() & wasip1::FDFLAGS_APPEND != 0 { None } else { Some(open_fd.cursor()) };
            match mutable_file_ops::write(&self.inner.lfs, &MUTABLE_FILE_CLOCK, *open_fd.inode_id(), offset, &bytes, mutable_file_now()) {
                Ok(cursor) => { open_fd.set_cursor(cursor); drop(entry); Wasm::store_le(nwritten, bytes.len() as Size); return wasip1::ERRNO_SUCCESS; }
                Err(error) => return error,
            }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        {
        let Some(mut entry) = self.inner.fd_map.get_mut(&fd) else {
            return wasip1::ERRNO_BADF;
        };
        let open_fd = entry.value_mut();
        let inode = *open_fd.inode_id();
        let append = open_fd.fd_flags() & wasip1::FDFLAGS_APPEND != 0;
        // The only lock order is descriptor entry, then append_write.
        let _append_write = append.then(|| self.append_write.lock());
        let mut cursor = if append {
            match self.inner.lfs.fd_filestat_get_raw::<Wasm>(&inode) {
                Ok(stat) => stat.size as usize,
                Err(error) => return error,
            }
        } else {
            open_fd.cursor()
        };
        let mut written = 0;
        for iov in Wasm::as_array(iovs_ptr, iovs_len) {
            match self
                .inner
                .lfs
                .fd_pwrite_raw::<Wasm>(&inode, iov.buf, iov.buf_len, cursor)
            {
                Ok(count) => {
                    written += count;
                    cursor += count;
                }
                Err(error) => return error,
            }
        }
        open_fd.set_cursor(cursor);
        Wasm::store_le(nwritten, written as Size);
        wasip1::ERRNO_SUCCESS
        }
    }

    fn fd_pwrite_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        iovs_ptr: *const Ciovec,
        iovs_len: usize,
        offset: u64,
        nwritten: *mut Size,
    ) -> wasip1::Errno {
        if self.rust_src_fd_is_mounted(fd) {
            return wasip1::ERRNO_ROFS;
        }
        #[cfg(feature = "mutable-file-clock")]
        {
            // Preserve stdio delegation. No inode guards while accessing guest memory.
            if fd <= 2 { return self.inner.fd_pwrite_raw::<Wasm>(fd, iovs_ptr, iovs_len, offset, nwritten); }
            let offset = match usize::try_from(offset) { Ok(v) => v, Err(_) => return wasip1::ERRNO_FBIG };
            let bytes = match copy_mutable_iovecs::<Wasm>(iovs_ptr, iovs_len) { Ok(v) => v, Err(e) => return e };
            let Some(entry) = self.inner.fd_map.get(&fd) else { return wasip1::ERRNO_BADF; };
            let result = mutable_file_ops::write(&self.inner.lfs, &MUTABLE_FILE_CLOCK, *entry.inode_id(), Some(offset), &bytes, mutable_file_now());
            drop(entry);
            match result { Ok(_) => { Wasm::store_le(nwritten, bytes.len() as Size); wasip1::ERRNO_SUCCESS }, Err(e) => e }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        { self.inner.fd_pwrite_raw::<Wasm>(fd, iovs_ptr, iovs_len, offset, nwritten) }
    }

    fn fd_advise_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        offset: u64,
        len: u64,
        advice: wasip1::Advice,
    ) -> wasip1::Errno {
        self.inner.fd_advise_raw::<Wasm>(fd, offset, len, advice)
    }

    fn fd_allocate_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        offset: u64,
        len: u64,
    ) -> wasip1::Errno {
        if self.rust_src_fd_is_mounted(fd) {
            return wasip1::ERRNO_ROFS;
        }
        #[cfg(feature = "mutable-file-clock")]
        {
            let Some(entry) = self.inner.fd_map.get(&fd) else { return wasip1::ERRNO_BADF; };
            match mutable_file_ops::resize(&self.inner.lfs, &MUTABLE_FILE_CLOCK, *entry.inode_id(), match offset.checked_add(len) { Some(n) => n, None => return wasip1::ERRNO_FBIG }, true, mutable_file_now()) { Ok(()) => wasip1::ERRNO_SUCCESS, Err(e) => e }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        { self.inner.fd_allocate_raw::<Wasm>(fd, offset, len) }
    }

    fn fd_datasync_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
    ) -> wasip1::Errno {
        self.inner.fd_datasync_raw::<Wasm>(fd)
    }

    fn fd_sync_raw<Wasm: WasmAccess + WasmAccessName + 'static>(&self, fd: Fd) -> wasip1::Errno {
        self.inner.fd_sync_raw::<Wasm>(fd)
    }

    fn fd_tell_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        offset_ret: *mut u64,
    ) -> wasip1::Errno {
        self.inner.fd_tell_raw::<Wasm>(fd, offset_ret)
    }

    fn fd_fdstat_set_flags_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        flags: wasip1::Fdflags,
    ) -> wasip1::Errno {
        self.inner.fd_fdstat_set_flags_raw::<Wasm>(fd, flags)
    }

    fn fd_fdstat_set_rights_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        fs_rights_base: wasip1::Rights,
        fs_rights_inheriting: wasip1::Rights,
    ) -> wasip1::Errno {
        self.inner
            .fd_fdstat_set_rights_raw::<Wasm>(fd, fs_rights_base, fs_rights_inheriting)
    }

    fn fd_filestat_set_size_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        size: u64,
    ) -> wasip1::Errno {
        if self.rust_src_fd_is_mounted(fd) {
            return wasip1::ERRNO_ROFS;
        }
        #[cfg(feature = "mutable-file-clock")]
        {
            let Some(entry) = self.inner.fd_map.get(&fd) else { return wasip1::ERRNO_BADF; };
            match mutable_file_ops::resize(&self.inner.lfs, &MUTABLE_FILE_CLOCK, *entry.inode_id(), size, false, mutable_file_now()) { Ok(()) => wasip1::ERRNO_SUCCESS, Err(e) => e }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        { self.inner.fd_filestat_set_size_raw::<Wasm>(fd, size) }
    }

    fn fd_filestat_set_times_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        atim: wasip1::Timestamp,
        mtim: wasip1::Timestamp,
        fst_flags: wasip1::Fstflags,
    ) -> wasip1::Errno {
        if self.rust_src_fd_is_mounted(fd) {
            return wasip1::ERRNO_ROFS;
        }
        #[cfg(feature = "mutable-file-clock")]
        {
            let Some(entry) = self.inner.fd_map.get(&fd) else { return wasip1::ERRNO_BADF; };
            match mutable_file_ops::set_times(&self.inner.lfs, &MUTABLE_FILE_CLOCK, *entry.inode_id(), atim, mtim, fst_flags, mutable_file_now()) { Ok(()) => wasip1::ERRNO_SUCCESS, Err(e) => e }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        { self.inner
            .fd_filestat_set_times_raw::<Wasm>(fd, atim, mtim, fst_flags) }
    }

    fn path_filestat_set_times_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        flags: wasip1::Lookupflags,
        path_ptr: *const u8,
        path_len: usize,
        atim: wasip1::Timestamp,
        mtim: wasip1::Timestamp,
        fst_flags: wasip1::Fstflags,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        if self.rust_src_path_touches_mount::<Wasm>(fd, path_ptr, path_len) {
            return wasip1::ERRNO_ROFS;
        }
        #[cfg(feature = "mutable-file-clock")]
        {
            let Some(entry) = self.inner.fd_map.get(&fd) else { return wasip1::ERRNO_BADF; };
            let Some(mut inode) = self.inner.lfs.get_inode_for_path::<Wasm>(entry.inode_id(), path_ptr, path_len) else { return wasip1::ERRNO_NOENT; };
            if flags & wasip1::LOOKUPFLAGS_SYMLINK_FOLLOW != 0 {
                inode = match self.inner.lfs.resolve_inode(inode, 0) { Some(inode) => inode, None => return wasip1::ERRNO_LOOP };
            }
            match mutable_file_ops::set_times(&self.inner.lfs, &MUTABLE_FILE_CLOCK, inode, atim, mtim, fst_flags, mutable_file_now()) { Ok(()) => wasip1::ERRNO_SUCCESS, Err(error) => error }
        }
        #[cfg(not(feature = "mutable-file-clock"))]
        { self.inner.path_filestat_set_times_raw::<Wasm>(
            fd, flags, path_ptr, path_len, atim, mtim, fst_flags,
        ) }
    }

    fn path_symlink_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        old_path_ptr: *const u8,
        old_path_len: usize,
        fd: Fd,
        new_path_ptr: *const u8,
        new_path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, new_path_ptr, new_path_len);
        if self.rust_src_path_touches_mount::<Wasm>(fd, new_path_ptr, new_path_len) {
            return wasip1::ERRNO_ROFS;
        }
        self.inner.path_symlink_raw::<Wasm>(
            old_path_ptr,
            old_path_len,
            fd,
            new_path_ptr,
            new_path_len,
        )
    }

    fn fd_renumber_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        to: Fd,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let _allocation = self.fd_allocation.lock();
        if self.is_protected_fd(&target_cwds, fd) || self.is_protected_fd(&target_cwds, to) {
            return wasip1::ERRNO_NOTCAPABLE;
        }
        if to == u32::MAX {
            return wasip1::ERRNO_MFILE;
        }
        self.inner.fd_renumber_raw::<Wasm>(fd, to)
    }

    fn fd_readdir_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        buf: *mut u8,
        buf_len: usize,
        cookie: Dircookie,
        nread: *mut Size,
    ) -> wasip1::Errno {
        self.inner
            .fd_readdir_raw::<Wasm>(fd, buf, buf_len, cookie, nread)
    }

    fn path_filestat_get_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        flags: wasip1::Lookupflags,
        path_ptr: *const u8,
        path_len: usize,
        filestat: *mut wasip1::Filestat,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        if let Some(inode) = self.rust_src_path_inode::<Wasm>(fd, path_ptr, path_len)
            && let Some(stat) = self.rust_src_filestat::<Wasm>(inode)
        {
            Wasm::store_le(filestat, stat);
            return wasip1::ERRNO_SUCCESS;
        }
        self.inner
            .path_filestat_get_raw::<Wasm>(fd, flags, path_ptr, path_len, filestat)
    }

    fn fd_prestat_get_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        prestat: *mut wasip1::Prestat,
    ) -> wasip1::Errno {
        self.inner.fd_prestat_get_raw::<Wasm>(fd, prestat)
    }

    fn fd_prestat_dir_name_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        dir_path_ptr: *mut u8,
        dir_path_len: usize,
    ) -> wasip1::Errno {
        self.inner
            .fd_prestat_dir_name_raw::<Wasm>(fd, dir_path_ptr, dir_path_len)
    }

    fn fd_close_raw<Wasm: WasmAccess + WasmAccessName + 'static>(&self, fd: Fd) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        if self.is_protected_fd(&target_cwds, fd) {
            return wasip1::ERRNO_NOTCAPABLE;
        }
        self.inner.fd_close_raw::<Wasm>(fd)
    }

    fn fd_filestat_get_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        filestat: *mut wasip1::Filestat,
    ) -> wasip1::Errno {
        if let Some(inode) = self.inode_for_fd(fd)
            && let Some(stat) = self.rust_src_filestat::<Wasm>(inode)
        {
            Wasm::store_le(filestat, stat);
            return wasip1::ERRNO_SUCCESS;
        }
        self.inner.fd_filestat_get_raw::<Wasm>(fd, filestat)
    }

    fn fd_fdstat_get_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        fdstat: *mut wasip1::Fdstat,
    ) -> wasip1::Errno {
        self.inner.fd_fdstat_get_raw::<Wasm>(fd, fdstat)
    }

    fn fd_read_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        iovs_ptr: *const Ciovec,
        iovs_len: usize,
        nread: *mut Size,
    ) -> wasip1::Errno {
        // WVL's multi-memory LFS calls StdIO::read with WasmAccessFaker,
        // losing the guest identity required to route LSP protocol frames.
        // Read once (a short read is valid) so a second iovec cannot block
        // waiting for the next request while the client awaits our response.
        if fd == wasip1::FD_STDIN && is_lsp_wasm::<Wasm>() {
            let mut count = 0;
            for iov in Wasm::as_array(iovs_ptr, iovs_len) {
                if iov.buf_len == 0 {
                    continue;
                }
                let mut buffer = vec![0; iov.buf_len.min(64 * 1024)];
                count = match route_stdio_read::<Wasm>(&mut buffer) {
                    Ok(size) => size,
                    Err(errno) => return errno,
                };
                Wasm::memcpy(iov.buf as *mut u8, &buffer[..count]);
                break;
            }
            Wasm::store_le(nread, count as Size);
            return wasip1::ERRNO_SUCCESS;
        }
        if fd <= 2 || !self.rust_src_fd_is_mounted(fd) {
            return self
                .inner
                .fd_read_raw::<Wasm>(fd, iovs_ptr, iovs_len, nread);
        }
        let Some(inode) = self.inode_for_fd(fd) else {
            return wasip1::ERRNO_BADF;
        };
        let is_rust_src_file = self
            .rust_src
            .read()
            .as_ref()
            .is_some_and(|mount| mount.is_file_inode(inode));
        if !is_rust_src_file {
            return self
                .inner
                .fd_read_raw::<Wasm>(fd, iovs_ptr, iovs_len, nread);
        }
        let Some(mut entry) = self.inner.fd_map.get_mut(&fd) else {
            return wasip1::ERRNO_BADF;
        };
        let open_fd = entry.value_mut();
        let mount = self.rust_src.read();
        let Some(mount) = mount.as_ref() else {
            return wasip1::ERRNO_BADF;
        };
        let mut cursor = open_fd.cursor();
        let mut total_read = 0usize;
        for iov in Wasm::as_array(iovs_ptr, iovs_len) {
            let mut buffer = vec![0u8; iov.buf_len];
            let Ok(count) = mount.read_file(inode, cursor as u64, &mut buffer) else {
                return wasip1::ERRNO_IO;
            };
            if count == 0 {
                break;
            }
            Wasm::memcpy(iov.buf as *mut u8, &buffer[..count]);
            total_read += count;
            cursor += count;
            if count < iov.buf_len {
                break;
            }
        }
        open_fd.set_cursor(cursor);
        Wasm::store_le(nread, total_read as Size);
        wasip1::ERRNO_SUCCESS
    }

    fn fd_pread_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        iovs_ptr: *const Ciovec,
        iovs_len: usize,
        offset: u64,
        nread: *mut Size,
    ) -> wasip1::Errno {
        if fd <= 2 || !self.rust_src_fd_is_mounted(fd) {
            return self
                .inner
                .fd_pread_raw::<Wasm>(fd, iovs_ptr, iovs_len, offset, nread);
        }
        let Some(inode) = self.inode_for_fd(fd) else {
            return wasip1::ERRNO_BADF;
        };
        let mount = self.rust_src.read();
        let Some(mount) = mount.as_ref() else {
            return wasip1::ERRNO_BADF;
        };
        if !mount.is_file_inode(inode) {
            return self
                .inner
                .fd_pread_raw::<Wasm>(fd, iovs_ptr, iovs_len, offset, nread);
        }
        let mut total_read = 0usize;
        let mut current_offset = offset;
        for iov in Wasm::as_array(iovs_ptr, iovs_len) {
            let mut buffer = vec![0u8; iov.buf_len];
            let Ok(count) = mount.read_file(inode, current_offset, &mut buffer) else {
                return wasip1::ERRNO_IO;
            };
            if count == 0 {
                break;
            }
            Wasm::memcpy(iov.buf as *mut u8, &buffer[..count]);
            total_read += count;
            current_offset = current_offset.saturating_add(count as u64);
            if count < iov.buf_len {
                break;
            }
        }
        Wasm::store_le(nread, total_read as Size);
        wasip1::ERRNO_SUCCESS
    }

    fn fd_seek_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        offset: i64,
        whence: wasip1::Whence,
        new_offset_ptr: *mut i64,
    ) -> wasip1::Errno {
        if !self.rust_src_fd_is_mounted(fd) {
            return self
                .inner
                .fd_seek_raw::<Wasm>(fd, offset, whence, new_offset_ptr);
        }
        let Some(inode) = self.inode_for_fd(fd) else {
            return wasip1::ERRNO_BADF;
        };
        let size = self
            .rust_src
            .read()
            .as_ref()
            .and_then(|mount| mount.file_size(inode));
        let Some(size) = size else {
            return self
                .inner
                .fd_seek_raw::<Wasm>(fd, offset, whence, new_offset_ptr);
        };
        let Some(mut entry) = self.inner.fd_map.get_mut(&fd) else {
            return wasip1::ERRNO_BADF;
        };
        let open_fd = entry.value_mut();
        let base = match whence {
            wasip1::WHENCE_SET => 0,
            wasip1::WHENCE_CUR => match i64::try_from(open_fd.cursor()) {
                Ok(value) => value,
                Err(_) => return wasip1::ERRNO_INVAL,
            },
            wasip1::WHENCE_END => match i64::try_from(size) {
                Ok(value) => value,
                Err(_) => return wasip1::ERRNO_INVAL,
            },
            _ => return wasip1::ERRNO_INVAL,
        };
        let Some(new_offset) = base.checked_add(offset) else {
            return wasip1::ERRNO_INVAL;
        };
        if new_offset < 0 {
            return wasip1::ERRNO_INVAL;
        }
        open_fd.set_cursor(new_offset as usize);
        Wasm::store_le(new_offset_ptr, new_offset);
        wasip1::ERRNO_SUCCESS
    }

    fn path_open_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        dir_fd: Fd,
        dir_flags: wasip1::Fdflags,
        path_ptr: *const u8,
        path_len: usize,
        o_flags: wasip1::Oflags,
        fs_rights_base: wasip1::Rights,
        fs_rights_inheriting: wasip1::Rights,
        fd_flags: wasip1::Fdflags,
        fd_ret: *mut wasip1::Fd,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let _allocation = self.fd_allocation.lock();
        if self.prepare_fd_allocation().is_err() {
            return wasip1::ERRNO_MFILE;
        }
        let dir_fd = self.routed_fd::<Wasm>(&target_cwds, dir_fd, path_ptr, path_len);
        if self.rust_src_path_touches_mount::<Wasm>(dir_fd, path_ptr, path_len) {
            if o_flags & wasip1::OFLAGS_TRUNC != 0 {
                return wasip1::ERRNO_ROFS;
            }
            if o_flags & wasip1::OFLAGS_CREAT != 0
                && self
                    .rust_src_path_inode::<Wasm>(dir_fd, path_ptr, path_len)
                    .is_none()
            {
                return wasip1::ERRNO_ROFS;
            }
        }
        #[cfg(feature = "mutable-file-clock")]
        if o_flags & wasip1::OFLAGS_DIRECTORY == 0 {
            let mut path = Vec::new();
            if path.try_reserve(path_len).is_err() { return wasip1::ERRNO_NOMEM; }
            path.resize(path_len, 0);
            Wasm::memcpy_to(&mut path, path_ptr);
            let directory = match self.inner.fd_map.get(&dir_fd) { Some(entry) => *entry.inode_id(), None => return wasip1::ERRNO_BADF };
            let inode = match mutable_file_ops::open_file(&self.inner.lfs, &MUTABLE_FILE_CLOCK, directory, &path, o_flags, fs_rights_base, mutable_file_now()) { Ok(inode) => inode, Err(error) => return error };
            let fd = self.inner.add_fd(inode, fs_rights_base, fs_rights_inheriting);
            if let Some(mut entry) = self.inner.fd_map.get_mut(&fd) { entry.value_mut().set_fd_flags(fd_flags); }
            Wasm::store_le(fd_ret, fd);
            return wasip1::ERRNO_SUCCESS;
        }
        let result = self.inner.path_open_raw::<Wasm>(
            dir_fd,
            dir_flags,
            path_ptr,
            path_len,
            o_flags,
            fs_rights_base,
            fs_rights_inheriting,
            fd_flags,
            fd_ret,
        );
        if result == wasip1::ERRNO_SUCCESS {
            let fd = Wasm::load_le(fd_ret);
            if let Some(mut entry) = self.inner.fd_map.get_mut(&fd) {
                entry.value_mut().set_fd_flags(fd_flags);
            }
        }
        result
    }

    fn path_readlink_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
        buf: *mut u8,
        buf_len: usize,
        buf_nread: *mut Size,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        self.inner
            .path_readlink_raw::<Wasm>(fd, path_ptr, path_len, buf, buf_len, buf_nread)
    }

    fn path_create_directory_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        if self.rust_src_path_touches_mount::<Wasm>(fd, path_ptr, path_len) {
            return wasip1::ERRNO_ROFS;
        }
        self.inner
            .path_create_directory_raw::<Wasm>(fd, path_ptr, path_len)
    }

    fn path_link_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        old_fd: Fd,
        old_flags: wasip1::Lookupflags,
        old_path_ptr: *const u8,
        old_path_len: usize,
        new_fd: Fd,
        new_path_ptr: *const u8,
        new_path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let old_fd = self.routed_fd::<Wasm>(&target_cwds, old_fd, old_path_ptr, old_path_len);
        let new_fd = self.routed_fd::<Wasm>(&target_cwds, new_fd, new_path_ptr, new_path_len);
        if self.rust_src_path_touches_mount::<Wasm>(old_fd, old_path_ptr, old_path_len)
            || self.rust_src_path_touches_mount::<Wasm>(new_fd, new_path_ptr, new_path_len)
        {
            return wasip1::ERRNO_ROFS;
        }
        self.inner.path_link_raw::<Wasm>(
            old_fd,
            old_flags,
            old_path_ptr,
            old_path_len,
            new_fd,
            new_path_ptr,
            new_path_len,
        )
    }

    fn path_remove_directory_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        if self.rust_src_path_touches_mount::<Wasm>(fd, path_ptr, path_len) {
            return wasip1::ERRNO_ROFS;
        }
        self.inner
            .path_remove_directory_raw::<Wasm>(fd, path_ptr, path_len)
    }

    fn path_rename_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        old_fd: Fd,
        old_path_ptr: *const u8,
        old_path_len: usize,
        new_fd: Fd,
        new_path_ptr: *const u8,
        new_path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let old_fd = self.routed_fd::<Wasm>(&target_cwds, old_fd, old_path_ptr, old_path_len);
        let new_fd = self.routed_fd::<Wasm>(&target_cwds, new_fd, new_path_ptr, new_path_len);
        if self.rust_src_path_touches_mount::<Wasm>(old_fd, old_path_ptr, old_path_len)
            || self.rust_src_path_touches_mount::<Wasm>(new_fd, new_path_ptr, new_path_len)
        {
            return wasip1::ERRNO_ROFS;
        }
        self.inner.path_rename_raw::<Wasm>(
            old_fd,
            old_path_ptr,
            old_path_len,
            new_fd,
            new_path_ptr,
            new_path_len,
        )
    }

    fn path_unlink_file_raw<Wasm: WasmAccess + WasmAccessName + 'static>(
        &self,
        fd: Fd,
        path_ptr: *const u8,
        path_len: usize,
    ) -> wasip1::Errno {
        let target_cwds = self.target_cwds.read();
        let fd = self.routed_fd::<Wasm>(&target_cwds, fd, path_ptr, path_len);
        if self.rust_src_path_touches_mount::<Wasm>(fd, path_ptr, path_len) {
            return wasip1::ERRNO_ROFS;
        }
        self.inner
            .path_unlink_file_raw::<Wasm>(fd, path_ptr, path_len)
    }
}

pub(crate) static LFS_ROOT: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

fn initialized_lfs_root() -> usize {
    std::sync::LazyLock::force(&VIRTUAL_FILE_SYSTEM);
    LFS_ROOT.load(std::sync::atomic::Ordering::Relaxed)
}

pub mod command;
#[cfg(any(test, feature = "guest-lifecycle"))]
mod guest_lifecycle;
mod guest_outcome;
pub mod process;
pub mod shell;

pub static VIRTUAL_FILE_SYSTEM: std::sync::LazyLock<
    CwdAwareFileSystem<StandardDynamicFileSystem<LFS>>,
> = std::sync::LazyLock::new(|| {
    let lfs = StandardDynamicLFS::new();
    let root_inode = lfs.add_preopen(".");
    if let Ok(bin_inode) = lfs.add_dir(root_inode, "bin") {
        let _ = lfs.add_file(bin_inode, "cargo", b"#!/bin/sh\nexit 0\n".to_vec());
    }
    LFS_ROOT.store(root_inode, std::sync::atomic::Ordering::SeqCst);
    let vfs = StandardDynamicFileSystem::new(lfs);
    let root_fd = vfs.add_fd(root_inode, !0, !0);
    CwdAwareFileSystem::new(vfs, root_inode, root_fd)
});

import_wasm!(vfs_shell);
import_wasm!(lsp_opt);
import_wasm!(rustc_opt);
import_wasm!(llvm_opt);
import_wasm!(cargo_opt);
wasi_virt_layer::own_memory!(vfs_shell, lsp_opt, rustc_opt, llvm_opt, cargo_opt);

plug_fs!(
    &*VIRTUAL_FILE_SYSTEM,
    rustc_opt,
    llvm_opt,
    vfs_shell,
    lsp_opt,
    cargo_opt
);

#[const_struct]
const VIRTUAL_ENV: VirtualEnvEmbeddedState = VirtualEnvEmbeddedState {
    // environ: &["RUST_MIN_STACK=16777216", "HOME=~/"],
    environ: &[
        "HOME=~/",
        "CARGO_INCREMENTAL=0",
        CARGO_BUILD_TARGET_ENV,
        "PATH=/bin",
    ],
};

plug_env!(@dynamic, { &mut LSP_ENV.lock() }, lsp_opt);
plug_env!(
    @dynamic,
    { &mut VIRTUAL_SHELL_ENV.lock() },
    vfs_shell,
    rustc_opt,
    llvm_opt,
    cargo_opt
);

// plug_process!(StandardProcess, rustc_mock, llvm_mock);

plug_random!(
    StandardRandom,
    rustc_opt,
    llvm_opt,
    vfs_shell,
    lsp_opt,
    cargo_opt
);

plug_poll!(WaitPoll, rustc_opt, llvm_opt, vfs_shell, lsp_opt, cargo_opt);

#[cfg(any(feature = "rustc-worker-entry-reset", feature = "native-guest-exit"))]
mod reused_guest_thread;
#[cfg(feature = "workspace-write-mtime")]
mod workspace_file_write;
#[cfg(feature = "mutable-file-clock")]
mod mutable_file_clock;
#[cfg(feature = "mutable-file-clock")]
mod mutable_file_ops;
#[cfg(feature = "mutable-file-clock")]
static MUTABLE_FILE_CLOCK: mutable_file_clock::MutableFileClock = mutable_file_clock::MutableFileClock::new();
#[cfg(feature = "mutable-file-clock")]
fn copy_mutable_iovecs<Wasm: WasmAccess + WasmAccessName + 'static>(ptr: *const Ciovec, len: usize) -> Result<Vec<u8>, wasip1::Errno> {
    let mut bytes = Vec::new();
    for iov in Wasm::as_array(ptr, len) {
        let start = bytes.len();
        let end = start.checked_add(iov.buf_len).ok_or(wasip1::ERRNO_FBIG)?;
        if end > u32::MAX as usize { return Err(wasip1::ERRNO_FBIG); }
        bytes.try_reserve(iov.buf_len).map_err(|_|wasip1::ERRNO_NOMEM)?;
        bytes.resize(end, 0);
        Wasm::memcpy_to(&mut bytes[start..end], iov.buf);
    }
    Ok(bytes)
}
#[cfg(feature = "mutable-file-clock")]
fn mutable_file_now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default().as_nanos().min(u64::MAX as u128) as u64
}

#[cfg(not(any(feature = "rustc-worker-entry-reset", feature = "native-guest-exit")))]
static THREAD_POOL: VirtualThreadPool<ThreadAccessor> = unsafe { VirtualThreadPool::new_const(8) };
#[cfg(any(feature = "rustc-worker-entry-reset", feature = "native-guest-exit"))]
static THREAD_POOL: reused_guest_thread::CleanGuestPool<ThreadAccessor> =
    reused_guest_thread::CleanGuestPool(unsafe { VirtualThreadPool::new_const(8) });
#[cfg(any(feature = "rustc-worker-entry-reset", feature = "native-guest-exit"))]
impl reused_guest_thread::ResetGuestEntry for ThreadAccessor {
    fn reset_entry_flag(&self) {
        #[cfg(not(feature = "native-guest-exit"))]
        if matches!(self, Self::rustc_opt) {
            process::WrapUnreachableRustcOpt::set_flag(0);
        }
    }
}

plug_thread!(
    { &THREAD_POOL },
    self,
    cargo_opt,
    rustc_opt,
    vfs_shell,
    lsp_opt,
    llvm_opt
);

plug_clock!(StandardClock, vfs_shell, lsp_opt, cargo_opt);
plug_clock!(StandardClock, rustc_opt);
plug_clock!(StandardClock, llvm_opt);

#[unsafe(no_mangle)]
pub extern "C" fn __wasip1_vfs_cargo_opt_sock_accept(
    _fd: i32,
    _fdflags: i32,
    _socket_fd_ptr: i32,
) -> i32 {
    52
}

#[unsafe(no_mangle)]
pub extern "C" fn __wasip1_vfs_cargo_opt_sock_shutdown(_fd: i32, _how: i32) -> i32 {
    52
}

#[unsafe(no_mangle)]
pub extern "C" fn wasi_ext_fetch(
    method_ptr: i32,
    method_len: i32,
    url_ptr: i32,
    url_len: i32,
    headers_ptr: i32,
    headers_len: i32,
    body_ptr: i32,
    body_len: i32,
    out_status: i32,
    out_resp_ptr: i32,
    out_resp_len: i32,
) -> i32 {
    use crate::vfs::host::bridge::Http;

    const MAX_CHUNK_SIZE: usize = 16 * 1024;

    if method_len < 0
        || url_len < 0
        || headers_len < 0
        || body_len < 0
        || (method_len > 0 && method_ptr == 0)
        || (url_len > 0 && url_ptr == 0)
        || (headers_len > 0 && headers_ptr == 0)
        || (body_len > 0 && body_ptr == 0)
        || out_status == 0
        || out_resp_ptr == 0
        || out_resp_len == 0
    {
        return 1;
    }

    let copy_request = |ptr: i32, len: i32| {
        if len == 0 {
            Box::<[u8]>::default()
        } else {
            cargo_opt::get_array(ptr as *const u8, len as usize)
        }
    };
    let method = copy_request(method_ptr, method_len);
    let url = copy_request(url_ptr, url_len);
    let headers = copy_request(headers_ptr, headers_len);
    let body = copy_request(body_ptr, body_len);

    let mut request_id = 0u32;
    let mut status = 0u32;
    let mut response_headers_len = 0u32;
    let mut response_body_len = 0u32;
    let mut response_error_len = 0u32;
    let start_result = Http::request_start(
        method.as_ptr() as i32,
        method.len() as i32,
        url.as_ptr() as i32,
        url.len() as i32,
        headers.as_ptr() as i32,
        headers.len() as i32,
        body.as_ptr() as i32,
        body.len() as i32,
        (&mut request_id as *mut u32) as i32,
        (&mut status as *mut u32) as i32,
        (&mut response_headers_len as *mut u32) as i32,
        (&mut response_body_len as *mut u32) as i32,
        (&mut response_error_len as *mut u32) as i32,
    );

    struct ResponseGuard {
        request_id: u32,
        active: bool,
    }

    impl ResponseGuard {
        fn finish(mut self) -> i32 {
            self.active = false;
            Http::response_end(self.request_id)
        }
    }

    impl Drop for ResponseGuard {
        fn drop(&mut self) {
            if self.active {
                let _ = Http::response_end(self.request_id);
            }
        }
    }

    if start_result != 0 {
        return 1;
    }
    let response_guard = ResponseGuard {
        request_id,
        active: true,
    };

    let allocate_buffer = |length: u32| -> Option<Vec<u8>> {
        let length = usize::try_from(length).ok()?;
        let mut buffer = Vec::new();
        buffer.try_reserve_exact(length).ok()?;
        buffer.resize(length, 0);
        Some(buffer)
    };
    let Some(mut response_headers) = allocate_buffer(response_headers_len) else {
        return 1;
    };
    let Some(mut response_body) = allocate_buffer(response_body_len) else {
        return 1;
    };
    let Some(mut response_error) = allocate_buffer(response_error_len) else {
        return 1;
    };

    let mut offset = 0usize;
    while offset < response_headers.len() {
        let chunk_len = MAX_CHUNK_SIZE.min(response_headers.len() - offset);
        let result = Http::response_read_headers(
            request_id,
            response_headers[offset..].as_mut_ptr() as i32,
            chunk_len as i32,
        );
        if result != 0 {
            return 1;
        }
        offset += chunk_len;
    }

    offset = 0;
    while offset < response_body.len() {
        let chunk_len = MAX_CHUNK_SIZE.min(response_body.len() - offset);
        let result = Http::response_read_body(
            request_id,
            response_body[offset..].as_mut_ptr() as i32,
            chunk_len as i32,
        );
        if result != 0 {
            return 1;
        }
        offset += chunk_len;
    }

    offset = 0;
    while offset < response_error.len() {
        let chunk_len = MAX_CHUNK_SIZE.min(response_error.len() - offset);
        let result = Http::response_read_error(
            request_id,
            response_error[offset..].as_mut_ptr() as i32,
            chunk_len as i32,
        );
        if result != 0 {
            return 1;
        }
        offset += chunk_len;
    }

    if response_guard.finish() != 0 || !response_error.is_empty() || status > u16::MAX as u32 {
        return 1;
    }

    let Some(response) = format_http_response(status, &response_headers, &response_body) else {
        return 1;
    };

    let Ok(response_len) = u32::try_from(response.len()) else {
        return 1;
    };
    let cargo_response_ptr = unsafe { wasi_ext_allocate(response.len()) };
    if cargo_response_ptr.is_null() {
        return 1;
    }
    cargo_opt::memcpy(cargo_response_ptr, &response);
    cargo_opt::memcpy(out_status as *mut u8, &(status as u16).to_ne_bytes());
    cargo_opt::memcpy(
        out_resp_ptr as *mut u8,
        &(cargo_response_ptr as u32).to_ne_bytes(),
    );
    cargo_opt::memcpy(out_resp_len as *mut u8, &response_len.to_ne_bytes());
    0
}

fn format_http_response(status: u32, headers: &[u8], body: &[u8]) -> Option<Vec<u8>> {
    let status_line = status.to_string();
    let separator_len = if !headers.is_empty() && !headers.ends_with(b"\n") {
        3
    } else {
        2
    };
    let response_capacity = status_line
        .len()
        .checked_add(headers.len())?
        .checked_add(body.len())?
        .checked_add(separator_len)?;
    let mut response = Vec::new();
    response.try_reserve_exact(response_capacity).ok()?;
    response.extend_from_slice(status_line.as_bytes());
    response.push(b'\n');
    response.extend_from_slice(headers);
    if !headers.is_empty() && !headers.ends_with(b"\n") {
        response.push(b'\n');
    }
    response.push(b'\n');
    response.extend_from_slice(body);
    Some(response)
}

#[unsafe(no_mangle)]
pub extern "C" fn wasi_ext_git_clone(
    _url_ptr: i32,
    _url_len: i32,
    _dest_ptr: i32,
    _dest_len: i32,
) -> i32 {
    1
}

#[unsafe(no_mangle)]
pub extern "C" fn wasi_ext_git_fetch(_path_ptr: i32, _path_len: i32) -> i32 {
    1
}

fn normalize_root_path_hint(path: &str) -> Option<Vec<String>> {
    let mut components = Vec::new();
    for component in Path::new(path).components() {
        match component {
            Component::RootDir | Component::CurDir => {}
            Component::Normal(component) => components.push(component.to_str()?.to_string()),
            Component::ParentDir => {
                components.pop()?;
            }
            Component::Prefix(_) => return None,
        }
    }
    (!components.is_empty()).then_some(components)
}

fn rustc_root_path_hints(argv: &[String]) -> Vec<Vec<String>> {
    let mut hints = Vec::new();
    let mut next_is_emit_value = false;
    for argument in argv {
        let bytes = argument.as_bytes();
        let comma_delimited = next_is_emit_value || argument.starts_with("--emit=");
        next_is_emit_value = argument == "--emit";
        let mut offset = 0;
        while let Some(relative_start) = bytes[offset..].iter().position(|byte| *byte == b'/') {
            let start = offset + relative_start;
            if start != 0 && !matches!(bytes[start - 1], b'=' | b'@') {
                offset = start + 1;
                continue;
            }
            let end = if comma_delimited {
                bytes[start..]
                    .iter()
                    .position(|byte| *byte == b',')
                    .map_or(bytes.len(), |end| start + end)
            } else {
                bytes.len()
            };
            if let Some(hint) = normalize_root_path_hint(&argument[start..end])
                && !hints.contains(&hint)
            {
                hints.push(hint);
            }
            if end == bytes.len() {
                break;
            }
            offset = end + 1;
        }
    }
    hints
}

fn cargo_root_path_hints(argv: &[String], cwd: &str, env: &[String]) -> Vec<Vec<String>> {
    let mut hints = rustc_root_path_hints(argv);
    if let Some(cwd_hint) = normalize_root_path_hint(cwd)
        && !hints.contains(&cwd_hint)
    {
        hints.push(cwd_hint);
    }

    // WASI strips the preopen prefix from absolute cache paths. Only pin Cargo's
    // cache entries: a relative .cargo/config.toml still belongs to the project.
    let get = |prefix: &str| {
        env.iter()
            .find_map(|entry| entry.strip_prefix(prefix))
            .filter(|value| !value.is_empty())
    };
    let home = get("CARGO_HOME=")
        .map(std::path::PathBuf::from)
        .or_else(|| get("HOME=").map(|home| Path::new(home).join(".cargo")));
    if let Some(home) = home.filter(|path| path.is_absolute()) {
        for name in [
            ".package-cache",
            ".package-cache-mutate",
            ".global-cache",
            ".global-cache-journal",
            ".global-cache-shm",
            ".global-cache-wal",
            "registry",
            "git",
        ] {
            if let Some(hint) = home.join(name).to_str().and_then(normalize_root_path_hint) {
                hints.push(hint);
            }
        }
    }
    hints
}

#[unsafe(no_mangle)]
pub extern "C" fn wasi_ext_spawn(
    program_ptr: i32,
    program_len: i32,
    spawn_mode: i32,
    args_ptr: i32,
    args_len: i32,
    env_ptr: i32,
    env_len: i32,
    cwd_ptr: i32,
    cwd_len: i32,
    stdin_ptr: i32,
    stdin_len: i32,
    out_exit_code: i32,
    out_stdout_ptr: i32,
    out_stdout_len: i32,
    out_stderr_ptr: i32,
    out_stderr_len: i32,
) -> i32 {
    if RUSTC_ACTIVE.with(|active| active.get()) {
        return 1;
    }

    let program = cargo_opt::get_array(program_ptr as *const u8, program_len as usize);
    let program = String::from_utf8_lossy(&program).into_owned();
    let args = cargo_opt::get_array(args_ptr as *const u8, args_len as usize);
    let env = cargo_opt::get_array(env_ptr as *const u8, env_len as usize);
    let cwd = cargo_opt::get_array(cwd_ptr as *const u8, cwd_len as usize);
    let stdin = cargo_opt::get_array(stdin_ptr as *const u8, stdin_len as usize).to_vec();
    crate::debug_trace(&format!(
        "wasi-ext-spawn:enter program={program} args_len={args_len} env_len={env_len} cwd_len={cwd_len}"
    ));

    let mut argv = vec![program.clone()];
    argv.extend(
        args.split(|byte| *byte == 0)
            .filter(|arg| !arg.is_empty())
            .map(|arg| String::from_utf8_lossy(arg).into_owned()),
    );

    let program_name = Path::new(&program)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(&program);
    crate::debug_trace(&format!("wasi-ext-spawn:program-name {program_name}"));
    if program_name != "rustc" {
        if spawn_mode == WASI_SPAWN_REPLACE
            && Path::new(&program).extension() == Some(OsStr::new("wasm"))
        {
            let (stderr, status) = run_wasi_child(&program, &args, &env, &cwd);
            write_cargo_owned_spawn_result(
                Vec::new(),
                stderr,
                status,
                out_exit_code,
                out_stdout_ptr,
                out_stdout_len,
                out_stderr_ptr,
                out_stderr_len,
            );
            crate::debug_trace(&format!("wasi-ext-spawn:return status={status}"));
            return 0;
        }
        let message = format!("unsupported child process: {program}");
        crate::debug_trace(&format!("wasi-ext-spawn:unsupported {program}"));
        write_cargo_owned_spawn_result(
            Vec::new(),
            message.into_bytes(),
            127,
            out_exit_code,
            out_stdout_ptr,
            out_stdout_len,
            out_stderr_ptr,
            out_stderr_len,
        );
        return 0;
    }

    #[cfg(feature = "native-guest-exit")]
    if let Some(version) = bundled_version(&argv) {
        write_cargo_owned_spawn_result(
            version.to_vec(), Vec::new(), 0, out_exit_code, out_stdout_ptr,
            out_stdout_len, out_stderr_ptr, out_stderr_len,
        );
        return 0;
    }
    let _rustc_guard = RUSTC_RUN_LOCK.lock();
    let admission = match process::admit_rustc() {
        Ok(admission) => admission,
        Err(error) => {
            write_cargo_owned_spawn_result(
                Vec::new(), b"embedded rustc unavailable".to_vec(), error.shell_status(),
                out_exit_code, out_stdout_ptr, out_stdout_len, out_stderr_ptr, out_stderr_len,
            );
            return 0;
        }
    };

    let mut is_wasm32_target = true;
    let mut expect_target = false;
    for arg in &argv {
        if expect_target {
            is_wasm32_target = arg.contains("wasm32");
            expect_target = false;
        } else if arg == "--target" {
            expect_target = true;
        } else if arg.starts_with("--target=") {
            is_wasm32_target = arg.contains("wasm32");
        }
    }

    argv.push("--sysroot".to_string());
    argv.push("/sysroot".to_string());
    if is_wasm32_target {
        argv.push("-Clinker-flavor=wasm-ld".to_string());
        argv.push("-Clinker=wasm-ld".to_string());
    }
    let root_path_hints = rustc_root_path_hints(&argv);

    if !cwd.is_empty() {
        debug_trace(&format!(
            "wasi-ext-spawn:virtual-cwd {}",
            String::from_utf8_lossy(&cwd)
        ));
    }

    let cwd_guard = match VIRTUAL_FILE_SYSTEM.enter_target_cwd::<rustc_opt>(&cwd, root_path_hints) {
        Ok(guard) => guard,
        Err(error) => {
            let stderr = bounded_rustc_cwd_error(&cwd, &error);
            write_cargo_owned_spawn_result(
                Vec::new(),
                stderr,
                RUSTC_CWD_ERROR_STATUS,
                out_exit_code,
                out_stdout_ptr,
                out_stdout_len,
                out_stderr_ptr,
                out_stderr_len,
            );
            return 0;
        }
    };

    let rustc_env = env
        .split(|byte| *byte == 0)
        .filter(|entry| !entry.is_empty())
        .map(|entry| String::from_utf8_lossy(entry).into_owned())
        .collect();
    let (mut child_output, status) =
        run_rustc_invocation(rustc_env, argv, cwd.to_vec(), stdin, || run_rustc(admission));
    let status = rustc_spawn_status(status, &child_output.stderr);
    prepare_rustc_output(&mut child_output, status);

    drop(cwd_guard);

    write_cargo_owned_spawn_result(
        child_output.stdout,
        child_output.stderr,
        status,
        out_exit_code,
        out_stdout_ptr,
        out_stdout_len,
        out_stderr_ptr,
        out_stderr_len,
    );
    crate::debug_trace(&format!("wasi-ext-spawn:return status={status}"));
    0
}

const WASI_SPAWN_REPLACE: i32 = 1;
const MAX_CHILD_MODULE_BYTES: usize = 16 * 1024 * 1024;
const MAX_CHILD_MODULE_CHUNK_BYTES: usize = 256 * 1024;
const MAX_CHILD_ERROR_BYTES: usize = 64 * 1024;
const RUSTC_CWD_ERROR_STATUS: i32 = 1;
const RUSTC_PANIC_STATUS: i32 = guest_outcome::GuestOutcome::Panicked.shell_status();
const CHILD_STATE_UPLOADING: u32 = 1;
const CHILD_STATE_RUNNING: u32 = 2;
const CHILD_STATE_COMPLETED: u32 = 3;

fn bounded_rustc_cwd_error(cwd: &[u8], error: &str) -> Vec<u8> {
    let mut stderr = format!(
        "failed to set virtual cwd `{}`: {error}",
        String::from_utf8_lossy(cwd),
    )
    .into_bytes();
    stderr.truncate(MAX_CHILD_ERROR_BYTES);
    stderr
}

fn bounded_rustc_panic_error(message: &str) -> Vec<u8> {
    let mut stderr = format!("embedded rustc panicked: {message}").into_bytes();
    stderr.truncate(MAX_CHILD_ERROR_BYTES);
    stderr
}

fn checked_child_module_size(size: u64) -> Result<usize, String> {
    let size = usize::try_from(size).map_err(|_| "child module exceeds 16 MiB".to_string())?;
    if size > MAX_CHILD_MODULE_BYTES {
        return Err("child module exceeds 16 MiB".to_string());
    }
    Ok(size)
}

fn decode_cargo_spawn_list(bytes: &[u8]) -> Result<Vec<String>, String> {
    if bytes.is_empty() {
        return Ok(Vec::new());
    }
    let Some(bytes) = bytes.strip_suffix(&[0]) else {
        return Err("Cargo child list is missing its terminator".to_string());
    };
    let mut values = Vec::new();
    for bytes in bytes.split(|byte| *byte == 0) {
        if bytes.is_empty() {
            return Err("Cargo child list contains an empty string".to_string());
        }
        values.push(
            std::str::from_utf8(bytes)
                .map_err(|_| "Cargo child list is not valid UTF-8".to_string())?
                .to_string(),
        );
    }
    Ok(values)
}

fn encode_child_list(values: &[String]) -> Result<Vec<u8>, String> {
    if values.iter().any(String::is_empty) {
        return Err("Cargo child list contains an empty string".to_string());
    }
    Ok(values.join("\0").into_bytes())
}

fn resolve_child_program(program: &str, cwd: &[u8]) -> Result<PathBuf, String> {
    if program.is_empty() {
        return Err("child program is empty".to_string());
    }
    let cwd = std::str::from_utf8(cwd).map_err(|_| "child cwd is not valid UTF-8".to_string())?;
    let program = Path::new(program);
    let source = if program.is_absolute() {
        program.to_path_buf()
    } else {
        Path::new(cwd).join(program)
    };
    let mut resolved = PathBuf::new();
    for component in source.components() {
        match component {
            Component::Normal(component) => resolved.push(component),
            Component::ParentDir => {
                resolved.pop();
            }
            Component::CurDir | Component::RootDir => {}
            Component::Prefix(_) => {
                return Err("child program has an unsupported path prefix".to_string());
            }
        }
    }
    if resolved.as_os_str().is_empty() {
        return Err("child program resolves to the filesystem root".to_string());
    }
    Ok(resolved)
}

fn read_vfs_file(path: &Path) -> Result<Vec<u8>, String> {
    let mut inode = initialized_lfs_root();
    for component in path.components() {
        let Component::Normal(component) = component else {
            continue;
        };
        let name = component
            .to_str()
            .ok_or_else(|| "child program path is not valid UTF-8".to_string())?;
        inode = VIRTUAL_FILE_SYSTEM
            .lfs
            .read_dir(inode)
            .map_err(|_| {
                format!(
                    "failed to read child program directory `{}`",
                    path.display()
                )
            })?
            .into_iter()
            .find_map(|(entry_name, inode)| (entry_name == name).then_some(inode))
            .ok_or_else(|| format!("child program not found: {}", path.display()))?;
    }
    let stat =
        <LFS as Wasip1LFSBase>::fd_filestat_get_raw::<__self>(&VIRTUAL_FILE_SYSTEM.lfs, &inode)
            .map_err(|_| format!("failed to stat child program: {}", path.display()))?;
    let file_size = checked_child_module_size(stat.size)?;
    let mut bytes = vec![0; file_size];
    let bytes_read = <LFS as Wasip1LFSBase>::fd_pread_raw::<__self>(
        &VIRTUAL_FILE_SYSTEM.lfs,
        &inode,
        bytes.as_mut_ptr(),
        bytes.len(),
        0,
    )
    .map_err(|_| format!("failed to read child program: {}", path.display()))?;
    bytes.truncate(bytes_read);
    let final_stat =
        <LFS as Wasip1LFSBase>::fd_filestat_get_raw::<__self>(&VIRTUAL_FILE_SYSTEM.lfs, &inode)
            .map_err(|_| format!("failed to stat child program: {}", path.display()))?;
    if final_stat.size != stat.size || bytes.len() != file_size {
        return Err("child program changed while it was being read".to_string());
    }
    Ok(bytes)
}

fn bounded_child_error(message: impl AsRef<[u8]>) -> Vec<u8> {
    let mut message = message.as_ref().to_vec();
    message.truncate(MAX_CHILD_ERROR_BYTES);
    message
}

fn bounded_child_result(result: Result<(Vec<u8>, i32), String>) -> (Vec<u8>, i32) {
    match result {
        Ok(result) => result,
        Err(error) => (bounded_child_error(error), 126),
    }
}

struct RequestGuard<End>
where
    End: FnMut(u32) -> i32,
{
    request_id: u32,
    end: End,
    end_on_drop: bool,
}

impl<End> RequestGuard<End>
where
    End: FnMut(u32) -> i32,
{
    fn new(request_id: u32, end: End) -> Self {
        Self {
            request_id,
            end,
            end_on_drop: true,
        }
    }

    fn retain_on_drop(&mut self) {
        self.end_on_drop = false;
    }

    fn finish(mut self) -> Result<(), String> {
        self.end_on_drop = false;
        if (self.end)(self.request_id) != 0 {
            return Err("failed to end child process request".to_string());
        }
        Ok(())
    }
}

impl<End> Drop for RequestGuard<End>
where
    End: FnMut(u32) -> i32,
{
    fn drop(&mut self) {
        if self.end_on_drop {
            self.end_on_drop = false;
            let _ = (self.end)(self.request_id);
        }
    }
}

fn append_child_conflicts(stderr: &mut Vec<u8>, conflicts: &[PathBuf]) {
    if conflicts.is_empty() {
        return;
    }

    let mut diagnostic = b"warning: child filesystem synchronization conflicts; concurrent VFS edits were preserved:\n".to_vec();
    for path in conflicts {
        let line = format!("  {}\n", path.display());
        if diagnostic.len().saturating_add(line.len()) > MAX_CHILD_ERROR_BYTES {
            let omitted = b"  ... additional conflicts omitted\n";
            if diagnostic.len().saturating_add(omitted.len()) <= MAX_CHILD_ERROR_BYTES {
                diagnostic.extend_from_slice(omitted);
            }
            break;
        }
        diagnostic.extend_from_slice(line.as_bytes());
    }
    diagnostic.truncate(MAX_CHILD_ERROR_BYTES);

    if !stderr.is_empty() && !stderr.ends_with(b"\n") {
        diagnostic.insert(0, b'\n');
        diagnostic.truncate(MAX_CHILD_ERROR_BYTES);
    }
    let child_limit = MAX_CHILD_ERROR_BYTES - diagnostic.len();
    stderr.truncate(child_limit);
    stderr.extend_from_slice(&diagnostic);
}

fn finish_child_request<End, Sync>(
    request: RequestGuard<End>,
    mut stderr: Vec<u8>,
    status: i32,
    sync: Sync,
) -> Result<(Vec<u8>, i32), String>
where
    End: FnMut(u32) -> i32,
    Sync: FnOnce() -> Result<Vec<PathBuf>, String>,
{
    let conflicts = sync()?;
    if !conflicts.is_empty() {
        crate::debug_trace(&format!("child-process:filesystem-conflicts {conflicts:?}"));
        append_child_conflicts(&mut stderr, &conflicts);
    }
    request.finish()?;
    stderr.truncate(MAX_CHILD_ERROR_BYTES);
    Ok((stderr, status))
}

fn child_outcome(status: u32, reason: u32) -> Result<guest_outcome::GuestOutcome, String> {
    use guest_outcome::GuestOutcome::*;
    match reason {
        0 => Ok(Returned(status as i32)),
        1 => Ok(Exited(status)),
        2 => Ok(Cancelled),
        3 => Ok(TimedOut),
        4 => Ok(RuntimeFailure),
        _ => Err("invalid child termination reason".into()),
    }
}

fn may_import_child(state:u32, reason:u32, commit:u32) -> bool {
    state == CHILD_STATE_COMPLETED && reason <= 1 && commit == 1
}

fn run_wasi_child(program: &str, args: &[u8], env: &[u8], cwd: &[u8]) -> (Vec<u8>, i32) {
    use crate::vfs::host::bridge::ChildProcess;

    let result = (|| -> Result<(Vec<u8>, i32), String> {
        let executable = resolve_child_program(program, cwd)?;
        let module = read_vfs_file(&executable)?;
        if module.len() > MAX_CHILD_MODULE_BYTES {
            return Err("child module exceeds 16 MiB".to_string());
        }

        let mut argv = vec![program.to_string()];
        argv.extend(decode_cargo_spawn_list(args)?);
        let env = decode_cargo_spawn_list(env)?;
        let argv_bytes = encode_child_list(&argv)?;
        let env_bytes = encode_child_list(&env)?;
        let cargo_target_dir = env
            .iter()
            .find_map(|entry| entry.strip_prefix("CARGO_TARGET_DIR="));
        let cargo_cwd =
            std::str::from_utf8(cwd).map_err(|_| "child cwd is not valid UTF-8".to_string())?;
        let exclusions = filesystem_sync::runtime_exclusions_from_child(
            cargo_target_dir.map(Path::new),
            Path::new(cargo_cwd),
            &executable,
        );
        let root = initialized_lfs_root();
        let baseline = filesystem_sync::sync_vfs_to_host(
            &VIRTUAL_FILE_SYSTEM.lfs,
            root,
            Path::new("/"),
            filesystem_sync::DEFAULT_SYNC_LIMITS,
            &exclusions,
        )
        .map_err(|error| format!("failed to prepare child filesystem: {error}"))?;

        let (session_id, run_id, context_id) = match HOST_CARGO_OUTPUT.lock().as_ref() {
            Some(CargoOutputSink::Streaming { session_id, run_id, context_id, .. }) => {
                (*session_id, *run_id, *context_id)
            }
            _ => (0, 0, 0), // Headless compiler requests are not foreground shell commands.
        };
        let mut request_id = 0u32;
        if ChildProcess::request_start(
            argv_bytes.as_ptr() as i32,
            argv_bytes.len() as i32,
            env_bytes.as_ptr() as i32,
            env_bytes.len() as i32,
            module.len() as i32,
            (&mut request_id as *mut u32) as i32,
            session_id,
            run_id,
        ) != 0
        {
            return Err("failed to start child process request".to_string());
        }

        let mut request = RequestGuard::new(request_id, ChildProcess::request_end);

        for chunk in module.chunks(MAX_CHILD_MODULE_CHUNK_BYTES) {
            match ChildProcess::request_write(request_id, chunk.as_ptr() as i32, chunk.len() as i32) {
                0 => (),
                2 => break, // already terminal; collect the result without starting a Worker
                _ => return Err("failed to upload child module".to_string()),
            }
        }

        let mut status = 0u32;
        let mut error_len = 0u32;
        let mut reason = 0u32;
        let mut commit = 0u32;
        if ChildProcess::request_run(
            request_id,
            (&mut status as *mut u32) as i32,
            (&mut error_len as *mut u32) as i32,
            (&mut reason as *mut u32) as i32,
            (&mut commit as *mut u32) as i32,
        ) != 0
        {
            return Err("failed to run child process".to_string());
        }

        let outcome = child_outcome(status,reason)?;
        let status = outcome.shell_status();
        let graceful = may_import_child(CHILD_STATE_COMPLETED, reason, commit);
        if graceful {
            request.retain_on_drop();
        }

        let error_len = usize::try_from(error_len)
            .map_err(|_| "child process error length is invalid".to_string())?;
        let mut child_error = if error_len > MAX_CHILD_ERROR_BYTES {
            bounded_child_error("child process error exceeds 64 KiB")
        } else {
            let mut error = vec![0; error_len];
            for chunk in error.chunks_mut(MAX_CHILD_ERROR_BYTES) {
                if ChildProcess::request_read_error(
                    request_id,
                    chunk.as_mut_ptr() as i32,
                    chunk.len() as i32,
                ) != 0
                {
                    return Err("failed to read child process error".to_string());
                }
            }
            error
        };

        if graceful {
            return finish_child_request(request, child_error, status, || {
                filesystem_sync::sync_host_to_vfs(
                    &VIRTUAL_FILE_SYSTEM.lfs,
                    root,
                    Path::new("/"),
                    &baseline,
                    filesystem_sync::DEFAULT_SYNC_LIMITS,
                )
                .map_err(|error| format!("failed to import child filesystem: {error}"))
            });
        }
        request.finish()?;
        // Keep Cargo's numeric status unchanged. Only forward the confirmed
        // reason, never infer a cancellation from exit(130) or a late keypress.
        if run_id != 0 && outcome == guest_outcome::GuestOutcome::Cancelled {
            unsafe { shell::vfs_shell_child_interrupted(context_id, session_id, run_id) };
        }
        child_error.truncate(MAX_CHILD_ERROR_BYTES);
        Ok((child_error, status))
    })();

    bounded_child_result(result)
}

fn recover_child_process_with<Recover, Import, End>(
    recover: Recover,
    import: Import,
    end: End,
) -> Result<(), String>
where
    Recover: FnOnce() -> Result<Option<(u32, u32)>, String>,
    Import: FnOnce() -> Result<(), String>,
    End: FnOnce(u32) -> Result<(), String>,
{
    let Some((request_id, state)) = recover()? else {
        return Ok(());
    };

    if should_import_recovered_child(state) {
        import()?;
    } else {
        crate::debug_trace(&format!("child-process:recovery-invalid-state {state}"));
    }
    end(request_id)
}

fn recover_child_process() -> Result<(), String> {
    use crate::vfs::host::bridge::ChildProcess;

    recover_child_process_with(
        || {
            let mut request_id = 0u32;
            let mut state = 0u32;
            let mut status = 0u32;
            let mut error_len = 0u32;
            let mut reason = 0u32;
            let mut commit = 0u32;
            if ChildProcess::request_recover(
                (&mut request_id as *mut u32) as i32,
                (&mut state as *mut u32) as i32,
                (&mut status as *mut u32) as i32,
                (&mut error_len as *mut u32) as i32,
                (&mut reason as *mut u32) as i32,
                (&mut commit as *mut u32) as i32,
            ) != 0
            {
                return Err("failed to recover child process request".to_string());
            }
            let import = may_import_child(state,reason,commit);
            Ok((request_id != 0).then_some((request_id, if import {state} else {0})))
        },
        || {
            let root = initialized_lfs_root();
            filesystem_sync::import_host_authoritative(
                &VIRTUAL_FILE_SYSTEM.lfs,
                root,
                Path::new("/"),
                filesystem_sync::DEFAULT_SYNC_LIMITS,
            )
            .map(|_| ())
            .map_err(|error| format!("failed to import recovered child filesystem: {error}"))
        },
        |request_id| {
            if ChildProcess::request_end(request_id) != 0 {
                return Err(format!(
                    "failed to end recovered child process request {request_id}"
                ));
            }
            Ok(())
        },
    )
}

fn should_import_recovered_child(state: u32) -> bool {
    matches!(
        state,
        CHILD_STATE_UPLOADING | CHILD_STATE_RUNNING | CHILD_STATE_COMPLETED
    )
}

#[cfg(target_os = "wasi")]
#[link(wasm_import_module = "wasip1_vfs_cargo_opt")]
unsafe extern "C" {
    fn wasi_ext_allocate(size: usize) -> *mut u8;
}

#[cfg(not(target_os = "wasi"))]
unsafe fn wasi_ext_allocate(size: usize) -> *mut u8 {
    allocate_cargo_owned(size)
}

#[cfg(not(target_os = "wasi"))]
fn allocate_cargo_owned(size: usize) -> *mut u8 {
    Box::into_raw(vec![0; size].into_boxed_slice()) as *mut u8
}

#[allow(clippy::too_many_arguments)]
fn write_cargo_owned_spawn_result(
    stdout: Vec<u8>,
    stderr: Vec<u8>,
    status: i32,
    out_exit_code: i32,
    out_stdout_ptr: i32,
    out_stdout_len: i32,
    out_stderr_ptr: i32,
    out_stderr_len: i32,
) {
    fn copy_to_cargo(data: &[u8]) -> (i32, i32) {
        let ptr = unsafe { wasi_ext_allocate(data.len()) };
        cargo_opt::memcpy(ptr, data);
        (ptr as i32, data.len() as i32)
    }

    let (stdout_ptr, stdout_len) = copy_to_cargo(&stdout);
    let (stderr_ptr, stderr_len) = copy_to_cargo(&stderr);
    cargo_opt::memcpy(out_exit_code as *mut u8, &status.to_ne_bytes());
    cargo_opt::memcpy(out_stdout_ptr as *mut u8, &stdout_ptr.to_ne_bytes());
    cargo_opt::memcpy(out_stdout_len as *mut u8, &stdout_len.to_ne_bytes());
    cargo_opt::memcpy(out_stderr_ptr as *mut u8, &stderr_ptr.to_ne_bytes());
    cargo_opt::memcpy(out_stderr_len as *mut u8, &stderr_len.to_ne_bytes());
}

const MAX_RUST_SRC_ARCHIVE_BYTES: usize = 64 * 1024 * 1024;

#[derive(Debug)]
struct RustSrcArchiveDownload {
    expected_len: usize,
    bytes: Vec<u8>,
    error: Option<String>,
}

static RUST_SRC_ARCHIVE_DOWNLOAD: std::sync::LazyLock<
    parking_lot::Mutex<Option<RustSrcArchiveDownload>>,
> = std::sync::LazyLock::new(|| parking_lot::Mutex::new(None));

fn rust_src_archive_download_abort() {
    RUST_SRC_ARCHIVE_DOWNLOAD.lock().take();
}

fn rust_src_archive_download_begin(archive_len: i32) -> Result<(), String> {
    let expected_len = usize::try_from(archive_len)
        .map_err(|_| format!("invalid rust-src archive length: {archive_len}"))?;
    if expected_len == 0 || expected_len > MAX_RUST_SRC_ARCHIVE_BYTES {
        return Err(format!(
            "rust-src archive length {expected_len} is outside 1..={MAX_RUST_SRC_ARCHIVE_BYTES}"
        ));
    }
    let mut bytes = Vec::new();
    bytes
        .try_reserve_exact(expected_len)
        .map_err(|error| format!("failed to reserve rust-src archive buffer: {error}"))?;
    *RUST_SRC_ARCHIVE_DOWNLOAD.lock() = Some(RustSrcArchiveDownload {
        expected_len,
        bytes,
        error: None,
    });
    Ok(())
}

fn rust_src_archive_download_append(chunk: &[u8]) {
    let mut slot = RUST_SRC_ARCHIVE_DOWNLOAD.lock();
    let Some(download) = slot.as_mut() else {
        return;
    };
    if download.error.is_some() {
        return;
    }
    let Some(next_len) = download.bytes.len().checked_add(chunk.len()) else {
        download.error = Some("rust-src archive length overflow".to_string());
        return;
    };
    if next_len > download.expected_len {
        download.error = Some(format!(
            "rust-src archive exceeded reported length {}",
            download.expected_len
        ));
        return;
    }
    download.bytes.extend_from_slice(chunk);
}

fn rust_src_archive_download_take() -> Result<Vec<u8>, String> {
    let download = RUST_SRC_ARCHIVE_DOWNLOAD
        .lock()
        .take()
        .ok_or_else(|| "rust-src archive download was not started".to_string())?;
    if let Some(error) = download.error {
        return Err(error);
    }
    if download.bytes.len() != download.expected_len {
        return Err(format!(
            "rust-src archive length mismatch: expected {}, received {}",
            download.expected_len,
            download.bytes.len()
        ));
    }
    Ok(download.bytes)
}

#[cfg(test)]
mod rust_src_archive_download_tests {
    use super::*;

    static TEST_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

    fn test_guard() -> std::sync::MutexGuard<'static, ()> {
        let guard = TEST_LOCK.lock().unwrap();
        rust_src_archive_download_abort();
        guard
    }

    #[test]
    fn accumulator_accepts_exact_sequential_chunks() {
        let _guard = test_guard();
        rust_src_archive_download_begin(4).unwrap();
        rust_src_archive_download_append(b"ab");
        rust_src_archive_download_append(b"cd");
        assert_eq!(rust_src_archive_download_take().unwrap(), b"abcd");
    }

    #[test]
    fn accumulator_rejects_short_and_overrun_downloads() {
        let _guard = test_guard();
        rust_src_archive_download_begin(4).unwrap();
        rust_src_archive_download_append(b"ab");
        let short = rust_src_archive_download_take().unwrap_err();
        assert!(short.contains("expected 4, received 2"), "{short}");

        rust_src_archive_download_begin(3).unwrap();
        rust_src_archive_download_append(b"abcd");
        let overrun = rust_src_archive_download_take().unwrap_err();
        assert!(overrun.contains("exceeded reported length 3"), "{overrun}");
    }

    #[test]
    fn accumulator_abort_clears_state_and_bounds_length() {
        let _guard = test_guard();
        assert!(rust_src_archive_download_begin(0).is_err());
        assert!(rust_src_archive_download_begin(-1).is_err());
        assert!(rust_src_archive_download_begin((MAX_RUST_SRC_ARCHIVE_BYTES + 1) as i32).is_err());

        rust_src_archive_download_begin(2).unwrap();
        rust_src_archive_download_append(b"ab");
        rust_src_archive_download_abort();
        assert!(rust_src_archive_download_take().is_err());
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_start_fetch(vfs_shell_triple_ptr: i32, triple_len: i32) {
    rust_src_archive_download_abort();
    let triple_data = vfs_shell::get_array(vfs_shell_triple_ptr as *const u8, triple_len as usize);
    crate::vfs::host::bridge::Downloader::sysroot_start_fetch(
        triple_data.as_ptr() as i32,
        triple_len,
    );
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_get_archive_meta(vfs_shell_data_len_ptr: i32) -> i32 {
    let mut data_len = 0i32;
    let has_archive = crate::vfs::host::bridge::Downloader::sysroot_get_archive_meta(
        &mut data_len as *mut _ as i32,
    );
    vfs_shell::memcpy(vfs_shell_data_len_ptr as *mut u8, &data_len.to_ne_bytes());

    has_archive
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_read_archive_chunk(vfs_shell_data_ptr: i32, chunk_len: i32) {
    let mut local_buf = vec![0u8; chunk_len as usize];
    crate::vfs::host::bridge::Downloader::sysroot_read_archive_chunk(
        local_buf.as_mut_ptr() as i32,
        chunk_len,
    );
    rust_src_archive_download_append(&local_buf);
    vfs_shell::memcpy(vfs_shell_data_ptr as *mut u8, local_buf.as_slice());
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_rust_src_mount_begin(archive_len: i32) -> i32 {
    match rust_src_archive_download_begin(archive_len) {
        Ok(()) => 0,
        Err(error) => {
            eprintln!("failed to begin rust-src SquashFS mount: {error}");
            -1
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_rust_src_mount_abort() {
    rust_src_archive_download_abort();
}

#[unsafe(no_mangle)]
pub extern "C" fn sysroot_rust_src_mount_finish(
    vfs_shell_file_count_ptr: i32,
    vfs_shell_total_bytes_ptr: i32,
) -> i32 {
    let bytes = match rust_src_archive_download_take() {
        Ok(bytes) => bytes,
        Err(error) => {
            eprintln!("failed to finish rust-src archive download: {error}");
            return -1;
        }
    };
    let (file_count, _directory_count, total_bytes) =
        match VIRTUAL_FILE_SYSTEM.mount_rust_src(bytes) {
            Ok(summary) => summary,
            Err(error) => {
                eprintln!("failed to mount rust-src SquashFS: {error}");
                return -2;
            }
        };
    let file_count = match u32::try_from(file_count) {
        Ok(file_count) => file_count,
        Err(_) => {
            eprintln!("rust-src file count exceeds u32::MAX");
            return -3;
        }
    };
    vfs_shell::memcpy(
        vfs_shell_file_count_ptr as *mut u8,
        &file_count.to_ne_bytes(),
    );
    vfs_shell::memcpy(
        vfs_shell_total_bytes_ptr as *mut u8,
        &total_bytes.to_ne_bytes(),
    );
    0
}

#[unsafe(no_mangle)]
pub extern "C" fn terminal_write(session_id: u32, vfs_shell_data_ptr: i32, data_len: i32) {
    let data = vfs_shell::get_array(vfs_shell_data_ptr as *const u8, data_len as usize);
    crate::vfs::host::bridge::Terminal::terminal_write(session_id, data.as_ptr() as i32, data_len);
}

#[cfg(target_os = "wasi")]
const WASM_PAGE_BYTES: usize = 64 * 1024;
const LSP_RESULT_ALIGNMENT: usize = 8;

#[derive(Clone, Copy, Debug)]
struct LspResultRegion {
    ptr: usize,
    capacity: usize,
}

#[derive(Clone, Copy, Debug)]
struct LspResultAllocation {
    requested: usize,
    capacity: usize,
}

#[derive(Default)]
struct LspResultAllocator {
    free_regions: Vec<LspResultRegion>,
    allocations: HashMap<usize, LspResultAllocation>,
}

impl LspResultAllocator {
    fn allocate(
        &mut self,
        requested: usize,
        mut grow: impl FnMut(usize) -> Result<LspResultRegion, String>,
    ) -> Result<usize, String> {
        let capacity = requested
            .checked_add(LSP_RESULT_ALIGNMENT - 1)
            .map(|value| value & !(LSP_RESULT_ALIGNMENT - 1))
            .ok_or_else(|| "LSP result allocation size overflowed".to_string())?;

        let index = match self
            .free_regions
            .iter()
            .position(|region| region.capacity >= capacity)
        {
            Some(index) => index,
            None => {
                let region = grow(capacity)?;
                if region.capacity < capacity {
                    return Err("LSP result memory reservation was too small".to_string());
                }
                self.free_regions.push(region);
                self.free_regions.len() - 1
            }
        };

        let region = self.free_regions[index];
        let ptr = region.ptr;
        if region.capacity == capacity {
            self.free_regions.swap_remove(index);
        } else {
            self.free_regions[index].ptr += capacity;
            self.free_regions[index].capacity -= capacity;
        }
        self.allocations.insert(
            ptr,
            LspResultAllocation {
                requested,
                capacity,
            },
        );
        Ok(ptr)
    }

    fn free(&mut self, ptr: usize, requested: usize) -> bool {
        let Some(allocation) = self.allocations.remove(&ptr) else {
            return false;
        };
        if allocation.requested != requested {
            self.allocations.insert(ptr, allocation);
            return false;
        }

        self.free_regions.push(LspResultRegion {
            ptr,
            capacity: allocation.capacity,
        });
        self.free_regions.sort_unstable_by_key(|region| region.ptr);
        let mut merged: Vec<LspResultRegion> = Vec::with_capacity(self.free_regions.len());
        for region in self.free_regions.drain(..) {
            if let Some(previous) = merged.last_mut()
                && previous.ptr.checked_add(previous.capacity) == Some(region.ptr)
            {
                previous.capacity += region.capacity;
                continue;
            }
            merged.push(region);
        }
        self.free_regions = merged;
        true
    }
}

fn write_lsp_result_bytes(
    allocator: &mut LspResultAllocator,
    bytes: &[u8],
    grow: impl FnMut(usize) -> Result<LspResultRegion, String>,
    copy: impl FnOnce(usize, &[u8]),
) -> Result<(usize, usize), String> {
    if bytes.is_empty() {
        return Ok((0, 0));
    }
    let ptr = allocator.allocate(bytes.len(), grow)?;
    copy(ptr, bytes);
    Ok((ptr, bytes.len()))
}

static LSP_RESULT_ALLOCATOR: std::sync::LazyLock<parking_lot::Mutex<LspResultAllocator>> =
    std::sync::LazyLock::new(|| parking_lot::Mutex::new(LspResultAllocator::default()));

fn claim_lsp_result_pages(
    pages: i32,
    mut logical_size: impl FnMut() -> i32,
    mut reserve: impl FnMut(i32) -> i32,
    mut compare_exchange: impl FnMut(i32, i32) -> i32,
) -> Result<i32, String> {
    if pages <= 0 {
        return Err("LSP result memory growth must be positive".to_string());
    }

    let mut current = logical_size();
    current
        .checked_add(pages)
        .ok_or_else(|| "LSP result memory size overflowed".to_string())?;
    // Reserve once before CAS so every published logical range is already backed.
    if reserve(pages) < 0 {
        return Err("failed to reserve LSP result memory".to_string());
    }

    loop {
        let next = current
            .checked_add(pages)
            .ok_or_else(|| "LSP result memory size overflowed".to_string())?;
        let observed = compare_exchange(current, next);
        if observed != current {
            current = observed;
            continue;
        }
        return Ok(current);
    }
}

#[cfg(target_os = "wasi")]
fn reserve_lsp_result_region(minimum: usize) -> Result<LspResultRegion, String> {
    let pages = minimum
        .div_ceil(WASM_PAGE_BYTES)
        .try_into()
        .map_err(|_| "LSP result allocation exceeds wasm32 memory".to_string())?;
    let current = claim_lsp_result_pages(
        pages,
        memory_size::<lsp_opt>,
        memory_reserve::<lsp_opt>,
        |current, next| __wasip1_vfs_lsp_opt_own_memory_size_compare_exchange(current, next),
    )?;
    let ptr = usize::try_from(current)
        .ok()
        .and_then(|page| page.checked_mul(WASM_PAGE_BYTES))
        .ok_or_else(|| "LSP result pointer overflowed".to_string())?;
    let capacity = usize::try_from(pages)
        .ok()
        .and_then(|page| page.checked_mul(WASM_PAGE_BYTES))
        .ok_or_else(|| "LSP result capacity overflowed".to_string())?;
    Ok(LspResultRegion { ptr, capacity })
}

#[cfg(not(target_os = "wasi"))]
fn reserve_lsp_result_region(_minimum: usize) -> Result<LspResultRegion, String> {
    Err("LSP result memory is only available on WASI".to_string())
}

fn encode_lsp_result_abi(ptr: usize, len: usize) -> Result<(i32, i32), String> {
    let ptr =
        u32::try_from(ptr).map_err(|_| "LSP result pointer exceeds wasm32 memory".to_string())?;
    let len = i32::try_from(len).map_err(|_| "LSP result length exceeds i32".to_string())?;
    Ok((ptr as i32, len))
}

fn decode_lsp_result_pointer(ptr: i32) -> usize {
    (ptr as u32) as usize
}

fn allocate_lsp_result(bytes: &[u8]) -> Result<(i32, i32), String> {
    let mut allocator = LSP_RESULT_ALLOCATOR.lock();
    let (ptr, len) = write_lsp_result_bytes(
        &mut allocator,
        bytes,
        reserve_lsp_result_region,
        |ptr, bytes| lsp_opt::memcpy(ptr as *mut u8, bytes),
    )?;
    match encode_lsp_result_abi(ptr, len) {
        Ok(result) => Ok(result),
        Err(error) => {
            allocator.free(ptr, len);
            Err(error)
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum LspHostProgram {
    Cargo,
    Rustc,
}

fn lsp_host_program(args: &[String]) -> Option<LspHostProgram> {
    let program = args.first()?;
    match Path::new(program).file_name().and_then(OsStr::to_str) {
        Some("cargo") => Some(LspHostProgram::Cargo),
        Some("rustc") => Some(LspHostProgram::Rustc),
        _ => None,
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum HostCargoTracePhase {
    Request,
    Response(i32),
    Reject(i32),
}

fn format_host_cargo_trace(id: usize, phase: HostCargoTracePhase) -> String {
    match phase {
        HostCargoTracePhase::Request => format!("host-cargo:request id={id}"),
        HostCargoTracePhase::Response(status) => {
            format!("host-cargo:response id={id} status={status}")
        }
        HostCargoTracePhase::Reject(status) => {
            format!("host-cargo:reject id={id} status={status}")
        }
    }
}

fn format_host_cargo_map(id: usize, ra_trace_id: Option<u32>) -> Option<String> {
    ra_trace_id.map(|ra_trace_id| format!("host-cargo:map id={id} ra_id={ra_trace_id}"))
}

fn request_ra_trace_id(request: &serde_json::Value) -> Option<u32> {
    request
        .get("trace_id")
        .and_then(serde_json::Value::as_u64)
        .and_then(|value| u32::try_from(value).ok())
}

fn trace_host_cargo(id: Option<usize>, phase: HostCargoTracePhase) {
    if let Some(id) = id {
        debug_trace(&format_host_cargo_trace(id, phase));
    }
}

fn trace_host_run_cargo(id: Option<usize>, phase: &str) {
    if let Some(id) = id {
        debug_trace(&format!("host-run-cargo:{phase} id={id}"));
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn host_run_cargo(
    req_ptr: i32,
    req_len: i32,
    out_stdout_ptr: i32,
    out_stdout_len: i32,
    out_stderr_ptr: i32,
    out_stderr_len: i32,
    out_status: i32,
) -> i32 {
    let debug_invocation_id = next_debug_invocation_id();
    trace_host_cargo(debug_invocation_id, HostCargoTracePhase::Request);
    let req_data = lsp_opt::get_array(req_ptr as *const u8, req_len as usize);
    let request: serde_json::Value = match serde_json::from_slice(&req_data) {
        Ok(request) => request,
        Err(error) => {
            let stderr = format!("invalid cargo request: {error}");
            return write_cargo_result(
                debug_invocation_id,
                Vec::new(),
                stderr.into_bytes(),
                1,
                out_stdout_ptr,
                out_stdout_len,
                out_stderr_ptr,
                out_stderr_len,
                out_status,
            );
        }
    };
    let ra_trace_id = request_ra_trace_id(&request);
    if let Some(debug_invocation_id) = debug_invocation_id
        && let Some(mapping) = format_host_cargo_map(debug_invocation_id, ra_trace_id)
    {
        debug_trace(&mapping);
    }

    let Some(args) = request.get("args").and_then(serde_json::Value::as_array) else {
        return write_cargo_result(
            debug_invocation_id,
            Vec::new(),
            b"cargo request is missing args".to_vec(),
            1,
            out_stdout_ptr,
            out_stdout_len,
            out_stderr_ptr,
            out_stderr_len,
            out_status,
        );
    };
    let args = args
        .iter()
        .filter_map(serde_json::Value::as_str)
        .map(str::to_owned)
        .collect::<Vec<_>>();
    let Some(program) = lsp_host_program(&args) else {
        return write_cargo_result(
            debug_invocation_id,
            Vec::new(),
            format!(
                "unsupported LSP host program: {}",
                args.first().map(String::as_str).unwrap_or("missing")
            )
            .into_bytes(),
            127,
            out_stdout_ptr,
            out_stdout_len,
            out_stderr_ptr,
            out_stderr_len,
            out_status,
        );
    };
    #[cfg(feature = "native-guest-exit")]
    if matches!(program, LspHostProgram::Rustc) && let Some(version) = bundled_version(&args) {
        return write_cargo_result(
            debug_invocation_id, version.to_vec(), Vec::new(), 0,
            out_stdout_ptr, out_stdout_len, out_stderr_ptr, out_stderr_len, out_status,
        );
    }
    let _run_guard = CARGO_RUN_LOCK.lock();
    let _rustc_guard = matches!(program, LspHostProgram::Rustc).then(|| RUSTC_RUN_LOCK.lock());
    let admitted = match program {
        LspHostProgram::Cargo => process::admit_cargo(),
        LspHostProgram::Rustc => process::admit_rustc(),
    };
    let admission = match admitted {
        Ok(admission) => admission,
        Err(error) => return write_cargo_result(
            debug_invocation_id, Vec::new(), b"embedded tool unavailable".to_vec(),
            error.shell_status(), out_stdout_ptr, out_stdout_len, out_stderr_ptr, out_stderr_len, out_status,
        ),
    };
    let old_env = {
        let mut env = VIRTUAL_SHELL_ENV.lock();
        let old = env.env.clone();
        if let Some(envs) = request.get("envs").and_then(serde_json::Value::as_object) {
            for (key, value) in envs {
                let Some(value) = value.as_str() else {
                    continue;
                };
                env.env
                    .retain(|entry| !entry.starts_with(&format!("{key}=")));
                env.env.push(format!("{key}={value}"));
            }
        }
        old
    };
    let (output, status) = match program {
        LspHostProgram::Cargo => {
            let cwd = request
                .get("cwd")
                .and_then(serde_json::Value::as_str)
                .unwrap_or_default();
            let hints = cargo_root_path_hints(&args, cwd, &VIRTUAL_SHELL_ENV.lock().env);
            let cwd_guard = match VIRTUAL_FILE_SYSTEM
                .enter_target_cwd::<cargo_opt>(cwd.as_bytes(), hints)
            {
                Ok(guard) => guard,
                Err(error) => {
                    VIRTUAL_SHELL_ENV.lock().env = old_env;
                    return write_cargo_result(
                        debug_invocation_id,
                        Vec::new(),
                        format!("failed to set virtual cwd `{cwd}`: {error}").into_bytes(),
                        1,
                        out_stdout_ptr,
                        out_stdout_len,
                        out_stderr_ptr,
                        out_stderr_len,
                        out_status,
                    );
                }
            };

            command::set_cargo_opt_args(&args);
            trace_host_run_cargo(debug_invocation_id, "cargo:run_cargo");
            let (output, status) = run_cargo_capture_output(admission);
            trace_host_run_cargo(debug_invocation_id, "cargo:run_cargo completed");
            drop(cwd_guard);
            (output, status)
        }
        LspHostProgram::Rustc => {
            trace_host_run_cargo(debug_invocation_id, "rustc:acquired RUSTC_RUN_LOCK");
            let mut args = args;
            if !args
                .iter()
                .skip(1)
                .any(|arg| arg == "--sysroot" || arg.starts_with("--sysroot="))
            {
                args.push("--sysroot".to_string());
                args.push("/sysroot".to_string());
            }
            let env = VIRTUAL_SHELL_ENV.lock().env.clone();
            let cwd = request
                .get("cwd")
                .and_then(serde_json::Value::as_str)
                .unwrap_or_default()
                .as_bytes()
                .to_vec();
            run_rustc_invocation(env, args, cwd, Vec::new(), || run_rustc(admission))
        }
    };
    VIRTUAL_SHELL_ENV.lock().env = old_env;

    write_cargo_result(
        debug_invocation_id,
        output.stdout,
        output.stderr,
        status,
        out_stdout_ptr,
        out_stdout_len,
        out_stderr_ptr,
        out_stderr_len,
        out_status,
    )
}

#[unsafe(no_mangle)]
pub extern "C" fn host_free_memory(ptr: i32, len: i32) {
    if ptr == 0 || len <= 0 {
        return;
    }
    LSP_RESULT_ALLOCATOR
        .lock()
        .free(decode_lsp_result_pointer(ptr), len as usize);
}

#[allow(clippy::too_many_arguments)]
fn write_cargo_result(
    debug_invocation_id: Option<usize>,
    stdout: Vec<u8>,
    stderr: Vec<u8>,
    status: i32,
    out_stdout_ptr: i32,
    out_stdout_len: i32,
    out_stderr_ptr: i32,
    out_stderr_len: i32,
    out_status: i32,
) -> i32 {
    crate::debug_trace(&format!(
        "write_cargo_result: stdout={} bytes, stderr={} bytes, status={}",
        stdout.len(),
        stderr.len(),
        status
    ));
    let (stdout_ptr, stdout_len) = match allocate_lsp_result(&stdout) {
        Ok(result) => result,
        Err(_) => {
            trace_host_cargo(debug_invocation_id, HostCargoTracePhase::Reject(1));
            crate::debug_trace("write_cargo_result: allocate stdout failed");
            return 1;
        }
    };
    let (stderr_ptr, stderr_len) = match allocate_lsp_result(&stderr) {
        Ok(result) => result,
        Err(_) => {
            LSP_RESULT_ALLOCATOR
                .lock()
                .free(decode_lsp_result_pointer(stdout_ptr), stdout_len as usize);
            trace_host_cargo(debug_invocation_id, HostCargoTracePhase::Reject(1));
            return 1;
        }
    };
    lsp_opt::memcpy(out_stdout_ptr as *mut u8, &stdout_ptr.to_ne_bytes());
    lsp_opt::memcpy(out_stdout_len as *mut u8, &stdout_len.to_ne_bytes());
    lsp_opt::memcpy(out_stderr_ptr as *mut u8, &stderr_ptr.to_ne_bytes());
    lsp_opt::memcpy(out_stderr_len as *mut u8, &stderr_len.to_ne_bytes());
    lsp_opt::memcpy(out_status as *mut u8, &status.to_ne_bytes());
    trace_host_cargo(debug_invocation_id, HostCargoTracePhase::Response(status));
    0
}

#[cfg(test)]
mod cwd_aware_fs_tests {
    use super::*;
    use std::sync::{Arc, Barrier, LazyLock, mpsc};
    use std::time::{Duration, Instant};
    use wasi_virt_layer::memory::{WasmAccessName, WasmAccessRaw};

    macro_rules! direct_memory_wasm {
        ($name:ident, $display_name:literal) => {
            #[derive(Debug)]
            struct $name;

            impl WasmAccessName for $name {
                const NAME: &'static str = $display_name;
            }

            impl WasmAccessRaw for $name {
                fn memcpy_raw(offset: *mut u8, src: *const u8, len: usize) {
                    unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
                }

                fn memcpy_to_raw(offset: *mut u8, src: *const u8, len: usize) {
                    unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
                }

                fn _main_raw() -> wasip1::Errno {
                    wasip1::ERRNO_SUCCESS
                }
                fn _reset_raw() {}
                fn _start_raw() {}

                fn memory_director_raw(ptr: isize) -> isize {
                    ptr
                }
            }
        };
    }

    direct_memory_wasm!(MappedWasm, "same-name");
    direct_memory_wasm!(SameNameWasm, "same-name");
    direct_memory_wasm!(UnmappedWasm, "unmapped");

    static APPEND_IOV_GATE: LazyLock<parking_lot::Mutex<Option<Arc<AppendIovGate>>>> =
        LazyLock::new(|| parking_lot::Mutex::new(None));

    #[derive(Debug)]
    struct AppendIovGate {
        state: parking_lot::Mutex<(usize, bool)>,
        ready: parking_lot::Condvar,
    }

    impl AppendIovGate {
        fn new() -> Self {
            Self {
                state: parking_lot::Mutex::new((0, false)),
                ready: parking_lot::Condvar::new(),
            }
        }

        fn wait(&self) {
            let mut state = self.state.lock();
            if state.1 {
                return;
            }
            state.0 += 1;
            if state.0 == 2 {
                state.1 = true;
                self.ready.notify_all();
                return;
            }

            let deadline = Instant::now() + Duration::from_millis(50);
            while !state.1 {
                let Some(remaining) = deadline.checked_duration_since(Instant::now()) else {
                    state.1 = true;
                    self.ready.notify_all();
                    break;
                };
                self.ready.wait_for(&mut state, remaining);
            }
        }
    }

    #[derive(Debug)]
    struct AppendRaceWasm;

    impl WasmAccessName for AppendRaceWasm {
        const NAME: &'static str = "append-race";
    }

    impl WasmAccessRaw for AppendRaceWasm {
        fn memcpy_raw(offset: *mut u8, src: *const u8, len: usize) {
            unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
        }

        fn memcpy_to_raw(offset: *mut u8, src: *const u8, len: usize) {
            if len == std::mem::size_of::<Ciovec>() {
                let gate = APPEND_IOV_GATE.lock().clone();
                if let Some(gate) = gate {
                    gate.wait();
                }
            }
            unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
        }

        fn _main_raw() -> wasip1::Errno {
            wasip1::ERRNO_SUCCESS
        }
        fn _reset_raw() {}
        fn _start_raw() {}

        fn memory_director_raw(ptr: isize) -> isize {
            ptr
        }
    }

    type TestLfs = StandardDynamicLFS<ShellVirtualStdIO>;
    type TestFs = CwdAwareFileSystem<StandardDynamicFileSystem<TestLfs>>;
    const RUST_SRC_FIXTURE: &[u8] = include_bytes!("../testdata/rust-src-zstd256k.sqfs");
    const CORE_SOURCE: &[u8] = b"pub const CORE_SENTINEL: &str = \"core-from-squashfs\";\n";
    const CORE_SOURCE_PATH: &[u8] = b"/sysroot/lib/rustlib/src/rust/library/core/src/lib.rs";

    struct Fixture {
        fs: TestFs,
        root_fd: Fd,
        explicit_fd: Fd,
    }

    fn fixture() -> Fixture {
        let lfs = TestLfs::new();
        let root = lfs.add_preopen(".");
        lfs.add_file(root, "shared.txt", b"root".to_vec()).unwrap();
        let cwd = lfs.add_dir(root, "cwd").unwrap();
        lfs.add_file(cwd, "shared.txt", b"cwd-value".to_vec())
            .unwrap();
        let nested_cwd = lfs.add_dir(cwd, "cwd").unwrap();
        lfs.add_file(nested_cwd, "shared.txt", b"nested-cwd".to_vec())
            .unwrap();
        let root_sysroot = lfs.add_dir(root, "sysroot").unwrap();
        lfs.add_file(root_sysroot, "shared.txt", b"root-sysroot".to_vec())
            .unwrap();
        let cwd_sysroot = lfs.add_dir(cwd, "sysroot").unwrap();
        lfs.add_file(cwd_sysroot, "shared.txt", b"cwd-sysroot".to_vec())
            .unwrap();
        lfs.add_dir(cwd, "source").unwrap();
        lfs.add_dir(cwd, "destination").unwrap();
        let explicit = lfs.add_dir(root, "explicit").unwrap();
        lfs.add_file(explicit, "shared.txt", b"explicit-value".to_vec())
            .unwrap();
        lfs.add_file(root, "plain-file", Vec::new()).unwrap();
        lfs.add_symlink(root, "symlink-to-cwd", "cwd").unwrap();

        let inner = StandardDynamicFileSystem::new(lfs);
        let root_fd = inner.add_fd(root, !0, !0);
        let explicit_fd = inner.add_fd(explicit, !0, !0);
        Fixture {
            fs: CwdAwareFileSystem::new(inner, root, root_fd),
            root_fd,
            explicit_fd,
        }
    }

    fn rust_src_fixture() -> Fixture {
        let fixture = fixture();
        let counts = fixture
            .fs
            .mount_rust_src(RUST_SRC_FIXTURE.to_vec())
            .unwrap();
        assert_eq!(counts.0, 5);
        assert!(counts.1 >= 10);
        fixture
    }

    fn stat_size<Wasm: WasmAccess + WasmAccessName + 'static>(
        fs: &TestFs,
        fd: Fd,
        path: &[u8],
    ) -> u64 {
        let mut stat: wasip1::Filestat = unsafe { std::mem::zeroed() };
        assert_eq!(
            fs.path_filestat_get_raw::<Wasm>(
                fd,
                wasip1::LOOKUPFLAGS_SYMLINK_FOLLOW,
                path.as_ptr(),
                path.len(),
                &mut stat,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        stat.size
    }

    fn rust_src_rpc_request(operation: u32, path: &str, offset: u64, capacity: usize) -> Vec<u8> {
        let mut request = vec![0u8; RUST_SRC_FS_RPC_HEADER_LEN + path.len() + capacity];
        request[0..4].copy_from_slice(&operation.to_le_bytes());
        request[4..8].copy_from_slice(&(path.len() as u32).to_le_bytes());
        request[8..16].copy_from_slice(&offset.to_le_bytes());
        request[16..20].copy_from_slice(&(capacity as u32).to_le_bytes());
        request[RUST_SRC_FS_RPC_HEADER_LEN..RUST_SRC_FS_RPC_HEADER_LEN + path.len()]
            .copy_from_slice(path.as_bytes());
        request
    }

    fn rpc_u32(request: &[u8], offset: usize) -> u32 {
        u32::from_le_bytes(request[offset..offset + 4].try_into().unwrap())
    }

    fn rpc_u64(request: &[u8], offset: usize) -> u64 {
        u64::from_le_bytes(request[offset..offset + 8].try_into().unwrap())
    }

    #[test]
    fn rust_src_rpc_reports_not_mounted_before_bootstrap() {
        let fixture = fixture();
        let mut request = rust_src_rpc_request(RUST_SRC_FS_RPC_STAT, "core/src/lib.rs", 0, 0);
        fixture.fs.handle_rust_src_fs_rpc(&mut request);
        assert_eq!(rpc_u32(&request, 20), RUST_SRC_FS_RPC_NOT_MOUNTED);
    }

    #[test]
    fn rust_src_rpc_stat_read_and_readdir_use_squashfs_backing() {
        let fixture = rust_src_fixture();

        let mut stat = rust_src_rpc_request(RUST_SRC_FS_RPC_STAT, "core/src/lib.rs", 0, 0);
        fixture.fs.handle_rust_src_fs_rpc(&mut stat);
        assert_eq!(rpc_u32(&stat, 20), RUST_SRC_FS_RPC_OK);
        assert_eq!(rpc_u32(&stat, 24), RUST_SRC_FS_RPC_KIND_FILE);
        assert_eq!(rpc_u64(&stat, 32), CORE_SOURCE.len() as u64);

        let mut read = rust_src_rpc_request(RUST_SRC_FS_RPC_READ, "core/src/lib.rs", 4, 9);
        fixture.fs.handle_rust_src_fs_rpc(&mut read);
        assert_eq!(rpc_u32(&read, 20), RUST_SRC_FS_RPC_OK);
        assert_eq!(rpc_u32(&read, 28), 9);
        let output = RUST_SRC_FS_RPC_HEADER_LEN + "core/src/lib.rs".len();
        assert_eq!(&read[output..output + 9], b"const COR");

        let mut probe = rust_src_rpc_request(RUST_SRC_FS_RPC_READDIR, "", 0, 0);
        fixture.fs.handle_rust_src_fs_rpc(&mut probe);
        assert_eq!(rpc_u32(&probe, 20), RUST_SRC_FS_RPC_BUFFER_TOO_SMALL);
        let required = rpc_u32(&probe, 28) as usize;
        assert!(required > 0);
        let mut readdir = rust_src_rpc_request(RUST_SRC_FS_RPC_READDIR, "", 0, required);
        fixture.fs.handle_rust_src_fs_rpc(&mut readdir);
        assert_eq!(rpc_u32(&readdir, 20), RUST_SRC_FS_RPC_OK);
        assert_eq!(rpc_u32(&readdir, 28) as usize, required);
        let output = RUST_SRC_FS_RPC_HEADER_LEN;
        let entries: Vec<String> =
            serde_json::from_slice(&readdir[output..output + required]).unwrap();
        assert!(entries.iter().any(|entry| entry == "core"));
        assert!(entries.iter().any(|entry| entry == "portable-simd"));
    }

    #[test]
    fn rust_src_mount_is_idempotent_after_first_valid_mount() {
        let fixture = rust_src_fixture();
        let first = fixture
            .fs
            .rust_src
            .read()
            .as_ref()
            .map(|mount| {
                (
                    mount.file_count(),
                    mount.directory_count(),
                    mount.total_bytes(),
                )
            })
            .unwrap();
        assert_eq!(
            fixture
                .fs
                .mount_rust_src(RUST_SRC_FIXTURE.to_vec())
                .unwrap(),
            first,
        );
    }

    #[test]
    fn rust_src_wasi_stat_read_pread_and_seek_stay_lazy() {
        let fixture = rust_src_fixture();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, CORE_SOURCE_PATH),
            CORE_SOURCE.len() as u64,
        );

        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                CORE_SOURCE_PATH.as_ptr(),
                CORE_SOURCE_PATH.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        assert!(fixture.fs.lfs.read_file(inode).unwrap().is_empty());

        let mut stat: wasip1::Filestat = unsafe { std::mem::zeroed() };
        assert_eq!(
            fixture.fs.fd_filestat_get_raw::<MappedWasm>(fd, &mut stat),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(stat.size, CORE_SOURCE.len() as u64);
        assert!(fixture.fs.lfs.read_file(inode).unwrap().is_empty());

        let mut partial = [0u8; 9];
        let partial_iov = Ciovec {
            buf: partial.as_mut_ptr(),
            buf_len: partial.len(),
        };
        let mut nread = 0;
        assert_eq!(
            fixture
                .fs
                .fd_pread_raw::<MappedWasm>(fd, &partial_iov, 1, 4, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nread, partial.len());
        assert_eq!(&partial, b"const COR");

        let mut offset = 0;
        assert_eq!(
            fixture
                .fs
                .fd_seek_raw::<MappedWasm>(fd, 0, wasip1::WHENCE_END, &mut offset,),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(offset, CORE_SOURCE.len() as i64);
        assert_eq!(
            fixture
                .fs
                .fd_seek_raw::<MappedWasm>(fd, 0, wasip1::WHENCE_SET, &mut offset,),
            wasip1::ERRNO_SUCCESS,
        );

        let mut whole = vec![0u8; CORE_SOURCE.len()];
        let whole_iov = Ciovec {
            buf: whole.as_mut_ptr(),
            buf_len: whole.len(),
        };
        assert_eq!(
            fixture
                .fs
                .fd_read_raw::<MappedWasm>(fd, &whole_iov, 1, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nread, CORE_SOURCE.len());
        assert_eq!(whole, CORE_SOURCE);
        assert!(fixture.fs.lfs.read_file(inode).unwrap().is_empty());
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );
    }

    #[test]
    fn rust_src_wasi_rejects_fd_and_path_mutations_with_rofs() {
        let fixture = rust_src_fixture();
        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                CORE_SOURCE_PATH.as_ptr(),
                CORE_SOURCE_PATH.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        let data = b"x";
        let iov = Ciovec {
            buf: data.as_ptr() as *mut u8,
            buf_len: data.len(),
        };
        let mut nwritten = 0;
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &iov, 1, &mut nwritten),
            wasip1::ERRNO_ROFS,
        );
        assert_eq!(
            fixture
                .fs
                .fd_pwrite_raw::<MappedWasm>(fd, &iov, 1, 0, &mut nwritten),
            wasip1::ERRNO_ROFS,
        );
        assert_eq!(
            fixture.fs.fd_allocate_raw::<MappedWasm>(fd, 0, 1),
            wasip1::ERRNO_ROFS,
        );
        assert_eq!(
            fixture.fs.fd_filestat_set_size_raw::<MappedWasm>(fd, 0),
            wasip1::ERRNO_ROFS,
        );
        assert_eq!(
            fixture
                .fs
                .fd_filestat_set_times_raw::<MappedWasm>(fd, 0, 0, 0),
            wasip1::ERRNO_ROFS,
        );

        let mut ignored_fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                CORE_SOURCE_PATH.as_ptr(),
                CORE_SOURCE_PATH.len(),
                wasip1::OFLAGS_TRUNC,
                !0,
                !0,
                0,
                &mut ignored_fd,
            ),
            wasip1::ERRNO_ROFS,
        );
        let new_file = b"/sysroot/lib/rustlib/src/rust/library/core/src/new.rs";
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                new_file.as_ptr(),
                new_file.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut ignored_fd,
            ),
            wasip1::ERRNO_ROFS,
        );
        let new_dir = b"/sysroot/lib/rustlib/src/rust/library/core/src/new-dir";
        assert_eq!(
            fixture.fs.path_create_directory_raw::<MappedWasm>(
                fixture.root_fd,
                new_dir.as_ptr(),
                new_dir.len(),
            ),
            wasip1::ERRNO_ROFS,
        );
        assert_eq!(
            fixture.fs.path_unlink_file_raw::<MappedWasm>(
                fixture.root_fd,
                CORE_SOURCE_PATH.as_ptr(),
                CORE_SOURCE_PATH.len(),
            ),
            wasip1::ERRNO_ROFS,
        );
        let outside = b"/shared.txt";
        assert_eq!(
            fixture.fs.path_rename_raw::<MappedWasm>(
                fixture.root_fd,
                CORE_SOURCE_PATH.as_ptr(),
                CORE_SOURCE_PATH.len(),
                fixture.root_fd,
                outside.as_ptr(),
                outside.len(),
            ),
            wasip1::ERRNO_ROFS,
        );
        assert!(fixture.fs.lfs.read_file(inode).unwrap().is_empty());
    }

    #[cfg(feature = "mutable-file-clock")]
    #[test]
    fn path_open_empty_build_anchor_refreshes_only_on_truncate() {
        let fixture=fixture(); let path=b"invoked.timestamp"; let mut fd=0;
        assert_eq!(fixture.fs.path_open_raw::<MappedWasm>(fixture.root_fd,0,path.as_ptr(),path.len(),wasip1::OFLAGS_CREAT,!0,!0,0,&mut fd),wasip1::ERRNO_SUCCESS);
        let inode=fixture.fs.inode_for_fd(fd).unwrap();
        let first=fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time();
        assert!(first>1_000_000_000_000_000_000);
        assert_eq!(fixture.fs.fd_close_raw::<MappedWasm>(fd),wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.path_open_raw::<MappedWasm>(fixture.root_fd,0,path.as_ptr(),path.len(),wasip1::OFLAGS_CREAT,!0,!0,0,&mut fd),wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time(),first);
        assert_eq!(fixture.fs.fd_close_raw::<MappedWasm>(fd),wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.path_open_raw::<MappedWasm>(fixture.root_fd,0,path.as_ptr(),path.len(),wasip1::OFLAGS_CREAT|wasip1::OFLAGS_TRUNC,!0,!0,0,&mut fd),wasip1::ERRNO_SUCCESS);
        assert!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time()>first);
        assert!(fixture.fs.lfs.read_file(inode).unwrap().is_empty());
    }

    #[cfg(feature = "mutable-file-clock")]
    #[test]
    fn descriptor_clock_operations_preserve_cursor_and_explicit_rewind() {
        let fixture = fixture();
        let path = b"clock-descriptor";
        let mut fd = 0;
        assert_eq!(fixture.fs.path_open_raw::<MappedWasm>(fixture.root_fd, 0, path.as_ptr(), path.len(), wasip1::OFLAGS_CREAT, !0, !0, 0, &mut fd), wasip1::ERRNO_SUCCESS);
        let inode = fixture.fs.inode_for_fd(fd).unwrap();
        let iov = Ciovec { buf: b"abc".as_ptr(), buf_len: 3 };
        let mut written = 0;
        assert_eq!(fixture.fs.fd_write_raw::<MappedWasm>(fd, &iov, 1, &mut written), wasip1::ERRNO_SUCCESS);
        let first = fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time();
        assert!(first > 1_000_000_000_000_000_000);
        assert_eq!(fixture.fs.fd_pwrite_raw::<MappedWasm>(fd, &iov, 1, 1, &mut written), wasip1::ERRNO_SUCCESS);
        let mut cursor = 0;
        assert_eq!(fixture.fs.fd_tell_raw::<MappedWasm>(fd, &mut cursor), wasip1::ERRNO_SUCCESS);
        assert_eq!(cursor, 3);
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"aabc");
        assert!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time() > first);
        assert_eq!(fixture.fs.fd_filestat_set_times_raw::<MappedWasm>(fd, 0, first, wasip1::FSTFLAGS_MTIM), wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time(), first);
        assert_eq!(fixture.fs.fd_allocate_raw::<MappedWasm>(fd, 4, 4), wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap().len(), 8);
        assert_eq!(fixture.fs.fd_filestat_set_size_raw::<MappedWasm>(fd, 1), wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"a");
        assert_eq!(fixture.fs.fd_filestat_set_times_raw::<MappedWasm>(fd, 0, 0, wasip1::FSTFLAGS_MTIM_NOW | wasip1::FSTFLAGS_MTIM), wasip1::ERRNO_INVAL);
        assert_eq!(fixture.fs.fd_allocate_raw::<MappedWasm>(fd, u64::MAX, 1), wasip1::ERRNO_FBIG);
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"a");
        assert_eq!(fixture.fs.path_filestat_set_times_raw::<MappedWasm>(fixture.root_fd, 0, path.as_ptr(), path.len(), 0, first, wasip1::FSTFLAGS_MTIM), wasip1::ERRNO_SUCCESS);
        assert_eq!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time(), first);
        assert_eq!(fixture.fs.path_filestat_set_times_raw::<MappedWasm>(fixture.root_fd, 0, path.as_ptr(), path.len(), 0, 0, wasip1::FSTFLAGS_MTIM_NOW), wasip1::ERRNO_SUCCESS);
        assert!(fixture.fs.lfs.metadata(inode).unwrap().add_info.modification_time() > first);
    }

    #[test]
    fn fd_write_overwrites_at_the_current_cursor() {
        let fixture = fixture();
        let path = b"cursor-write";
        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );

        let initial = b"abcdefgh";
        let initial_iov = Ciovec {
            buf: initial.as_ptr(),
            buf_len: initial.len(),
        };
        let mut nwritten = 0;
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &initial_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nwritten, initial.len());

        let mut offset = 0;
        assert_eq!(
            fixture
                .fs
                .fd_seek_raw::<MappedWasm>(fd, 2, wasip1::WHENCE_SET, &mut offset),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(offset, 2);
        let patch_iovs = [
            Ciovec {
                buf: b"X".as_ptr(),
                buf_len: 1,
            },
            Ciovec {
                buf: b"Y".as_ptr(),
                buf_len: 1,
            },
        ];
        assert_eq!(
            fixture.fs.fd_write_raw::<MappedWasm>(
                fd,
                patch_iovs.as_ptr(),
                patch_iovs.len(),
                &mut nwritten,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nwritten, 2);
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );

        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let mut bytes = [0; 8];
        let read_iov = Ciovec {
            buf: bytes.as_mut_ptr(),
            buf_len: bytes.len(),
        };
        let mut nread = 0;
        assert_eq!(
            fixture
                .fs
                .fd_read_raw::<MappedWasm>(fd, &read_iov, 1, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nread, bytes.len());
        assert_eq!(&bytes, b"abXYefgh");
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"abXYefgh");
    }

    #[test]
    fn fd_write_zero_fills_when_cursor_is_past_eof() {
        let fixture = fixture();
        let path = b"sparse-cursor-write";
        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );

        let initial = b"ab";
        let initial_iov = Ciovec {
            buf: initial.as_ptr(),
            buf_len: initial.len(),
        };
        let mut nwritten = 0;
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &initial_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        let mut offset = 0;
        assert_eq!(
            fixture
                .fs
                .fd_seek_raw::<MappedWasm>(fd, 5, wasip1::WHENCE_SET, &mut offset),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(offset, 5);
        let patch = b"XY";
        let patch_iov = Ciovec {
            buf: patch.as_ptr(),
            buf_len: patch.len(),
        };
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &patch_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nwritten, patch.len());
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );

        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let mut bytes = [0; 7];
        let read_iov = Ciovec {
            buf: bytes.as_mut_ptr(),
            buf_len: bytes.len(),
        };
        let mut nread = 0;
        assert_eq!(
            fixture
                .fs
                .fd_read_raw::<MappedWasm>(fd, &read_iov, 1, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nread, bytes.len());
        assert_eq!(&bytes, b"ab\0\0\0XY");
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"ab\0\0\0XY");
    }

    #[test]
    fn fd_write_appends_when_descriptor_has_append_flag() {
        let fixture = fixture();
        let path = b"append-cursor-write";
        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let initial = b"abc";
        let initial_iov = Ciovec {
            buf: initial.as_ptr(),
            buf_len: initial.len(),
        };
        let mut nwritten = 0;
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &initial_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );

        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                0,
                !0,
                !0,
                wasip1::FDFLAGS_APPEND,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let mut offset = 0;
        assert_eq!(
            fixture
                .fs
                .fd_seek_raw::<MappedWasm>(fd, 0, wasip1::WHENCE_SET, &mut offset),
            wasip1::ERRNO_SUCCESS,
        );
        let patch = b"XY";
        let patch_iov = Ciovec {
            buf: patch.as_ptr(),
            buf_len: patch.len(),
        };
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &patch_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nwritten, patch.len());
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );

        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let mut bytes = [0; 5];
        let read_iov = Ciovec {
            buf: bytes.as_mut_ptr(),
            buf_len: bytes.len(),
        };
        let mut nread = 0;
        assert_eq!(
            fixture
                .fs
                .fd_read_raw::<MappedWasm>(fd, &read_iov, 1, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(&bytes, b"abcXY");
        assert_eq!(nread, bytes.len());
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), b"abcXY");
    }

    #[test]
    fn fd_write_serializes_append_across_descriptors() {
        const PREFIX: &[u8] = b"base\n";
        const FIRST_RECORD: &[u8] = b"AAAA\n";
        const SECOND_RECORD: &[u8] = b"BBBB\n";
        const WRITE_COUNT: usize = 16;

        let fixture = fixture();
        let path = b"concurrent-append-write";
        let mut fd = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let prefix_iov = Ciovec {
            buf: PREFIX.as_ptr(),
            buf_len: PREFIX.len(),
        };
        let mut nwritten = 0;
        assert_eq!(
            fixture
                .fs
                .fd_write_raw::<MappedWasm>(fd, &prefix_iov, 1, &mut nwritten),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS,
        );

        let mut first_fd = 0;
        let mut second_fd = 0;
        for fd_ret in [&mut first_fd, &mut second_fd] {
            assert_eq!(
                fixture.fs.path_open_raw::<MappedWasm>(
                    fixture.root_fd,
                    0,
                    path.as_ptr(),
                    path.len(),
                    0,
                    !0,
                    !0,
                    wasip1::FDFLAGS_APPEND,
                    fd_ret,
                ),
                wasip1::ERRNO_SUCCESS,
            );
        }

        *APPEND_IOV_GATE.lock() = Some(Arc::new(AppendIovGate::new()));
        let write_barrier = Arc::new(Barrier::new(2));
        std::thread::scope(|scope| {
            let fs = &fixture.fs;
            let first_barrier = Arc::clone(&write_barrier);
            scope.spawn(move || {
                let iov = Ciovec {
                    buf: FIRST_RECORD.as_ptr(),
                    buf_len: FIRST_RECORD.len(),
                };
                for _ in 0..WRITE_COUNT {
                    first_barrier.wait();
                    let mut nwritten = 0;
                    assert_eq!(
                        fs.fd_write_raw::<AppendRaceWasm>(first_fd, &iov, 1, &mut nwritten),
                        wasip1::ERRNO_SUCCESS,
                    );
                    assert_eq!(nwritten, FIRST_RECORD.len());
                }
            });
            let second_barrier = Arc::clone(&write_barrier);
            scope.spawn(move || {
                let iov = Ciovec {
                    buf: SECOND_RECORD.as_ptr(),
                    buf_len: SECOND_RECORD.len(),
                };
                for _ in 0..WRITE_COUNT {
                    second_barrier.wait();
                    let mut nwritten = 0;
                    assert_eq!(
                        fs.fd_write_raw::<AppendRaceWasm>(second_fd, &iov, 1, &mut nwritten),
                        wasip1::ERRNO_SUCCESS,
                    );
                    assert_eq!(nwritten, SECOND_RECORD.len());
                }
            });
        });
        *APPEND_IOV_GATE.lock() = None;

        for fd in [first_fd, second_fd] {
            assert_eq!(
                fixture.fs.fd_close_raw::<MappedWasm>(fd),
                wasip1::ERRNO_SUCCESS,
            );
        }
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                0,
                !0,
                !0,
                0,
                &mut fd,
            ),
            wasip1::ERRNO_SUCCESS,
        );

        let expected_len = PREFIX.len() + WRITE_COUNT * (FIRST_RECORD.len() + SECOND_RECORD.len());
        let mut bytes = vec![0; expected_len];
        let read_iov = Ciovec {
            buf: bytes.as_mut_ptr(),
            buf_len: bytes.len(),
        };
        let mut nread = 0;
        assert_eq!(
            fixture
                .fs
                .fd_read_raw::<MappedWasm>(fd, &read_iov, 1, &mut nread),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(nread, expected_len);
        assert_eq!(&bytes[..PREFIX.len()], PREFIX);

        let mut first_count = 0;
        let mut second_count = 0;
        for record in bytes[PREFIX.len()..].chunks_exact(FIRST_RECORD.len()) {
            if record == FIRST_RECORD {
                first_count += 1;
            } else if record == SECOND_RECORD {
                second_count += 1;
            } else {
                panic!("unexpected append record: {record:?}");
            }
        }
        assert_eq!(first_count, WRITE_COUNT);
        assert_eq!(second_count, WRITE_COUNT);
        let inode = *fixture.fs.fd_map.get(&fd).unwrap().inode_id();
        assert_eq!(fixture.fs.lfs.read_file(inode).unwrap(), bytes);
    }

    #[test]
    fn routes_only_relative_root_fd_paths_for_the_mapped_target() {
        let fixture = fixture();
        let guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            9
        );
        assert_eq!(
            stat_size::<UnmappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            4
        );
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"/shared.txt"),
            4
        );
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.explicit_fd, b"shared.txt"),
            14
        );
        drop(guard);
    }

    #[test]
    fn cargo_cache_lock_is_created_at_root_without_making_rust_src_writable() {
        let f = rust_src_fixture();
        f.fs.lfs.add_dir(f.fs.root_inode, ".cargo").unwrap();
        let cwd = "/sysroot/lib/rustlib/src/rust/library";
        let args = [
            "/cargo",
            "metadata",
            "--manifest-path",
            &format!("{cwd}/Cargo.toml"),
        ]
        .map(str::to_owned);
        let hints = cargo_root_path_hints(&args, cwd, &["HOME=/".into()]);
        let _guard =
            f.fs.enter_target_cwd::<MappedWasm>(cwd.as_bytes(), hints)
                .unwrap();
        let create = |path: &[u8]| {
            f.fs.path_open_raw::<MappedWasm>(
                f.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut 0,
            )
        };
        assert_eq!(create(b".cargo/.package-cache"), wasip1::ERRNO_SUCCESS);
        assert_eq!(
            stat_size::<UnmappedWasm>(&f.fs, f.root_fd, b".cargo/.package-cache"),
            0
        );
        assert_eq!(create(b"test.tmp"), wasip1::ERRNO_ROFS);
    }

    #[test]
    fn cargo_cache_routing_preserves_project_config_and_relative_cargo_home() {
        for (env, path, at_root) in [
            ("HOME=/", ".cargo/registry/index/config.json", true),
            ("HOME=/", ".cargo/config.toml", false),
            ("HOME=/user", "user/.cargo/git/db/foo", true),
            ("CARGO_HOME=/cache", "cache/.package-cache-mutate", true),
            ("CARGO_HOME=/cache", ".cargo/.package-cache", false),
            ("CARGO_HOME=local", "local/.package-cache", false),
            ("CARGO_HOME=local", ".cargo/.package-cache", false),
            ("CARGO_HOME=", ".cargo/.package-cache", true),
        ] {
            let f = fixture();
            let hints = cargo_root_path_hints(&[], "/cwd", &[env.into(), "HOME=/".into()]);
            let guard = f.fs.enter_target_cwd::<MappedWasm>(b"/cwd", hints).unwrap();
            let fd = f.fs.routed_fd::<MappedWasm>(
                &f.fs.target_cwds.read(),
                f.root_fd,
                path.as_ptr(),
                path.len(),
            );
            assert_eq!(fd == f.root_fd, at_root, "{env} {path}");
            drop(guard);
        }
    }

    #[test]
    fn root_path_hint_keeps_stripped_sysroot_path_at_root_with_cwd_collision() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", vec![vec!["sysroot".to_string()]])
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"sysroot/shared.txt"),
            12
        );
    }

    #[test]
    fn exact_absolute_source_hint_keeps_path_at_root() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(
                b"/cwd",
                vec![vec!["cwd".to_string(), "shared.txt".to_string()]],
            )
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"cwd/shared.txt"),
            9
        );
    }

    #[test]
    fn plain_relative_path_still_routes_to_cwd_with_root_hints() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", vec![vec!["sysroot".to_string()]])
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            9
        );
    }

    #[test]
    fn relative_path_starting_with_cwd_name_routes_without_a_hint() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"cwd/shared.txt"),
            10
        );
    }

    #[test]
    fn target_identity_does_not_depend_on_display_name() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            9
        );
        assert_eq!(
            stat_size::<SameNameWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            4
        );
    }

    #[test]
    fn link_and_rename_route_both_directory_path_pairs() {
        let fixture = fixture();
        let _guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        let source = b"shared.txt";
        let link = b"linked.txt";
        assert_eq!(
            fixture.fs.path_link_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                source.as_ptr(),
                source.len(),
                fixture.explicit_fd,
                link.as_ptr(),
                link.len(),
            ),
            wasip1::ERRNO_SUCCESS,
        );
        let renamed = b"source/renamed.txt";
        assert_eq!(
            fixture.fs.path_rename_raw::<MappedWasm>(
                fixture.explicit_fd,
                link.as_ptr(),
                link.len(),
                fixture.root_fd,
                renamed.as_ptr(),
                renamed.len(),
            ),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, renamed),
            9
        );
    }

    #[test]
    fn rejects_invalid_cwd_without_allocating_an_fd() {
        for cwd in [
            b"/missing".as_slice(),
            b"/plain-file",
            b"/../escape",
            b"/symlink-to-cwd",
            &[0xff],
        ] {
            let fixture = fixture();
            let next_fd = fixture.fs.next_fd.load(Ordering::SeqCst);
            let fd_count = fixture.fs.fd_map.len();
            assert!(
                fixture
                    .fs
                    .enter_target_cwd::<MappedWasm>(cwd, Vec::new())
                    .is_err()
            );
            assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), next_fd);
            assert_eq!(fixture.fs.fd_map.len(), fd_count);
        }
    }

    #[test]
    fn empty_cwd_is_a_no_op_that_preserves_root_routing() {
        let fixture = fixture();
        let initial_next = fixture.fs.next_fd.load(Ordering::SeqCst);
        let initial_count = fixture.fs.fd_map.len();

        let guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"", Vec::new())
            .unwrap();

        assert!(guard.target_id.is_none());
        assert!(guard.cwd_fd.is_none());
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), initial_next);
        assert_eq!(fixture.fs.fd_map.len(), initial_count);
        assert!(
            !fixture
                .fs
                .target_cwds
                .read()
                .contains_key(&TypeId::of::<MappedWasm>())
        );
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            4
        );

        drop(guard);
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), initial_next);
        assert_eq!(fixture.fs.fd_map.len(), initial_count);
    }

    #[test]
    fn root_duplicate_drop_and_protected_descriptors_preserve_ownership() {
        let fixture = fixture();
        let initial_next = fixture.fs.next_fd.load(Ordering::SeqCst);
        let initial_count = fixture.fs.fd_map.len();
        drop(
            fixture
                .fs
                .enter_target_cwd::<MappedWasm>(b"/", Vec::new())
                .unwrap(),
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), initial_next);
        assert_eq!(fixture.fs.fd_map.len(), initial_count);

        let guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        let cwd_fd = fixture.fs.target_cwds.read()[&TypeId::of::<MappedWasm>()].cwd_fd;
        let next_after_first = fixture.fs.next_fd.load(Ordering::SeqCst);
        let count_after_first = fixture.fs.fd_map.len();
        assert!(
            fixture
                .fs
                .enter_target_cwd::<MappedWasm>(b"/", Vec::new())
                .is_err()
        );
        assert!(
            fixture
                .fs
                .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
                .is_err()
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), next_after_first);
        assert_eq!(fixture.fs.fd_map.len(), count_after_first);
        for fd in [fixture.root_fd, cwd_fd] {
            assert_eq!(
                fixture.fs.fd_close_raw::<MappedWasm>(fd),
                wasip1::ERRNO_NOTCAPABLE
            );
            assert_eq!(
                fixture.fs.fd_renumber_raw::<MappedWasm>(fd, 100),
                wasip1::ERRNO_NOTCAPABLE
            );
            assert_eq!(
                fixture.fs.fd_renumber_raw::<MappedWasm>(100, fd),
                wasip1::ERRNO_NOTCAPABLE
            );
            assert!(fixture.fs.fd_map.contains_key(&fd));
        }
        drop(guard);
        assert!(!fixture.fs.fd_map.contains_key(&cwd_fd));
        assert_eq!(
            stat_size::<MappedWasm>(&fixture.fs, fixture.root_fd, b"shared.txt"),
            4
        );
    }

    #[test]
    fn unprotected_descriptors_can_be_closed() {
        let fixture = fixture();
        let inode = fixture
            .fs
            .lfs
            .add_dir(fixture.fs.root_inode, "closable")
            .unwrap();
        let fd = fixture.fs.add_fd(inode, !0, !0);
        assert_eq!(
            fixture.fs.fd_close_raw::<MappedWasm>(fd),
            wasip1::ERRNO_SUCCESS
        );
        assert!(!fixture.fs.fd_map.contains_key(&fd));
    }

    #[test]
    fn renumber_onto_next_fd_leaves_allocation_to_skip_the_destination() {
        let fixture = fixture();
        let destination = fixture.fs.next_fd.load(Ordering::SeqCst);
        assert_eq!(
            fixture
                .fs
                .fd_renumber_raw::<MappedWasm>(fixture.explicit_fd, destination),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), destination);
        let guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        let cwd_fd = fixture.fs.target_cwds.read()[&TypeId::of::<MappedWasm>()].cwd_fd;
        assert_eq!(cwd_fd, destination + 1);
        assert!(fixture.fs.fd_map.contains_key(&destination));
        assert!(fixture.fs.fd_map.contains_key(&cwd_fd));
        drop(guard);
    }

    #[test]
    fn renumber_near_max_does_not_exhaust_low_fd_allocation() {
        let fixture = fixture();
        let initial_next = fixture.fs.next_fd.load(Ordering::SeqCst);
        let destination = u32::MAX - 1;
        assert_eq!(
            fixture
                .fs
                .fd_renumber_raw::<MappedWasm>(fixture.explicit_fd, destination),
            wasip1::ERRNO_SUCCESS,
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), initial_next);
        assert!(fixture.fs.fd_map.contains_key(&destination));

        let guard = fixture
            .fs
            .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
            .unwrap();
        let cwd_fd = fixture.fs.target_cwds.read()[&TypeId::of::<MappedWasm>()].cwd_fd;
        assert_eq!(cwd_fd, initial_next);

        let path = b"new-file";
        let mut opened = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut opened,
            ),
            wasip1::ERRNO_SUCCESS,
        );
        assert!(opened < destination);
        assert!(fixture.fs.fd_map.contains_key(&destination));
        drop(guard);
    }

    #[test]
    fn descriptor_exhaustion_never_wraps_the_allocator() {
        let fixture = fixture();
        assert_eq!(
            fixture
                .fs
                .fd_renumber_raw::<MappedWasm>(fixture.explicit_fd, u32::MAX),
            wasip1::ERRNO_MFILE,
        );
        assert!(fixture.fs.fd_map.contains_key(&fixture.explicit_fd));

        fixture.fs.next_fd.store(u32::MAX, Ordering::SeqCst);
        assert!(
            fixture
                .fs
                .enter_target_cwd::<MappedWasm>(b"/cwd", Vec::new())
                .is_err()
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), u32::MAX);

        let path = b"new-file";
        let mut opened = 0;
        assert_eq!(
            fixture.fs.path_open_raw::<MappedWasm>(
                fixture.root_fd,
                0,
                path.as_ptr(),
                path.len(),
                wasip1::OFLAGS_CREAT,
                !0,
                !0,
                0,
                &mut opened,
            ),
            wasip1::ERRNO_MFILE,
        );
        assert_eq!(fixture.fs.next_fd.load(Ordering::SeqCst), u32::MAX);
    }

    type RouteBlock = (mpsc::Sender<()>, mpsc::Receiver<()>);
    static ROUTE_BLOCK: LazyLock<parking_lot::Mutex<Option<RouteBlock>>> =
        LazyLock::new(|| parking_lot::Mutex::new(None));

    #[derive(Debug)]
    struct BlockingWasm;

    impl WasmAccessName for BlockingWasm {
        const NAME: &'static str = "blocking";
    }

    impl WasmAccessRaw for BlockingWasm {
        fn memcpy_raw(offset: *mut u8, src: *const u8, len: usize) {
            unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
        }

        fn memcpy_to_raw(offset: *mut u8, src: *const u8, len: usize) {
            let block = ROUTE_BLOCK.lock().take();
            if let Some((entered, release)) = block {
                entered.send(()).unwrap();
                release.recv().unwrap();
            }
            unsafe { std::ptr::copy_nonoverlapping(src, offset, len) };
        }

        fn _main_raw() -> wasip1::Errno {
            wasip1::ERRNO_SUCCESS
        }
        fn _reset_raw() {}
        fn _start_raw() {}
        fn memory_director_raw(ptr: isize) -> isize {
            ptr
        }
    }

    #[test]
    fn routed_call_holds_lock_until_inner_dispatch_finishes() {
        let fixture = fixture();
        let guard = fixture
            .fs
            .enter_target_cwd::<BlockingWasm>(b"/cwd", Vec::new())
            .unwrap();
        let cwd_fd = fixture.fs.target_cwds.read()[&TypeId::of::<BlockingWasm>()].cwd_fd;
        let (entered_tx, entered_rx) = mpsc::channel();
        let (release_tx, release_rx) = mpsc::channel();
        *ROUTE_BLOCK.lock() = Some((entered_tx, release_rx));

        let (path_tx, path_rx) = mpsc::channel();
        let (drop_started_tx, drop_started_rx) = mpsc::channel();
        let (drop_finished_tx, drop_finished_rx) = mpsc::channel();
        let mut write_was_available = false;
        let mut drop_finished_early = false;

        std::thread::scope(|scope| {
            scope.spawn(|| {
                let path = b"shared.txt";
                let mut stat: wasip1::Filestat = unsafe { std::mem::zeroed() };
                let errno = fixture.fs.path_filestat_get_raw::<BlockingWasm>(
                    fixture.root_fd,
                    wasip1::LOOKUPFLAGS_SYMLINK_FOLLOW,
                    path.as_ptr(),
                    path.len(),
                    &mut stat,
                );
                path_tx.send(errno).unwrap();
            });

            if let Err(error) = entered_rx.recv_timeout(Duration::from_secs(1)) {
                let _ = release_tx.send(());
                panic!("routed call did not inspect the path: {error}");
            }
            write_was_available = fixture.fs.target_cwds.try_write().is_some();
            scope.spawn(move || {
                drop_started_tx.send(()).unwrap();
                drop(guard);
                drop_finished_tx.send(()).unwrap();
            });
            let drop_started = drop_started_rx.recv_timeout(Duration::from_secs(1));
            if drop_started.is_ok() {
                drop_finished_early = drop_finished_rx
                    .recv_timeout(Duration::from_millis(50))
                    .is_ok();
            }
            let release_result = release_tx.send(());
            let path_result = path_rx.recv_timeout(Duration::from_secs(1));
            let drop_finished = if drop_started.is_ok() && !drop_finished_early {
                Some(drop_finished_rx.recv_timeout(Duration::from_secs(1)))
            } else {
                None
            };

            assert!(drop_started.is_ok());
            assert!(release_result.is_ok());
            assert_eq!(path_result.unwrap(), wasip1::ERRNO_SUCCESS);
            assert!(drop_finished.is_some_and(|result| result.is_ok()));
        });

        assert!(!write_was_available);
        assert!(!drop_finished_early);
        assert!(!fixture.fs.fd_map.contains_key(&cwd_fd));
    }
}

#[cfg(test)]
mod invocation_state_tests {
    use super::*;

    #[cfg(not(target_family = "wasm"))]
    #[unsafe(export_name = "vfs_shell_alloc_buf")]
    extern "C" fn native_test_vfs_shell_alloc_buf(_len: u32) -> u32 {
        0
    }

    #[cfg(not(target_family = "wasm"))]
    #[unsafe(export_name = "vfs_shell_free_buf")]
    extern "C" fn native_test_vfs_shell_free_buf(_ptr: u32, _len: u32) {}

    #[cfg(not(target_family = "wasm"))]
    #[unsafe(export_name = "vfs_shell_write_stdout")]
    extern "C" fn native_test_vfs_shell_write_stdout(_id: u32, _ptr: u32, len: u32) -> u32 {
        len
    }

    #[cfg(not(target_family = "wasm"))]
    #[unsafe(export_name = "vfs_shell_write_stderr")]
    extern "C" fn native_test_vfs_shell_write_stderr(_id: u32, _ptr: u32, len: u32) -> u32 {
        len
    }

    struct ChildProcessStdioReset {
        previous: Option<ChildProcessStdio>,
    }

    impl ChildProcessStdioReset {
        fn install(current: Option<ChildProcessStdio>) -> Self {
            let previous = std::mem::replace(&mut *CHILD_PROCESS_STDIO.lock(), current);
            Self { previous }
        }
    }

    impl Drop for ChildProcessStdioReset {
        fn drop(&mut self) {
            *CHILD_PROCESS_STDIO.lock() = self.previous.take();
        }
    }

    struct DebugCaptureReset;

    impl DebugCaptureReset {
        fn install() -> Self {
            set_debug_terminal_capture(false, Some("1"));
            *DEBUG_TERMINAL_OUTPUT.lock() = DebugState::new(64 * 1024);
            Self
        }
    }

    impl Drop for DebugCaptureReset {
        fn drop(&mut self) {
            set_debug_terminal_capture(false, Some("1"));
            *DEBUG_TERMINAL_OUTPUT.lock() = DebugState::new(64 * 1024);
        }
    }

    fn install_sentinel_invocation_state(
        env: Vec<String>,
        args: Vec<String>,
        stdout: Vec<u8>,
    ) -> RustcInvocationState {
        let state = RustcInvocationState::new(env, args);
        CARGO_OUTPUT.with(|output| {
            let mut output = output.borrow_mut();
            let output = output.as_mut().unwrap();
            output.stdout = stdout;
            output.stderr = b"outer-error".to_vec();
        });
        state
    }

    #[test]
    fn interactive_worker_output_reaches_invoking_shell_before_return() {
        let _run_guard = CARGO_RUN_LOCK.lock();
        static EVENTS: parking_lot::Mutex<Vec<(u32, bool, Vec<u8>)>> =
            parking_lot::Mutex::new(Vec::new());
        with_interactive_cargo(
            42,
            |id, stderr, buf| {
                assert!(HOST_CARGO_OUTPUT.try_lock().is_some());
                EVENTS.lock().push((id, stderr, buf.to_vec()));
                Ok(buf.len())
            },
            || {
                std::thread::spawn(|| {
                    assert_eq!(
                        route_stdio_output::<cargo_opt>(StdioStream::Stderr, b"progress").unwrap(),
                        8
                    );
                    assert_eq!(
                        route_stdio_output::<cargo_opt>(StdioStream::Stdout, b"out").unwrap(),
                        3
                    );
                })
                .join()
                .unwrap();
                assert_eq!(
                    &*EVENTS.lock(),
                    &[
                        (42, true, b"progress".to_vec()),
                        (42, false, b"out".to_vec())
                    ]
                );
            },
            false,
        );
        assert!(HOST_CARGO_OUTPUT.lock().is_none());
        let (output, _) = capture_cargo_run(|| {
            route_stdio_output::<cargo_opt>(StdioStream::Stdout, b"metadata-json").unwrap();
        });
        assert_eq!(output.stdout, b"metadata-json");
        assert_eq!(EVENTS.lock().len(), 2);
        assert!(HOST_CARGO_OUTPUT.lock().is_none());
    }

    #[cfg(feature = "native-guest-exit")]
    #[test]
    fn bundled_compiler_probe_is_version_only() {
        let probe = |args: &[&str]| bundled_version(&args.iter().map(|s| s.to_string()).collect::<Vec<_>>());
        let version = probe(&["rustc", "-vV"]).unwrap();
        assert!(version.starts_with(b"rustc 1.83.0-dev\n"));
        assert!(version.ends_with(b"release: 1.83.0-dev\n"));
        assert!(probe(&["rustc", "-vV", "other.rs"]).is_none());
        assert!(probe(&["rustc", "--print=sysroot"]).is_none());
        assert!(probe(&["rustc", "--version", "--verbose"]).is_some());
        assert!(probe(&["rustc", "-V"]).is_some());
    }

    #[test]
    fn rustc_spawn_status_rejects_stale_build_on_structured_errors() {
        let stderr = br#"{"$message_type":"artifact","emit":"dep-info"}
{"$message_type":"diagnostic","message":"mismatched types","code":{"code":"E0308"},"level":"error"}
"#;
        assert_eq!(rustc_spawn_status(0, stderr), 1);
        assert_eq!(rustc_spawn_status(101, stderr), 101);
        assert_eq!(rustc_spawn_status(0, br#"{"$message_type":"diagnostic","message":"error","level":"warning","children":[{"level":"error"}]}"#), 0);
        assert_eq!(rustc_spawn_status(0, b"error: not a JSON diagnostic\n"), 0);
        assert_eq!(
            rustc_spawn_status(0, br#"{"$message_type":"artifact","level":"error"}"#),
            0
        );
    }

    #[test]
    fn interactive_compile_error_uses_rendered_diagnostics_not_internal_json() {
        let _run_guard = CARGO_RUN_LOCK.lock();
        let bytes = br#"{"$message_type":"artifact","emit":"dep-info"}
{"$message_type":"diagnostic","level":"error","rendered":"error[E0308]: mismatch\n"}
plain note
{"$message_type":"diagnostic","level":"note","rendered":null,"message":"keep"}
"#;
        let mut child = CargoOutput {
            stderr: bytes.to_vec(),
            ..Default::default()
        };
        with_interactive_cargo(
            42,
            |_, _, _| unreachable!(),
            || {
                prepare_rustc_output(&mut child, 1);
            },
            false,
        );
        assert_eq!(child.stderr, b"error[E0308]: mismatch\nplain note\n{\"$message_type\":\"diagnostic\",\"level\":\"note\",\"rendered\":null,\"message\":\"keep\"}\n");
        for status in [0, 1] {
            child.stderr = bytes.to_vec();
            with_interactive_cargo(
                42,
                |_, _, _| unreachable!(),
                || {
                    prepare_rustc_output(&mut child, status);
                },
                status != 0,
            );
            assert_eq!(child.stderr, bytes);
        }
    }

    #[test]
    fn guest_trace_policy_keeps_user_diagnostics_and_internal_bytes() {
        let _run_guard = CARGO_RUN_LOCK.lock();
        static VISIBLE: parking_lot::Mutex<Vec<u8>> = parking_lot::Mutex::new(Vec::new());
        const START: &[u8] = b"DEBUG: main started\n";
        const LOGGER: &[u8] = b"DEBUG: logger setup done\n";
        let link = b"Linking using LC_ALL=\"C\" VSLANG=\"1033\" \"wasm-ld\" \"-flavor\" \"wasm\"\n";
        for verbose in [false, true] {
            VISIBLE.lock().clear();
            with_interactive_cargo(
                42,
                |_, _, bytes| {
                    VISIBLE.lock().extend_from_slice(bytes);
                    Ok(bytes.len())
                },
                || {
                    for buf in [START, LOGGER, b"error: example\n"] {
                        assert_eq!(
                            route_stdio_output::<cargo_opt>(StdioStream::Stderr, buf).unwrap(),
                            buf.len()
                        );
                    }
                    let mut child = CargoOutput {
                        stdout: [link.as_slice(), b"warning: keep\n"].concat(),
                        stderr: b"note: Linking using another linker\n".to_vec(),
                    };
                    prepare_rustc_output(&mut child, 0);
                    assert_eq!(
                        child.stdout,
                        if verbose {
                            [link.as_slice(), b"warning: keep\n"].concat()
                        } else {
                            b"warning: keep\n".to_vec()
                        }
                    );
                    assert_eq!(child.stderr, b"note: Linking using another linker\n");
                },
                verbose,
            );
            assert_eq!(
                *VISIBLE.lock(),
                if verbose {
                    [START, LOGGER, b"error: example\n"].concat()
                } else {
                    b"error: example\n".to_vec()
                }
            );
        }
        let (output, _) = capture_cargo_run(|| {
            route_stdio_output::<cargo_opt>(StdioStream::Stderr, START).unwrap();
        });
        assert_eq!(output.stderr, START);
    }

    #[test]
    fn cargo_output_capture_is_visible_across_threads() {
        let _run_guard = CARGO_RUN_LOCK.lock();
        let route = CargoRoute::install(CargoOutputSink::Capture(CargoOutput::default()));
        let written = std::thread::spawn(|| {
            <ShellVirtualStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::write::<cargo_opt>(
                b"metadata-json",
            )
            .unwrap()
        })
        .join()
        .unwrap();
        let output = route.finish_capture();

        assert_eq!(written, b"metadata-json".len());
        assert_eq!(output.stdout, b"metadata-json");
    }

    #[test]
    fn cargo_output_capture_uses_global_sink_while_child_stdio_has_another_owner() {
        let _run_guard = CARGO_RUN_LOCK.lock();
        let route = CargoRoute::install(CargoOutputSink::Capture(CargoOutput::default()));
        let _child_reset = ChildProcessStdioReset::install(Some(ChildProcessStdio::new(
            b"/child".to_vec(),
            Vec::new(),
            None,
        )));

        let written = std::thread::spawn(|| {
            <ShellVirtualStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::write::<cargo_opt>(
                b"metadata-during-rustc",
            )
            .unwrap()
        })
        .join()
        .unwrap();
        let output = route.finish_capture();

        assert_eq!(written, b"metadata-during-rustc".len());
        assert_eq!(output.stdout, b"metadata-during-rustc");
        assert_eq!(
            CHILD_PROCESS_STDIO
                .lock()
                .as_ref()
                .unwrap()
                .stdout
                .buffered_len(),
            0,
        );
    }

    #[test]
    fn rustc_argv_root_path_hints_cover_supported_forms() {
        let argv = [
            "rustc",
            "/cwd/src/lib.rs",
            "--sysroot",
            "/sysroot",
            "--out-dir",
            "/target/out",
            "-Ldependency=/target/deps",
            "--extern=name=/target/deps/libname.rlib",
            "--emit=dep-info=/target/emit/name.d,link=/target/emit/name.wasm",
            "--emit",
            "asm=/target/emit/separate.s,llvm-ir=/target/emit/separate.ll",
            "@/response.rsp",
            "/sysroot",
            "/a/../normalized",
            "/../escape",
            "--extern=relative=target/deps/relative.rlib",
        ]
        .map(str::to_string);

        assert_eq!(
            rustc_root_path_hints(&argv),
            vec![
                vec!["cwd", "src", "lib.rs"],
                vec!["sysroot"],
                vec!["target", "out"],
                vec!["target", "deps"],
                vec!["target", "deps", "libname.rlib"],
                vec!["target", "emit", "name.d"],
                vec!["target", "emit", "name.wasm"],
                vec!["target", "emit", "separate.s"],
                vec!["target", "emit", "separate.ll"],
                vec!["response.rsp"],
                vec!["normalized"],
            ]
            .into_iter()
            .map(|components| components.into_iter().map(str::to_string).collect())
            .collect::<Vec<Vec<String>>>(),
        );
    }

    #[test]
    fn cargo_root_path_hints_keep_virtual_cwd_absolute_paths_at_root() {
        let argv = [
            "/cargo",
            "metadata",
            "--manifest-path",
            "/sysroot/lib/rustlib/src/rust/library/Cargo.toml",
        ]
        .map(str::to_string);

        let hints = cargo_root_path_hints(&argv, "/sysroot/lib/rustlib/src/rust/library", &[]);
        assert!(hints.contains(&vec!["cargo".to_string()]));
        assert!(hints.contains(&vec![
            "sysroot".to_string(),
            "lib".to_string(),
            "rustlib".to_string(),
            "src".to_string(),
            "rust".to_string(),
            "library".to_string(),
        ]));
    }

    #[test]
    fn invocation_state_cwd_error_is_bounded_without_mutating_state() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let sentinel_env = vec!["SENTINEL_ENV=1".to_string()];
        let sentinel_args = vec!["sentinel-rustc".to_string()];
        let sentinel_stdout = b"outer-output".to_vec();
        let sentinel_cwd = b"/outer".to_vec();

        let _outer_state = install_sentinel_invocation_state(
            sentinel_env.clone(),
            sentinel_args.clone(),
            sentinel_stdout.clone(),
        );
        let _outer_child = ChildProcessStdioReset::install(Some(ChildProcessStdio::new(
            sentinel_cwd.clone(),
            Vec::new(),
            None,
        )));

        let stderr = bounded_rustc_cwd_error(&sentinel_cwd, &"x".repeat(MAX_CHILD_ERROR_BYTES));

        assert_eq!(RUSTC_CWD_ERROR_STATUS, 1);
        assert_eq!(stderr.len(), MAX_CHILD_ERROR_BYTES);
        assert_eq!(VIRTUAL_SHELL_ENV.lock().env, sentinel_env);
        assert_eq!(command::VIRTUAL_ARGS.lock().args, sentinel_args);
        CARGO_OUTPUT.with(|output| {
            assert_eq!(output.borrow().as_ref().unwrap().stdout, sentinel_stdout);
        });
        assert_eq!(
            CHILD_PROCESS_STDIO.lock().as_ref().unwrap().cwd,
            sentinel_cwd
        );
    }

    #[test]
    fn invocation_state_panic_error_is_bounded_with_status_101() {
        let stderr = bounded_rustc_panic_error(&"x".repeat(MAX_CHILD_ERROR_BYTES * 2));

        assert_eq!(RUSTC_PANIC_STATUS, 101);
        assert_eq!(stderr.len(), MAX_CHILD_ERROR_BYTES);
        assert!(stderr.starts_with(b"embedded rustc panicked: "));
    }

    #[test]
    fn nested_rustc_routes() {
        use guest_lifecycle::{GuestSlot, Origin, Tool};
        use guest_outcome::{GuestOutcome::*, current_epoch};
        let _parent_lock = CARGO_RUN_LOCK.lock();
        let _child_lock = RUSTC_RUN_LOCK.lock();
        let _reset = ChildProcessStdioReset::install(None);
        let parent = GuestSlot::new(Tool::Cargo);
        let child = GuestSlot::new(Tool::Rustc);
        let old = RUSTC_EXIT_STATUS.load(Ordering::SeqCst);
        let route = CargoRoute::install(CargoOutputSink::Capture(CargoOutput::default()));
        let session = shell::CURRENT_SESSION_ID.get();
        let result = parent.admit().unwrap().invoke(|| {
            let epoch = current_epoch();
            let admission = child.admit().unwrap();
            let (output, status) = run_rustc_invocation(
                vec!["VAR=1".into()], vec!["rustc".into()], b"/child".to_vec(), Vec::new(), || {
                    let status = admission.invoke(|| {
                        assert_eq!(CHILD_PROCESS_STDIO.lock().as_ref().unwrap().cwd, b"/child");
                        assert!(child.admit().is_err());
                        std::thread::scope(|scope| {
                            scope.spawn(|| {
                                <ShellVirtualStdIO as wasi_virt_layer::wasi::file::stdio::StdIO>::write::<cargo_opt>(b"parent").unwrap();
                            });
                        });
                        route_stdio_output::<rustc_opt>(StdioStream::Stdout, b"child").unwrap();
                        child.notify(1, 999, Origin::Main);
                    });
                    RUSTC_EXIT_STATUS.store(status.shell_status(), Ordering::SeqCst);
                });
            assert_eq!((output.stdout, status), (b"child".to_vec(), 999));
            assert!(CHILD_PROCESS_STDIO.lock().is_none());
            assert_eq!(current_epoch(), epoch);
            assert_eq!(shell::CURRENT_SESSION_ID.get(), session);
            parent.notify(0, 17, Origin::Main);
        });
        RUSTC_EXIT_STATUS.store(old, Ordering::SeqCst);
        assert_eq!(route.finish_capture().stdout, b"parent");
        assert_eq!(result, Returned(17));
    }

    #[cfg(all(feature = "guest-lifecycle", not(target_family = "wasm")))]
    #[test]
    fn nested_rustc_unwind_retains_invocation_and_parent() {
        use guest_lifecycle::{CARGO, Origin, RUSTC};
        use guest_outcome::current_epoch;
        use reused_guest_thread::CleanGuestAccessor;
        use std::sync::mpsc::channel;
        use std::time::{Duration, Instant};
        use wasi_virt_layer::thread::ThreadAccess;
        use wasi_virt_layer::wasi::file::stdio::StdIO;

        // Each intentional quarantine owns the globals until its test process exits.
        const FAULT: &str = "RUBRC_NESTED_UNWIND_CHILD";
        let Ok(origin) = std::env::var(FAULT) else {
            for origin in ["main", "helper"] {
                let child = std::process::Command::new(std::env::current_exe().unwrap())
                    .args([
                        "--exact",
                        "invocation_state_tests::nested_rustc_unwind_retains_invocation_and_parent",
                    ])
                    .env(FAULT, origin)
                    .output()
                    .unwrap();
                let stdout = String::from_utf8_lossy(&child.stdout);
                assert!(
                    child.status.success() && stdout.contains("1 passed"),
                    "{origin} quarantine failed: {stdout}{}",
                    String::from_utf8_lossy(&child.stderr),
                );
            }
            return;
        };
        let helper = match origin.as_str() {
            "main" => false,
            "helper" => true,
            _ => panic!("unknown unwind case"),
        };
        let fs = &*VIRTUAL_FILE_SYSTEM;
        let project = fs.lfs.add_dir(fs.root_inode, "project").unwrap();
        let (started, ready) = channel();
        let (resumed, resumed_rx) = channel();
        let caller = std::thread::spawn(move || {
            let _parent = CARGO_RUN_LOCK.lock();
            let cargo = process::admit_cargo().unwrap();
            let _project = fs
                .enter_target_cwd::<cargo_opt>(b"/project", vec![])
                .unwrap();
            shell::CURRENT_SESSION_ID.set(42);
            shell::CURRENT_RUN_ID.set(73);
            with_interactive_cargo(
                95,
                shell::write_context_output,
                || {
                    cargo.invoke(|| {
                        let _child = RUSTC_RUN_LOCK.lock();
                        let rustc = process::admit_rustc().unwrap();
                        let _cwd = VIRTUAL_FILE_SYSTEM
                            .enter_target_cwd::<rustc_opt>(b"/bin", vec![])
                            .unwrap();
                        let (_, status) = run_rustc_invocation(
                            vec!["INNER=1".into()],
                            vec!["rustc".into(), "inner.rs".into()],
                            b"/bin".to_vec(),
                            b"input".to_vec(),
                            || {
                                rustc.invoke(|| {
                                    let access = CleanGuestAccessor::<ThreadAccessor>::from_usize(
                                        (current_epoch() << 4)
                                            | ThreadAccessor::rustc_opt.as_usize(),
                                    );
                                    assert!(access.try_reserve());
                                    let (release, wait) = channel();
                                    let (entered, running) = channel();
                                    let worker = std::thread::spawn(move || {
                                        access.with_run(|| {
                                            entered.send(()).unwrap();
                                            wait.recv().unwrap();
                                            if helper {
                                                panic!("diagnostic helper unwind");
                                            }
                                        });
                                        access.end_run();
                                    });
                                    running.recv().unwrap();
                                    ShellVirtualStdIO::write::<rustc_opt>(b"child").unwrap();
                                    RUSTC.notify(1, 999, Origin::Main);
                                    started.send((worker, release)).unwrap();
                                    if !helper {
                                        panic!("diagnostic main unwind");
                                    }
                                });
                            },
                        );
                        resumed.send(status).unwrap();
                        CARGO.notify(0, 17, Origin::Main);
                    });
                },
                false,
            );
        });
        let timeout = Duration::from_secs(3);
        let (worker, release) = ready.recv_timeout(timeout).unwrap();
        if helper {
            release.send(()).unwrap();
        }
        let deadline = Instant::now() + timeout;
        while !RUSTC.is_quarantined() {
            assert!(!worker.is_finished(), "helper escaped containment");
            assert!(
                !caller.is_finished(),
                "caller returned: {:?}",
                resumed_rx.try_recv()
            );
            assert!(Instant::now() < deadline, "rustc was not quarantined");
            std::thread::yield_now();
        }
        assert!(!worker.is_finished() && !caller.is_finished());
        if !helper {
            // Even a clean retirement after main's unwind must not restore the routes.
            release.send(()).unwrap();
            while !worker.is_finished() {
                assert!(Instant::now() < deadline, "helper did not retire");
                std::thread::yield_now();
            }
            worker.join().unwrap();
            assert!(RUSTC.is_quarantined());
        }
        assert!(matches!(
            resumed_rx.try_recv(),
            Err(std::sync::mpsc::TryRecvError::Empty)
        ));
        assert!(CARGO_RUN_LOCK.try_lock().is_none() && RUSTC_RUN_LOCK.try_lock().is_none());
        assert!(CARGO.admit().is_err() && RUSTC.admit().is_err());
        assert!(matches!(
            *HOST_CARGO_OUTPUT.lock(),
            Some(CargoOutputSink::Streaming {
                session_id: 42,
                run_id: 73,
                context_id: 95,
                ..
            })
        ));
        assert_eq!(VIRTUAL_SHELL_ENV.lock().env, ["INNER=1"]);
        assert_eq!(command::VIRTUAL_ARGS.lock().args, ["rustc", "inner.rs"]);
        let map = fs.target_cwds.read();
        let parent_fd = map[&TypeId::of::<cargo_opt>()].cwd_fd;
        let child_fd = map[&TypeId::of::<rustc_opt>()].cwd_fd;
        assert_eq!(fs.inode_for_fd(parent_fd), Some(project));
        assert_ne!(child_fd, parent_fd);
        assert!(fs.inode_for_fd(child_fd).is_some());
        let pipe = CHILD_PROCESS_STDIO.lock();
        let child = pipe.as_ref().unwrap();
        assert_eq!(child.cwd, b"/bin");
        assert_eq!(child.stdin.buffer, b"input");
        assert_eq!(child.stdout.buffer, b"child");
    }

    #[cfg(feature = "guest-lifecycle")]
    #[test]
    fn nested_rustc_routes_keep_interactive_owner_and_cwd() {
        use guest_lifecycle::{GuestSlot, Origin, Tool};
        use guest_outcome::{GuestOutcome, current_epoch};
        use wasi_virt_layer::wasi::file::stdio::StdIO;

        type Write = (u32, u32, u32, bool, Vec<u8>);
        static WRITES: parking_lot::Mutex<Vec<Write>> = parking_lot::Mutex::new(Vec::new());
        let _parent_lock = CARGO_RUN_LOCK.lock();
        let _child_lock = RUSTC_RUN_LOCK.lock();
        let _reset = ChildProcessStdioReset::install(None);
        let parent = GuestSlot::new(Tool::Cargo);
        let child = GuestSlot::new(Tool::Rustc);
        drop(child.admit().unwrap()); // Distinguish parent epoch 1 from child epoch 2.
        let lfs = LFS::new();
        let root = lfs.add_preopen(".");
        let project = lfs.add_dir(root, "project").unwrap();
        let source = lfs.add_dir(project, "src").unwrap();
        let inner = StandardDynamicFileSystem::new(lfs);
        let root_fd = inner.add_fd(root, !0, !0);
        let fs = CwdAwareFileSystem::new(inner, root, root_fd);
        let cwd = |id| {
            let map = fs.target_cwds.read();
            map.get(&id).and_then(|entry| fs.inode_for_fd(entry.cwd_fd))
        };
        let dirs = || (cwd(TypeId::of::<cargo_opt>()), cwd(TypeId::of::<rustc_opt>()));
        let admission = parent.admit().unwrap();
        let project_guard = fs.enter_target_cwd::<cargo_opt>(b"/project", vec![]).unwrap();
        let old_session = shell::CURRENT_SESSION_ID.replace(42);
        let old_run = shell::CURRENT_RUN_ID.replace(73);
        let old_status = RUSTC_EXIT_STATUS.load(Ordering::SeqCst);
        let mut epochs = [0; 3];
        let mut during = None;
        let mut after = None;
        let mut child_result = None;
        let mut parent_result = None;
        with_interactive_cargo(
            95,
            |context, stderr, buf| {
                let owner = match HOST_CARGO_OUTPUT.try_lock().as_deref() {
                    Some(Some(CargoOutputSink::Streaming { session_id, run_id, .. })) => {
                        (*session_id, *run_id)
                    }
                    _ => (0, 0),
                };
                WRITES.lock().push((owner.0, owner.1, context, stderr, buf.to_vec()));
                Ok(buf.len())
            },
            || {
                parent_result = Some(admission.invoke(|| {
                    epochs[0] = current_epoch();
                    let rustc = child.admit().unwrap();
                    let guard = fs.enter_target_cwd::<rustc_opt>(b"/project/src", vec![]).unwrap();
                    child_result = Some(run_rustc_invocation(
                        vec![], vec!["rustc".into()], b"/project/src".to_vec(), vec![], || {
                            let outcome = rustc.invoke(|| {
                                epochs[1] = current_epoch();
                                child.notify(1, 999, Origin::Main);
                                // Interleave both guest identities on the pipe owner's thread.
                                ShellVirtualStdIO::write::<cargo_opt>(b"parent").unwrap();
                                ShellVirtualStdIO::write::<rustc_opt>(b"child").unwrap();
                                during = Some(std::thread::scope(|scope| {
                                    scope.spawn(|| {
                                        ShellVirtualStdIO::ewrite::<cargo_opt>(b"progress").unwrap();
                                        dirs()
                                    }).join().unwrap()
                                }));
                            });
                            RUSTC_EXIT_STATUS.store(outcome.shell_status(), Ordering::SeqCst);
                        },
                    ));
                    drop(guard);
                    after = Some(dirs());
                    epochs[2] = current_epoch();
                    ShellVirtualStdIO::write::<cargo_opt>(b"done").unwrap();
                    parent.notify(0, 17, Origin::Main);
                }));
            },
            false,
        );
        drop(project_guard);
        let session = shell::CURRENT_SESSION_ID.replace(old_session);
        let run = shell::CURRENT_RUN_ID.replace(old_run);
        RUSTC_EXIT_STATUS.store(old_status, Ordering::SeqCst);
        assert_eq!((session, run), (42, 73));
        assert_eq!(epochs, [1, 2, 1]);
        assert_eq!(during, Some((Some(project), Some(source))));
        assert_eq!(after, Some((Some(project), None)));
        assert_eq!(dirs(), (None, None));
        assert_eq!(parent_result, Some(GuestOutcome::Returned(17)));
        let (output, status) = child_result.unwrap();
        assert_eq!(status, 999);
        assert_eq!(output.stdout, b"child");
        assert!(output.stderr.is_empty());
        assert_eq!(
            std::mem::take(&mut *WRITES.lock()),
            [
                (42, 73, 95, false, b"parent".to_vec()),
                (42, 73, 95, true, b"progress".to_vec()),
                (42, 73, 95, false, b"done".to_vec()),
            ]
        );
        assert!(HOST_CARGO_OUTPUT.lock().is_none());
        assert!(CHILD_PROCESS_STDIO.lock().is_none());
    }

    #[cfg(feature = "guest-lifecycle")]
    #[test]
    fn nested_rustc_routes_helper_bytes_during_close() {
        use guest_lifecycle::{GuestKey, GuestSlot, Origin, Tool};
        use guest_outcome::{current_epoch, with_epoch};
        use wasi_virt_layer::wasi::file::stdio::StdIO;

        let _parent_lock = CARGO_RUN_LOCK.lock();
        let _child_lock = RUSTC_RUN_LOCK.lock();
        let _reset = ChildProcessStdioReset::install(None);
        let route = CargoRoute::install(CargoOutputSink::Capture(CargoOutput::default()));
        let child = GuestSlot::new(Tool::Rustc);
        let old = RUSTC_EXIT_STATUS.load(Ordering::SeqCst);
        let mut escaped = None;
        let (output, status) = std::thread::scope(|scope| {
            run_rustc_invocation(
                vec![],
                vec!["rustc".into()],
                b"/nested".to_vec(),
                vec![],
                || {
                    let result = child.admit().unwrap().invoke(|| {
                        let key = GuestKey {
                            tool: Tool::Rustc,
                            epoch: current_epoch(),
                        };
                        assert!(child.reserve(key));
                        let (release, ready) = std::sync::mpsc::channel();
                        let slot = &child;
                        let leak = &mut escaped;
                        scope.spawn(move || {
                            // Trap any bytes sent to a reused worker's TLS fallback.
                            CARGO_OUTPUT.with(|o| o.replace(Some(CargoOutput::default())));
                            let sent = std::panic::catch_unwind(move || {
                                with_epoch(key.epoch, || {
                                    ready.recv().unwrap();
                                    ShellVirtualStdIO::write::<cargo_opt>(b"parent").unwrap();
                                    ShellVirtualStdIO::write::<rustc_opt>(b"child").unwrap();
                                    ShellVirtualStdIO::ewrite::<rustc_opt>(b"diagnostic").unwrap();
                                });
                            });
                            *leak = CARGO_OUTPUT.with(|o| o.take());
                            // Keep this host test bounded even if a routing assertion fails.
                            slot.retire(key);
                            sent.unwrap();
                        });
                        child.notify(1, 999, Origin::Main);
                        release.send(()).unwrap();
                    });
                    RUSTC_EXIT_STATUS.store(result.shell_status(), Ordering::SeqCst);
                },
            )
        });
        RUSTC_EXIT_STATUS.store(old, Ordering::SeqCst);
        let parent = route.finish_capture();
        let escaped = escaped.unwrap();
        assert_eq!(status, 999);
        assert_eq!(parent.stdout, b"parent");
        assert!(parent.stderr.is_empty());
        assert_eq!(output.stdout, b"child");
        assert_eq!(output.stderr, b"diagnostic");
        assert!(escaped.stdout.is_empty() && escaped.stderr.is_empty());
        assert!(CHILD_PROCESS_STDIO.lock().is_none());
    }

    #[test]
    fn invocation_state_success_preserves_output_and_status() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let _outer_child = ChildProcessStdioReset::install(None);
        let previous_status = RUSTC_EXIT_STATUS.swap(17, Ordering::SeqCst);

        let (output, status) = run_rustc_invocation(
            vec!["INNER_ENV=1".to_string()],
            vec!["inner-rustc".to_string()],
            b"/inner".to_vec(),
            b"inner-input".to_vec(),
            || {
                let mut child = CHILD_PROCESS_STDIO.lock();
                let child = child
                    .as_mut()
                    .expect("replacement child stdio is installed");
                child.stdout.write(b"inner-output");
                child.stderr.write(b"inner-error");
            },
        );
        RUSTC_EXIT_STATUS.store(previous_status, Ordering::SeqCst);

        assert_eq!(status, 17);
        assert_eq!(output.stdout, b"inner-output");
        assert_eq!(output.stderr, b"inner-error");
        assert!(CHILD_PROCESS_STDIO.lock().is_none());
    }

    #[test]
    fn invocation_state_unwind_restores_previous_child_stdio() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let sentinel_env = vec!["SENTINEL_ENV=1".to_string()];
        let sentinel_args = vec!["sentinel-rustc".to_string()];
        let sentinel_stdout = b"outer-output".to_vec();
        let sentinel_cwd = b"/outer".to_vec();
        let child_stdout = b"child-output".to_vec();

        let _outer_state = install_sentinel_invocation_state(
            sentinel_env.clone(),
            sentinel_args.clone(),
            sentinel_stdout.clone(),
        );
        let mut sentinel_child =
            ChildProcessStdio::new(sentinel_cwd.clone(), b"outer-input".to_vec(), None);
        sentinel_child.stdout.write(&child_stdout);
        sentinel_child.stderr.write(b"child-error");
        let _outer_child = ChildProcessStdioReset::install(Some(sentinel_child));

        let replacement_seen = Cell::new(false);
        let (panic_output, status) = run_rustc_invocation(
            vec!["INNER_ENV=1".to_string()],
            vec!["inner-rustc".to_string()],
            b"/inner".to_vec(),
            b"inner-input".to_vec(),
            || {
                assert_eq!(VIRTUAL_SHELL_ENV.lock().env, ["INNER_ENV=1"]);
                assert_eq!(command::VIRTUAL_ARGS.lock().args, ["inner-rustc"]);
                CARGO_OUTPUT.with(|output| {
                    assert!(output.borrow().as_ref().unwrap().stdout.is_empty());
                });
                let child = CHILD_PROCESS_STDIO.lock();
                let child = child
                    .as_ref()
                    .expect("replacement child stdio is installed");
                assert_eq!(child.cwd, b"/inner");
                assert_eq!(
                    child.stdin.buffer.iter().copied().collect::<Vec<_>>(),
                    b"inner-input"
                );
                replacement_seen.set(true);
                panic!("rustc invocation failed");
            },
        );

        assert!(replacement_seen.get());
        assert_eq!(status, RUSTC_PANIC_STATUS);
        assert!(panic_output.stdout.is_empty());
        assert_eq!(
            panic_output.stderr,
            b"embedded rustc panicked: rustc invocation failed"
        );
        assert_eq!(VIRTUAL_SHELL_ENV.lock().env, sentinel_env);
        assert_eq!(command::VIRTUAL_ARGS.lock().args, sentinel_args);
        CARGO_OUTPUT.with(|output| {
            assert_eq!(output.borrow().as_ref().unwrap().stdout, sentinel_stdout);
        });
        let restored_child = CHILD_PROCESS_STDIO.lock();
        let restored_child = restored_child.as_ref().unwrap();
        assert_eq!(restored_child.owner, std::thread::current().id());
        assert_eq!(restored_child.cwd, sentinel_cwd);
        assert_eq!(
            restored_child
                .stdin
                .buffer
                .iter()
                .copied()
                .collect::<Vec<_>>(),
            b"outer-input"
        );
        assert!(restored_child.stdin.write_closed);
        assert_eq!(
            restored_child
                .stdout
                .buffer
                .iter()
                .copied()
                .collect::<Vec<_>>(),
            child_stdout
        );
        assert_eq!(
            restored_child
                .stderr
                .buffer
                .iter()
                .copied()
                .collect::<Vec<_>>(),
            b"child-error"
        );
    }

    #[test]
    fn invocation_state_unwind_restores_absent_child_stdio() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let sentinel_env = vec!["SENTINEL_ENV=1".to_string()];
        let sentinel_args = vec!["sentinel-rustc".to_string()];
        let sentinel_stdout = b"outer-output".to_vec();
        let sentinel_cwd = b"/outer".to_vec();

        let _outer_state = install_sentinel_invocation_state(
            sentinel_env.clone(),
            sentinel_args.clone(),
            sentinel_stdout.clone(),
        );
        let _outer_child = ChildProcessStdioReset::install(None);

        let replacement_seen = Cell::new(false);
        let (panic_output, status) = run_rustc_invocation(
            vec!["INNER_ENV=1".to_string()],
            vec!["inner-rustc".to_string()],
            sentinel_cwd.clone(),
            b"inner-input".to_vec(),
            || {
                let child = CHILD_PROCESS_STDIO.lock();
                let child = child
                    .as_ref()
                    .expect("replacement child stdio is installed");
                assert_eq!(child.cwd, sentinel_cwd);
                assert_eq!(
                    child.stdin.buffer.iter().copied().collect::<Vec<_>>(),
                    b"inner-input"
                );
                replacement_seen.set(true);
                panic!("rustc invocation failed without prior child stdio");
            },
        );

        assert!(replacement_seen.get());
        assert_eq!(status, RUSTC_PANIC_STATUS);
        assert!(panic_output.stdout.is_empty());
        assert_eq!(
            panic_output.stderr,
            b"embedded rustc panicked: rustc invocation failed without prior child stdio"
        );
        assert_eq!(VIRTUAL_SHELL_ENV.lock().env, sentinel_env);
        assert_eq!(command::VIRTUAL_ARGS.lock().args, sentinel_args);
        CARGO_OUTPUT.with(|output| {
            assert_eq!(output.borrow().as_ref().unwrap().stdout, sentinel_stdout);
        });
        assert!(CHILD_PROCESS_STDIO.lock().is_none());
    }

    #[test]
    fn invocation_panic_emits_drained_once_before_stdio_is_restored() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let _debug_capture_reset = DebugCaptureReset::install();
        let _outer_child = ChildProcessStdioReset::install(None);
        set_debug_terminal_capture(true, Some("1"));

        let (_, status) =
            run_rustc_invocation(Vec::new(), Vec::new(), Vec::new(), Vec::new(), || {
                let mut process = CHILD_PROCESS_STDIO.lock();
                let process = process.as_mut().expect("child stdio must be installed");
                process.stdout.write(b"panic stdout");
                process.stderr.write(b"panic stderr");
                panic!("intentional stdio lifecycle panic");
            });

        assert_eq!(status, RUSTC_PANIC_STATUS);
        let events = String::from_utf8(DEBUG_TERMINAL_OUTPUT.lock().drain(usize::MAX))
            .expect("debug events must be valid UTF-8");

        let drained = events.find("stdio:drained").expect("missing drained event");
        let restored = events
            .find("stdio:restored")
            .expect("missing restored event");
        assert!(drained < restored);
        assert_eq!(events.matches("stdio:drained").count(), 1);
    }

    #[test]
    fn debug_capture_requires_exact_guest_trace_value() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let _debug_capture_reset = DebugCaptureReset::install();

        set_debug_terminal_capture(true, None);
        debug_trace("command:return");
        assert!(!DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed));
        assert_eq!(DEBUG_TERMINAL_OUTPUT.lock().buffered_len(), 0);

        set_debug_terminal_capture(true, Some("true"));
        debug_trace("command:return");
        assert!(!DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed));
        assert_eq!(DEBUG_TERMINAL_OUTPUT.lock().buffered_len(), 0);

        set_debug_terminal_capture(true, Some("1"));
        debug_trace("command:return");
        with_debug_state(|state| state.cargo_enter(77));
        assert!(DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed));

        set_debug_terminal_capture(false, Some("1"));
        debug_trace("command:return");
        assert!(!DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed));
        let state = DEBUG_TERMINAL_OUTPUT.lock();
        assert_eq!(state.buffered_len(), 0);
        assert!(state.snapshot_line_trace_disabled().contains("cargo=none"));
    }
}

#[cfg(test)]
mod http_tests {
    use super::{
        CHILD_STATE_COMPLETED, CHILD_STATE_RUNNING, CHILD_STATE_UPLOADING, DEBUG_TERMINAL_OUTPUT,
        Guest, MAX_CHILD_ERROR_BYTES, MAX_CHILD_MODULE_BYTES, RequestGuard, Wit,
        allocate_cargo_owned, bounded_child_result, checked_child_module_size,
        decode_cargo_spawn_list, finish_child_request, format_http_response,
        recover_child_process_with, resolve_child_program, should_import_recovered_child,
    };
    use std::cell::Cell;
    use std::path::PathBuf;
    use std::rc::Rc;
    use std::sync::mpsc;
    use std::time::Duration;

    #[test]
    fn cargo_owned_allocation_can_be_reconstructed_and_dropped() {
        for (expected, size) in [(Vec::new(), 0), (vec![11, 22, 33, 44], 4)] {
            let ptr = allocate_cargo_owned(size);
            assert!(!ptr.is_null());

            unsafe {
                std::ptr::copy_nonoverlapping(expected.as_ptr(), ptr, size);
                let actual = Vec::from_raw_parts(ptr, size, size);
                assert_eq!(actual, expected);
            }
        }
    }

    #[test]
    fn response_wire_format_keeps_status_line_and_binary_body() {
        let response = format_http_response(
            206,
            b"content-type: application/octet-stream\nx-test: yes\n",
            &[0, 255, 17, 128],
        )
        .expect("response should fit in memory");

        assert_eq!(
            response,
            b"206\ncontent-type: application/octet-stream\nx-test: yes\n\n\x00\xff\x11\x80"
        );
    }

    #[test]
    fn virtual_shell_home_is_absolute() {
        let home = super::VIRTUAL_SHELL_ENV
            .lock()
            .env
            .iter()
            .find_map(|value| value.strip_prefix("HOME="))
            .expect("virtual shell HOME should be set")
            .to_string();

        assert!(std::path::Path::new(&home).is_absolute(), "HOME={home}");
    }

    #[test]
    fn cargo_spawn_lists_reject_empty_entries_before_host_encoding() {
        assert_eq!(
            decode_cargo_spawn_list(b"first\0second\0").unwrap(),
            ["first", "second"]
        );
        assert_eq!(decode_cargo_spawn_list(b"").unwrap(), Vec::<String>::new());
        assert!(decode_cargo_spawn_list(b"first\0\0second\0").is_err());
        assert!(decode_cargo_spawn_list(b"\0").is_err());
        assert!(decode_cargo_spawn_list(&[0xff, 0]).is_err());
    }

    #[test]
    fn terminal_capture_polling_does_not_block_while_output_is_locked() {
        let guard = DEBUG_TERMINAL_OUTPUT.lock();
        let (tx, rx) = mpsc::channel();
        let len_thread = std::thread::spawn(move || {
            tx.send(<Wit as Guest>::debug_terminal_output_len())
                .unwrap();
        });
        let len_result = rx.recv_timeout(Duration::from_millis(50));
        drop(guard);
        len_thread.join().unwrap();
        assert_eq!(len_result.unwrap(), 0);

        let guard = DEBUG_TERMINAL_OUTPUT.lock();
        let (tx, rx) = mpsc::channel();
        let read_thread = std::thread::spawn(move || {
            tx.send(<Wit as Guest>::debug_read_terminal_output(0, 0))
                .unwrap();
        });
        let read_result = rx.recv_timeout(Duration::from_millis(50));
        drop(guard);
        read_thread.join().unwrap();
        assert_eq!(read_result.unwrap(), 0);
    }

    #[test]
    fn child_program_is_resolved_relative_to_cargo_cwd() {
        assert_eq!(
            resolve_child_program("target/app.wasm", b"/workspace/project").unwrap(),
            std::path::PathBuf::from("workspace/project/target/app.wasm"),
        );
        assert_eq!(
            resolve_child_program("/absolute/app.wasm", b"/workspace").unwrap(),
            std::path::PathBuf::from("absolute/app.wasm"),
        );
        assert_eq!(
            resolve_child_program("../app.wasm", b"/workspace/project").unwrap(),
            std::path::PathBuf::from("workspace/app.wasm"),
        );
    }

    #[test]
    fn child_module_size_is_rejected_before_allocation() {
        assert_eq!(
            checked_child_module_size(MAX_CHILD_MODULE_BYTES as u64).unwrap(),
            MAX_CHILD_MODULE_BYTES,
        );
        assert!(checked_child_module_size((MAX_CHILD_MODULE_BYTES + 1) as u64).is_err());
        assert!(checked_child_module_size(u64::MAX).is_err());
    }

    #[test]
    fn recovery_does_not_import_cancelled_or_failed_results() {
        assert_eq!(super::child_outcome(130, 2).unwrap(), super::guest_outcome::GuestOutcome::Cancelled);
        assert_eq!(super::child_outcome(130, 1).unwrap(), super::guest_outcome::GuestOutcome::Exited(130));
        assert_eq!(super::child_outcome(0, 3).unwrap().shell_status(),124);
        assert!(super::child_outcome(0, 5).is_err());
        for (state, reason, commit, expected) in [(3, 1, 1, true), (3, 2, 0, false), (3, 3, 1, false), (1, 0, 0, false)] {
            assert_eq!(super::may_import_child(state, reason, commit), expected);
        }
    }

    #[test]
    fn recovery_reimports_host_after_completion_or_rollback() {
        assert!(should_import_recovered_child(CHILD_STATE_UPLOADING));
        assert!(should_import_recovered_child(CHILD_STATE_RUNNING));
        assert!(should_import_recovered_child(CHILD_STATE_COMPLETED));
        assert!(!should_import_recovered_child(0));
        assert!(!should_import_recovered_child(4));
    }

    #[test]
    fn graceful_reverse_sync_failure_retains_request_and_bounds_error() {
        let active = Rc::new(Cell::new(true));
        let end_calls = Rc::new(Cell::new(0));
        let active_for_end = Rc::clone(&active);
        let end_calls_for_end = Rc::clone(&end_calls);
        let mut request = RequestGuard::new(41, move |_| {
            end_calls_for_end.set(end_calls_for_end.get() + 1);
            active_for_end.set(false);
            0
        });
        request.retain_on_drop();

        let result = finish_child_request(request, Vec::new(), 7, || {
            Err("reverse sync failed ".repeat(MAX_CHILD_ERROR_BYTES))
        });
        let (stderr, status) = bounded_child_result(result);

        assert_eq!(status, 126);
        assert_eq!(stderr.len(), MAX_CHILD_ERROR_BYTES);
        assert_eq!(end_calls.get(), 0);
        assert!(active.get(), "completed request was acknowledged");
        let start_new_request = || !active.get();
        assert!(
            !start_new_request(),
            "a new request started before reconciliation"
        );
    }

    #[test]
    fn successful_reverse_sync_acknowledges_once_and_reports_conflict() {
        let end_calls = Rc::new(Cell::new(0));
        let end_calls_for_end = Rc::clone(&end_calls);
        let mut request = RequestGuard::new(42, move |_| {
            end_calls_for_end.set(end_calls_for_end.get() + 1);
            0
        });
        request.retain_on_drop();

        let (stderr, status) = finish_child_request(request, b"child stderr\n".to_vec(), 7, || {
            Ok(vec![PathBuf::from("workspace/src/main.rs")])
        })
        .unwrap();

        let stderr = String::from_utf8(stderr).unwrap();
        assert_eq!(status, 7);
        assert!(stderr.contains("workspace/src/main.rs"));
        assert_eq!(end_calls.get(), 1);
    }

    #[test]
    fn conflict_diagnostic_keeps_total_stderr_within_limit() {
        let mut request = RequestGuard::new(43, |_| 0);
        request.retain_on_drop();

        let (stderr, status) =
            finish_child_request(request, vec![b'x'; MAX_CHILD_ERROR_BYTES], 19, || {
                Ok(vec![PathBuf::from("conflicted.txt")])
            })
            .unwrap();

        assert_eq!(status, 19);
        assert_eq!(stderr.len(), MAX_CHILD_ERROR_BYTES);
        assert!(
            String::from_utf8_lossy(&stderr).contains("conflicted.txt"),
            "bounded stderr omitted the conflict diagnostic"
        );
    }

    #[test]
    fn recovery_import_failure_retains_authoritative_request() {
        for state in [
            CHILD_STATE_UPLOADING,
            CHILD_STATE_RUNNING,
            CHILD_STATE_COMPLETED,
        ] {
            let active = Rc::new(Cell::new(true));
            let end_calls = Rc::new(Cell::new(0));
            let active_for_end = Rc::clone(&active);
            let end_calls_for_end = Rc::clone(&end_calls);

            let result = recover_child_process_with(
                || Ok(Some((91, state))),
                || Err("injected authoritative import failure".to_string()),
                move |_| {
                    end_calls_for_end.set(end_calls_for_end.get() + 1);
                    active_for_end.set(false);
                    Ok(())
                },
            );

            assert!(result.is_err());
            assert_eq!(end_calls.get(), 0, "state {state} was acknowledged");
            assert!(active.get(), "state {state} allowed a new request");
            let start_new_request = || !active.get();
            assert!(
                !start_new_request(),
                "state {state} started a new request before recovery"
            );
        }
    }
}

#[cfg(test)]
mod lsp_cargo_result_tests {
    use super::{
        DEBUG_RA_BOUNDARY_AFTER_FIRST_GATE, DEBUG_RA_BOUNDARY_DROPPED, DEBUG_TERMINAL_CAPTURE,
        DEBUG_TERMINAL_OUTPUT, HostCargoTracePhase, LspHostProgram, LspResultAllocator,
        LspResultRegion, RUSTC_RUN_LOCK, RaBoundaryStage, claim_lsp_result_pages,
        decode_lsp_result_pointer, encode_lsp_result_abi, format_host_cargo_map,
        format_host_cargo_trace, format_ra_boundary, host_trace_boundary, lsp_host_program,
        request_ra_trace_id, set_debug_terminal_capture, write_lsp_result_bytes,
    };
    use std::cell::{Cell, RefCell};
    use std::sync::{
        Arc, Barrier,
        atomic::{AtomicI32, AtomicUsize, Ordering},
    };

    struct RaBoundaryGateReset;

    impl Drop for RaBoundaryGateReset {
        fn drop(&mut self) {
            *DEBUG_RA_BOUNDARY_AFTER_FIRST_GATE.lock() = None;
        }
    }

    #[test]
    fn lsp_result_reservation_reserves_once_across_logical_contention() {
        let attempts = Cell::new(0);
        let reservations = RefCell::new(Vec::new());
        let claims = RefCell::new(Vec::new());

        let start = claim_lsp_result_pages(
            2,
            || 10,
            |pages| {
                reservations.borrow_mut().push(pages);
                0
            },
            |current, next| {
                claims.borrow_mut().push((current, next));
                let attempt = attempts.get();
                attempts.set(attempt + 1);
                if attempt == 0 { 12 } else { current }
            },
        )
        .expect("the second logical claim should win");

        assert_eq!(start, 12);
        assert_eq!(&*claims.borrow(), &[(10, 12), (12, 14)]);
        assert_eq!(&*reservations.borrow(), &[2]);
    }

    #[test]
    fn lsp_result_reservation_failure_publishes_no_logical_region() {
        let reservations = Cell::new(0);
        let claims = RefCell::new(Vec::new());
        let result = claim_lsp_result_pages(
            2,
            || 10,
            |_| {
                reservations.set(reservations.get() + 1);
                -1
            },
            |current, next| {
                claims.borrow_mut().push((current, next));
                current
            },
        );

        assert_eq!(
            result,
            Err("failed to reserve LSP result memory".to_string())
        );
        assert_eq!(reservations.get(), 1);
        assert!(claims.borrow().is_empty());
    }

    #[test]
    fn concurrent_lsp_result_reservations_are_distinct_and_fully_backed() {
        let logical_pages = Arc::new(AtomicI32::new(10));
        let physical_pages = Arc::new(AtomicI32::new(10));
        let reservation_calls = Arc::new(AtomicUsize::new(0));
        let claim_barrier = Arc::new(Barrier::new(2));

        let workers = (0..2)
            .map(|_| {
                let logical_pages = Arc::clone(&logical_pages);
                let physical_pages = Arc::clone(&physical_pages);
                let reservation_calls = Arc::clone(&reservation_calls);
                let claim_barrier = Arc::clone(&claim_barrier);
                std::thread::spawn(move || {
                    claim_lsp_result_pages(
                        2,
                        || {
                            let current = logical_pages.load(Ordering::SeqCst);
                            claim_barrier.wait();
                            current
                        },
                        |pages| {
                            reservation_calls.fetch_add(1, Ordering::SeqCst);
                            physical_pages.fetch_add(pages, Ordering::SeqCst);
                            1
                        },
                        |current, next| {
                            assert!(physical_pages.load(Ordering::SeqCst) >= next);
                            logical_pages
                                .compare_exchange(current, next, Ordering::SeqCst, Ordering::SeqCst)
                                .unwrap_or_else(|observed| observed)
                        },
                    )
                })
            })
            .collect::<Vec<_>>();

        let mut starts = workers
            .into_iter()
            .map(|worker| worker.join().unwrap().unwrap())
            .collect::<Vec<_>>();
        starts.sort_unstable();

        assert_eq!(starts, [10, 12]);
        assert_eq!(reservation_calls.load(Ordering::SeqCst), 2);
        assert_eq!(physical_pages.load(Ordering::SeqCst), 14);
        assert_eq!(logical_pages.load(Ordering::SeqCst), 14);
        assert!(starts.iter().all(|start| start + 2 <= 14));
    }

    #[test]
    fn cargo_result_bytes_are_returned_from_lsp_memory() {
        let rustc_version = b"rustc 1.95.0 (59807616e 2026-04-14)\n";
        let target_memory = RefCell::new(vec![0u8; 32]);
        let mut allocator = LspResultAllocator::default();

        let (ptr, len) = write_lsp_result_bytes(
            &mut allocator,
            rustc_version,
            |minimum| {
                let mut memory = target_memory.borrow_mut();
                let ptr = memory.len();
                let capacity = minimum.max(64);
                memory.resize(ptr + capacity, 0);
                Ok(LspResultRegion { ptr, capacity })
            },
            |ptr, bytes| {
                target_memory.borrow_mut()[ptr..ptr + bytes.len()].copy_from_slice(bytes);
            },
        )
        .expect("rustc version should fit in target memory");

        assert_eq!(len, rustc_version.len());
        assert_eq!(&target_memory.borrow()[ptr..ptr + len], rustc_version);

        assert!(allocator.free(ptr, len));
        let (reused_ptr, reused_len) = write_lsp_result_bytes(
            &mut allocator,
            b"cargo 1.95.0\n",
            |_| panic!("freed target memory was not reused"),
            |ptr, bytes| {
                target_memory.borrow_mut()[ptr..ptr + bytes.len()].copy_from_slice(bytes);
            },
        )
        .expect("freed target memory should be reusable");
        assert_eq!(reused_ptr, ptr);
        assert_eq!(
            &target_memory.borrow()[reused_ptr..reused_ptr + reused_len],
            b"cargo 1.95.0\n"
        );
    }

    #[test]
    fn rustc_requests_are_dispatched_to_embedded_rustc() {
        assert_eq!(
            lsp_host_program(&["rustc".to_string(), "--version".to_string()]),
            Some(LspHostProgram::Rustc)
        );
        assert_eq!(
            lsp_host_program(&["cargo".to_string(), "metadata".to_string()]),
            Some(LspHostProgram::Cargo)
        );
        assert_eq!(
            lsp_host_program(&["/cargo".to_string(), "metadata".to_string()]),
            Some(LspHostProgram::Cargo)
        );
        assert_eq!(
            lsp_host_program(&["/sysroot/bin/rustc".to_string(), "--version".to_string()]),
            Some(LspHostProgram::Rustc)
        );
    }

    #[test]
    fn four_host_cargo_calls_have_distinct_paired_trace_ids() {
        let ids = [31, 32, 33, 34];
        let pairs = ids.map(|id| {
            (
                format_host_cargo_trace(id, HostCargoTracePhase::Request),
                format_host_cargo_trace(id, HostCargoTracePhase::Response(0)),
            )
        });

        for ((request, response), id) in pairs.iter().zip(ids) {
            assert_eq!(request, &format!("host-cargo:request id={id}"));
            assert_eq!(response, &format!("host-cargo:response id={id} status=0"));
        }
        assert_eq!(
            format_host_cargo_trace(35, HostCargoTracePhase::Reject(1)),
            "host-cargo:reject id=35 status=1"
        );
        assert_eq!(
            ids.into_iter()
                .collect::<std::collections::HashSet<_>>()
                .len(),
            4
        );
    }

    #[test]
    fn ra_boundary_formats_fixed_stages_and_optional_host_mapping() {
        assert_eq!(
            format_ra_boundary(9, RaBoundaryStage::FfiReturn as u32, 0, 2106),
            "[ra-wasi-boundary] id=9 stage=ffi:return value_1=0 value_2=2106",
        );
        assert_eq!(
            format_ra_boundary(9, u32::MAX, 1, 2),
            "[ra-wasi-boundary] id=9 stage=unknown value_1=1 value_2=2",
        );
        assert_eq!(
            format_host_cargo_map(7, Some(9)),
            Some("host-cargo:map id=7 ra_id=9".into())
        );
        assert_eq!(format_host_cargo_map(7, None), None);
    }

    #[test]
    fn ra_boundary_formats_all_fixed_stage_labels() {
        let stages = [
            (RaBoundaryStage::FfiEnter, "ffi:enter"),
            (RaBoundaryStage::FfiReturn, "ffi:return"),
            (RaBoundaryStage::BuffersBorrowed, "buffers:borrowed"),
            (RaBoundaryStage::BuffersCopyEnter, "buffers:copy-enter"),
            (RaBoundaryStage::BuffersCopied, "buffers:copied"),
            (RaBoundaryStage::BuffersFreeEnter, "buffers:free-enter"),
            (RaBoundaryStage::BuffersFreed, "buffers:freed"),
            (RaBoundaryStage::InvokeReturn, "invoke:return"),
            (
                RaBoundaryStage::MetadataInvokeEnter,
                "metadata:invoke-enter",
            ),
            (
                RaBoundaryStage::MetadataInvokeReturn,
                "metadata:invoke-return",
            ),
            (RaBoundaryStage::MetadataUtf8Enter, "metadata:utf8-enter"),
            (RaBoundaryStage::MetadataUtf8Return, "metadata:utf8-return"),
            (RaBoundaryStage::MetadataParseEnter, "metadata:parse-enter"),
            (
                RaBoundaryStage::MetadataParseReturn,
                "metadata:parse-return",
            ),
            (RaBoundaryStage::MetadataFinished, "metadata:finished"),
            (
                RaBoundaryStage::WorkspaceCargoSpawnEnter,
                "workspace:cargo-spawn-enter",
            ),
            (
                RaBoundaryStage::WorkspaceCargoSpawnReturn,
                "workspace:cargo-spawn-return",
            ),
            (
                RaBoundaryStage::WorkspaceCargoJoinEnter,
                "workspace:cargo-join-enter",
            ),
            (
                RaBoundaryStage::WorkspaceCargoJoinReturn,
                "workspace:cargo-join-return",
            ),
            (
                RaBoundaryStage::WorkspaceCargoJoinError,
                "workspace:cargo-join-error",
            ),
            (
                RaBoundaryStage::WorkspaceCargoMapReturn,
                "workspace:cargo-map-return",
            ),
            (
                RaBoundaryStage::WorkspaceLoadReturn,
                "workspace:load-return",
            ),
            (RaBoundaryStage::ScopeUnwind, "scope:unwind"),
            (
                RaBoundaryStage::WorkspaceInlineTaskEnter,
                "workspace:inline-task-enter",
            ),
            (
                RaBoundaryStage::WorkspaceInlineTaskReturn,
                "workspace:inline-task-return",
            ),
            (
                RaBoundaryStage::WorkspaceInlineJoinEnter,
                "workspace:inline-join-enter",
            ),
            (
                RaBoundaryStage::WorkspaceInlineJoinReturn,
                "workspace:inline-join-return",
            ),
            (
                RaBoundaryStage::WorkspaceInlineJoinError,
                "workspace:inline-join-error",
            ),
            (
                RaBoundaryStage::WorkspaceInlineLoadReturn,
                "workspace:inline-load-return",
            ),
        ];
        assert_eq!(stages.len(), 29);

        for (stage, label) in stages {
            assert_eq!(
                format_ra_boundary(9, stage as u32, 1, 2),
                format!("[ra-wasi-boundary] id=9 stage={label} value_1=1 value_2=2")
            );
        }
    }

    #[test]
    fn ra_boundary_sink_is_gated_nonblocking_and_accepts_unknown_stages() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        set_debug_terminal_capture(false, Some("1"));

        {
            let _output = DEBUG_TERMINAL_OUTPUT.lock();
            assert_eq!(host_trace_boundary(9, u32::MAX, 1, 2), 0);
            assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 0);
        }

        set_debug_terminal_capture(true, Some("1"));
        {
            let _output = DEBUG_TERMINAL_OUTPUT.lock();
            assert_eq!(host_trace_boundary(9, u32::MAX, 1, 2), 0);
            assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 1);
        }

        assert_eq!(host_trace_boundary(9, u32::MAX, 1, 2), 0);
        let captured = String::from_utf8(DEBUG_TERMINAL_OUTPUT.lock().drain(usize::MAX)).unwrap();
        assert!(captured.contains("id=9 stage=unknown value_1=1 value_2=2"));
        set_debug_terminal_capture(false, Some("1"));
    }

    #[test]
    fn ra_boundary_does_not_append_after_capture_is_reset() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        let _gate_reset = RaBoundaryGateReset;
        set_debug_terminal_capture(true, Some("1"));

        let after_first_gate = Arc::new(Barrier::new(2));
        let resume = Arc::new(Barrier::new(2));
        *DEBUG_RA_BOUNDARY_AFTER_FIRST_GATE.lock() = Some(Arc::new({
            let after_first_gate = Arc::clone(&after_first_gate);
            let resume = Arc::clone(&resume);
            move || {
                after_first_gate.wait();
                resume.wait();
            }
        }));

        let output = DEBUG_TERMINAL_OUTPUT.lock();
        std::thread::scope(|scope| {
            let caller =
                scope.spawn(|| host_trace_boundary(91, RaBoundaryStage::FfiReturn as u32, 0, 2106));
            after_first_gate.wait();
            drop(output);
            set_debug_terminal_capture(false, Some("1"));
            resume.wait();
            assert_eq!(caller.join().unwrap(), 0);
        });

        assert!(!DEBUG_TERMINAL_CAPTURE.load(Ordering::Relaxed));
        assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 0);
        assert_eq!(DEBUG_TERMINAL_OUTPUT.lock().buffered_len(), 0);
    }

    #[test]
    fn ra_boundary_drop_counter_resets_on_capture_transitions() {
        let _rustc_lock = RUSTC_RUN_LOCK.lock();
        set_debug_terminal_capture(true, Some("1"));
        {
            let _output = DEBUG_TERMINAL_OUTPUT.lock();
            assert_eq!(
                host_trace_boundary(9, RaBoundaryStage::FfiEnter as u32, 0, 0),
                0
            );
        }
        assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 1);

        set_debug_terminal_capture(false, Some("1"));
        assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 0);
        DEBUG_RA_BOUNDARY_DROPPED.store(7, Ordering::Relaxed);
        set_debug_terminal_capture(true, Some("1"));
        assert_eq!(DEBUG_RA_BOUNDARY_DROPPED.load(Ordering::Relaxed), 0);
        set_debug_terminal_capture(false, Some("1"));
    }

    #[test]
    fn ra_boundary_trace_id_is_observation_only() {
        assert_eq!(
            request_ra_trace_id(&serde_json::json!({ "trace_id": 9 })),
            Some(9)
        );
        assert_eq!(request_ra_trace_id(&serde_json::json!({})), None);
        assert_eq!(
            request_ra_trace_id(&serde_json::json!({ "trace_id": "9" })),
            None
        );
        assert_eq!(
            request_ra_trace_id(&serde_json::json!({ "trace_id": u64::from(u32::MAX) + 1 })),
            None
        );
    }

    #[test]
    fn lsp_result_pointer_preserves_the_wasm32_bit_pattern() {
        assert_eq!(
            encode_lsp_result_abi(i32::MAX as usize + 1, 7),
            Ok((i32::MIN, 7))
        );
    }

    #[test]
    fn high_bit_lsp_result_pointer_frees_and_reuses_the_allocation() {
        let high_pointer = 0x8000_0000usize;
        let mut allocator = LspResultAllocator::default();
        let (pointer, length) = write_lsp_result_bytes(
            &mut allocator,
            b"high pointer",
            |_| {
                Ok(LspResultRegion {
                    ptr: high_pointer,
                    capacity: 64,
                })
            },
            |_, _| {},
        )
        .unwrap();
        let (abi_pointer, abi_length) = encode_lsp_result_abi(pointer, length).unwrap();

        assert!(abi_pointer < 0);
        assert_eq!(decode_lsp_result_pointer(abi_pointer), high_pointer);
        assert!(allocator.free(decode_lsp_result_pointer(abi_pointer), abi_length as usize));

        let (reused_pointer, _) = write_lsp_result_bytes(
            &mut allocator,
            b"reuse",
            |_| panic!("high allocation was not freed"),
            |_, _| {},
        )
        .unwrap();
        assert_eq!(reused_pointer, high_pointer);
    }
}

#[cfg(test)]
mod startup_sysroot_event_tests {
    use super::{
        EVENT_TYPE_BOOTSTRAP_RUST_SRC, EVENT_TYPE_BOOTSTRAP_TARGET, EVENT_TYPE_LSP,
        SHELL_EVENT_BOOTSTRAP_RUST_SRC, SHELL_EVENT_BOOTSTRAP_TARGET, startup_sysroot_shell_event,
    };

    #[test]
    fn startup_sysroot_events_map_to_their_shell_events_only() {
        assert_eq!(
            startup_sysroot_shell_event(EVENT_TYPE_BOOTSTRAP_RUST_SRC),
            Some(SHELL_EVENT_BOOTSTRAP_RUST_SRC)
        );
        assert_eq!(
            startup_sysroot_shell_event(EVENT_TYPE_BOOTSTRAP_TARGET),
            Some(SHELL_EVENT_BOOTSTRAP_TARGET)
        );
        assert_eq!(startup_sysroot_shell_event(EVENT_TYPE_LSP), None);
        assert_eq!(startup_sysroot_shell_event(0), None);
        assert_eq!(startup_sysroot_shell_event(u32::MAX), None);
    }
}
