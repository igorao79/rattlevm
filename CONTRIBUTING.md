# Contributing

Bug reports, small fixes, examples and documentation are welcome. For an issue, include your OS, the output of `rattlevm --version`, the smallest program that reproduces the behavior, and expected and actual output.

Fork the repository, create a topic branch and open a pull request against main. Include a regression test for changes to the interpreter. Keep example programs small and free of credentials and personal data. Contributions are accepted under the repository's MIT license.

## Rust

Use a recent stable Rust toolchain with Clippy and rustfmt. The library and CLI have no third-party crate dependencies.

```sh
cargo fmt --check
cargo clippy --all-targets --locked -- -D warnings
cargo test --locked
cargo run --locked -- run examples/collatz.rt collatz 27
```

The last command should print 111. The compiler is in src/compiler.rs, the runtime is in src/lib.rs and the WebAssembly interface is in src/bridge.rs.

## Playground

The browser UI in web/ embeds the same Rust VM as WebAssembly. Rebuild docs/index.html after editing Rust, the examples or the UI. Use Python 3 and Node.js for the smoke test.

```sh
rustup target add wasm32-unknown-unknown
python3 web/build.py
node tests/wasm.cjs
```

For optional desktop and mobile viewport checks, install Playwright with Chromium locally and run `node tests/browser.cjs`. Set CHROME_PATH to select an existing Chrome executable.
