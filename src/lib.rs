//! RattleVM, a small checked u32 bytecode interpreter.
//!
//! This interpreter runs a limited set of integer functions. It does not
//! verify Rattle contracts or AnTT proofs.
//!
//! ```
//! use rattlevm::{Meter, Program};
//! let program = Program::compile("fn double(n: u32) -> u32 { n * 2 }")?;
//! let mut meter = Meter::default();
//! assert_eq!(program.run("double", &[21], &mut meter)?, 42);
//! assert!(meter.instructions > 0);
//! # Ok::<(),String>(())
//! ```
mod bridge;
mod compiler;
use std::fmt::Write;

pub type Result<T> = std::result::Result<T, String>;

#[derive(Copy, Clone, Debug)]
enum Bin {
    Add,
    Sub,
    Mul,
    Div,
    Rem,
    Shl,
    Shr,
    And,
    Xor,
    Or,
    Eq,
    Ne,
    Lt,
    Le,
    Gt,
    Ge,
}
impl Bin {
    fn eval(self, a: u32, b: u32) -> Result<u32> {
        use Bin::*;
        match self {
            Add => a.checked_add(b),
            Sub => a.checked_sub(b),
            Mul => a.checked_mul(b),
            Div => a.checked_div(b),
            Rem => a.checked_rem(b),
            Shl => a.checked_shl(b),
            Shr => a.checked_shr(b),
            And => Some(a & b),
            Or => Some(a | b),
            Xor => Some(a ^ b),
            Eq => Some((a == b).into()),
            Ne => Some((a != b).into()),
            Lt => Some((a < b).into()),
            Le => Some((a <= b).into()),
            Gt => Some((a > b).into()),
            Ge => Some((a >= b).into()),
        }
        .ok_or_else(|| format!("invalid u32 operation: {a} {self:?} {b}"))
    }
}
#[derive(Clone, Copy, Debug)]
enum Op {
    Push(u32),
    Load(usize),
    Store(usize),
    Binary(Bin),
    Call(usize),
    Jump(usize),
    IfFalse(usize),
    Ret,
}
struct Function {
    name: String,
    argc: usize,
    locals: Vec<String>,
    code: Vec<(Op, usize)>,
}
/// A compiled program, reusable across calls.
pub struct Program {
    functions: Vec<Function>,
}

/// Accumulated counters. Set trace to `Some(String::new())` to record steps.
#[derive(Default)]
pub struct Meter {
    pub calls: u64,
    pub instructions: u64,
    pub trace: Option<String>,
}
impl Program {
    /// Parse source, check types and resolve function references.
    pub fn compile(src: &str) -> Result<Self> {
        compiler::compile(src)
    }
    fn id(&self, name: &str) -> Result<usize> {
        self.functions
            .iter()
            .position(|f| f.name == name)
            .ok_or_else(|| format!("unknown function {name}"))
    }
    fn text(&self, f: &Function, op: Op) -> String {
        match op {
            Op::Call(id) => format!("call {}", self.functions[id].name),
            Op::Load(i) => format!("load {}", f.locals[i]),
            Op::Store(i) => format!("store {}", f.locals[i]),
            Op::Binary(b) => format!("{b:?}").to_lowercase(),
            _ => format!("{op:?}").to_lowercase(),
        }
    }
    pub fn dump(&self) -> String {
        let mut out = String::new();
        for f in &self.functions {
            let _ = writeln!(out, "fn {}({})", f.name, f.locals[..f.argc].join(", "));
            for (pc, &(op, line)) in f.code.iter().enumerate() {
                let _ = writeln!(out, "{pc:03}   L{line:<3}  {}", self.text(f, op));
            }
        }
        out
    }
    pub fn summary(&self) -> String {
        format!(
            "{} functions, {} instructions",
            self.functions.len(),
            self.functions.iter().map(|f| f.code.len()).sum::<usize>()
        )
    }
    /// Execute a named u32 function with bounded instruction and call depth.
    pub fn run(&self, name: &str, args: &[u32], m: &mut Meter) -> Result<u32> {
        self.invoke(self.id(name)?, args, m)
    }
    fn invoke(&self, id: usize, args: &[u32], m: &mut Meter) -> Result<u32> {
        let mut fuel = 32768;
        self.eval(id, args, m, &mut fuel, 0)
    }
    fn eval(
        &self,
        id: usize,
        args: &[u32],
        m: &mut Meter,
        fuel: &mut usize,
        depth: usize,
    ) -> Result<u32> {
        if depth >= 48 {
            return Err("call depth exceeded".into());
        }
        let f = &self.functions[id];
        if args.len() != f.argc {
            return Err(format!("{} expects {} parameters", f.name, f.argc));
        }
        let mut locals = [0u32; 64];
        locals[..args.len()].copy_from_slice(args);
        let mut stack = [0u32; 128];
        let mut sp = 0usize;
        let mut pc = 0;
        m.calls += 1;
        while let Some(&(op, line)) = f.code.get(pc) {
            if *fuel == 0 || sp >= stack.len() {
                return Err(format!("{}:{line}: execution limit", f.name));
            }
            *fuel -= 1;
            m.instructions += 1;
            if let Some(log) = &mut m.trace {
                if log.len() > 8_388_608 {
                    return Err("trace exceeds 8 MiB, reduce the input".into());
                }
                let vars = f
                    .locals
                    .iter()
                    .zip(locals)
                    .map(|(n, v)| format!("{n}={v}"))
                    .collect::<Vec<_>>()
                    .join(" ");
                let _ = writeln!(
                    log,
                    "{}\t{line}\t{}\t{pc}\t{}\t{:?}\t{vars}",
                    depth,
                    f.name,
                    self.text(f, op),
                    &stack[..sp]
                );
            }
            pc += 1;
            // The compiler emits a balanced stack for every expression.
            match op {
                Op::Push(v) => {
                    stack[sp] = v;
                    sp += 1
                }
                Op::Load(i) => {
                    stack[sp] = locals[i];
                    sp += 1
                }
                Op::Store(i) => {
                    sp -= 1;
                    locals[i] = stack[sp]
                }
                Op::Binary(b) => {
                    sp -= 1;
                    stack[sp - 1] = b
                        .eval(stack[sp - 1], stack[sp])
                        .map_err(|e| format!("{}:{line}: {e}", f.name))?
                }
                Op::Jump(to) => pc = to,
                Op::IfFalse(to) => {
                    sp -= 1;
                    if stack[sp] == 0 {
                        pc = to
                    }
                }
                Op::Call(target) => {
                    let start = sp - self.functions[target].argc;
                    let value = self.eval(target, &stack[start..sp], m, fuel, depth + 1)?;
                    stack[start] = value;
                    sp = start + 1;
                }
                Op::Ret => return Ok(stack[sp - 1]),
            }
        }
        Err(format!("{}: missing return", f.name))
    }
}
pub use bridge::dispatch;
