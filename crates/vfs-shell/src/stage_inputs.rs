//! Keep the receiving end of every stage reachable while its command runs.
//! wasi-shell's bounded SyncSender cannot observe cancellation once send blocks;
//! dropping its reader disconnects it without interrupting the resident command.
use std::io::{self, Read};
use std::sync::{Arc, Mutex, Weak};
use wasi_shell::CommandRegistry;
use wasibox_core::CancellationToken;

type Reader = Box<dyn Read + Send>;
type Slot = Mutex<Option<Reader>>;

#[derive(Clone, Default)]
pub(super) struct StageInputs(Arc<Mutex<Vec<Weak<Slot>>>>);

impl StageInputs {
    pub(super) fn wrap(&self, registry: CommandRegistry) -> CommandRegistry {
        let inputs = self.clone();
        let mut wrapper = CommandRegistry::new();
        wrapper.set_fallback(move |args, io| {
            let mut slots = inputs.0.lock().unwrap();
            // Serialize registration with disconnect, including late stage starts.
            if io.cancel_token.is_cancelled() {
                return Err("Interrupted".into());
            }
            let reader = std::mem::replace(&mut io.stdin, Box::new(io::empty()));
            let slot = Arc::new(Mutex::new(Some(reader)));
            slots.retain(|s| s.strong_count() != 0);
            slots.push(Arc::downgrade(&slot));
            drop(slots);
            io.stdin = Box::new(StageInput {
                slot,
                token: io.cancel_token.clone(),
            });
            registry.execute(args, io)
        });
        wrapper
    }

    /// The session token must already be cancelled. Weak references preserve EOF
    /// and normal early-close behaviour when a stage returns before its peers.
    pub(super) fn disconnect(&self) {
        let slots = std::mem::take(&mut *self.0.lock().unwrap());
        for slot in slots.into_iter().filter_map(|s| s.upgrade()) {
            slot.lock().unwrap().take();
        }
    }
}

struct StageInput {
    slot: Arc<Slot>,
    token: CancellationToken,
}

impl Read for StageInput {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        // Never hold the slot lock across a blocking read. Active pipe reads
        // already observe the session token, and terminal reads have a wake event.
        let Some(mut reader) = self.slot.lock().unwrap().take() else {
            return Ok(0);
        };
        let result = reader.read(buf);
        let mut slot = self.slot.lock().unwrap();
        if !self.token.is_cancelled() {
            *slot = Some(reader);
        }
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use std::time::Duration;
    use wasi_shell::IoContext;

    #[test]
    fn interrupt_does_not_wait_for_an_active_read_or_reinstall_its_reader() {
        struct Held(mpsc::Sender<()>, mpsc::Receiver<()>);
        impl Read for Held {
            fn read(&mut self, _: &mut [u8]) -> io::Result<usize> {
                self.0.send(()).unwrap();
                self.1.recv_timeout(Duration::from_secs(2)).unwrap();
                Ok(0)
            }
        }
        let (start, ready) = mpsc::channel();
        let (release, held) = mpsc::channel();
        let mut reg = CommandRegistry::new();
        reg.register("read", |_, ctx| {
            assert_eq!(ctx.stdin.read(&mut [0]).unwrap(), 0);
            // A second read must not enter the held input again.
            assert_eq!(ctx.stdin.read(&mut [0]).unwrap(), 0);
            Ok(())
        });
        let inputs = StageInputs::default();
        let reg = inputs.wrap(reg);
        let mut io = IoContext::new(
            Box::new(Held(start, held)),
            Box::new(io::sink()),
            Box::new(io::sink()),
        );
        let token = io.cancel_token.clone();
        let task = std::thread::spawn(move || reg.execute(&["read".into()], &mut io));
        ready.recv_timeout(Duration::from_secs(2)).unwrap();
        token.cancel();
        inputs.disconnect();
        release.send(()).unwrap();
        task.join().unwrap().unwrap();
    }

    #[test]
    fn late_registration_is_rejected_without_affecting_next_run() {
        let inputs = StageInputs::default();
        let mut registry = CommandRegistry::new();
        registry.register("read", |_, io| {
            let mut data = Vec::new();
            io.stdin.read_to_end(&mut data).unwrap();
            assert_eq!(data, b"ok");
            Ok(())
        });
        let registry = inputs.wrap(registry);
        let mut io = IoContext::new(
            Box::new(&b"ok"[..]),
            Box::new(io::sink()),
            Box::new(io::sink()),
        );
        let args = ["read".into()];
        io.cancel_token.cancel();
        inputs.disconnect();
        assert_eq!(registry.execute(&args, &mut io), Err("Interrupted".into()));
        io.cancel_token.reset();
        registry.execute(&args, &mut io).unwrap();
    }
}
