// Check the shipped module without a browser or external dependencies.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('docs/index.html', 'utf8');
const bytes = Buffer.from(html.match(/atob\('([A-Za-z0-9+/=]+)'\)/)[1], 'base64');
const machine = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
const source = fs.readFileSync('examples/collatz.rt', 'utf8');
const input = Buffer.from('explore collatz 27\n' + source);
const addr = machine.rv_buf(input.length);
new Uint8Array(machine.memory.buffer, addr, input.length).set(input);
const response = machine.rv_request(addr);
const memory = Buffer.from(machine.memory.buffer);
const result = memory.toString('utf8', response, memory.indexOf(0,response));
machine.rv_free(addr);
machine.rv_free(response);
assert.match(result, /^111 \d+ 1\nfn collatz/);
console.log('WebAssembly trace verified.');
