use super::{Bin, Function, Op, Program, Result};
#[derive(Clone, Copy)]
struct Token<'a> {
    s: &'a str,
    line: usize,
}
fn lex(src: &str) -> Result<Vec<Token<'_>>> {
    let mut tokens = Vec::new();
    if src.len() > 131072 {
        return Err("source too large".into());
    }
    for (i, line) in src.lines().enumerate() {
        let mut s = line.split("//").next().unwrap_or_default().trim();
        if i == 0 && s == "#![dialect(Rust)]" {
            continue;
        }
        while !s.is_empty() {
            let b = s.as_bytes();
            let n = if b[0].is_ascii_alphanumeric() || b[0] == b'_' {
                b.iter()
                    .take_while(|x| x.is_ascii_alphanumeric() || **x == b'_')
                    .count()
            } else if [
                "->", "==", "!=", "<=", ">=", "<<", ">>", "&&", "||", "+=", "-=", "*=", "/=", "%=",
            ]
            .iter()
            .any(|op| s.starts_with(op))
            {
                2
            } else if b"+-*/%&|^<>=:,;(){}".contains(&b[0]) {
                1
            } else {
                return Err(format!("line {}: unexpected character", i + 1));
            };
            tokens.push(Token {
                s: &s[..n],
                line: i + 1,
            });
            s = s[n..].trim_start();
        }
    }
    Ok(tokens)
}
#[derive(Clone, Copy, PartialEq)]
enum Ty {
    U32,
    Bool,
}
struct Local {
    index: usize,
    mutable: bool,
    ty: Ty,
}
struct Parser<'a> {
    t: Vec<Token<'a>>,
    pos: usize,
    funcs: Vec<Function>,
    scope: Vec<Local>,
    links: Vec<(usize, usize, String, usize)>,
}
pub fn compile(src: &str) -> Result<Program> {
    let mut p = Parser {
        t: lex(src)?,
        pos: 0,
        funcs: vec![],
        scope: vec![],
        links: vec![],
    };
    while !p.at("").is_empty() {
        p.function()?
    }
    if p.funcs.is_empty() {
        return Err("empty program".into());
    }
    for (fid, pc, name, arity) in p.links {
        let line = p.funcs[fid].code[pc].1;
        let target = p
            .funcs
            .iter()
            .position(|f| f.name == name)
            .ok_or_else(|| format!("line {line}: unknown function {name}"))?;
        if p.funcs[target].argc != arity {
            return Err(format!("line {line}: wrong argument count for {name}"));
        }
        p.funcs[fid].code[pc].0 = Op::Call(target);
    }
    Ok(Program { functions: p.funcs })
}
fn precedence(s: &str) -> Option<(u8, Bin)> {
    use Bin::*;
    Some(match s {
        "||" => (1, Or),
        "&&" => (2, And),
        "==" => (3, Eq),
        "!=" => (3, Ne),
        "<" => (3, Lt),
        ">" => (3, Gt),
        "<=" => (3, Le),
        ">=" => (3, Ge),
        "|" => (4, Or),
        "^" => (5, Xor),
        "&" => (6, And),
        "<<" => (7, Shl),
        ">>" => (7, Shr),
        "+" => (8, Add),
        "-" => (8, Sub),
        "*" => (9, Mul),
        "/" => (9, Div),
        "%" => (9, Rem),
        _ => return None,
    })
}
impl<'a> Parser<'a> {
    fn at(&self, default: &'a str) -> &'a str {
        self.t.get(self.pos).map_or(default, |t| t.s)
    }
    fn line(&self) -> usize {
        self.t.get(self.pos).or(self.t.last()).map_or(1, |t| t.line)
    }
    fn err<T>(&self, s: &str) -> Result<T> {
        Err(format!(
            "line {}: {s}, found '{}'",
            self.line(),
            self.at("EOF")
        ))
    }
    fn eat(&mut self, s: &str) -> bool {
        if self.at("") == s {
            self.pos += 1;
            true
        } else {
            false
        }
    }
    fn need(&mut self, s: &str) -> Result<()> {
        if self.eat(s) {
            Ok(())
        } else {
            self.err(&format!("expected {s}"))
        }
    }
    fn name(&mut self) -> Result<&'a str> {
        let n = self.at("");
        if n.len() > 128 {
            return self.err("identifier too long");
        }
        if !n.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
            || matches!(
                n,
                "let" | "if" | "else" | "return" | "pub" | "fn" | "mut" | "while"
            )
        {
            return self.err("expected identifier");
        }
        self.pos += 1;
        Ok(n)
    }
    fn fid(&self) -> usize {
        self.funcs.len() - 1
    }
    fn pc(&self) -> usize {
        self.funcs[self.fid()].code.len()
    }
    fn emit(&mut self, op: Op, line: usize) -> usize {
        let pc = self.pc();
        let i = self.fid();
        self.funcs[i].code.push((op, line));
        pc
    }
    fn patch(&mut self, pc: usize) {
        let end = self.pc();
        let i = self.fid();
        let op = &mut self.funcs[i].code[pc].0;
        *op = if matches!(op, Op::Jump(_)) {
            Op::Jump(end)
        } else {
            Op::IfFalse(end)
        }
    }
    fn local(&self, n: &str) -> Result<&Local> {
        let f = &self.funcs[self.fid()];
        self.scope
            .iter()
            .rev()
            .find(|x| f.locals[x.index] == n)
            .ok_or_else(|| format!("line {}: unknown local {n}", self.line()))
    }
    fn define(&mut self, n: &str, mutable: bool, ty: Ty) -> Result<usize> {
        let i = self.fid();
        let index = self.funcs[i].locals.len();
        if index >= 64 {
            return self.err("too many locals");
        }
        self.scope.push(Local { index, mutable, ty });
        self.funcs[i].locals.push(n.into());
        Ok(index)
    }
    fn function(&mut self) -> Result<()> {
        self.eat("pub");
        self.need("fn")?;
        let n = self.name()?;
        if self.funcs.iter().any(|f| f.name == n) {
            return self.err("duplicate function");
        }
        self.funcs.push(Function {
            name: n.into(),
            argc: 0,
            locals: vec![],
            code: vec![],
        });
        self.scope.clear();
        self.need("(")?;
        while !self.eat(")") {
            let mutable = self.eat("mut");
            let name = self.name()?;
            if self.local(name).is_ok() {
                return self.err("duplicate parameter");
            }
            self.need(":")?;
            self.need("u32")?;
            self.define(name, mutable, Ty::U32)?;
            let i = self.fid();
            self.funcs[i].argc += 1;
            if !self.eat(",") {
                self.need(")")?;
                break;
            }
        }
        self.need("->")?;
        self.need("u32")?;
        if !self.block(0)? {
            return self.err("not all paths return u32");
        }
        Ok(())
    }
    fn typed(&mut self, want: Ty, d: usize) -> Result<()> {
        if self.expr(1, d)? != want {
            return self.err(if want == Ty::Bool {
                "expected condition"
            } else {
                "expected u32"
            });
        }
        Ok(())
    }
    fn block(&mut self, d: usize) -> Result<bool> {
        if d > 48 {
            return self.err("block nesting limit");
        }
        self.need("{")?;
        let start = self.scope.len();
        let mut returns = false;
        while !self.eat("}") {
            let l = self.line();
            if self.eat("return") {
                self.typed(Ty::U32, 0)?;
                self.need(";")?;
                self.emit(Op::Ret, l);
                returns = true;
            } else if self.eat("let") {
                let m = self.eat("mut");
                let n = self.name()?;
                let explicit = self.eat(":");
                if explicit {
                    self.need("u32")?
                }
                self.need("=")?;
                let ty = self.expr(1, 0)?;
                if explicit && ty != Ty::U32 {
                    return self.err("expected u32");
                }
                self.need(";")?;
                let i = self.define(n, m, ty)?;
                self.emit(Op::Store(i), l);
            } else if self.eat("if") {
                self.typed(Ty::Bool, 0)?;
                let cond = self.emit(Op::IfFalse(0), l);
                let yes = self.block(d + 1)?;
                if self.eat("else") {
                    let jump = self.emit(Op::Jump(0), l);
                    self.patch(cond);
                    let no = self.block(d + 1)?;
                    returns |= yes && no;
                    self.patch(jump)
                } else {
                    self.patch(cond)
                }
            } else if self.eat("while") {
                let back = self.pc();
                self.typed(Ty::Bool, 0)?;
                let exit = self.emit(Op::IfFalse(0), l);
                self.block(d + 1)?;
                self.emit(Op::Jump(back), l);
                self.patch(exit)
            } else {
                if d == 0
                    && !self.t.get(self.pos + 1).is_some_and(|token| {
                        matches!(token.s, "=" | "+=" | "-=" | "*=" | "/=" | "%=")
                    })
                {
                    self.typed(Ty::U32, 0)?;
                    self.need("}")?;
                    self.emit(Op::Ret, l);
                    self.scope.truncate(start);
                    return Ok(true);
                }
                let n = self.name()?;
                let local = self.local(n)?;
                let i = local.index;
                let ty = local.ty;
                if !local.mutable {
                    return self.err("immutable local");
                }
                let op = self.at("");
                self.pos += 1;
                if op == "=" {
                    self.typed(ty, 0)?
                } else {
                    if ty != Ty::U32 || !matches!(op, "+=" | "-=" | "*=" | "/=" | "%=") {
                        return self.err("invalid assignment");
                    }
                    self.emit(Op::Load(i), l);
                    self.typed(ty, 0)?;
                    let (_, bin) = precedence(&op[..1]).ok_or("operator")?;
                    self.emit(Op::Binary(bin), l);
                }
                self.need(";")?;
                self.emit(Op::Store(i), l);
            }
        }
        self.scope.truncate(start);
        Ok(returns)
    }
    fn expr(&mut self, min: u8, d: usize) -> Result<Ty> {
        if d > 64 {
            return self.err("expression nesting limit");
        }
        let l = self.line();
        let s = self.at("");
        let mut ty = Ty::U32;
        if self.eat("(") {
            ty = self.expr(1, d + 1)?;
            self.need(")")?
        } else if s.starts_with(|c: char| c.is_ascii_digit()) {
            let num = s.replace('_', "");
            let val = if let Some(h) = num.strip_prefix("0x") {
                u32::from_str_radix(h, 16)
            } else {
                num.parse()
            };
            self.emit(
                Op::Push(val.map_err(|_| format!("line {l}: invalid u32 {s}"))?),
                l,
            );
            self.pos += 1;
        } else {
            let n = self.name()?;
            if self.eat("(") {
                let mut arity = 0;
                while !self.eat(")") {
                    self.typed(Ty::U32, d + 1)?;
                    arity += 1;
                    if !self.eat(",") {
                        self.need(")")?;
                        break;
                    }
                }
                let pc = self.emit(Op::Call(0), l);
                self.links.push((self.fid(), pc, n.into(), arity));
            } else {
                let local = self.local(n)?;
                ty = local.ty;
                self.emit(Op::Load(local.index), l);
            }
        }
        while let Some((p, b)) = precedence(self.at("")) {
            if p < min {
                break;
            }
            let line = self.line();
            self.pos += 1;
            if p <= 2 {
                if ty != Ty::Bool {
                    return self.err("expected bool");
                }
                let no = self.emit(Op::IfFalse(0), line);
                if p == 1 {
                    self.emit(Op::Push(1), line);
                } else {
                    self.typed_rhs(p, d, Ty::Bool)?
                }
                let skip = self.emit(Op::Jump(0), line);
                self.patch(no);
                if p == 1 {
                    self.typed_rhs(p, d, Ty::Bool)?
                } else {
                    self.emit(Op::Push(0), line);
                }
                self.patch(skip);
            } else {
                if ty != Ty::U32 {
                    return self.err("expected u32 operand");
                }
                self.typed_rhs(p, d, Ty::U32)?;
                self.emit(Op::Binary(b), line);
                if p == 3 {
                    ty = Ty::Bool
                }
            }
        }
        Ok(ty)
    }
    fn typed_rhs(&mut self, p: u8, d: usize, ty: Ty) -> Result<()> {
        if self.expr(p + 1, d + 1)? != ty {
            return self.err("operand type mismatch");
        }
        Ok(())
    }
}
