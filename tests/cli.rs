use std::process::Command;

#[test]
fn cli_runs_a_program() {
    let r = Command::new(env!("CARGO_BIN_EXE_rattlevm"))
        .args(["run", "examples/collatz.rt", "collatz", "27"])
        .output()
        .unwrap();
    assert!(r.status.success());
    assert_eq!(String::from_utf8_lossy(&r.stdout).trim(), "111");
}

#[test]
fn cli_reports_errors() {
    let r = Command::new(env!("CARGO_BIN_EXE_rattlevm"))
        .args(["run", "examples/factorial.rt", "factorial", "13"])
        .output()
        .unwrap();
    assert!(!r.status.success());
    assert!(String::from_utf8_lossy(&r.stderr).contains("invalid u32"));
}
