'use strict';
const $=id=>document.getElementById(id), text=(id,s)=>$(id).textContent=s;
const samples=@@EXAMPLES@@;
const paths={
 code:'M7 7 2 12l5 5m10-10 5 5-5 5M14 4l-4 16',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1V20',
 folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
 down:'M6 9l6 6 6-6',open:'M12 16V3M7 8l5-5 5 5M3 14v5q0 2 2 2h14q2 0 2-2v-5',
 save:'M12 3v13m-5-5 5 5 5-5M3 16v4h18v-4',reset:'M4 10a8.3 8.3 0 1 1 1 7 M4 4v6h6',
 play:'M6 4l13 8-13 8z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',copy:'M8 8h12v13H8zM15 5V3H3v13h2',
 terminal:'M4 6l6 6-6 6m9 0h7',activity:'M2 12h5l3-9 4 18 3-9h5',
 first:'M6 5v14M19 5 9 12l10 7z',last:'M18 5v14M5 5l10 7-10 7z',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',close:'M6 6l12 12M6 18 18 6'
};
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-ico]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.ico)));
document.querySelectorAll('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i));
const mod=new WebAssembly.Module(Uint8Array.from(atob('@@WASM@@'),c=>c.charCodeAt(0)));
const enc=new TextEncoder(),dec=new TextDecoder();
function instance(){
 const vm=new WebAssembly.Instance(mod).exports;
 return input=>{
   if(input.includes('\0'))throw Error('NUL characters are unsupported');
   let buf=enc.encode(input),ptr=vm.rv_buf(buf.length);
   if(!ptr)throw Error('Input too large');
   new Uint8Array(vm.memory.buffer,ptr,buf.length).set(buf);
   const out=vm.rv_request(ptr);vm.rv_free(ptr);
   const mem=new Uint8Array(vm.memory.buffer),end=mem.indexOf(0,out),reply=dec.decode(mem.subarray(out,end));vm.rv_free(out);
   if(reply[0]==='!')throw Error(reply.slice(1));
   return reply
 }
}
const defs={
 collatz:['Collatz sequence','Ряд Коллатца','collatz','27','value'],
 fibonacci:['Fibonacci','Фибоначчи','fib','15','a'],
 gcd:['Euclidean GCD','НОД Евклида','gcd','1071, 462','a'],
 factorial:['Factorial','Факториал','factorial','9','n'],
 bits:['Counting bits','Подсчёт битов','popcount','0x5B6D','x'],
 blank:['New file','Новый файл','main','','']
};
samples.blank='fn main() -> u32 {\n    return 42;\n}\n';
const src=$('code'),slider=$('slider'),chart=$('chart'),pen=chart.getContext('2d'),store=new Map();
let ru=false,doc='',log=[],asm=[],tab='vars',point=0,series=[],live=false,timer,info=null,error='',errorLine=0,lineNo=0,notice;
const tr=(a,b)=>ru?b:a;
function toast(s){clearTimeout(notice);text('toast',s);$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,2200)}
function language(){
 document.documentElement.lang=ru?'ru':'en';text('lang',ru?'EN':'RU');
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=e.dataset.t.split('|')[+ru]);
 for(const [k,d] of Object.entries(defs)) {
  let o=Array.from($('example').options).find(n=>n.value===k);
  if(!o){o=new Option('',k);$('example').add(o)}
  o.textContent=d[+ru]
 }
 for(let [k,a,b] of [['open','Open .rt','Открыть .rt'],['save','Download .rt','Скачать .rt'],['copy','Copy source','Копировать код'],['reset','Restore example','Вернуть пример'],['first','Start','В начало'],['last','End','В конец'],['prev','Previous step','Шаг назад'],['next','Next step','Шаг вперёд']])$(k).title=tr(a,b);
 $('instructions').innerHTML=ru?
 '<p>Выберите пример или откройте свой файл .rt. Укажите имя функции и аргументы u32 через запятую. Допустимы числа от 0 до 4 294 967 295 и запись 0xFF.</p><p>⌘/Ctrl + Enter запускает программу. Вывод содержит окончательный результат. График и таблицы показывают состояние перед выбранной инструкцией. Выберите переменную, потяните график или используйте стрелки. Значение ещё не заполненного слота равно нулю.</p><p>Редактор хранит черновики только до закрытия страницы. Скачайте файл, чтобы сохранить изменения.</p><p>Это независимая реализация части синтаксиса Rattle. Она поддерживает u32, let mut, if/else, while, вызовы функций и битовые операции. Доказательства AnTT и стандартная библиотека не поддерживаются.</p>':
 '<p>Pick an example or open a .rt file. Enter the function name and comma-separated u32 arguments. Use 0 through 4,294,967,295 or hexadecimal like 0xFF.</p><p>Press ⌘/Ctrl + Enter to run. Output shows the final result. The chart and tables show state before the selected instruction. Choose a variable and drag across the plot or use the step buttons. Uninitialized slots display zero.</p><p>Drafts last until you close this page. Download your file to keep changes.</p><p>This independent Rattle subset supports u32 functions, let mut, if/else, while, function calls and bitwise operators. No AnTT proofs or standard library.</p>';
 if(doc){output();render(false)}
}
function load(k,reset=false){
 if(doc&&!reset)store.set(doc,[src.value,$('entry').value,$('args').value]);
 doc=k;$('example').value=k;
 const [code,fn,args]=!reset&&store.get(k)||[samples[k],defs[k][2],defs[k][3]];
 src.value=code;$('entry').value=fn;$('args').value=args;
 text('filename',defs[k][5]||k+'.rt');src.scrollTop=src.scrollLeft=0;
 src.setSelectionRange(0,0);highlight();run(true)
}
function esc(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
function highlight(){
 $('colors').innerHTML=src.value.split('\n').map(line=>{
  let out='',last=0;
  for(let m of line.matchAll(/\/\/.*|#!.*|\b(pub|fn|if|else|return|while|let|mut)\b|\bu32\b|\b(?:0x[\da-fA-F_]+|[\d_]+)\b|\b[a-zA-Z_]\w*(?=\s*\()/g)){
   let word=m[0],cls=word.startsWith('/')||word.startsWith('#')?'comment':m[1]?'kw':word==='u32'?'type':/^\d/.test(word)?'num':'func';
   out+=esc(line.slice(last,m.index))+'<span class="'+cls+'">'+esc(word)+'</span>';last=m.index+word.length
  }
  return out+esc(line.slice(last))
 }).join('\n')+'\n';
 $('funcs').replaceChildren(...Array.from(src.value.matchAll(/\bfn\s+(\w+)/g),m=>new Option(m[1],m[1])));
 cursor();sync()
}
function cursor(){const left=src.value.slice(0,src.selectionStart);text('loc','Ln '+left.split('\n').length+'   Col '+(left.length-left.lastIndexOf('\n')))}
function sync(){
 $('colors').style.transform='translate('+-src.scrollLeft+'px,'+-src.scrollTop+'px)';
 $('gutter').style.transform='translateY('+-src.scrollTop+'px)';
 const y=(lineNo-1)*parseFloat(getComputedStyle(src).lineHeight)+18-src.scrollTop;
 $('focusline').hidden=!lineNo;$('focusline').style.transform='translateY('+y+'px)';
}
function focusLine(n,follow){
 const h=parseFloat(getComputedStyle(src).lineHeight);
 lineNo=n;$('gutter').innerHTML=src.value.split('\n').map((s,i)=>i+1===n?'<b>'+n+'</b>':i+1).join('\n');
 if(n&&follow&&(n*h<src.scrollTop+12||n*h>src.scrollTop+src.clientHeight-25))src.scrollTop=n*h-src.clientHeight*.4;
 sync()
}
function stop(){live=false;clearInterval(timer);$('play').innerHTML=icon('play');$('play').title=tr('Play trace','Воспроизвести')}
function clearData(){
 stop();info=null;log=[];asm=[];error='';errorLine=point=0;series=[];$('watch').replaceChildren();slider.max=1;slider.value=0
}
function dirty(){clearData();output();render(false)}
function run(preview=false){
 clearData();
 try{
   const entry=$('entry').value.trim(),args=$('args').value.trim().split(/[,\s]+/).filter(Boolean);
   if(!/^[A-Za-z_]\w*$/.test(entry))throw Error(tr('Enter a function name','Укажите имя функции'));
   const result=instance()('explore '+entry+' '+args.join(' ')+'\n'+src.value);
   const [listing,trace]=result.split('\n---\n'),[summary,...rest]=listing.split('\n');
   const [value,instructions,calls]=summary.split(' ');info={value,instructions,calls,entry,args};
   let name='';asm=rest.map(s=>{if(s.startsWith('fn '))name=s.slice(3).split('(')[0];return {s,name}});
   const vars=new Set(),chain=[];
   for(let row of trace.trimEnd().split('\n')){
     let [d,line,fn,pc,op,stack,s='']=row.split('\t'),v=Object.create(null);
     for(let pair of s.split(' ').filter(Boolean)){let [key,val]=pair.split('=');vars.add(key);v[key]=Number(val)}
     chain.length=+d;chain.push(fn);log.push({line:+line,fn,pc,op,stack:JSON.parse(stack),v,calls:chain.slice()})
   }
   slider.max=log.length-1;
   for(let v of [...vars,'$stack'])$('watch').add(new Option(v==='$stack'?'stack':v,v));
   if(vars.has(defs[doc][4]))$('watch').value=defs[doc][4];
   point=preview&&doc==='collatz'?Math.floor(log.length*.56):log.length-1;
   seriesData()
 }catch(e){error=e.message;errorLine=+(error.match(/(?:line |:)(\d+):/)?.[1]||0)}
 output();render(true)
}
function output(){
 $('result').replaceChildren();$('status').classList.toggle('error',!!error);
 if(!info){
   text('status',error?tr('Error','Ошибка'):tr('Edited','Изменено'));
   const e=document.createElement(error?'em':'span');e.textContent=error||tr('Run to refresh the trace.','Запустите код, чтобы обновить трассировку.');$('result').append(e);text('metrics','');return
 }
 text('status',tr('✓ Completed','✓ Выполнено'));
 const label=document.createElement('span'),b=document.createElement('b');
 label.textContent=info.entry+'('+info.args.join(', ')+') →';b.textContent=info.value;$('result').append(label,b);
 text('metrics',tr('Instructions','Инструкций')+' '+info.instructions+'    ·    '+tr('Calls','Вызовов')+' '+info.calls+'    ·    u32')
}
function seriesData(){
 const key=$('watch').value;let value=0;
 series=log.map(t=>value=key==='$stack'?t.stack.length:(t.v[key]??value))
}
function plot(){
 let w=chart.clientWidth,h=chart.clientHeight;if(!w||!h)return;
 const d=Math.min(2,devicePixelRatio||1);
 if(chart.width!==Math.round(w*d)||chart.height!==Math.round(h*d)){chart.width=Math.round(w*d);chart.height=Math.round(h*d)}
 pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h);
 const high=Math.max(1,...series),top=11,bottom=h-13;
 pen.strokeStyle='#34353e';pen.lineWidth=1;pen.setLineDash([3,4]);
 for(let i=0;i<5;i++){let y=top+(bottom-top)*i/4;pen.beginPath();pen.moveTo(0,y);pen.lineTo(w,y);pen.stroke()}
 pen.setLineDash([]);if(!series.length)return;
 const X=i=>5+(w-10)*i/Math.max(1,series.length-1),Y=i=>bottom-(bottom-top)*series[i]/high;
 const grad=pen.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#ff9e565c');grad.addColorStop(1,'#ff9e5604');
 pen.beginPath();pen.moveTo(X(0),Y(0));
 for(let i=1;i<series.length;i++)if(series[i]!==series[i-1]||i===series.length-1){pen.lineTo(X(i-1),Y(i-1));pen.lineTo(X(i),Y(i))}
 pen.lineJoin='round';pen.strokeStyle='#ffa260';pen.lineWidth=1.65;pen.stroke();
 pen.lineTo(X(series.length-1),bottom);pen.lineTo(X(0),bottom);pen.closePath();pen.fillStyle=grad;pen.fill();
 let x=X(point),y=Y(point);
 pen.beginPath();pen.moveTo(x,2);pen.lineTo(x,h-2);pen.lineWidth=1;pen.strokeStyle='#ffe3caad';pen.stroke();
 pen.beginPath();pen.arc(x,y,5,0,Math.PI*2);pen.fillStyle='#ff974f';pen.fill();pen.lineWidth=2;pen.strokeStyle='white';pen.stroke()
}
function row(cells,cls=''){
 const el=document.createElement('div');el.className='line '+cls;
 for(let s of cells){let node=document.createElement('span');node.textContent=s;node.title=s;el.append(node)}
 $('values').append(el);return el
}
function render(follow=true){
 const t=log[point],total=log.length;
 for(let k of ['first','prev'])$(k).disabled=point===0;
 for(let k of ['last','next'])$(k).disabled=point>=total-1;
 $('play').disabled=slider.disabled=$('watch').disabled=!t;
 if(!live)stop();
 slider.value=point;
 text('pos',t?tr('Step ','Шаг ')+(point+1)+' / '+total:'—');
 text('watchVal',series[point]??'');text('op',t?t.fn+' · '+t.op:'');
 focusLine(t?.line||errorLine,follow);plot();
 $('values').replaceChildren();$('slots').replaceChildren();
 text('depth',t?t.stack.length:'');
 for(let name of ['vars','calls','asm'])$(name+'Tab').classList.toggle('active',name===tab);
 if(!t)return;
 if(tab==='vars'){
   row([tr('Name','Имя'),tr('Type','Тип'),tr('Value','Значение')],'head');
   for(let [k,v] of Object.entries(t.v))row([k,'u32',v]);
 }else if(tab==='calls'){
   row([tr('Frame','Кадр'),tr('Level','Уровень'),tr('State','Статус')],'head');
   t.calls.forEach((fn,i)=>row([fn,i,i===t.calls.length-1?tr('Running','Выполняется'):tr('Waiting','Ожидает')]))
 }else{
   let sel;
   row(['PC',tr('Source','Строка'),tr('Instruction','Инструкция')],'head asm');
   for(let a of asm){
     if(a.name!==t.fn||a.s.startsWith('fn '))continue;
     let parts=a.s.match(/^(\d+)\s+L(\d+)\s+(.+)/);if(!parts)continue;
     const active=+parts[1]===+t.pc;
     let el=row([parts[1],parts[2],parts[3]],'asm'+(active?' current':''));
     if(active)sel=el
   }
   if(sel)$('values').scrollTop=sel.offsetTop-$('values').offsetTop-$('values').clientHeight*.45;
 }
 if(t.stack.length){
   for(let n of t.stack){let c=document.createElement('code');c.textContent=n;$('slots').append(c)}
   $('slots').scrollLeft=$('slots').scrollWidth
 }else{
   const empty=document.createElement('span');empty.className='empty';empty.textContent=tr('Empty','Пусто');$('slots').append(empty)
 }
}
function seek(i){stop();point=Math.max(0,Math.min(log.length-1,i));render()}
function toggle(){
 if(live){stop();return}
 if(!log.length)return;
 if(point>=log.length-1)point=0;
 live=true;$('play').innerHTML=icon('pause');$('play').title=tr('Pause','Пауза');
 let carry=0;
 timer=setInterval(()=>{
   carry+=parseFloat($('speed').value)*Math.max(1,log.length/280);
   if(carry<1)return;
   point=Math.min(log.length-1,point+Math.floor(carry));carry%=1;
   if(point===log.length-1)stop();
   render()
 },60)
}
src.oninput=()=>{highlight();dirty()};src.onscroll=sync;src.onselect=src.onkeyup=src.onclick=cursor;
src.onkeydown=e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();src.setRangeText('    ',src.selectionStart,src.selectionEnd,'end');src.oninput()}};
$('entry').oninput=$('args').oninput=dirty;
$('run').onclick=()=>run();$('play').onclick=toggle;
$('watch').onchange=()=>{seriesData();render(false)};
$('example').onchange=e=>load(e.target.value);
$('reset').onclick=()=>load(doc,true);
$('help').onclick=()=>{stop();$('guide').showModal()};$('close').onclick=()=>$('guide').close();
$('lang').onclick=()=>{ru=!ru;language()};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 if(f.size>65536){toast(tr('Maximum file size is 64 KiB','Размер файла до 64 КиБ'));return}
 let data=await f.text(),name=f.name.replace(/\.(rt|rs|txt)$/i,''),k='local'+Object.keys(defs).length;
 const fn=Array.from(data.matchAll(/\bfn\s+(\w+)/g),v=>v[1]);
 samples[k]=data;defs[k]=[name,name,fn.includes('main')?'main':fn[0]||'main','','',name+'.rt'];language();load(k)
};
$('save').onclick=()=>{
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([src.value],{type:'text/plain;charset=utf-8'}));link.download=$('filename').textContent;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(src.value);toast(tr('Code copied','Код скопирован'))}catch{src.select();toast(tr('Press ⌘C or Ctrl+C','Нажмите ⌘C или Ctrl+C'))}};
$('first').onclick=()=>seek(0);$('prev').onclick=()=>seek(point-1);$('last').onclick=()=>seek(log.length-1);$('next').onclick=()=>seek(point+1);
slider.oninput=()=>seek(+slider.value);
for(let name of ['vars','calls','asm'])$(name+'Tab').onclick=()=>{tab=name;render(false)};
window.addEventListener('resize',()=>{sync();plot()});
document.addEventListener('keydown',e=>{
 if($('guide').open)return;
 if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();run()}
 if(e.key==='Enter'&&[ $('entry'),$('args') ].includes(e.target))run();
 if(e.target===document.body&&log.length){if(e.key==='ArrowLeft')seek(point-1);if(e.key==='ArrowRight')seek(point+1)}
});
// Deep links only select a built-in example. No code is read from the URL.
language();
if (location.hash==='#collatz-store') {
  load('collatz');
  const peak = Math.max(...series);
  const storeIndex = log.findIndex(t=>t.op==='store value' && t.stack.at(-1)===peak);
  if (storeIndex>=0) seek(storeIndex);
} else if (location.hash==='#factorial') {
  load('factorial');
  const nested = log.findIndex(t=>t.calls.length===4);
  if (nested>=0) {tab='calls';seek(nested)}
} else {
  load('collatz');
}
