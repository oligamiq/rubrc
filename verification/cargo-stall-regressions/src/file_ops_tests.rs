use super::{mutable_file_clock::MutableFileClock, mutable_file_ops as ops};
use wasi_virt_layer::__private::wasip1;
use wasi_virt_layer::wasi::file::{
    WasiAddInfo, dynamic::lfs::StandardDynamicLFS, stdio::DefaultStdIO,
};
type Fs = StandardDynamicLFS<DefaultStdIO>;
fn fixture() -> (Fs, usize, usize, MutableFileClock) {
    let fs = Fs::new();
    let root = fs.add_preopen("/");
    let f = fs.add_file(root, "file", b"old".to_vec()).unwrap();
    (fs, root, f, MutableFileClock::new())
}
fn mtime(fs: &Fs, f: usize) -> u64 {
    fs.metadata(f).unwrap().add_info.modification_time()
}
#[test]
fn open_create_existing_exclusive_and_empty_truncate_clock() {
    let (fs, root, existing, c) = fixture();
    assert_eq!(
        ops::open_file(&fs, &c, root, b"file", wasip1::OFLAGS_CREAT, !0, 100),
        Ok(existing)
    );
    assert_eq!(mtime(&fs, existing), 0);
    assert_eq!(
        ops::open_file(
            &fs,
            &c,
            root,
            b"file",
            wasip1::OFLAGS_CREAT | wasip1::OFLAGS_EXCL,
            !0,
            100
        ),
        Err(wasip1::ERRNO_EXIST)
    );
    let dir = fs.add_dir(root, "nested").unwrap();
    let anchor = ops::open_file(
        &fs,
        &c,
        root,
        b"nested/invoked.timestamp",
        wasip1::OFLAGS_CREAT,
        !0,
        100,
    )
    .unwrap();
    assert_eq!(mtime(&fs, anchor), 100);
    assert_eq!(
        ops::open_file(
            &fs,
            &c,
            dir,
            b"invoked.timestamp",
            wasip1::OFLAGS_TRUNC,
            !0,
            100
        ),
        Ok(anchor)
    );
    assert_eq!(
        mtime(&fs, anchor),
        101,
        "truncate-empty must refresh next build anchor"
    );
    assert_eq!(
        ops::open_file(&fs, &c, dir, b"../file", 0, !0, 100),
        Ok(existing)
    );
    assert_eq!(
        ops::open_file(&fs, &c, dir, b"/file", 0, !0, 100),
        Ok(existing)
    );
    assert_eq!(
        ops::open_file(&fs, &c, root, b"absent", 0, !0, 100),
        Err(wasip1::ERRNO_NOENT)
    );
    ops::open_file(&fs, &c, root, b"file", wasip1::OFLAGS_TRUNC, !0, 100).unwrap();
    assert!(fs.read_file(existing).unwrap().is_empty());
    assert_eq!(mtime(&fs, existing), 102);
}

#[test]
fn coherent_open_matches_pinned_path_resolution_for_regular_workloads() {
    use wasi_virt_layer::{__private::__self, wasi::file::Wasip1LFSBase};
    for path in [
        "fresh",
        "./fresh",
        "nested/fresh",
        "nested/../fresh",
        "/fresh",
        "nested//fresh",
        "file",
        "nested/../file",
        "missing/fresh",
        "nested/./fresh",
        "fresh/",
        "fresh/.",
        "nested/../fresh/.",
        "",
        ".",
        "..",
        "nested/..",
    ] {
        for flags in [
            0,
            wasip1::OFLAGS_CREAT,
            wasip1::OFLAGS_CREAT | wasip1::OFLAGS_EXCL,
            wasip1::OFLAGS_CREAT | wasip1::OFLAGS_TRUNC,
        ] {
            let (baseline, root, _, _) = fixture();
            let (candidate, root2, _, clock) = fixture();
            baseline.add_dir(root, "nested").unwrap();
            candidate.add_dir(root2, "nested").unwrap();
            let expected = baseline.path_open_raw::<__self>(
                &root,
                0,
                path.as_ptr(),
                path.len(),
                flags,
                !0,
                !0,
                0,
            );
            let actual = ops::open_file(&candidate, &clock, root2, path.as_bytes(), flags, !0, 100);
            match (expected, actual) {
                (Ok(a), Ok(b)) => assert_eq!(
                    baseline.read_file(a),
                    candidate.read_file(b),
                    "path={path},flags={flags}"
                ),
                (Err(a), Err(b)) => assert_eq!(a, b, "path={path},flags={flags}"),
                (a, b) => panic!("path={path},flags={flags}: pinned={a:?},candidate={b:?}"),
            }
        }
    }
}

