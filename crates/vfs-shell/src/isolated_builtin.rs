use std::io::{Read, Write};
use std::sync::atomic::{AtomicU32, Ordering};
use wasi_shell::IoContext;

const CHUNK: usize = 8192;
static NEXT_STAGE: AtomicU32 = AtomicU32::new(1);

// Operands are already tokenized and redirects already opened by wasi-shell.
// File access stays in this session (including its cwd); never send a VFS fd.
pub fn eligible(args: &[String]) -> bool {
    let Some((cmd, rest)) = args.split_first() else {
        return false;
    };
    match cmd.as_str() {
        "echo" | "yes" | "seq" | "basename" | "dirname" => true,
        "cat" => {
            rest.is_empty() || (rest.len() == 1 && (rest[0] == "-" || !rest[0].starts_with('-')))
        }
        "grep" => {
            matches!(rest.split_last(),Some((pattern,flags)) if !pattern.starts_with('-') && flags.iter().all(|s| matches!(s.as_str(),"-i"|"-v"|"--ignore-case"|"--invert-match")))
        }
        "head" => {
            rest.is_empty()
                || (rest.len() == 2
                    && matches!(rest[0].as_str(), "-n" | "--lines")
                    && rest[1].parse::<usize>().is_ok())
        }
        "wc" => rest.is_empty(),
        _ => false,
    }
}

#[cfg(not(test))]
#[link(wasm_import_module = "__wasip1_vfs-host")]
unsafe extern "C" {
    fn vfs_builtin_exchange(
        session: u32,
        run: u32,
        stage: u32,
        action: u32,
        ptr: u32,
        len: u32,
    ) -> i32;
}

#[cfg(test)]
unsafe fn vfs_builtin_exchange(_: u32, _: u32, _: u32, _: u32, _: u32, _: u32) -> i32 {
    0
}

pub fn run(
    session: u32,
    run: u32,
    args: &[String],
    io: &mut IoContext,
) -> Option<Result<(), String>> {
    if run == 0 || !eligible(args) || args.iter().any(|s| s.contains('\0')) {
        return None;
    }
    let stage = NEXT_STAGE
        .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_add(1))
        .ok()?;
    let file = args[0] == "cat" && args.get(1).is_some_and(|s| s != "-");
    let argv = if file {
        vec![args[0].clone()]
    } else {
        args.to_vec()
    };
    let start = argv.join("\0");
    if start.len() > CHUNK {
        return None;
    }
    let mut buf = vec![0u8; CHUNK];
    buf[..start.len()].copy_from_slice(start.as_bytes());
    let exchange = |action: u32, buf: &mut [u8], len: usize| unsafe {
        vfs_builtin_exchange(
            session,
            run,
            stage,
            action,
            buf.as_mut_ptr() as u32,
            len as u32,
        )
    };
    let first = exchange(0, &mut buf, start.len());
    if first == 0 {
        return None;
    }
    let result = (|| {
        let mut input = if file {
            Some(std::fs::File::open(&args[1]).map_err(|e| format!("cat: {}: {e}", args[1]))?)
        } else {
            None
        };
        pump(
            first,
            &mut buf,
            input
                .as_mut()
                .map(|f| f as &mut dyn Read)
                .unwrap_or(&mut *io.stdin),
            &mut *io.stdout,
            &mut *io.stderr,
            exchange,
        )
    })();
    if result.is_err() {
        exchange(3, &mut buf, 0);
    }
    Some(result)
}

