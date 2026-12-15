//! Candidate atomic mutable-file operations on the existing pinned inode store.
//! Inputs are host-owned bytes: never call guest memory accessors under an inode
//! lock. Descriptor rights, mounted read-only checks, and fd cursor serialization
//! remain the caller's responsibility. Partial descriptor/editor integration is
//! behind mutable-file-clock; directory metadata retains the pinned semantics.
use super::mutable_file_clock::{MutableFileClock, resolve_now_flags};
use wasi_virt_layer::__private::wasip1;
use wasi_virt_layer::wasi::file::{
    DefaultAddInfo, WasiAddInfo,
    dynamic::{
        inode::{Inode, InodeData, InodeId, InodeMetadata},
        lfs::StandardDynamicLFS,
    },
    stdio::StdIO,
};

/// Publish a fully timestamped regular file. Allocate before locking the parent:
/// DashMap parent/child shards may coincide, so nested inode guards can deadlock.
/// A raced existing name is never overwritten; the unlinked candidate is removed
/// only after dropping the parent guard. Caller retries lookup on EXIST.
pub(crate) fn create_file<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    parent: InodeId,
    name: &str,
    content: Vec<u8>,
    rights: wasip1::Rights,
    now: u64,
) -> Result<InodeId, wasip1::Errno> {
    if name.is_empty() || name == "." || name == ".." || name.contains('/') || name.contains('\0') {
        return Err(wasip1::ERRNO_INVAL);
    }
    let time = clock.reserve(now, 0)?;
    let inode = fs.allocate_inode(Inode {
        meta: InodeMetadata::new(
            wasip1::FILETYPE_REGULAR_FILE,
            rights,
            DefaultAddInfo {
                atim: time,
                mtim: time,
                ctim: time,
            },
        ),
        data: InodeData::File(content),
    });
    let result = {
        match fs.inodes.get_mut(&parent) {
            None => Err(wasip1::ERRNO_BADF),
            Some(mut parent_node) => match &mut parent_node.data {
                InodeData::Dir(entries) => {
                    if entries.contains_key(name) {
                        Err(wasip1::ERRNO_EXIST)
                    } else {
                        entries.insert(name.into(), inode);
                        Ok(inode)
                    }
                }
                _ => Err(wasip1::ERRNO_NOTDIR),
            },
        }
    };
    if result.is_err() {
        fs.inodes.remove(&inode);
    }
    result
}

/// Open a regular-file path using the pinned resolver on host-owned bytes.
/// Directory creation remains delegated by the caller. Existing files are not
/// touched by CREAT alone. Truncation uses the same atomic data/metadata path.
pub(crate) fn open_file<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    clock: &MutableFileClock,
    directory: InodeId,
    path: &[u8],
    flags: wasip1::Oflags,
    rights: wasip1::Rights,
    now: u64,
) -> Result<InodeId, wasip1::Errno> {
    use wasi_virt_layer::__private::__self;
    let lookup = || fs.get_inode_for_path::<__self>(&directory, path.as_ptr(), path.len());
    let existing = lookup();
    let inode = if let Some(inode) = existing {
        if flags & wasip1::OFLAGS_EXCL != 0 {
            return Err(wasip1::ERRNO_EXIST);
        }
        inode
    } else {
        if flags & wasip1::OFLAGS_CREAT == 0 {
            return Err(wasip1::ERRNO_NOENT);
        }
        let text = std::str::from_utf8(path).map_err(|_| wasip1::ERRNO_ILSEQ)?;
        // std::path removes trailing `/.`, unlike the pinned parent resolver.
        // A missing final special component must not create a regular file.
        if matches!(
            text.trim_end_matches('/').rsplit('/').next(),
            Some("." | ".." | "")
        ) {
            return Err(wasip1::ERRNO_NOENT);
        }
        let path = std::path::Path::new(text);
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or(wasip1::ERRNO_INVAL)?;
        let parent_path = path.parent().and_then(|p| p.to_str()).unwrap_or("");
        let parent = if parent_path.is_empty() {
            directory
        } else {
            fs.get_inode_for_path::<__self>(&directory, parent_path.as_ptr(), parent_path.len())
                .ok_or(wasip1::ERRNO_NOENT)?
        };
        match create_file(fs, clock, parent, name, Vec::new(), rights, now) {
            Ok(inode) => inode,
            Err(e) if e == wasip1::ERRNO_EXIST && flags & wasip1::OFLAGS_EXCL == 0 => {
                lookup().ok_or(wasip1::ERRNO_NOENT)?
            }
            Err(e) => return Err(e),
        }
    };
    if flags & wasip1::OFLAGS_TRUNC != 0 {
        // Match the pinned resolver's non-file handling; never clear then stamp.
        let regular = fs.metadata(inode)?.filetype == wasip1::FILETYPE_REGULAR_FILE;
        if regular {
            let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
            let time = clock.reserve(now, node.meta.add_info.modification_time())?;
            if let InodeData::File(bytes) = &mut node.data {
                bytes.clear();
            }
            node.meta.add_info.set_modification_time(time);
            node.meta.add_info.set_creation_time(time);
        }
    }
    Ok(inode)
}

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
