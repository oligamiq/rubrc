use crate::vfs::host::bridge::Downloader;
use crate::*;
use parking_lot::Mutex;
use std::io::Write;
use std::sync::LazyLock;

pub struct VirtualArgsState {
    pub args: Vec<String>,
}

impl<'a> VirtualArgs<'a> for VirtualArgsState {
    type Str = String;
    fn get_args(&mut self) -> &[Self::Str] {
        &self.args
    }
}

pub static VIRTUAL_ARGS: LazyLock<Mutex<VirtualArgsState>> =
    LazyLock::new(|| Mutex::new(VirtualArgsState { args: vec![] }));

// The long-lived analyzer starts outside CARGO_RUN_LOCK. Its WASI size
// query and argv copy must see the same arguments even during `cargo r`.
static LSP_ARGS: LazyLock<Mutex<VirtualArgsState>> =
    LazyLock::new(|| Mutex::new(VirtualArgsState { args: vec![] }));

const DEFAULT_RUSTC_SYSROOT: &str = "/sysroot";

pub fn set_rustc_opt_args(args: &[impl AsRef<str>]) {
    VIRTUAL_ARGS.lock().args = args.iter().map(|s| s.as_ref().to_string()).collect();
}

pub fn set_llvm_opt_args(args: &[impl AsRef<str>]) {
    VIRTUAL_ARGS.lock().args = args.iter().map(|s| s.as_ref().to_string()).collect();
}

pub fn set_lsp_opt_args(args: &[impl AsRef<str>]) {
    LSP_ARGS.lock().args = args.iter().map(|s| s.as_ref().to_string()).collect();
}

pub fn set_cargo_opt_args(args: &[impl AsRef<str>]) {
    VIRTUAL_ARGS.lock().args = args.iter().map(|s| s.as_ref().to_string()).collect();
}

pub fn set_vfs_shell_args(args: &[impl AsRef<str>]) {
    VIRTUAL_ARGS.lock().args = args.iter().map(|s| s.as_ref().to_string()).collect();
}

wasi_virt_layer::plug_args!(
    @dynamic,
    { &mut VIRTUAL_ARGS.lock() },
    rustc_opt,
    llvm_opt,
    vfs_shell,
    cargo_opt
);
wasi_virt_layer::plug_args!(@dynamic, { &mut LSP_ARGS.lock() }, lsp_opt);

#[cfg(test)]
mod argument_isolation_tests {
    use super::*;

    #[test]
    fn cargo_start_does_not_replace_analyzer_startup_arguments() {
        let _guard = crate::CARGO_RUN_LOCK.lock();
        let _rustc = crate::RUSTC_RUN_LOCK.lock();
        set_lsp_opt_args(&["rust-analyzer"]);
        // WASI asks for sizes before copying argv. A different guest must not
        // change either the contents or the required allocation in between.
        let before = LSP_ARGS.lock().args_sizes_get();
        set_cargo_opt_args(&["cargo", "r", "--manifest-path", "/some/long/project/Cargo.toml"]);
        assert_eq!(LSP_ARGS.lock().args_sizes_get(), before);
        assert_eq!(LSP_ARGS.lock().get_args(), ["rust-analyzer"]);
    }

    #[test]
    fn analyzer_start_does_not_replace_cargo_arguments() {
        let _guard = crate::CARGO_RUN_LOCK.lock();
        let _rustc = crate::RUSTC_RUN_LOCK.lock();
        set_cargo_opt_args(&["cargo", "r"]);
        set_lsp_opt_args(&["rust-analyzer"]);
        assert_eq!(VIRTUAL_ARGS.lock().get_args(), ["cargo", "r"]);
    }

    #[test]
    fn child_compiler_does_not_change_analyzer_environment() {
        let _guard = crate::CARGO_RUN_LOCK.lock();
        let _rustc = crate::RUSTC_RUN_LOCK.lock();
        let before = LSP_ENV.lock().get_environ().to_vec();
        let _child = RustcInvocationState::new(vec!["CHILD_ONLY=1".into()], vec!["rustc".into()]);
        assert_eq!(LSP_ENV.lock().get_environ(), before);
    }
}

fn format_size(size: usize) -> String {
    if size < 1024 {
        format!("{} B", size)
    } else if size < 1024 * 1024 {
        format!("{:.1} KB", size as f64 / 1024.0)
    } else {
        format!("{:.1} MB", size as f64 / (1024.0 * 1024.0))
    }
}

