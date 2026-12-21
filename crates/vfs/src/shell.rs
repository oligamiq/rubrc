use wasi_virt_layer::memory::WasmAccess as _;

use crate::vfs_shell;

// ----------------------------------------------------------
// Imports from vfs-shell: all scalar-only, no raw pointers
// ----------------------------------------------------------

#[link(wasm_import_module = "wasip1_vfs_vfs-shell")]
unsafe extern "C" {
    /// Get pointer (in vfs-shell's memory) to the command args buffer
    pub fn vfs_shell_get_cmd_args_ptr() -> u32;
    /// Get length of the command args buffer
    pub fn vfs_shell_get_cmd_args_len() -> u32;

    /// Allocate a buffer in vfs-shell's memory (returns address as u32)
    pub fn vfs_shell_alloc_buf(len: u32) -> u32;
    /// Free a buffer in vfs-shell's memory
    pub fn vfs_shell_free_buf(ptr: u32, len: u32);

    /// Write stdout: ptr/len refer to vfs-shell's own memory
    pub fn vfs_shell_write_stdout(id: u32, ptr: u32, len: u32) -> u32;
    /// Write stderr: ptr/len refer to vfs-shell's own memory
    pub fn vfs_shell_write_stderr(id: u32, ptr: u32, len: u32) -> u32;
    pub fn vfs_shell_child_interrupted(id: u32, session_id: u32, run_id: u32);

    /// Dispatch an event to vfs-shell
    pub fn vfs_shell_dispatch(session_id: u32, event_type: u32, arg1: u32, arg2: u32);
    pub fn vfs_shell_startup_sysroot_load_state(kind: u32) -> u32;
    pub fn vfs_shell_startup_sysroot_error_code(kind: u32) -> u32;
    pub fn vfs_shell_additional_sysroot_register() -> u32;
    pub fn vfs_shell_additional_sysroot_state(request_id: u32) -> u32;
    pub fn vfs_shell_additional_sysroot_error_code(request_id: u32) -> u32;
    pub fn vfs_shell_additional_sysroot_cancel(request_id: u32) -> u32;
    pub fn vfs_shell_additional_sysroot_release(request_id: u32) -> u32;
}

thread_local! {
    pub static CURRENT_CONTEXT_ID: std::cell::Cell<Option<u32>> = std::cell::Cell::new(None);
    pub static CURRENT_RUN_ID: std::cell::Cell<u32> = const { std::cell::Cell::new(0) };
    pub static CURRENT_SESSION_ID: std::cell::Cell<u32> = std::cell::Cell::new(0);
}

pub(crate) fn write_context_output(
    id: u32,
    stderr: bool,
    buf: &[u8],
) -> Result<usize, wasi_virt_layer::__private::wasip1::Errno> {
    let len =
        u32::try_from(buf.len()).map_err(|_| wasi_virt_layer::__private::wasip1::ERRNO_OVERFLOW)?;
    let shell_ptr = unsafe { vfs_shell_alloc_buf(len) };
    vfs_shell::memcpy(shell_ptr as *mut u8, buf);
    let written = unsafe {
        if stderr {
            vfs_shell_write_stderr(id, shell_ptr, len)
        } else {
            vfs_shell_write_stdout(id, shell_ptr, len)
        }
    };
    unsafe { vfs_shell_free_buf(shell_ptr, len) };
    Ok(written as usize)
}

#[unsafe(no_mangle)]
pub extern "C" fn vfs_set_current_session_id(session_id: u32) {
    CURRENT_SESSION_ID.with(|id| id.set(session_id));
}

#[unsafe(no_mangle)]
pub extern "C" fn vfs_shell_execution(session_id: u32, run_id: u32, active: u32) {
    crate::vfs::host::bridge::ChildProcess::shell_execution(session_id, run_id, active);
}

/// The guest lends an 8 KiB buffer. Copy only the initialized prefix in
/// either direction, never passing a shell address to a host import.
#[unsafe(no_mangle)]
pub extern "C" fn vfs_builtin_exchange(
    session: u32,
    run: u32,
    stage: u32,
    action: u32,
    ptr: u32,
    len: u32,
) -> i32 {
    const CHUNK: usize = 8192;
    if len as usize > CHUNK {
        return -1;
    }
    let mut data = vec![0u8; CHUNK];
    if len > 0 {
        data[..len as usize].copy_from_slice(&vfs_shell::get_array(ptr as *const u8, len as usize));
    }
    let reply = crate::vfs::host::bridge::ChildProcess::builtin_exchange(
        session,
        run,
        stage,
        action,
        data.as_mut_ptr() as i32,
        len,
    );
    if matches!(reply >> 16, 2 | 3) {
        let size = (reply & 0xffff) as usize;
        if size > CHUNK {
            return -1;
        }
        vfs_shell::memcpy(ptr as *mut u8, &data[..size]);
    }
    reply
}

/// Called by vfs-shell via C-ABI using scalar identifiers.
/// Reads args from vfs-shell's memory using vfs_shell::memcpy_to.
#[unsafe(no_mangle)]
pub extern "C" fn vfs_execute_command(context_id: u32, run_id: u32) -> i32 {
    // 1. Get args pointer+length from vfs-shell (scalars)
    let args_ptr = unsafe { vfs_shell_get_cmd_args_ptr() } as *const u8;
    let args_len = unsafe { vfs_shell_get_cmd_args_len() } as usize;

    // 2. Copy args from vfs-shell's memory into our local buffer
    let args_data = vfs_shell::get_array(args_ptr, args_len);
    let args_string = String::from_utf8_lossy(&args_data);
    let args_vec: Vec<String> = args_string.split('\0').map(String::from).collect();

    // 3. Execute command with context_id for stdout/stderr routing
    let previous = CURRENT_RUN_ID.replace(run_id);
    let status = dispatch_command(context_id, args_vec);
    CURRENT_RUN_ID.set(previous);
    status
}

pub(crate) fn dispatch_command(context_id: u32, args_vec: Vec<String>) -> i32 {
    struct Restore(Option<u32>);
    impl Drop for Restore {
        fn drop(&mut self) {
            CURRENT_CONTEXT_ID.set(self.0);
        }
    }
    let _restore = Restore(CURRENT_CONTEXT_ID.replace(Some(context_id)));
    crate::debug_trace(&format!("command:start {}", args_vec.join(" ")));
    let status = crate::command::handle_command(context_id, args_vec);
    crate::debug_trace("command:return");
    status
}
