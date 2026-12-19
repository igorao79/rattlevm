use rattlevm::{Meter, Program};
use std::{env, fs, process::ExitCode};
fn execute() -> Result<(), String> {
    let mut a = env::args().skip(1);
    let cmd = a.next().unwrap_or_default();
    if matches!(cmd.as_str(), "--version" | "-V") {
        println!("rattlevm {}", env!("CARGO_PKG_VERSION"));
        return Ok(());
    }
    if matches!(cmd.as_str(), "--help" | "-h" | "") {
        println!(
            "RattleVM {} — interpreter for a small Rattle subset
Usage
  rattlevm check FILE.rt
  rattlevm dump FILE.rt
  rattlevm run FILE.rt [FUNCTION [U32 ...]]
  rattlevm trace FILE.rt [FUNCTION [U32 ...]]

The entry function defaults to main. Arguments accept decimal and 0x hex.
Check only tests acceptance by RattleVM. No formal verification.",
            env!("CARGO_PKG_VERSION")
        );
        return Ok(());
    }
    let file = a
        .next()
        .ok_or("usage: rattlevm check|dump|run|trace FILE.rt [function [u32 ...]]")?;
    let source = fs::read_to_string(&file).map_err(|e| format!("{file}: {e}"))?;
    let p = Program::compile(&source)?;
    match cmd.as_str() {
        "check" => println!("{}", p.summary()),
        "dump" => print!("{}", p.dump()),
        "run" | "trace" => {
            let name = a.next().unwrap_or_else(|| "main".into());
            let args = a
                .map(|s| {
                    if let Some(h) = s.strip_prefix("0x") {
                        u32::from_str_radix(h, 16)
                    } else {
                        s.parse()
                    }
                })
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;
            let mut m = Meter {
                trace: (cmd == "trace").then(String::new),
                ..Meter::default()
            };
            let val = p.run(&name, &args, &mut m)?;
            if let Some(trace) = m.trace {
                print!("{trace}")
            }
            println!("{val}");
        }
        _ => return Err("expected check, dump, run, trace or bridge".into()),
    }
    Ok(())
}
fn main() -> ExitCode {
    match execute() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("rattlevm: {e}");
            ExitCode::FAILURE
        }
    }
}
