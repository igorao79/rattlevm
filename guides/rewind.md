# One assignment, 41 writes. Which one put 9232 in the variable?

[Open the trace](https://igorao79.github.io/rattlevm/#collatz-store) · [По-русски](rewind.ru.md)

Look at the highest spike in the graph. The debugger is paused just before it. The top of the stack holds **9232**, yet the local variable `value` still holds **3077**. Both numbers are right.

Press the right arrow once. The stack empties and `value` becomes `9232`. Press the left arrow to go back.

![Source, bytecode, stack and locals just before the write](../docs/trace.png)

## Six instructions for one line

The [Collatz loop](../examples/collatz.rt#L10) starts with 27. It halves even numbers and applies the following assignment to odd ones.

```rust
value = 3 * value + 1;
```

Three different numbers identify the write. Line **10** identifies the source expression. Offset **024** identifies an instruction in the compiled function. Step **1572** identifies one execution of that instruction. The first two stay put as the loop repeats.

Here is the trace around the peak. Each row shows the state **before** the instruction in that row. The top of the stack is on the right.

| Step | Offset | Instruction | Stack | Local `value` |
| ---: | ---: | :--- | :--- | ---: |
| 1567 | 019 | `push(3)` | `[]` | 3077 |
| 1568 | 020 | `load value` | `[3]` | 3077 |
| 1569 | 021 | `mul` | `[3, 3077]` | 3077 |
| 1570 | 022 | `push(1)` | `[9231]` | 3077 |
| 1571 | 023 | `add` | `[9231, 1]` | 3077 |
| **1572** | **024** | **`store value`** | **`[9232]`** | **3077** |
| 1573 | 025 | `load steps` | `[]` | 9232 |

The addition finishes at step 1571. Its result lives on the stack for one instruction. The [Rust handler for the write](../src/lib.rs#L195-L198) is four lines long.

```rust
Op::Store(i) => {
    sp -= 1;
    locals[i] = stack[sp]
}
```

The previous local value disappears. Given only the state immediately after an arbitrary store, how would you recover the number that used to be there?

## What the back button actually does

RattleVM keeps the answer in a log. When tracing is on, the [interpreter](../src/lib.rs#L164-L185) writes a row before executing each instruction. It saves the call depth, source line, function, instruction offset, operation, active operand stack and local values. The [WebAssembly bridge](../src/bridge.rs) returns this log together with the result and listing. The [viewer](../web/app.js#L307) moves a cursor through the rows. Stepping back reads the previous row, so there is no need to invent an inverse for `store`.

There is a cost. This run produces **2,271 rows and 119,506 bytes** of tab-separated trace text, excluding the CLI's final result line. The in-memory browser representation takes additional space. Each row repeats the active locals, even when only the stack changed. The interpreter limits each run to 32,768 instructions and checks the trace against an 8 MiB budget. For much longer runs, a useful experiment would be to store periodic snapshots and record only changes between them.

Try dragging the graph near the start, then click offset 024. The [instruction index](../web/app.js#L228-L251) selects the nearest recorded execution. At the first write the stack holds 82. At the 33rd it holds 9232. Both pauses highlight exactly the same line.

## Check the numbers on a Mac

From the root of a [checkout](https://github.com/igorao79/rattlevm), use the CLI with the bundled example.

```sh
brew install igorao79/rattlevm/rattlevm
rattlevm trace examples/collatz.rt collatz 27 > collatz.tsv
sed -n '1567,1573p' collatz.tsv
awk -F '\t' '$4 == 24 { hits++; if ($6 == "[9232]") print NR, hits }
             END { print hits }' collatz.tsv
```

The first output line from `awk` is `1572 33`. The second is `41`. The last line of the file contains the function's return value, `111`, which counts trips through the loop. To measure the trace alone, run `sed '$d' collatz.tsv | wc -lc`.

## A second puzzle

Open [factorial at step 28](https://igorao79.github.io/rattlevm/#factorial) and step back once. The caller has `n = 7` and two stack entries, `[7, 6]`. Which number becomes the next argument? Step forward. The fourth frame starts with `n = 6` and an empty operand stack. The caller still needs the seven for [the multiplication after the call](../examples/factorial.rt#L6).

These experiments describe a run of RattleVM's own bytecode for a small subset of [Rattle](https://github.com/anthropics/rattle) with `u32` functions. RattleVM is independent of Anthropic. A recorded run covers one input and provides no verification of contracts or AnTT proofs.