pub fn handle_command(context_id: u32, args: Vec<String>) -> i32 {
    if args.is_empty() {
        return 0;
    }
    let cmd = args[0].as_str();
    match cmd {
        "download" => {
            let filename = args.get(1).map(|s| s.as_str()).unwrap_or("");
            if filename.is_empty() {
                println!("Usage: download <filename>");
                return 2;
            }

            let mut current_inode = crate::LFS_ROOT.load(std::sync::atomic::Ordering::Relaxed);
            let mut found_file = true;
            for part in filename.split('/') {
                if part.is_empty() || part == "." {
                    continue;
                }
                let mut found = false;
                if let Ok(entries) = crate::VIRTUAL_FILE_SYSTEM.lfs.read_dir(current_inode) {
                    for (name, child_inode) in entries {
                        if name == part {
                            current_inode = child_inode;
                            found = true;
                            break;
                        }
                    }
                }
                if !found {
                    found_file = false;
                    break;
                }
            }

            if found_file {
                if let Ok(data) = crate::VIRTUAL_FILE_SYSTEM.lfs.read_file(current_inode) {
                    let total_size = data.len();
                    let mut downloaded = 0;
                    let bar_width = 25;

                    Downloader::download_file_start(
                        filename.as_bytes().as_ptr() as usize as i32,
                        filename.len() as u32 as i32,
                    );
                    // The host callback represents bytes as JSON numbers. Keep
                    // each message bounded even for large analyzer snapshots.
                    for chunk in data.chunks(64 * 1024) {
                        Downloader::download_file_chunk(
                            chunk.as_ptr() as usize as i32,
                            chunk.len() as u32 as i32,
                        );
                        downloaded += chunk.len();

                        let progress = (downloaded as f64 / total_size as f64).min(1.0);
                        let filled = (progress * bar_width as f64) as usize;
                        let bar = format!(
                            "{nil:=>filled$}{nil: >empty$}",
                            nil = "",
                            filled = filled,
                            empty = bar_width - filled
                        );

                        print!(
                            "\rDownloading {}: [{}] {:.1}% ({}/{})",
                            filename,
                            bar,
                            progress * 100.0,
                            format_size(downloaded),
                            format_size(total_size)
                        );
                        let _ = std::io::stdout().flush();
                    }
                    Downloader::download_file_end();
                    println!("\nDownload successful.");
                    0
                } else {
                    println!("Failed to read file or not a file: {}", filename);
                    1
                }
            } else {
                println!("File not found: {}", filename);
                1
            }
        }
        "rustc" => {
            let _tool_guard = crate::CARGO_RUN_LOCK.lock();
            let _rustc_guard = crate::RUSTC_RUN_LOCK.lock();
            let mut args = args;
            if !args
                .iter()
                .skip(1)
                .any(|arg| arg == "--sysroot" || arg.starts_with("--sysroot="))
            {
                args.push("--sysroot".to_string());
                args.push(DEFAULT_RUSTC_SYSROOT.to_string());
            }
            let admission = match crate::process::admit_rustc() {
                Ok(admission) => admission,
                Err(error) => return error.shell_status(),
            };
            set_rustc_opt_args(&args);
            crate::run_rustc(admission);
            crate::RUSTC_EXIT_STATUS.load(Ordering::SeqCst)
        }
        "clang" | "llvm" => {
            let _tool_guard = crate::CARGO_RUN_LOCK.lock();
            let _admission = match crate::process::admit_llvm() {
                Ok(admission) => admission,
                Err(error) => return error.shell_status(),
            };
            MEMORY_MANAGER.ensure_once::<crate::llvm_opt>(&LLVM_RESERVE_ONCE, LLVM_CONFIG);
            set_llvm_opt_args(&args);
            crate::llvm_opt::_reset();
            // The generator folds _start into the protected command entry when
            // the guest has a separate main. A synthesized main already calls it.
            #[cfg(feature = "guest-lifecycle")]
            { _admission.invoke(|| { crate::llvm_opt::_main(); }).shell_status() }
            #[cfg(not(feature = "guest-lifecycle"))]
            crate::llvm_opt::_start();
            #[cfg(all(feature = "native-guest-exit", not(feature = "guest-lifecycle")))]
            { crate::process::LLVM.invoke(|| { crate::llvm_opt::_main(); }).shell_status() }
            #[cfg(not(feature = "native-guest-exit"))]
            { crate::llvm_opt::_main().raw() as i32 }
        }
        "cargo" => {
            let _run_guard = crate::CARGO_RUN_LOCK.lock();
            let admission = match crate::process::admit_cargo() {
                Ok(admission) => admission,
                Err(error) => return error.shell_status(),
            };
            set_cargo_opt_args(&args);
            crate::run_cargo_streaming(context_id, admission)
        }
        "rust-analyzer" => {
            if LSP_START_ONCE.is_started() {
                println!("rust-analyzer is already running for the Web editor");
                return 1;
            }
            set_lsp_opt_args(&args);
            MEMORY_MANAGER.ensure_once::<crate::lsp_opt>(&LSP_RESERVE_ONCE, LSP_CONFIG);
            crate::lsp_opt::_reset();
            crate::lsp_opt::_start();
            crate::lsp_opt::_main().raw() as i32
        }
        _ => {
            println!("Unknown command: {cmd}");
            127
        }
    }
}
