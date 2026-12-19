use wasi_virt_layer::memory::WasmAccessName;
use wasi_virt_layer::prelude::*;
use wasi_virt_layer::process::ProcessExit;
use wasi_virt_layer::wasi::wrap_unreachable::WrapUnreachable;

use crate::cargo_opt;
use crate::llvm_opt;
use crate::lsp_opt;
use crate::rustc_opt;
use crate::vfs_shell;

pub const SUCCESS_FLAG: i32 = 999;

pub struct CustomProcess;

impl ProcessExit for CustomProcess {
    fn proc_exit<Wasm: WasmAccess + WasmAccessName + 'static>(code: i32) {
        if Wasm::NAME == cargo_opt::NAME {
            crate::CARGO_EXIT_STATUS.store(code, std::sync::atomic::Ordering::SeqCst);
            #[cfg(not(feature = "native-guest-exit"))]
            WrapUnreachableCargoOpt::set_flag(SUCCESS_FLAG);
            return;
        }
        if Wasm::NAME == rustc_opt::NAME {
            crate::RUSTC_EXIT_STATUS.store(code, std::sync::atomic::Ordering::SeqCst);
            #[cfg(not(feature = "native-guest-exit"))]
            WrapUnreachableRustcOpt::set_flag(SUCCESS_FLAG);
            return;
        }

        if code == 0 {
            match Wasm::NAME {
                #[cfg(not(feature = "native-guest-exit"))]
                llvm_opt::NAME => WrapUnreachableLlvmOpt::set_flag(SUCCESS_FLAG),
                #[cfg(feature = "native-guest-exit")]
                llvm_opt::NAME => (),
                vfs_shell::NAME => WrapUnreachableVfsShell::set_flag(SUCCESS_FLAG),
                lsp_opt::NAME => WrapUnreachableLspOpt::set_flag(SUCCESS_FLAG),
                _ => unreachable!(),
            }
        }
    }
}

wasi_virt_layer::plug_process!(
    CustomProcess,
    rustc_opt,
    llvm_opt,
    vfs_shell,
    lsp_opt,
    cargo_opt
);

pub struct UnreachableHandler;

impl WrapUnreachable for UnreachableHandler {
    fn fix_main_raw_exit_code<Wasm: WasmAccess + WasmAccessName + 'static>(code: i32) -> i32 {
        if code == 0 || code == SUCCESS_FLAG {
            0
        } else {
            code
        }
    }
}

wasi_virt_layer::wrap_unreachable!(
    UnreachableHandler,
    rustc_opt,
    llvm_opt,
    vfs_shell,
    lsp_opt,
    cargo_opt
);

// No extra state or lock in registry or native-exit-only builds. The private
// stage instead carries a single-use admission through setup to the outer call.
#[cfg(feature = "guest-lifecycle")]
pub(crate) use crate::guest_lifecycle::{CARGO, LLVM, RUSTC};
#[cfg(feature = "guest-lifecycle")]
pub(crate) type Admission = crate::guest_lifecycle::Admission<'static>;
#[cfg(not(feature = "guest-lifecycle"))]
pub(crate) type Admission = ();

macro_rules! admission {
    ($name:ident, $slot:ident) => {
        pub(crate) fn $name() -> Result<Admission, crate::guest_outcome::GuestOutcome> {
            #[cfg(feature = "guest-lifecycle")]
            { $slot.admit() }
            #[cfg(not(feature = "guest-lifecycle"))]
            { Ok(()) }
        }
    };
}
admission!(admit_cargo, CARGO);
admission!(admit_rustc, RUSTC);
admission!(admit_llvm, LLVM);

#[cfg(feature = "native-guest-exit")]
macro_rules! tool_callbacks {
    ($slot:ident, $guest:ident) => {
        #[cfg(not(feature = "guest-lifecycle"))]
        pub(crate) static $slot: crate::guest_outcome::GuestSlot = crate::guest_outcome::GuestSlot::new();
        wasi_virt_layer::__private::paste::paste! {
            #[unsafe(no_mangle)]
            pub extern "C" fn [<__wasip1_virt_layer_ $guest _native_main>](kind:i32, code:i32)->i32 {
                #[cfg(feature = "guest-lifecycle")]
                { $slot.notify(kind,code,crate::guest_lifecycle::Origin::Main) }
                #[cfg(not(feature = "guest-lifecycle"))]
                { $slot.notify(kind,code) }
            }
            #[unsafe(no_mangle)]
            pub extern "C" fn [<__wasip1_virt_layer_ $guest _native_thread>](kind:i32, code:i32) {
                #[cfg(feature = "guest-lifecycle")]
                $slot.notify(kind,code,crate::guest_lifecycle::Origin::Helper);
                #[cfg(not(feature = "guest-lifecycle"))]
                $slot.notify(kind,code);
            }
        }
    };
}
#[cfg(feature = "native-guest-exit")]
tool_callbacks!(CARGO, cargo_opt);
#[cfg(feature = "native-guest-exit")]
tool_callbacks!(RUSTC, rustc_opt);
#[cfg(feature = "native-guest-exit")]
tool_callbacks!(LLVM, llvm_opt);
