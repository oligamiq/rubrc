#[cfg(test)]
mod clock_tests;
#[cfg(test)]
mod file_ops_tests;
#[path = "../../../crates/vfs/src/mutable_file_clock.rs"]
mod mutable_file_clock;
#[path = "../../../crates/vfs/src/mutable_file_ops.rs"]
mod mutable_file_ops;
#[path = "../../../crates/vfs/src/reused_guest_thread.rs"]
mod reused_guest_thread;
#[path = "../../../crates/vfs/src/workspace_file_write.rs"]
mod workspace_file_write;
#[cfg(test)]
mod tests {
    use wasi_virt_layer::wasi::file::{
        WasiAddInfo, dynamic::lfs::StandardDynamicLFS, stdio::DefaultStdIO,
    };
    #[test]
    fn reused_entry_clears_old_flag_but_preserves_current_exit() {
        use super::reused_guest_thread::{CleanGuestAccessor, ResetGuestEntry};
        use wasi_virt_layer::thread::{ThreadAccess, ThreadRunner};
        thread_local! {static FLAG:std::cell::Cell<i32>=const{std::cell::Cell::new(1)};}
        #[derive(Clone, Copy)]
        struct Access;
        impl ResetGuestEntry for Access {
            fn reset_entry_flag(&self) {
                FLAG.set(0);
            }
        }
        impl ThreadAccess for Access {
            fn call_wasi_thread_start(&self, _: ThreadRunner, _: Option<core::num::NonZero<u32>>) {
                assert_eq!(FLAG.get(), 0);
                FLAG.set(999);
            }
            fn call_thread_start_init(&self) {}
            fn as_name(&self) -> &'static str {
                "fixture"
            }
            fn as_usize(&self) -> usize {
                0
            }
            fn from_usize(_: usize) -> Self {
                Self
            }
        }
        let a = CleanGuestAccessor(Access);
        for _ in 0..2 {
            let mut body: Box<dyn FnOnce()> = Box::new(|| {});
            let runner = ThreadRunner::__new(&mut body);
            a.call_wasi_thread_start(runner, None);
            assert_eq!(FLAG.get(), 999);
        }
    }
    #[test]
    fn adapter_dispatches_through_actual_pool_and_preserves_lifecycle() {
        use super::reused_guest_thread::{CleanGuestPool, ResetGuestEntry};
        use wasi_virt_layer::thread::{
            ThreadAccess, ThreadRunner, VirtualThread, VirtualThreadPool,
        };
        thread_local! {static FLAG:std::cell::Cell<i32>=const{std::cell::Cell::new(1)};}
        #[derive(Clone, Copy)]
        struct Access;
        impl ResetGuestEntry for Access {
            fn reset_entry_flag(&self) {
                FLAG.set(0);
            }
        }
        impl ThreadAccess for Access {
            fn call_wasi_thread_start(
                &self,
                runner: ThreadRunner,
                _: Option<core::num::NonZero<u32>>,
            ) {
                assert_eq!(FLAG.get(), 0);
                FLAG.set(999);
                let f: Box<Box<dyn FnOnce()>> = unsafe { Box::from_raw(runner.inner()) };
                f();
            }
            fn call_thread_start_init(&self) {
                FLAG.set(1);
            }
            fn as_name(&self) -> &'static str {
                "pool-entry-fixture"
            }
            fn as_usize(&self) -> usize {
                0
            }
            fn from_usize(_: usize) -> Self {
                Self
            }
        }
        let pool = CleanGuestPool(unsafe { VirtualThreadPool::new_const(0) });
        unsafe { pool.init_with_capacity_and_wait(2) };
        let (send, receive) = std::sync::mpsc::channel();
        for _ in 0..4 {
            let send = send.clone();
            let f: Box<dyn FnOnce()> = Box::new(move || send.send(FLAG.get()).unwrap());
            let runner = ThreadRunner::__new(Box::into_raw(Box::new(f)));
            assert!(VirtualThread::new_thread(&pool, Access, runner).is_some());
            assert_eq!(
                receive
                    .recv_timeout(std::time::Duration::from_secs(5))
                    .unwrap(),
                999
            );
        }
        pool.resize_and_wait(0);
        assert_eq!(pool.worker_count(), 0);
    }
    #[test]
    fn changed_file_is_newer_and_identical_write_stays_fresh() {
        let fs = StandardDynamicLFS::<DefaultStdIO>::new();
        let root = fs.add_preopen("/");
        let f = fs.add_file(root, "main.rs", b"old".to_vec()).unwrap();
        super::workspace_file_write::write_workspace_file(
            &fs,
            f,
            b"new".to_vec(),
            1_800_000_000_000_000_000,
        )
        .unwrap();
        let t = fs.metadata(f).unwrap().add_info.modification_time();
        assert_eq!(t, 1_800_000_000_000_000_000);
        super::workspace_file_write::write_workspace_file(&fs, f, b"new".to_vec(), t + 100)
            .unwrap();
        assert_eq!(fs.metadata(f).unwrap().add_info.modification_time(), t);
        super::workspace_file_write::write_workspace_file(&fs, f, b"newer".to_vec(), t - 100)
            .unwrap();
        assert_eq!(fs.metadata(f).unwrap().add_info.modification_time(), t + 1);
        assert_eq!(fs.read_file(f).unwrap(), b"newer");
        assert!(super::workspace_file_write::write_workspace_file(&fs, root, vec![], t).is_err());
    }
    #[test]
    fn overflow_and_missing_inode_leave_contents_unchanged() {
        use wasi_virt_layer::__private::wasip1;
        let fs = StandardDynamicLFS::<DefaultStdIO>::new();
        let root = fs.add_preopen("/");
        let f = fs.add_file(root, "main.rs", b"old".to_vec()).unwrap();
        let mut meta = fs.metadata(f).unwrap();
        meta.add_info.set_modification_time(u64::MAX);
        fs.set_metadata(f, meta).unwrap();
        let write = super::workspace_file_write::write_workspace_file;
        assert_eq!(
            write(&fs, f, b"new".to_vec(), 10),
            Err(wasip1::ERRNO_OVERFLOW)
        );
        assert_eq!(fs.read_file(f).unwrap(), b"old");
        assert_eq!(
            fs.metadata(f).unwrap().add_info.modification_time(),
            u64::MAX
        );
        assert_eq!(write(&fs, f, b"old".to_vec(), 10), Ok(()));
        assert_eq!(
            write(&fs, usize::MAX, b"new".to_vec(), 10),
            Err(wasip1::ERRNO_BADF)
        );
    }
    #[test]
    fn concurrent_changed_writes_serialize_timestamp_and_bytes() {
        let fs = StandardDynamicLFS::<DefaultStdIO>::new();
        let root = fs.add_preopen("/");
        let f = fs.add_file(root, "main.rs", vec![255]).unwrap();
        std::thread::scope(|scope| {
            for i in 0..16u8 {
                let fs = &fs;
                scope.spawn(move || {
                    super::workspace_file_write::write_workspace_file(fs, f, vec![i], 1000).unwrap()
                });
            }
        });
        assert_eq!(fs.metadata(f).unwrap().add_info.modification_time(), 1015);
        assert!(fs.read_file(f).unwrap()[0] < 16);
    }
    #[test]
    fn guest_output_clock_remains_older_than_realtime_workspace_source() {
        use wasi_virt_layer::{
            __private::{__self, wasip1},
            wasi::file::Wasip1LFSBase,
        };
        let fs = StandardDynamicLFS::<DefaultStdIO>::new();
        let root = fs.add_preopen("/");
        let source = fs.add_file(root, "main.rs", b"old".to_vec()).unwrap();
        let output = fs.add_file(root, "dep-info", vec![]).unwrap();
        super::workspace_file_write::write_workspace_file(
            &fs,
            source,
            b"new".to_vec(),
            1_800_000_000_000_000_000,
        )
        .unwrap();
        let payload = b"compiler output";
        fs.fd_pwrite_raw::<__self>(&output, payload.as_ptr(), payload.len(), 0)
            .unwrap();
        let output_time = fs.metadata(output).unwrap().add_info.modification_time();
        assert_eq!(output_time, 1);
        fs.fd_filestat_set_times_raw::<__self>(&output, 0, 0, wasip1::FSTFLAGS_MTIM_NOW)
            .unwrap();
        assert_eq!(fs.metadata(output).unwrap().add_info.modification_time(), 2);
        assert!(fs.metadata(source).unwrap().add_info.modification_time() > 2);
    }
    #[test]
    fn direct_workspace_write_preserves_old_mtime_despite_changed_bytes() {
        let fs = StandardDynamicLFS::<DefaultStdIO>::new();
        let root = fs.add_preopen("/");
        let file = fs.add_file(root, "main.rs", b"old".to_vec()).unwrap();
        let before = fs.metadata(file).unwrap().add_info.modification_time();
        fs.write_file(file, b"new".to_vec()).unwrap();
        assert_eq!(fs.read_file(file).unwrap(), b"new");
        assert_eq!(
            fs.metadata(file).unwrap().add_info.modification_time(),
            before
        );
    }
}
