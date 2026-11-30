//! Candidate timestamp policy for mutable VFS files.
//!
//! Not wired into the filesystem yet. Callers must serialize each content change
//! and metadata update with their metadata readers; a clock alone does not make
//! those operations atomic. Explicit timestamps (including Cargo's dep-info
//! rewind) must bypass this clock rather than being clamped to current time.
use std::sync::atomic::{AtomicU64, Ordering};
use wasi_virt_layer::__private::wasip1;

/// A shared clock orders implicit mutations across different inodes even when
/// the host realtime clock has coarse precision or moves backwards.
#[derive(Debug, Default)]
pub(crate) struct MutableFileClock(AtomicU64);

impl MutableFileClock {
    pub(crate) const fn new() -> Self {
        Self(AtomicU64::new(0))
    }

    /// Reserve a strictly increasing implicit modification time before mutation.
    /// `previous` is the old inode mtime. A failed reservation must not modify
    /// contents. Failed filesystem operations may harmlessly consume a tick.
    pub(crate) fn reserve(&self, now_ns: u64, previous: u64) -> Result<u64, wasip1::Errno> {
        let inode_floor = previous.checked_add(1).ok_or(wasip1::ERRNO_OVERFLOW)?;
        let mut observed = self.0.load(Ordering::Relaxed);
        loop {
            let clock_floor = observed.checked_add(1).ok_or(wasip1::ERRNO_OVERFLOW)?;
            let next = now_ns.max(inode_floor).max(clock_floor);
            match self
                .0
                .compare_exchange_weak(observed, next, Ordering::Relaxed, Ordering::Relaxed)
            {
                Ok(_) => return Ok(next),
                Err(actual) => observed = actual,
            }
        }
    }
}

/// Translate WASI *_NOW flags to one explicit time before calling the pinned
/// filesystem. Its existing NOW implementation increments by one from epoch.
/// Validate before consuming a clock tick; leave explicit and omitted times
/// unchanged. The access and modification NOW fields share a single instant.
pub(crate) fn resolve_now_flags(
    clock: &MutableFileClock,
    now_ns: u64,
    old_mtime: u64,
    atim: u64,
    mtim: u64,
    flags: wasip1::Fstflags,
) -> Result<(u64, u64, wasip1::Fstflags), wasip1::Errno> {
    let known = wasip1::FSTFLAGS_ATIM
        | wasip1::FSTFLAGS_ATIM_NOW
        | wasip1::FSTFLAGS_MTIM
        | wasip1::FSTFLAGS_MTIM_NOW;
    if flags & !known != 0
        || flags & wasip1::FSTFLAGS_ATIM != 0 && flags & wasip1::FSTFLAGS_ATIM_NOW != 0
        || flags & wasip1::FSTFLAGS_MTIM != 0 && flags & wasip1::FSTFLAGS_MTIM_NOW != 0
    {
        return Err(wasip1::ERRNO_INVAL);
    }
    let access_now = flags & wasip1::FSTFLAGS_ATIM_NOW != 0;
    let modified_now = flags & wasip1::FSTFLAGS_MTIM_NOW != 0;
    if !access_now && !modified_now {
        return Ok((atim, mtim, flags));
    }
    // An access-time-only update does not need to advance the inode mtime.
    let timestamp = clock.reserve(now_ns, if modified_now { old_mtime } else { 0 })?;
    let mut resolved = flags & !(wasip1::FSTFLAGS_ATIM_NOW | wasip1::FSTFLAGS_MTIM_NOW);
    if access_now {
        resolved |= wasip1::FSTFLAGS_ATIM;
    }
    if modified_now {
        resolved |= wasip1::FSTFLAGS_MTIM;
    }
    Ok((
        if access_now { timestamp } else { atim },
        if modified_now { timestamp } else { mtim },
        resolved,
    ))
}
