# RattleVM

[![Build and test](https://github.com/igorao79/rattlevm/actions/workflows/ci.yml/badge.svg)](https://github.com/igorao79/rattlevm/actions/workflows/ci.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Step through a function one bytecode instruction at a time. RattleVM records each run so you can rewind to the exact instruction that changed a variable.

**[Try the debugger at step 1,572](https://igorao79.github.io/rattlevm/#collatz-store)** · [Installation and examples](https://igorao79.github.io/rattlevm/guide/) · [Download the CLI](https://github.com/igorao79/rattlevm/releases) · [Русский](README.ru.md)

[![The debugger replays a Collatz loop and pauses before storing 9232 in the local variable value.](https://igorao79.github.io/rattlevm/trace.gif)](https://igorao79.github.io/rattlevm/#collatz-store)

In the [Collatz example](examples/collatz.rt), the stack holds `9232` while the variable still holds `3077`. Press **Step forward** once. The `store` instruction pops the stack and updates the variable. Step back to see both values again.

[How to find one write among 41 executions of the same instruction](guides/rewind.md)

For a different view, [inspect four nested calls to factorial](https://igorao79.github.io/rattlevm/#factorial).

RattleVM implements a **small subset of the Rust dialect of [Rattle](https://github.com/anthropics/rattle)**. It's an independent project with no affiliation with Anthropic. The debugger shows one execution and does not verify AnTT proofs.

## Install

On macOS with Homebrew, use the fully qualified formula name.

```sh
brew install igorao79/rattlevm/rattlevm
rattlevm --version
```

On macOS, Windows or Linux with Rust 1.88 or newer, install from the source tag.

```sh
cargo install --git https://github.com/igorao79/rattlevm.git --tag v0.1.0 --locked rattlevm
```

## Run a function

Save the following code as `double.rt`.

```rust
pub fn double(x: u32) -> u32 {
    x * 2
}
```

```sh
rattlevm check double.rt
rattlevm run double.rt double 21
rattlevm dump double.rt
rattlevm trace double.rt double 21
```

The second command prints `42`. The default entry point is `main`. Arguments can be decimal or hexadecimal, such as `0x15`. Trace rows show frame depth, source line, function, instruction offset, operation, operand stack and locals before the instruction.

## Embed in Rust

Add this dependency in Cargo.toml.

```toml
[dependencies]
rattlevm = { git = "https://github.com/igorao79/rattlevm.git", tag = "v0.1.0" }
```

```rust
use rattlevm::{Meter, Program};

fn main() -> Result<(), String> {
    let program = Program::compile("fn double(n: u32) -> u32 { n * 2 }")?;
    let mut meter = Meter::default();
    assert_eq!(program.run("double", &[21], &mut meter)?, 42);
    println!("{} instructions", meter.instructions);
    Ok(())
}
```

## Debug in the browser

Open [the playground](https://igorao79.github.io/rattlevm/) or download `docs/index.html` and open it offline. The interpreter runs locally as WebAssembly. The page sends no program code to a server.

1. Start with the Collatz example. The input 27 takes 111 steps to reach 1.
2. Change **Args** to 7 and press Ctrl+Enter or Cmd+Enter. The result is 16.
3. Click a variable to plot it. Drag across the graph to rewind, or click a bytecode instruction to jump to its nearest execution. The 32 bars show the bits of the top stack value, most significant first.
4. Download edits before leaving the page. Drafts are held in memory.

The output is the final return value. The trace displays state before the selected instruction. Uninitialized slots display zero. The chart follows a variable name across frames, holding the last seen value while the variable is absent.

## Language and limits

- Functions with u32 arguments and results, explicit return and final expressions.
- Local bindings, mutation, if/else, while, internal calls and recursion.
- Checked arithmetic, bitwise operations, comparisons and short-circuit conditions.
- Up to 32,768 instructions per entry call, 48 call frames, 64 local slots per frame and about 8 MiB of trace data.

The parser omits the standard library, pointers, structs, modules, contracts and formal proofs. `check` only tests whether this interpreter accepts a program. Use trusted examples. Resource limits do not constitute a security sandbox.

## Contribute

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local builds and tests. The project is released under the [MIT license](LICENSE).
