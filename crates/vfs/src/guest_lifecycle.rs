//! One slot per native tool. A callback selects a result; only the outer
//! invocation may certify that the old guest memory can be reused.
use crate::guest_outcome::GuestOutcome;
use parking_lot::{Condvar, Mutex};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Tool {
    Cargo,
    Rustc,
    Llvm,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct GuestKey {
    pub(crate) tool: Tool,
    pub(crate) epoch: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Origin {
    Main,
    Helper,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Wake {
    None,
    Peers,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Phase {
    Idle,
    Preparing,
    Running,
    Closing,
    Finished,
    Quarantined,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
enum Event {
    Closing = 0,
    Progress = 1,
    Finished = 2,
    Unsafe = 3,
}

impl GuestKey {
    // The private farm supplies its generation. Never send a session or run ID.
    #[cfg(all(feature = "guest-lifecycle", target_os = "wasi"))]
    fn report(self, event: Event) -> bool {
        crate::vfs::host::bridge::ChildProcess::guest_drain(
            self.tool.target(),
            self.epoch as u32,
            event as u32,
        ) == 1
    }

    #[cfg(not(all(feature = "guest-lifecycle", target_os = "wasi")))]
    fn report(self, _: Event) -> bool {
        true
    }
}

struct State {
    key: GuestKey,
    phase: Phase,
    outstanding: usize,
    waking: bool,
    monitored: bool,
    main_returned: bool,
    outcome: Option<GuestOutcome>,
}

pub(crate) struct GuestSlot {
    tool: Tool,
    state: Mutex<State>,
    drained: Condvar,
}

#[cfg(feature = "guest-lifecycle")]
pub(crate) static CARGO: GuestSlot = GuestSlot::new(Tool::Cargo);
#[cfg(feature = "guest-lifecycle")]
pub(crate) static RUSTC: GuestSlot = GuestSlot::new(Tool::Rustc);
#[cfg(feature = "guest-lifecycle")]
pub(crate) static LLVM: GuestSlot = GuestSlot::new(Tool::Llvm);

#[cfg(feature = "guest-lifecycle")]
pub(crate) fn guest(name: &str, epoch: usize) -> Option<(&'static GuestSlot, GuestKey)> {
    let (slot, tool) = match name {
        "cargo_opt" => (&CARGO, Tool::Cargo),
        "rustc_opt" => (&RUSTC, Tool::Rustc),
        "llvm_opt" => (&LLVM, Tool::Llvm),
        _ => return None,
    };
    Some((slot, GuestKey { tool, epoch }))
}

/// Owned by the caller holding the tool lock. Dropping *before* invocation
/// rolls back setup, never a running generation. The caller keeps cwd, stdio
/// and arguments installed until `invoke` returns.
pub(crate) struct Admission<'a> {
    slot: &'a GuestSlot,
    key: GuestKey,
}

impl Drop for Admission<'_> {
    fn drop(&mut self) {
        self.slot.cancel_setup(self.key);
    }
}

#[cfg(all(feature = "guest-lifecycle", target_os = "wasi"))]
impl Tool {
    // Build-time checked by the generator. These are not accessor discriminants.
    fn target(self) -> u32 {
        match self {
            Self::Llvm => 0,
            Self::Rustc => 1,
            Self::Cargo => 3,
        }
    }
}

impl Admission<'_> {
    pub(crate) fn invoke(self, run: impl FnOnce()) -> GuestOutcome {
        let (slot, key) = (self.slot, self.key);
        #[cfg(all(feature = "guest-lifecycle", target_os = "wasi"))]
        wasi_virt_layer::wasi::thread::vfs_atomic::open_target(key.tool.target());
        assert!(slot.start(key));
        std::mem::forget(self); // setup rollback no longer applies
        slot.contain(key, || {
            crate::guest_outcome::with_epoch(key.epoch, run);
            slot.finish_main(key)
        })
    }
}

impl GuestSlot {
    // A Rust unwind must not reach the caller's stdio/cwd/tool lock guards.
    // A real Wasm trap skips Rust unwinding and is reported by the JS boundary.
    pub(crate) fn contain<T>(&self, key: GuestKey, run: impl FnOnce() -> T) -> T {
        match std::panic::catch_unwind(std::panic::AssertUnwindSafe(run)) {
            Ok(value) => value,
            Err(payload) => {
                std::mem::forget(payload);
                self.retain(key)
            }
        }
    }

    fn retain(&self, key: GuestKey) -> ! {
        self.state.lock().phase = Phase::Quarantined;
        key.report(Event::Unsafe);
        // Never drop the outer guards, including after spurious wakeups.
        let mut state = self.state.lock();
        loop {
            self.drained.wait(&mut state);
        }
    }

    pub(crate) fn admit(&self) -> Result<Admission<'_>, GuestOutcome> {
        Ok(Admission {
            slot: self,
            key: self.prepare()?,
        })
    }

    pub(crate) fn notify(&self, kind: i32, code: i32, origin: Origin) -> i32 {
        let key = GuestKey {
            tool: self.tool,
            epoch: crate::guest_outcome::current_epoch(),
        };
        let outcome = GuestOutcome::from_native(kind, code);
        if self.close(key, outcome, origin) == Wake::Peers {
            #[cfg(all(feature = "guest-lifecycle", target_os = "wasi"))]
            wasi_virt_layer::wasi::thread::vfs_atomic::close_target(key.tool.target());
            // Publish and wake first; never hold the slot or WAIT_MAP over IPC.
            if !key.report(Event::Closing) {
                self.retain(key);
            }
            self.wake_done(key);
        }
        outcome.shell_status()
    }

    pub(crate) const fn new(tool: Tool) -> Self {
        Self {
            tool,
            state: Mutex::new(State {
                key: GuestKey { tool, epoch: 0 },
                phase: Phase::Idle,
                outstanding: 0,
                waking: false,
                monitored: false,
                main_returned: false,
                outcome: None,
            }),
            drained: Condvar::new(),
        }
    }

    pub(crate) fn prepare(&self) -> Result<GuestKey, GuestOutcome> {
        let mut s = self.state.lock();
        if !matches!(s.phase, Phase::Idle | Phase::Finished) {
            return Err(GuestOutcome::RuntimeFailure);
        }
        if s.key.epoch == usize::MAX >> 4 {
            s.phase = Phase::Quarantined;
            return Err(GuestOutcome::RuntimeFailure);
        }
        s.key.epoch += 1;
        s.phase = Phase::Preparing;
        s.main_returned = false;
        s.monitored = false;
        s.outcome = None;
        Ok(s.key)
    }

    pub(crate) fn cancel_setup(&self, key: GuestKey) {
        let mut s = self.state.lock();
        if s.key == key && s.phase == Phase::Preparing {
            s.phase = Phase::Finished;
        }
    }

    pub(crate) fn start(&self, key: GuestKey) -> bool {
        let mut s = self.state.lock();
        if s.key != key || s.phase != Phase::Preparing {
            return false;
        }
        s.phase = Phase::Running;
        true
    }

    pub(crate) fn reserve(&self, key: GuestKey) -> bool {
        let mut s = self.state.lock();
        if s.key != key || s.phase != Phase::Running {
            return false;
        }
        let Some(count) = s.outstanding.checked_add(1) else {
            return false;
        };
        s.outstanding = count;
        true
    }

    pub(crate) fn may_start(&self, key: GuestKey) -> bool {
        let s = self.state.lock();
        s.key == key && s.phase == Phase::Running && s.outstanding != 0
    }

    pub(crate) fn retire(&self, key: GuestKey) {
        let mut s = self.state.lock();
        if s.key != key || s.outstanding == 0 {
            // An old *notification* is harmless; an unaccounted running thread is not.
            s.phase = Phase::Quarantined;
            let current = s.key;
            drop(s);
            current.report(Event::Unsafe);
            return;
        }
        if s.monitored && !s.waking && (s.outstanding > 1 || !s.main_returned) {
            // Retain this reservation through the callback, so a late progress
            // cannot race a successful finish or entry into the next epoch.
            drop(s);
            if !key.report(Event::Progress) {
                self.retain(key);
            }
            s = self.state.lock();
        }
        s.outstanding -= 1;
        self.signal_if_drained(&s);
    }

    /// The first closer owns the wake. Do not hold this mutex over WVL calls.
    pub(crate) fn close(&self, key: GuestKey, outcome: GuestOutcome, origin: Origin) -> Wake {
        let mut s = self.state.lock();
        if s.key != key || !matches!(s.phase, Phase::Running | Phase::Closing) {
            return Wake::None;
        }
        if origin == Origin::Helper && matches!(outcome, GuestOutcome::Returned(_)) {
            return Wake::None;
        }
        if matches!(s.outcome, None | Some(GuestOutcome::Returned(_))) {
            s.outcome = Some(outcome);
        }
        if s.phase == Phase::Closing {
            return Wake::None;
        }
        s.phase = Phase::Closing;
        if origin == Origin::Helper || s.outstanding != 0 {
            s.waking = true;
            s.monitored = true;
            Wake::Peers
        } else {
            Wake::None
        }
    }

    pub(crate) fn wake_done(&self, key: GuestKey) {
        let mut s = self.state.lock();
        if s.key != key || s.phase != Phase::Closing || !s.waking {
            return;
        }
        s.waking = false;
        self.signal_if_drained(&s);
    }

    fn signal_if_drained(&self, s: &State) {
        if s.main_returned && s.outstanding == 0 && !s.waking {
            self.drained.notify_one();
        }
    }

    pub(crate) fn is_quarantined(&self) -> bool {
        self.state.lock().phase == Phase::Quarantined
    }

    /// Must be called by the unique outer owner after the guest has returned.
    /// Never infer completion on a missing callback or on unwind.
    pub(crate) fn finish_main(&self, key: GuestKey) -> GuestOutcome {
        self.try_finish(key, |event| key.report(event))
            .unwrap_or_else(|| self.retain(key))
    }

    fn try_finish(&self, key: GuestKey, report: impl Fn(Event) -> bool) -> Option<GuestOutcome> {
        let mut s = self.state.lock();
        if s.key != key || s.phase != Phase::Closing || s.main_returned {
            s.phase = Phase::Quarantined;
            return None;
        }
        s.main_returned = true;
        if s.monitored && !s.waking && s.outstanding != 0 {
            drop(s);
            if !report(Event::Progress) {
                return None;
            }
            s = self.state.lock();
        }
        while s.phase == Phase::Closing && (s.outstanding != 0 || s.waking) {
            self.drained.wait(&mut s);
        }
        if s.phase != Phase::Closing {
            return None;
        }
        if s.monitored {
            drop(s);
            let accepted = report(Event::Finished);
            s = self.state.lock();
            if !accepted || s.phase != Phase::Closing || s.key != key {
                s.phase = Phase::Quarantined;
                return None;
            }
        }
        s.phase = Phase::Finished;
        s.outcome.take()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::guest_outcome::GuestOutcome::*;
    use std::sync::mpsc::channel;
    use std::time::Duration;

    fn running(slot: &GuestSlot) -> GuestKey {
        let key = slot.prepare().unwrap();
        assert!(!slot.reserve(key));
        slot.start(key);
        key
    }

    #[cfg(not(target_os = "wasi"))]
    #[test]
    fn unwind_never_releases_outer_borrows() {
        // Keep the deliberately parked execution in its own test process.
        const CHILD: &str = "RUBRC_UNWIND_RETENTION_CHILD";
        if std::env::var_os(CHILD).is_none() {
            let status = std::process::Command::new(std::env::current_exe().unwrap())
                .args([
                    "--exact",
                    "guest_lifecycle::tests::unwind_never_releases_outer_borrows",
                ])
                .env(CHILD, "1")
                .status()
                .unwrap();
            assert!(status.success());
            return;
        }
        let slot: &'static GuestSlot = Box::leak(Box::new(GuestSlot::new(Tool::Rustc)));
        let lock: &'static Mutex<()> = Box::leak(Box::new(Mutex::new(())));
        let (send, recv) = channel();
        let thread = std::thread::spawn(move || {
            let _guard = lock.lock();
            let admission = slot.admit().unwrap();
            admission.invoke(|| {
                send.send(()).unwrap();
                panic!("guest unwind");
            });
        });
        recv.recv_timeout(Duration::from_secs(2)).unwrap();
        let deadline = std::time::Instant::now() + Duration::from_secs(2);
        while !slot.is_quarantined() {
            assert!(std::time::Instant::now() < deadline, "unwind escaped");
            std::thread::yield_now();
        }
        assert!(lock.try_lock().is_none());
        assert!(!thread.is_finished());
        assert!(slot.admit().is_err());
    }

    #[test]
    fn host_refusal_is_not_a_finished_generation() {
        let slot = GuestSlot::new(Tool::Llvm);
        let key = running(&slot);
        assert!(slot.reserve(key));
        assert_eq!(slot.close(key, Exited(999), Origin::Main), Wake::Peers);
        slot.wake_done(key);
        slot.retire(key);
        assert_eq!(
            slot.try_finish(key, |event| {
                assert_eq!(event, Event::Finished);
                assert!(slot.prepare().is_err(), "slot unlocked before host ack");
                false
            }),
            None
        );
        assert!(slot.is_quarantined());
        assert!(slot.admit().is_err());
    }

    #[test]
    fn ordinary_return_bypasses_host_watchdog() {
        let slot = GuestSlot::new(Tool::Cargo);
        let key = running(&slot);
        assert_eq!(slot.close(key, Returned(0), Origin::Main), Wake::None);
        assert_eq!(
            slot.try_finish(key, |_| panic!("unexpected host callback")),
            Some(Returned(0))
        );
    }

    #[test]
    fn first_terminal_wins() {
        let slot = GuestSlot::new(Tool::Cargo);
        let key = running(&slot);
        assert!(slot.reserve(key));
        assert_eq!(slot.close(key, Returned(0), Origin::Main), Wake::Peers);
        assert_eq!(slot.close(key, Exited(130), Origin::Helper), Wake::None);
        assert_eq!(slot.close(key, Aborted, Origin::Helper), Wake::None);
        slot.wake_done(key);
        slot.retire(key);
        let result = slot.finish_main(key);
        assert_eq!(result, Exited(130));
        assert_ne!(result, Cancelled);
    }

    #[test]
    fn pending_blocks_reuse() {
        for wake_first in [true, false] {
            let slot = GuestSlot::new(Tool::Rustc);
            let key = running(&slot);
            assert!(slot.reserve(key));
            assert_eq!(slot.close(key, Exited(999), Origin::Helper), Wake::Peers);
            assert!(!slot.reserve(key));
            std::thread::scope(|scope| {
                let (send, recv) = channel();
                let shared = &slot;
                scope.spawn(move || send.send(shared.finish_main(key)).unwrap());
                if wake_first {
                    slot.wake_done(key);
                } else {
                    slot.retire(key);
                }
                assert!(recv.recv_timeout(Duration::from_millis(30)).is_err());
                assert!(slot.prepare().is_err());
                if wake_first {
                    slot.retire(key);
                } else {
                    slot.wake_done(key);
                }
                assert_eq!(recv.recv_timeout(Duration::from_secs(2)), Ok(Exited(999)));
            });
            let next = running(&slot);
            assert!(!slot.reserve(key));
            assert_eq!(slot.close(key, Aborted, Origin::Helper), Wake::None);
            assert_eq!(slot.close(next, Returned(17), Origin::Main), Wake::None);
            assert_eq!(slot.finish_main(next), Returned(17));
        }
    }

    #[test]
    fn normal_retirement_and_nested_tools_do_not_end_parent() {
        let parent = GuestSlot::new(Tool::Cargo);
        let child = GuestSlot::new(Tool::Rustc);
        let cargo = running(&parent);
        for code in [0, 1, 101, 130, 999, u32::MAX] {
            let rustc = running(&child);
            assert!(!parent.reserve(rustc));
            assert!(parent.reserve(cargo));
            parent.retire(cargo);
            assert_eq!(child.close(rustc, Exited(code), Origin::Main), Wake::None);
            assert_eq!(child.finish_main(rustc), Exited(code));
        }
        assert_eq!(parent.close(cargo, Returned(0), Origin::Main), Wake::None);
        assert_eq!(parent.finish_main(cargo), Returned(0));
    }

    #[test]
    fn dispatch_after_close_skips_both_init_and_entry() {
        let slot = GuestSlot::new(Tool::Llvm);
        let key = running(&slot);
        assert!(slot.reserve(key));
        assert!(slot.may_start(key));
        assert_eq!(slot.close(key, Aborted, Origin::Main), Wake::Peers);
        assert!(!slot.may_start(key));
        slot.retire(key);
        slot.wake_done(key);
        assert_eq!(slot.finish_main(key), Aborted);
        assert!(!slot.may_start(key));
    }

    #[test]
    fn failed_setup_can_retry_but_corrupt_accounting_cannot() {
        let slot = GuestSlot::new(Tool::Llvm);
        let key = slot.prepare().unwrap();
        slot.cancel_setup(key);
        let key = running(&slot);
        slot.retire(key); // No reservation: never infer quiescence.
        assert_eq!(slot.prepare(), Err(RuntimeFailure));
        assert!(!slot.reserve(key));
        assert!(slot.is_quarantined());
    }
}