#[test]
fn generated_path_components_match_pinned_open_without_namespace_mutation_on_error() {
    use wasi_virt_layer::{__private::__self, wasi::file::Wasip1LFSBase};
    for a in ["", ".", "..", "nested", "file", "missing"] {
        for b in ["", ".", "..", "nested", "file", "fresh"] {
            for c in ["", ".", "..", "file", "fresh"] {
                let path = format!("{a}/{b}/{c}");
                let (baseline, root, _, _) = fixture();
                let (candidate, root2, _, clock) = fixture();
                baseline.add_dir(root, "nested").unwrap();
                candidate.add_dir(root2, "nested").unwrap();
                let flags = wasip1::OFLAGS_CREAT;
                let expected = baseline.path_open_raw::<__self>(
                    &root,
                    0,
                    path.as_ptr(),
                    path.len(),
                    flags,
                    !0,
                    !0,
                    0,
                );
                let before = candidate.inodes.len();
                let actual =
                    ops::open_file(&candidate, &clock, root2, path.as_bytes(), flags, !0, 100);
                if actual.is_err() {
                    assert_eq!(candidate.inodes.len(), before, "failed path={path}");
                }
                // Pinned create can allocate an orphan and return success when
                // its parent is a regular file. Do not reproduce that defect.
                if actual == Err(wasip1::ERRNO_NOTDIR) && expected.is_ok() {
                    assert_eq!(baseline.inodes.len(), before + 1);
                    assert_eq!(
                        baseline.get_inode_for_path::<__self>(&root, path.as_ptr(), path.len()),
                        None,
                        "pinned success must be an unlinked orphan"
                    );
                    continue;
                }
                match (expected, actual) {
                    (Ok(a), Ok(b)) => {
                        assert_eq!(baseline.read_file(a), candidate.read_file(b), "path={path}")
                    }
                    (Err(a), Err(b)) => assert_eq!(a, b, "path={path}"),
                    (a, b) => panic!("path={path}: pinned={a:?},candidate={b:?}"),
                }
            }
        }
    }
}

#[test]
fn creation_publishes_timestamp_and_never_overwrites_existing_name() {
    let (fs, root, original, c) = fixture();
    let count = fs.inodes.len();
    assert_eq!(
        ops::create_file(&fs, &c, root, "file", vec![], !0, 100),
        Err(wasip1::ERRNO_EXIST)
    );
    assert_eq!(fs.inodes.len(), count);
    assert_eq!(fs.read_file(original).unwrap(), b"old");
    assert_eq!(mtime(&fs, original), 0);
    let anchor = ops::create_file(&fs, &c, root, "invoked.timestamp", vec![], !0, 100).unwrap();
    assert!(mtime(&fs, anchor) >= 100);
    assert!(fs.read_file(anchor).unwrap().is_empty());
    for parent in [original, usize::MAX] {
        assert!(ops::create_file(&fs, &c, parent, "bad", vec![], !0, 100).is_err());
    }
    assert_eq!(fs.inodes.len(), count + 1);
}

#[test]
fn concurrent_creators_publish_one_complete_file_without_leaking_inodes() {
    let (fs, root, _, c) = fixture();
    let count = fs.inodes.len();
    let results = std::thread::scope(|scope| {
        let threads: Vec<_> = (0..32u8)
            .map(|i| {
                let fs = &fs;
                let c = &c;
                scope.spawn(move || ops::create_file(fs, c, root, "race", vec![i; 8], !0, 100))
            })
            .collect();
        threads
            .into_iter()
            .map(|t| t.join().unwrap())
            .collect::<Vec<_>>()
    });
    assert_eq!(results.iter().filter(|r| r.is_ok()).count(), 1);
    assert!(
        results
            .iter()
            .filter(|r| r.is_err())
            .all(|r| *r == Err(wasip1::ERRNO_EXIST))
    );
    assert_eq!(fs.inodes.len(), count + 1);
    let inode = results.into_iter().find_map(Result::ok).unwrap();
    assert!(mtime(&fs, inode) >= 100);
    let data = fs.read_file(inode).unwrap();
    assert!(data.iter().all(|x| *x == data[0]));
}

