//! Opt-in application adapter for guest flags retained by reusable physical workers.
//! Reset only at a new logical guest entry, never during its execution or on exit.
use core::num::NonZero;
use wasi_virt_layer::thread::{ThreadAccess, ThreadRunner, VirtualThread, VirtualThreadPool};

/// Application decides which guest requires resetting, without modifying pinned WVL.
pub(crate) trait ResetGuestEntry: ThreadAccess {
    fn reset_entry_flag(&self);
}

#[derive(Clone, Copy)]
pub(crate) struct CleanGuestAccessor<A: ResetGuestEntry>(pub A);

impl<A: ResetGuestEntry> ThreadAccess for CleanGuestAccessor<A> {
    fn call_wasi_thread_start(&self, runner: ThreadRunner, id: Option<NonZero<u32>>) {
        self.0.reset_entry_flag();
        self.0.call_wasi_thread_start(runner, id);
    }
    fn call_thread_start_init(&self) {
        self.0.call_thread_start_init();
    }
    fn as_name(&self) -> &'static str {
        self.0.as_name()
    }
    fn as_usize(&self) -> usize {
        self.0.as_usize()
    }
    fn from_usize(value: usize) -> Self {
        Self(A::from_usize(value))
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
        self.0.new_thread(CleanGuestAccessor(accessor), runner)
    }
}
