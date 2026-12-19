use std::io::{self, Write};
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<_> = std::env::args_os().collect();
    let mut context = wasibox_core::IoContext::default();
    // Coalesce tiny writes from generators, but keep interactive filters live.
    if matches!(args.first().and_then(|s| s.to_str()), Some("yes" | "seq")) {
        context.stdout = Box::new(io::BufWriter::new(io::stdout()));
    }
    let result = wasibox_core::execute_with_context(args, &mut context);
    if let Err(error) = result.and_then(|_| context.stdout.flush().map_err(|e| e.to_string())) {
        let _ = writeln!(context.stderr, "{error}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}
