//! Opt-in application adapter for guest flags retained by reusable physical workers.
//! Reset only at a new logical guest entry, never during its execution or on exit.
use core::num::NonZero;
use wasi_virt_layer::thread::{ThreadAccess, ThreadRunner, VirtualThread, VirtualThreadPool};

/// Application decides which guest requires resetting, without modifying pinned WVL.
pub(crate) trait ResetGuestEntry: ThreadAccess {
    fn reset_entry_flag(&self);
}

#[derive(Clone, Copy)]
pub(crate) struct CleanGuestAccessor<A: ResetGuestEntry>(pub A, usize);

impl<A: ResetGuestEntry> ThreadAccess for CleanGuestAccessor<A> {
    #[cfg(feature = "guest-lifecycle")]
    fn try_reserve(&self) -> bool {
        crate::guest_lifecycle::guest(self.as_name(), self.1)
            .is_none_or(|(slot, key)| slot.reserve(key))
    }
    #[cfg(feature = "guest-lifecycle")]
    fn with_run(&self, run: impl FnOnce()) {
        if let Some((slot, key)) = crate::guest_lifecycle::guest(self.as_name(), self.1) {
            if slot.may_start(key) {
                slot.contain(key, || crate::guest_outcome::with_epoch(self.1, run));
            }
        } else {
            run();
        }
    }
    #[cfg(feature = "guest-lifecycle")]
    fn end_run(&self) {
        if let Some((slot, key)) = crate::guest_lifecycle::guest(self.as_name(), self.1) {
            slot.retire(key);
        }
    }
    #[cfg(feature = "guest-lifecycle")]
    fn cancel_unqueued(&self) {
        self.end_run();
    }
    fn call_wasi_thread_start(&self, runner: ThreadRunner, id: Option<NonZero<u32>>) {
        self.0.reset_entry_flag();
        #[cfg(feature = "guest-lifecycle")]
        {
            // Recheck after the physical worker's reuse initialization.
            if crate::guest_lifecycle::guest(self.as_name(), self.1)
                .is_none_or(|(slot, key)| slot.may_start(key))
            {
                self.0.call_wasi_thread_start(runner, id);
            }
        }
        #[cfg(not(feature = "guest-lifecycle"))]
        crate::guest_outcome::with_epoch(self.1, || self.0.call_wasi_thread_start(runner, id));
    }
    fn call_thread_start_init(&self) {
        self.0.call_thread_start_init();
    }
    fn as_name(&self) -> &'static str {
        self.0.as_name()
    }
    fn as_usize(&self) -> usize {
        let guest = self.0.as_usize();
        assert!(guest < 16);
        (self.1 << 4) | guest
    }
    fn from_usize(value: usize) -> Self {
        Self(A::from_usize(value & 15), value >> 4)
    }
}

#[cfg(all(test, feature = "guest-lifecycle"))]
mod tests {
    use super::*;
    use crate::{
        ThreadAccessor,
        guest_lifecycle::{CARGO, Origin},
        guest_outcome::{GuestOutcome, current_epoch},
    };

    #[test]
    fn closing_cargo_does_not_capture_lsp_or_an_old_run() {
        let admission = CARGO.admit().unwrap();
        let mut late = None;
        let status = admission.invoke(|| {
            let cargo = CleanGuestAccessor(ThreadAccessor::cargo_opt, current_epoch());
            let queued = CleanGuestAccessor::<ThreadAccessor>::from_usize(cargo.as_usize());
            assert!(queued.try_reserve());
            CARGO.notify(1, 130, Origin::Main);
            assert!(!queued.try_reserve());
            queued.with_run(|| panic!("late run must skip guest initialization"));
            let lsp = CleanGuestAccessor(ThreadAccessor::lsp_opt, 0);
            assert!(lsp.try_reserve());
            let mut ran = false;
            lsp.with_run(|| ran = true);
            assert!(ran);
            lsp.end_run();
            queued.end_run();
            late = Some(queued);
        });
        assert_eq!(status, GuestOutcome::Exited(130));
        assert_eq!(
            CARGO.admit().unwrap().invoke(|| {
                assert!(!late.unwrap().try_reserve());
                CARGO.notify(0, 17, Origin::Main);
            }),
            GuestOutcome::Returned(17)
        );
    }
}

/// Preserve plug_thread!'s generated accessor ABI, adapting only pool dispatch.
pub(crate) struct CleanGuestPool<A: ResetGuestEntry>(pub VirtualThreadPool<CleanGuestAccessor<A>>);
impl<A: ResetGuestEntry> core::ops::Deref for CleanGuestPool<A> {
    type Target = VirtualThreadPool<CleanGuestAccessor<A>>;
    fn deref(&self) -> &Self::Target {
        &self.0
    }
}
impl<A: ResetGuestEntry> VirtualThread<A> for CleanGuestPool<A> {
    fn new_thread(&self, accessor: A, runner: ThreadRunner) -> Option<NonZero<u32>> {
        self.0.new_thread(
            CleanGuestAccessor(accessor, crate::guest_outcome::current_epoch()),
            runner,
        )
    }
}
