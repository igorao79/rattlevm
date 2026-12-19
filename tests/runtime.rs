use rattlevm::{Meter, Program};
fn main_value(src: &str) -> Result<u32, String> {
    Program::compile(&format!("fn main() -> u32 {{ {src} }}"))?.run(
        "main",
        &[],
        &mut Meter::default(),
    )
}
#[test]
fn precedence_and_hex() {
    assert_eq!(main_value("return 0x1 + 2 * 3 << 2;"), Ok(28))
}
#[test]
fn short_circuit() {
    assert_eq!(
        main_value("if 4 > 3 || 1 / 0 == 0 { return 77; } else { return 0; }"),
        Ok(77)
    )
}
#[test]
fn while_and_scopes() {
    assert_eq!(
        main_value("let mut a=0; while a<9 { let b=1; a+=b; } return a;"),
        Ok(9)
    )
}
#[test]
fn assignment_checks() {
    assert!(main_value("let a=3; a+=2; return a;").is_err())
}
#[test]
fn type_checks() {
    assert!(main_value("if 42 {return 1;} return 0;").is_err())
}
#[test]
fn rejects_unknown_functions() {
    assert!(main_value("return nope();").is_err())
}
#[test]
fn overflow() {
    assert!(main_value("return 4294967295+1;").is_err())
}
#[test]
fn bad_shift() {
    assert!(main_value("return 4<<32;").is_err())
}
#[test]
fn zero_denominator() {
    assert!(main_value("return 42 % 0;").is_err())
}
#[test]
fn recursion_limit() {
    assert!(main_value("return main();").is_err())
}
#[test]
fn loop_limit() {
    assert!(main_value("while 0==0 {} return 0;").is_err())
}
#[test]
fn trace_and_value() {
    let mut m = Meter {
        trace: Some(String::new()),
        ..Meter::default()
    };
    let p = Program::compile(include_str!("../examples/factorial.rt")).unwrap();
    assert_eq!(p.run("factorial", &[5], &mut m), Ok(120));
    assert!(m.trace.unwrap().contains("call factorial"));
}

#[test]
fn tail_expression() {
    assert_eq!(main_value("let x=4; x * 3"), Ok(12));
}
#[test]
fn playground_protocol() {
    let r = rattlevm::dispatch("explore double 0x15\nfn double(x:u32)->u32 { x+x }").unwrap();
    assert!(r.starts_with("42 4 1\nfn double(x)"));
    assert!(r.contains("ret\t[42]"));
}
