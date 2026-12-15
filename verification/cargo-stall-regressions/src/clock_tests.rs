use super::mutable_file_clock::{MutableFileClock, resolve_now_flags};
use wasi_virt_layer::__private::{__self, wasip1};
use wasi_virt_layer::wasi::file::{
    WasiAddInfo, Wasip1LFSBase, dynamic::lfs::StandardDynamicLFS, stdio::DefaultStdIO,
};

#[test]
fn cross_inode_same_tick_and_backward_clock_are_ordered() {
    let clock = MutableFileClock::new();
    assert_eq!(clock.reserve(1000, 0), Ok(1000));
    assert_eq!(clock.reserve(1000, 0), Ok(1001));
    assert_eq!(clock.reserve(900, 0), Ok(1002));
    assert_eq!(clock.reserve(900, 5000), Ok(5001));
}

#[test]
fn concurrent_reservations_are_unique_and_contiguous() {
    let clock = MutableFileClock::new();
    let values = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..32)
            .map(|_| scope.spawn(|| clock.reserve(1000, 0).unwrap()))
            .collect();
        handles
            .into_iter()
            .map(|h| h.join().unwrap())
            .collect::<Vec<_>>()
    });
    let mut values = values;
    values.sort_unstable();
    assert_eq!(values, (1000..1032).collect::<Vec<_>>());
}

#[test]
fn overflow_and_invalid_flags_fail_without_consuming_ticks() {
    let clock = MutableFileClock::new();
    assert_eq!(clock.reserve(10, u64::MAX), Err(wasip1::ERRNO_OVERFLOW));
    for flags in [
        wasip1::FSTFLAGS_ATIM | wasip1::FSTFLAGS_ATIM_NOW,
        wasip1::FSTFLAGS_MTIM | wasip1::FSTFLAGS_MTIM_NOW,
        0x8000,
    ] {
        assert_eq!(
            resolve_now_flags(&clock, 10, 0, 0, 0, flags),
            Err(wasip1::ERRNO_INVAL)
        );
    }
    assert_eq!(clock.reserve(10, 0), Ok(10));
    assert_eq!(clock.reserve(u64::MAX, 0), Ok(u64::MAX));
    assert_eq!(clock.reserve(10, 0), Err(wasip1::ERRNO_OVERFLOW));
    // Explicit rewinds must still work even when implicit clock is exhausted.
    assert_eq!(
        resolve_now_flags(&clock, 10, u64::MAX, 7, 1, wasip1::FSTFLAGS_MTIM),
        Ok((7, 1, wasip1::FSTFLAGS_MTIM))
    );
}

#[test]
fn now_fields_share_one_time_and_preserve_explicit_fields() {
    let clock = MutableFileClock::new();
    assert_eq!(
        resolve_now_flags(
            &clock,
            100,
            0,
            7,
            8,
            wasip1::FSTFLAGS_ATIM_NOW | wasip1::FSTFLAGS_MTIM_NOW
        ),
        Ok((100, 100, wasip1::FSTFLAGS_ATIM | wasip1::FSTFLAGS_MTIM))
    );
    assert_eq!(
        resolve_now_flags(
            &clock,
            100,
            900,
            7,
            8,
            wasip1::FSTFLAGS_ATIM_NOW | wasip1::FSTFLAGS_MTIM
        ),
        Ok((101, 8, wasip1::FSTFLAGS_ATIM | wasip1::FSTFLAGS_MTIM))
    );
    assert_eq!(resolve_now_flags(&clock, 100, 900, 7, 8, 0), Ok((7, 8, 0)));
}

#[test]
fn explicit_dep_info_rewind_keeps_mid_build_edit_stale() {
    let fs = StandardDynamicLFS::<DefaultStdIO>::new();
    let root = fs.add_preopen("/");
    let source = fs.add_file(root, "main.rs", b"source".to_vec()).unwrap();
    let anchor = fs.add_file(root, "invoked.timestamp", vec![]).unwrap();
    let dep = fs.add_file(root, "dep-info", vec![]).unwrap();
    let clock = MutableFileClock::new();
    let set = |inode, time| {
        fs.fd_filestat_set_times_raw::<__self>(&inode, 0, time, wasip1::FSTFLAGS_MTIM)
            .unwrap()
    };
    let mtime = |inode| fs.metadata(inode).unwrap().add_info.modification_time();
    set(source, clock.reserve(1000, 0).unwrap());
    set(anchor, clock.reserve(1000, 0).unwrap());
    assert!(mtime(source) < mtime(anchor));
    set(source, clock.reserve(1000, mtime(source)).unwrap());
    set(dep, clock.reserve(1000, 0).unwrap());
    let (a, m, flags) = resolve_now_flags(
        &clock,
        1000,
        mtime(dep),
        0,
        mtime(anchor),
        wasip1::FSTFLAGS_MTIM,
    )
    .unwrap();
    fs.fd_filestat_set_times_raw::<__self>(&dep, a, m, flags)
        .unwrap();
    assert_eq!(mtime(dep), mtime(anchor));
    assert!(
        mtime(source) > mtime(dep),
        "mid-build edit must trigger next compilation"
    );
    // Following build, with no new edit, gets a newer anchor and becomes fresh.
    set(anchor, clock.reserve(1000, mtime(anchor)).unwrap());
    set(dep, mtime(anchor));
    assert!(mtime(source) < mtime(dep));
}