// Each exchange acknowledges one drained chunk or answers one stdin request.
// There is no polling: the stage sleeps until I/O, completion or cancellation.
fn pump(
    mut reply: i32,
    buf: &mut [u8],
    input: &mut dyn Read,
    output: &mut dyn Write,
    error: &mut dyn Write,
    mut exchange: impl FnMut(u32, &mut [u8], usize) -> i32,
) -> Result<(), String> {
    loop {
        let value = (reply & 0xffff) as usize;
        match reply >> 16 {
            1 if (1..=CHUNK).contains(&value) => {
                let n = input.read(&mut buf[..value]).map_err(|e| e.to_string())?;
                reply = exchange(1, buf, n);
            }
            kind @ (2 | 3) if (1..=CHUNK).contains(&value) => {
                let out: &mut dyn Write = if kind == 2 { &mut *output } else { &mut *error };
                if let Err(e) = out.write_all(&buf[..value]).and_then(|_| out.flush()) {
                    if kind == 2 && e.kind() == std::io::ErrorKind::BrokenPipe {
                        // head has all it needs. Release the blocked producer
                        // rather than acknowledging another chunk or printing
                        // the channel implementation's disconnect error.
                        exchange(3, buf, 0);
                        return Ok(());
                    }
                    return Err(e.to_string());
                }
                reply = exchange(2, buf, 0);
            }
            4 if value == 0 => return Ok(()),
            4 if value == 130 => return Err("Interrupted".into()),
            4 => return Err(format!("builtin exited with status {value}")),
            _ => return Err("invalid builtin reply".into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{self, Cursor};
    #[test]
    fn full_pipe_interrupt_releases_pump_while_resident_stays_alive() {
        use crate::SessionState;
        use std::sync::{Mutex, mpsc};
        use std::time::Duration;
        let session = SessionState {
            inputs: crate::StageInputs::default(),
            sender: mpsc::channel().0,
            run_id: Mutex::new(15),
            cancellation_token: wasibox_core::CancellationToken::new(),
        };
        let token = session.cancellation_token.clone();
        let (full, filled) = mpsc::channel();
        let (done, ended) = mpsc::channel();
        let (release, held) = mpsc::channel();
        let held = Mutex::new(held);
        let (started, ready) = mpsc::channel();
        let mut reg = wasi_shell::CommandRegistry::new();
        reg.register("producer", move |_, ctx| {
            let mut count = 0;
            let result = pump(
                0x20001,
                &mut [0; CHUNK],
                &mut io::empty(),
                &mut *ctx.stdout,
                &mut io::sink(),
                |action, _, _| {
                    if action == 3 {
                        return 0x40000;
                    }
                    count += 1;
                    if count == 1024 {
                        full.send(()).unwrap();
                    }
                    if ctx.cancel_token.is_cancelled() {
                        0x40082
                    } else {
                        0x20001
                    }
                },
            );
            done.send(count).unwrap();
            result
        });
        reg.register("resident", move |_, ctx| {
            started.send(()).unwrap();
            held.lock().unwrap().recv().unwrap();
            std::hint::black_box(&ctx.stdin);
            Ok(())
        });
        let reg = session.inputs.wrap(reg);
        let task = std::thread::spawn(move || {
            wasi_shell::handle_pipeline(
                "producer | resident",
                Box::new(io::empty()),
                Box::new(io::sink()),
                &reg,
                token,
            )
        });
        ready.recv_timeout(Duration::from_secs(2)).unwrap();
        filled.recv_timeout(Duration::from_secs(2)).unwrap();
        session.interrupt(14);
        assert_eq!(
            ended.recv_timeout(Duration::from_millis(100)),
            Err(mpsc::RecvTimeoutError::Timeout)
        );
        session.interrupt(15);
        let ack = ended.recv_timeout(Duration::from_millis(500));
        assert!(!task.is_finished());
        release.send(()).unwrap();
        assert_eq!(task.join().unwrap(), Err("Interrupted".into()));
        assert_eq!(
            ack,
            Ok(1024),
            "reader must not have to exit to wake a blocked writer"
        );
    }

    #[test]
    fn early_reader_close_releases_sender_without_shell_error() {
        struct Closed;
        impl Write for Closed {
            fn write(&mut self, _: &[u8]) -> io::Result<usize> {
                Err(io::ErrorKind::BrokenPipe.into())
            }
            fn flush(&mut self) -> io::Result<()> {
                Ok(())
            }
        }
        let mut closed = false;
        pump(
            0x20001,
            &mut [0; CHUNK],
            &mut io::empty(),
            &mut Closed,
            &mut io::sink(),
            |action, _, _| {
                assert_eq!(action, 3);
                closed = true;
                0x40000
            },
        )
        .unwrap();
        assert!(closed);
    }

    #[test]
    fn pipeline_file_input_and_redirect_use_parent_handles() {
        let mut input = Cursor::new(b"needle\n");
        let mut redirected = Vec::new();
        let mut buf = [0; CHUNK];
        pump(
            0x10007,
            &mut buf,
            &mut input,
            &mut redirected,
            &mut io::sink(),
            |action, buf, n| {
                if action == 1 {
                    assert_eq!(&buf[..n], b"needle\n");
                    0x20007
                } else {
                    assert_eq!(action, 2);
                    0x40000
                }
            },
        )
        .unwrap();
        assert_eq!(redirected, b"needle\n");
    }
}
