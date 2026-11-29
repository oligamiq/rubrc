//! Update editor-written source contents and metadata under one inode lock.
use wasi_virt_layer::__private::wasip1;
use wasi_virt_layer::wasi::file::{
    WasiAddInfo,
    dynamic::{
        inode::{InodeData, InodeId},
        lfs::StandardDynamicLFS,
    },
    stdio::StdIO,
};

/// Preserve unchanged files; changed bytes must become newer than Cargo fingerprints.
/// `now_ns` is UNIX realtime nanoseconds, not a per-file increment from epoch zero.
pub(crate) fn write_workspace_file<S: StdIO + 'static>(
    fs: &StandardDynamicLFS<S>,
    inode: InodeId,
    content: Vec<u8>,
    now_ns: u64,
) -> Result<(), wasip1::Errno> {
    let mut node = fs.inodes.get_mut(&inode).ok_or(wasip1::ERRNO_BADF)?;
    let InodeData::File(bytes) = &mut node.data else {
        return Err(wasip1::ERRNO_ISDIR);
    };
    if *bytes == content {
        return Ok(());
    }
    // Reject an impossible strictly-newer timestamp before mutating content.
    let next = node
        .meta
        .add_info
        .modification_time()
        .checked_add(1)
        .ok_or(wasip1::ERRNO_OVERFLOW)?;
    let timestamp = now_ns.max(next);
    let InodeData::File(bytes) = &mut node.data else {
        unreachable!()
    };
    *bytes = content;
    node.meta.add_info.set_modification_time(timestamp);
    node.meta.add_info.set_creation_time(timestamp);
    Ok(())
}
