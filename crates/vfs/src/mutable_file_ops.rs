//! Candidate atomic mutable-file operations on the existing pinned inode store.
//! Inputs are host-owned bytes: never call guest memory accessors under an inode
//! lock. Descriptor rights, mounted read-only checks, and fd cursor serialization
//! remain the caller's responsibility. Partial descriptor/editor integration is
//! behind mutable-file-clock; path creation and path timestamps are still pending.
use super::mutable_file_clock::{MutableFileClock, resolve_now_flags};
use wasi_virt_layer::__private::wasip1;
use wasi_virt_layer::wasi::file::{
    WasiAddInfo,
    dynamic::{
        inode::{InodeData, InodeId},
        lfs::StandardDynamicLFS,
    },
    stdio::StdIO,
};

/// None means append atomically at the inode's current length. Returns the new
/// write cursor. Empty writes do not extend the file or advance its timestamp.
pub(crate) fn write<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    inode: InodeId,
    offset: Option<usize>,
    bytes: &[u8],
    now: u64,
) -> Result<usize, wasip1::Errno> {
    let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
    let InodeData::File(data) = &node.data else {
        return Err(wasip1::ERRNO_ISDIR);
    };
    let start = offset.unwrap_or(data.len());
    if bytes.is_empty() {
        return Ok(start);
    }
    let end = start.checked_add(bytes.len()).ok_or(wasip1::ERRNO_FBIG)?;
    let time = clock.reserve(now, node.meta.add_info.modification_time())?;
    let InodeData::File(data) = &mut node.data else {
        unreachable!()
    };
    if end > data.len() {
        data.try_reserve(end - data.len())
            .map_err(|_| wasip1::ERRNO_NOMEM)?;
        data.resize(end, 0);
    }
    data[start..end].copy_from_slice(bytes);
    node.meta.add_info.set_modification_time(time);
    node.meta.add_info.set_creation_time(time);
    Ok(end)
}

/// Resize for truncate/set-size, or grow-only for allocation. An unchanged size
/// is a no-op. All fallible checks/allocation precede mutation of visible state.
pub(crate) fn resize<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    inode: InodeId,
    size: u64,
    grow_only: bool,
    now: u64,
) -> Result<(), wasip1::Errno> {
    let size = usize::try_from(size).map_err(|_| wasip1::ERRNO_FBIG)?;
    let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
    let InodeData::File(data) = &node.data else {
        return Err(wasip1::ERRNO_ISDIR);
    };
    if data.len() == size || grow_only && size < data.len() {
        return Ok(());
    }
    let time = clock.reserve(now, node.meta.add_info.modification_time())?;
    let InodeData::File(data) = &mut node.data else {
        unreachable!()
    };
    if size > data.len() {
        data.try_reserve(size - data.len())
            .map_err(|_| wasip1::ERRNO_NOMEM)?;
    }
    data.resize(size, 0);
    node.meta.add_info.set_modification_time(time);
    node.meta.add_info.set_creation_time(time);
    Ok(())
}

/// Whole-file editor replacement: unlike guest writes, identical contents are
/// deliberately unchanged, so repeated Monaco synchronization stays fresh.
pub(crate) fn replace<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    inode: InodeId,
    content: Vec<u8>,
    now: u64,
) -> Result<(), wasip1::Errno> {
    let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
    let InodeData::File(bytes) = &node.data else {
        return Err(wasip1::ERRNO_ISDIR);
    };
    if *bytes == content {
        return Ok(());
    }
    let time = clock.reserve(now, node.meta.add_info.modification_time())?;
    node.data = InodeData::File(content);
    node.meta.add_info.set_modification_time(time);
    node.meta.add_info.set_creation_time(time);
    Ok(())
}

/// Apply explicit times exactly, including backward Cargo dep-info rewinds.
/// NOW fields and the old inode metadata are resolved under the same lock.
pub(crate) fn set_times<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    inode: InodeId,
    atim: u64,
    mtim: u64,
    flags: wasip1::Fstflags,
    now: u64,
) -> Result<(), wasip1::Errno> {
    let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
    let (a, m, f) = resolve_now_flags(
        clock,
        now,
        node.meta.add_info.modification_time(),
        atim,
        mtim,
        flags,
    )?;
    if f & wasip1::FSTFLAGS_ATIM != 0 {
        node.meta.add_info.set_access_time(a);
    }
    if f & wasip1::FSTFLAGS_MTIM != 0 {
        node.meta.add_info.set_modification_time(m);
    }
    Ok(())
}
