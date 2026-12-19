//! A status code alone cannot distinguish a signal, trap or ordinary exit.
use parking_lot::Mutex;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum GuestOutcome {
    Returned(i32),
    Exited(u32),
    Aborted,
    Panicked,
    Cancelled,
    TimedOut,
    RuntimeFailure,
}

impl GuestOutcome {
    pub(crate) fn from_native(kind: i32, code: i32) -> Self {
        match kind {
            0 => Self::Returned(code),
            1 => Self::Exited(code as u32),
            2 => Self::Aborted,
            _ => Self::RuntimeFailure,
        }
    }
    pub(crate) const fn shell_status(self) -> i32 {
        match self {
            Self::Returned(n) => n,
            Self::Exited(n) => n as i32,
            Self::Aborted => 134,
            Self::Panicked => 101,
            Self::Cancelled => 130,
            Self::TimedOut => 124,
            Self::RuntimeFailure => 126,
        }
    }
}

// Tool run locks serialize invocations of each guest. A reused physical worker
// must carry the epoch captured at logical spawn, not look up today's epoch.
struct State {
    epoch: usize,
    active: bool,
    outcome: Option<GuestOutcome>,
}
pub(crate) struct GuestSlot(Mutex<State>);
impl GuestSlot {
    pub(crate) const fn new() -> Self {
        Self(Mutex::new(State {
            epoch: 0,
            active: false,
            outcome: None,
        }))
    }
    fn begin(&self) -> usize {
        let mut state = self.0.lock();
        assert!(!state.active);
        // Four bits of ThreadAccess::as_usize are reserved for guest identity.
        state.epoch = state
            .epoch
            .checked_add(1)
            .filter(|n| *n <= usize::MAX >> 4)
            .expect("guest generation exhausted");
        state.active = true;
        state.outcome = None;
        state.epoch
    }
    fn record(&self, epoch: usize, outcome: GuestOutcome) {
        let mut state = self.0.lock();
        if state.active
            && state.epoch == epoch
            && matches!(state.outcome, None | Some(GuestOutcome::Returned(_)))
        {
            state.outcome = Some(outcome);
        }
    }
    fn finish(&self, epoch: usize) -> GuestOutcome {
        let mut state = self.0.lock();
        assert_eq!(epoch, state.epoch);
        state.active = false;
        state.outcome.take().unwrap_or(GuestOutcome::RuntimeFailure)
    }
    pub(crate) fn invoke(&self, run: impl FnOnce()) -> GuestOutcome {
        let epoch = self.begin();
        struct Finish<'a>(&'a GuestSlot, usize);
        impl Drop for Finish<'_> {
            fn drop(&mut self) {
                self.0.finish(self.1);
            }
        }
        let cleanup = Finish(self, epoch);
        with_epoch(epoch, run);
        std::mem::forget(cleanup);
        self.finish(epoch)
    }
    pub(crate) fn notify(&self, kind: i32, code: i32) -> i32 {
        let outcome = GuestOutcome::from_native(kind, code);
        self.record(current_epoch(), outcome);
        outcome.shell_status()
    }
}
thread_local! { static EPOCH: std::cell::Cell<usize> = const { std::cell::Cell::new(0) }; }
pub(crate) fn current_epoch() -> usize {
    EPOCH.get()
}
pub(crate) fn with_epoch(epoch: usize, run: impl FnOnce()) {
    struct Restore(usize);
    impl Drop for Restore {
        fn drop(&mut self) {
            EPOCH.set(self.0);
        }
    }
    let _restore = Restore(EPOCH.replace(epoch));
    run();
}

#[cfg(test)]
mod tests {
    use super::{GuestOutcome::*, *};

    #[test]
    fn explicit_exit_is_not_a_flag_or_a_cancellation() {
        for code in [0, 1, 101, 130, 999, u32::MAX] {
            let outcome = GuestOutcome::from_native(1, code as i32);
            assert_eq!(outcome, Exited(code));
            assert_eq!(outcome.shell_status(), code as i32);
            assert_ne!(outcome, Cancelled);
        }
        assert_eq!(GuestOutcome::from_native(0, 999), Returned(999));
        assert_eq!(GuestOutcome::from_native(2, 134), Aborted);
        assert_eq!(Aborted.shell_status(), 134);
        assert_eq!(Panicked.shell_status(), 101);
        assert_eq!(Cancelled.shell_status(), 130);
        assert_eq!(TimedOut.shell_status(), 124);
        assert_eq!(RuntimeFailure.shell_status(), 126);
    }

    #[test]
    fn late_thread_result_cannot_replace_a_reused_guest_or_outer_tool() {
        let cargo = GuestSlot::new();
        let rustc = GuestSlot::new();
        let parent = cargo.begin();
        let child = rustc.begin();
        rustc.record(child, Exited(999));
        rustc.record(child, Returned(0));
        assert_eq!(rustc.finish(child), Exited(999));
        let next = rustc.begin();
        rustc.record(child, Aborted);
        rustc.record(next, Returned(0));
        cargo.record(parent, Exited(101));
        assert_eq!(rustc.finish(next), Returned(0));
        assert_eq!(cargo.finish(parent), Exited(101));
    }

    #[test]
    fn late_sibling_notification_during_next_invocation_is_ignored() {
        use std::sync::mpsc::channel;
        use std::time::Duration;

        let slot = GuestSlot::new();
        std::thread::scope(|scope| {
            let (resume, wait) = channel();
            let (sent, done) = channel();
            let shared = &slot;
            let first = slot.invoke(|| {
                let epoch = current_epoch();
                scope.spawn(move || {
                    with_epoch(epoch, || {
                        wait.recv_timeout(Duration::from_secs(2)).unwrap();
                        sent.send(shared.notify(2, 134)).unwrap();
                    });
                });
                slot.notify(1, 999);
            });
            assert_eq!(first, Exited(999));
            let next = slot.invoke(|| {
                resume.send(()).unwrap();
                assert_eq!(done.recv_timeout(Duration::from_secs(2)), Ok(134));
                slot.notify(0, 17);
            });
            assert_eq!(next, Returned(17));
        });
    }

    #[test]
    fn nested_invocations_restore_epoch_even_on_unwind() {
        let cargo = GuestSlot::new();
        let rustc = GuestSlot::new();
        let _ = rustc.invoke(|| {});
        let result = cargo.invoke(|| {
            let parent = current_epoch();
            assert!(
                std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                    rustc.invoke(|| panic!("guest panic"));
                }))
                .is_err()
            );
            assert_eq!(current_epoch(), parent);
            assert_eq!(
                rustc.invoke(|| {
                    let epoch = current_epoch();
                    assert_ne!(epoch, parent);
                    std::thread::scope(|s| {
                        s.spawn(|| {
                            with_epoch(epoch, || {
                                rustc.notify(1, 999);
                            })
                        });
                    });
                    rustc.notify(0, 0);
                }),
                Exited(999)
            );
            cargo.notify(1, 101);
        });
        assert_eq!(result, Exited(101));
        assert_eq!(current_epoch(), 0);
    }

    #[test]
    fn shell_dispatch_returns_command_status_and_restores_the_caller() {
        crate::shell::CURRENT_CONTEXT_ID.set(Some(31));
        let result = crate::shell::dispatch_command(45, vec!["unknown".into()]);
        assert_eq!(result, 127);
        assert_eq!(crate::shell::CURRENT_CONTEXT_ID.get(), Some(31));
        crate::shell::CURRENT_CONTEXT_ID.set(None);
    }
}