#[test]
fn replace_write_resize_and_now_share_one_ordered_clock() {
    let (fs, _, f, c) = fixture();
    ops::replace(&fs, &c, f, b"new".to_vec(), 100).unwrap();
    assert_eq!(mtime(&fs, f), 100);
    ops::replace(&fs, &c, f, b"new".to_vec(), 200).unwrap();
    assert_eq!(mtime(&fs, f), 100);
    assert_eq!(ops::write(&fs, &c, f, Some(5), b"!", 100), Ok(6));
    assert_eq!(fs.read_file(f).unwrap(), b"new\0\0!");
    assert_eq!(mtime(&fs, f), 101);
    ops::resize(&fs, &c, f, 2, false, 100).unwrap();
    assert_eq!(fs.read_file(f).unwrap(), b"ne");
    assert_eq!(mtime(&fs, f), 102);
    ops::resize(&fs, &c, f, 1, true, 100).unwrap();
    assert_eq!(mtime(&fs, f), 102);
    ops::resize(&fs, &c, f, 4, true, 100).unwrap();
    assert_eq!(fs.read_file(f).unwrap(), b"ne\0\0");
    assert_eq!(mtime(&fs, f), 103);
    ops::set_times(&fs, &c, f, 7, 8, wasip1::FSTFLAGS_MTIM_NOW, 100).unwrap();
    assert_eq!(mtime(&fs, f), 104);
    ops::set_times(&fs, &c, f, 7, 1, wasip1::FSTFLAGS_MTIM, 100).unwrap();
    assert_eq!(mtime(&fs, f), 1);
    ops::write(&fs, &c, f, None, b"!", 100).unwrap();
    assert_eq!(mtime(&fs, f), 105);
}
#[test]
fn empty_write_and_failures_preserve_contents_and_metadata() {
    let (fs, root, f, c) = fixture();
    assert_eq!(
        ops::write(&fs, &c, f, Some(usize::MAX), b"", 100),
        Ok(usize::MAX)
    );
    assert_eq!(mtime(&fs, f), 0);
    assert_eq!(fs.read_file(f).unwrap(), b"old");
    assert_eq!(
        ops::write(&fs, &c, f, Some(usize::MAX), b"x", 100),
        Err(wasip1::ERRNO_FBIG)
    );
    assert_eq!(
        ops::write(&fs, &c, root, None, b"x", 100),
        Err(wasip1::ERRNO_ISDIR)
    );
    assert_eq!(
        ops::resize(&fs, &c, usize::MAX, 1, false, 100),
        Err(wasip1::ERRNO_BADF)
    );
    ops::set_times(&fs, &c, f, 0, u64::MAX, wasip1::FSTFLAGS_MTIM, 100).unwrap();
    assert_eq!(
        ops::write(&fs, &c, f, Some(0), b"x", 100),
        Err(wasip1::ERRNO_OVERFLOW)
    );
    assert_eq!(
        ops::resize(&fs, &c, f, 0, false, 100),
        Err(wasip1::ERRNO_OVERFLOW)
    );
    assert_eq!(
        ops::replace(&fs, &c, f, b"x".to_vec(), 100),
        Err(wasip1::ERRNO_OVERFLOW)
    );
    assert_eq!(fs.read_file(f).unwrap(), b"old");
    assert_eq!(mtime(&fs, f), u64::MAX);
}
#[test]
fn actual_mutations_preserve_cargo_rewind_and_next_build_freshness() {
    let (fs, root, source, clock) = fixture();
    let anchor = fs.add_file(root, "invoked.timestamp", vec![]).unwrap();
    let dep = fs.add_file(root, "dep-info", vec![]).unwrap();
    ops::replace(&fs, &clock, source, b"base".to_vec(), 100).unwrap();
    ops::write(&fs, &clock, anchor, Some(0), b"build started", 100).unwrap();
    let start = mtime(&fs, anchor);
    ops::replace(&fs, &clock, source, b"edit during build".to_vec(), 100).unwrap();
    ops::write(&fs, &clock, dep, Some(0), b"dep-info", 100).unwrap();
    ops::set_times(&fs, &clock, dep, 0, start, wasip1::FSTFLAGS_MTIM, 100).unwrap();
    assert!(mtime(&fs, source) > mtime(&fs, dep));
    ops::write(&fs, &clock, anchor, Some(0), b"next build", 100).unwrap();
    let next_start = mtime(&fs, anchor);
    ops::write(&fs, &clock, dep, Some(0), b"next dep-info", 100).unwrap();
    ops::set_times(&fs, &clock, dep, 0, next_start, wasip1::FSTFLAGS_MTIM, 100).unwrap();
    ops::replace(&fs, &clock, source, b"edit during build".to_vec(), 500).unwrap();
    assert!(mtime(&fs, source) < mtime(&fs, dep));
}

#[test]
fn concurrent_append_keeps_all_records_and_timestamp_steps() {
    let (fs, _, f, c) = fixture();
    ops::resize(&fs, &c, f, 0, false, 100).unwrap();
    std::thread::scope(|scope| {
        for i in 0..32u8 {
            let fs = &fs;
            let c = &c;
            scope.spawn(move || {
                ops::write(fs, c, f, None, &[i; 8], 100).unwrap();
            });
        }
    });
    let bytes = fs.read_file(f).unwrap();
    assert_eq!(bytes.len(), 256);
    let mut records = vec![];
    for record in bytes.chunks_exact(8) {
        assert!(record.iter().all(|b| *b == record[0]));
        records.push(record[0]);
    }
    records.sort_unstable();
    assert_eq!(records, (0..32).collect::<Vec<_>>());
    assert_eq!(mtime(&fs, f), 132);
}
#[test]
fn locked_metadata_read_never_observes_half_replacement() {
    let (fs, _, f, c) = fixture();
    std::thread::scope(|scope| {
        scope.spawn(|| {
            for i in 1..=1000u64 {
                ops::replace(&fs, &c, f, i.to_le_bytes().to_vec(), i).unwrap();
            }
        });
        for _ in 0..2000 {
            let node = fs.inodes.get(&f).unwrap();
            let t = node.meta.add_info.modification_time();
            if t > 0 {
                let wasi_virt_layer::wasi::file::dynamic::inode::InodeData::File(bytes) =
                    &node.data
                else {
                    panic!()
                };
                assert_eq!(bytes.as_slice(), t.to_le_bytes());
            }
        }
    });
}
