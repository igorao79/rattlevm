"""Build the self-contained playground from the same Rust VM source."""
from pathlib import Path
import base64,json,subprocess,tempfile,sys
web = Path('web')
def b64(data):
    return base64.b64encode(data).decode()
def embed(value):
    return json.dumps(value,ensure_ascii=False).replace('<','\\u003c')
with tempfile.TemporaryDirectory() as d:
    wasm=Path(d)/'vm.wasm'
    subprocess.run(['rustc','--crate-name','rattlevm','--edition=2024','--crate-type','cdylib','--target','wasm32-unknown-unknown','-C','opt-level=3','-C','strip=symbols','src/lib.rs','-o',str(wasm)],check=True)
    examples={p.stem:p.read_text() for p in sorted(Path('examples').glob('*.rt'))}
    license_text=Path('LICENSE').read_text()
    script=(web/'app.js').read_text().replace('@@WASM@@',b64(wasm.read_bytes())).replace('@@EXAMPLES@@',embed(examples))
    html=(web/'index.html').read_text().replace('@@JS@@',script).replace('@@CSS@@',(web/'style.css').read_text())
    Path(sys.argv[1] if len(sys.argv)>1 else 'docs/index.html').write_text(html+'\n<!--\n'+license_text+'-->\n')
