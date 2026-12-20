'use strict';
const $=id=>document.getElementById(id), text=(id,s)=>$(id).textContent=s;
const samples=@@EXAMPLES@@;
const paths={
 code:'M7 7 2 12l5 5m10-10 5 5-5 5M14 4l-4 16',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h5',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
 calls:'M4 3v6h6v6h6v6h5M10 3h10M16 9h5',
 vars:'M7 4H5v6l-3 2 3 2v6h2M17 4h2v6l3 2-3 2v6h-2M10 9l4 6M14 9l-4 6',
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
let ru=false,doc='',log=[],asm=[],hex=false,point=0,series=[],live=false,timer,info=null,error='',errorLine=0,lineNo=0,notice;
const tr=(a,b)=>ru?b:a;
function toast(s){clearTimeout(notice);text('toast',s);$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,2200)}
function language(){
 $('docs').href='https://igorao79.github.io/rattlevm/'+(ru?'ru/':'guide/');
 document.documentElement.lang=ru?'ru':'en';text('lang',ru?'EN':'RU');
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=e.dataset.t.split('|')[+ru]);
 for(const [k,d] of Object.entries(defs)) {
  let o=Array.from($('example').options).find(n=>n.value===k);
  if(!o){o=new Option('',k);$('example').add(o)}
  o.textContent=d[+ru]
 }
 for(let [k,a,b] of [['open','Open .rt','Открыть .rt'],['save','Download .rt','Скачать .rt'],['copy','Copy source','Копировать код'],['reset','Restore example','Вернуть пример'],['first','Start','В начало'],['last','End','В конец'],['prev','Previous step','Шаг назад'],['next','Step forward','Шаг вперёд']])$(k).title=tr(a,b);
 document.querySelectorAll('[data-tip]').forEach(e=>e.title=e.dataset.tip.split('|')[+ru]);
 document.querySelectorAll('button[title],input[title]').forEach(e=>e.setAttribute('aria-label',e.title));
 $('watch').setAttribute('aria-label',tr('Plot variable','Переменная на графике'));
 $('example').setAttribute('aria-label',tr('Examples','Примеры'));
 $('speed').setAttribute('aria-label',tr('Speed','Скорость'));
 slider.setAttribute('aria-label',tr('Step','Шаг'));
 src.setAttribute('aria-label',tr('Source code','Исходный код'));
 $('instructions').innerHTML=ru?
 '<p>Выберите пример или откройте свой файл .rt. Укажите имя функции и аргументы u32 через запятую. Допустимы числа от 0 до 4 294 967 295 и запись 0xFF.</p><p>⌘/Ctrl + Enter запускает программу. Вывод содержит окончательный результат. График и таблицы показывают состояние перед выбранной инструкцией. Выберите переменную, потяните график или используйте стрелки. Значение ещё не заполненного слота равно нулю.</p><p>Нажмите на инструкцию, чтобы перейти к её ближайшему выполнению. Нажмите на переменную, чтобы построить график. Полоски под стеком показывают биты верхнего числа, от старшего к младшему.</p><p>Редактор хранит черновики только до закрытия страницы. Скачайте файл, чтобы сохранить изменения.</p><p>Это независимая реализация части синтаксиса Rattle. Она поддерживает u32, let mut, if/else, while, вызовы функций и битовые операции. Доказательства AnTT и стандартная библиотека не поддерживаются.</p>':
 '<p>Pick an example or open a .rt file. Enter the function name and comma-separated u32 arguments. Use 0 through 4,294,967,295 or hexadecimal like 0xFF.</p><p>Press ⌘/Ctrl + Enter to run. Output shows the final result. The chart and tables show state before the selected instruction. Choose a variable and drag across the plot or use the step buttons. Uninitialized slots display zero.</p><p>Click an instruction to jump to its nearest execution. Click a variable to plot it. The strip below the stack shows the top value’s bits, most significant first.</p><p>Drafts last until you close this page. Download your file to keep changes.</p><p>This independent Rattle subset supports u32 functions, let mut, if/else, while, function calls and bitwise operators. No AnTT proofs or standard library.</p>';
 if(doc){cursor();output();playbackLabel();render(false)}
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
function cursor(){const left=src.value.slice(0,src.selectionStart);text('loc',tr('Ln ','Стр. ')+left.split('\n').length+tr('   Col ','   Стлб. ')+(left.length-left.lastIndexOf('\n')))}
function sync(){
 $('colors').style.transform='translate('+-src.scrollLeft+'px,'+-src.scrollTop+'px)';
 $('gutter').style.transform='translateY('+-src.scrollTop+'px)';
 const y=(lineNo-1)*parseFloat(getComputedStyle(src).lineHeight)+18-src.scrollTop;
 $('focusline').hidden=!lineNo;$('focusline').style.transform='translateY('+y+'px)';
}
function focusLine(n,follow){
 const h=parseFloat(getComputedStyle(src).lineHeight);
 lineNo=n;$('gutter').innerHTML=src.value.split('\n').map((s,i)=>i+1===n?'<b>'+n+'</b>':i+1).join('\n');
 if(n&&follow&&src.clientHeight&&(n*h<src.scrollTop+12||n*h>src.scrollTop+src.clientHeight-25))src.scrollTop=n*h-src.clientHeight*.4;
 sync()
}
function playbackLabel(){
 const b=$('play');
 b.innerHTML=icon(live?'pause':'play');
 b.title=live?tr('Pause','Пауза'):tr('Play trace','Воспроизвести');
 b.setAttribute('aria-label',b.title)
}
function stop(){live=false;clearInterval(timer);playbackLabel()}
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
   seriesData();
   point=log.length-1;
   if(preview&&doc==='collatz'){
    const peak=series.reduce((a,b)=>Math.max(a,b),0);
    const storeIndex=log.findIndex(t=>t.op==='store value'&&t.stack.at(-1)===peak);
    if(storeIndex>=0)point=storeIndex
   }
 }catch(e){error=e.message;errorLine=+(error.match(/(?:line |:)(\d+):/)?.[1]||0)}
 if(error||(!preview&&innerWidth<=740))document.body.dataset.pane='left';
 output();render(true);layout()
}
function output(){
 $('result').replaceChildren();$('status').classList.toggle('error',!!error);
 if(!info){
   text('status',error?tr('Error','Ошибка'):tr('Edited','Изменено'));
   const e=document.createElement(error?'em':'span');e.textContent=error||tr('Run to refresh the trace.','Запустите код, чтобы обновить трассировку.');$('result').append(e);text('metrics','');return
 }
 text('status',tr('Completed','Выполнено'));
 const label=document.createElement('span'),b=document.createElement('b');
 label.textContent=info.entry+'('+info.args.join(', ')+') →';b.textContent=info.value;$('result').append(label,b);
 text('metrics',tr('Instructions','Инструкций')+' '+info.instructions+'    ·    '+tr('Calls','Вызовов')+' '+info.calls+'    ·    u32')
}
function seriesData(){
 const key=$('watch').value;let value=0;
 series=log.map(t=>value=key==='$stack'?t.stack.length:(t.v[key]??value))
}
function plot(){
 const w=chart.clientWidth,h=chart.clientHeight;
 if(!w||!h)return;
 const d=Math.min(2,devicePixelRatio||1);
 if(chart.width!==Math.round(w*d)||chart.height!==Math.round(h*d)){chart.width=Math.round(w*d);chart.height=Math.round(h*d)}
 pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h);
 if(!series.length)return;
 pen.font='11px Menlo, Consolas, monospace';
 const high=series.reduce((a,b)=>Math.max(a,b),1);
 const left=Math.ceil(pen.measureText(String(high)).width)+13,right=w-15,top=12,base=h-24;
 slider.style.left=left+'px';slider.style.width='calc(100% - '+(left+15)+'px)';
 const end=series.length-1;
 const X=i=>left+(right-left)*i/Math.max(1,end),Y=v=>base-(base-top)*v/high;
 function rule(x,y,u,v,c){
  pen.strokeStyle=c;pen.lineWidth=1;pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
 }
 const rows=Math.min(high,h<135?2:4);
 pen.fillStyle='#9a9da3';pen.textAlign='right';
 for(let n=0;n<=rows;n++){
  const v=Math.round(high*n/rows),y=Math.round(Y(v))+.5;
  rule(left,y,right,y,'#2c2e31');pen.fillText(v,left-11,y+3)
 }
 const step=Math.max(1,end/Math.max(1,Math.floor((right-left)/90)));
 const unit=10**Math.floor(Math.log10(step));
 const interval=[1,2,2.5,5,10].map(x=>Math.ceil(x*unit)).find(n=>n>=step);
 const cursor=X(point),label=String(point+1),box=pen.measureText(label).width+14;
 const pos=Math.max(box/2,Math.min(w-box/2,cursor));
 pen.textAlign='center';
 const ticks=[0];
 for(let i=interval-1;i<end;i+=interval){
  if(X(i)-X(0)>46&&X(end)-X(i)>46)ticks.push(i)
 }
 if(end)ticks.push(end);
 for(const i of ticks){
  const x=Math.round(X(i))+.5;
  rule(x,top,x,base+4,'#26282b');
  if(Math.abs(x-pos)>(box+pen.measureText(String(i+1)).width)/2+4)pen.fillText(i+1,x,h-6)
 }
 pen.beginPath();pen.moveTo(left,Y(series[0]));
 for(let i=1;i<=end;i++){
  if(series[i]===series[i-1])continue;
  pen.lineTo(X(i),Y(series[i-1]));pen.lineTo(X(i),Y(series[i]))
 }
 pen.lineTo(X(end),Y(series[end]));
 pen.lineJoin='round';pen.strokeStyle='#ff995d';pen.lineWidth=1.45;pen.stroke();
 rule(cursor,2,cursor,base+5,'#ffb77f');
 pen.beginPath();pen.arc(cursor,Y(series[point]),4,0,2*Math.PI);pen.fillStyle='#ffb77f';pen.fill();
 pen.lineWidth=1.5;pen.strokeStyle='#141517';pen.stroke();
 pen.fillStyle='#ffd6b6';pen.fillText(label,pos,h-6)
}
function cell(parent,value,tag='span'){
 const e=document.createElement(tag);e.textContent=value;parent.append(e);return e
}
function row(parent,interactive=false){
 const el=document.createElement(interactive?'button':'div');
 el.className='line';$(parent).append(el);return el
}
function centerListing(){
 const box=$('listing'),el=box.querySelector('.current');
 if(!box.clientHeight)return;
 if(!el){box.style.marginBottom='';return}
 const h=el.getBoundingClientRect().height;
 // Snap the listing to whole rows, leaving the scroll area usable by hand.
 const available=box.clientHeight+parseFloat(getComputedStyle(box).marginBottom);
 const rows=Math.max(1,Math.floor(available/h));
 box.style.marginBottom=Math.max(0,available-rows*h)+'px';
 box.scrollTop=el.offsetTop-Math.floor(rows/2)*h
}
let listed=null,listedFn='';
function instructions(t,follow){
 const box=$('listing');
 if(listed!==asm||listedFn!==t?.fn){
  listed=asm;listedFn=t?.fn;box.replaceChildren();
  if(!t)return;
  const hits=new Map();
  log.forEach((step,i)=>{
   if(step.fn!==t.fn)return;
   const pc=+step.pc;
   if(!hits.has(pc))hits.set(pc,[]);
   hits.get(pc).push(i)
  });
  for(const a of asm){
   if(a.name!==t.fn)continue;
   const parts=a.s.match(/^(\d+)\s+L(\d+)\s+([a-zA-Z]+)(.*)/);
   if(!parts)continue;
   const [,pc,line,op,arg]=parts,el=row('listing',true),indices=hits.get(+pc);
   el.classList.add('asm');el.dataset.pc=+pc;
   cell(el,pc);cell(cell(el,op),arg,'i');cell(el,'L'+line);
   el.disabled=!indices;
   if(indices)el.onclick=()=>seek(indices.reduce((best,i)=>Math.abs(i-point)<Math.abs(best-point)?i:best))
  }
 }
 if(!t)return;
 const current=box.querySelector('[data-pc="'+Number(t.pc)+'"]');
 box.querySelector('.current')?.classList.remove('current');
 current?.classList.add('current');
 if(follow)centerListing()
}
const format=n=>hex?'0x'+n.toString(16).toUpperCase().padStart(8,'0'):String(n);
function render(follow=true){
 const t=log[point],total=log.length;
 for(const k of ['first','prev'])$(k).disabled=point===0;
 for(const k of ['last','next'])$(k).disabled=point>=total-1;
 $('play').disabled=slider.disabled=$('watch').disabled=!t;
 slider.value=point;
 text('pos',t?(point+1)+' / '+total:'—');
 slider.setAttribute('aria-valuetext',$('pos').textContent);
 text('watchVal',series[point]??'');text('op',t?t.op:'');
 if(t?.op.startsWith('store ')){
  const key=t.op.slice(6),next=log[point+1];
  if(next?.fn===t.fn&&key in next.v)cell($('op'),format(t.v[key])+' → '+format(next.v[key]),'b')
 }
 text('fn',t?t.fn+'()':'');text('depth',t?t.stack.length:'');text('count',t?t.calls.length:'');
 focusLine(t?.line||errorLine,follow);plot();instructions(t,follow);
 for(const id of ['values','slots','calls','bits'])$(id).replaceChildren();
 $('bits').hidden=true;
 if(!t)return;
 for(const [k,v] of Object.entries(t.v)){
  const el=row('values',true);
  cell(el,k).title=k;cell(el,'u32');cell(el,format(v));
  el.classList.toggle('selected',k===$('watch').value);
  el.setAttribute('aria-pressed',k===$('watch').value);
  el.title=tr('Plot ','На графике ')+k;
  el.onclick=()=>{$('watch').value=k;$('watch').onchange()}
 }
 function empty(parent){
  cell($(parent),tr('Empty','Пусто')).className='empty'
 }
 if(!$('values').childElementCount)empty('values');
 for(let i=t.calls.length-1;i>=0;i--){
  const el=row('calls');
  cell(el,'#'+i).className='index';cell(el,t.calls[i]+'()');
  cell(el,i===t.calls.length-1?tr('Current','Текущий'):tr('Waiting','Ожидает'),'small')
 }
 if(!t.stack.length){empty('slots');return}
 for(let i=t.stack.length-1;i>=0;i--){
  const el=row('slots');
  cell(el,'['+i+']').className='index';
  cell(el,i===t.stack.length-1?tr('Top','Вершина'):'','small');cell(el,format(t.stack[i]),'code')
 }
 const bits=$('bits'),binary=t.stack.at(-1).toString(2).padStart(32,'0');
 bits.hidden=false;bits.title=binary.match(/.{8}/g).join(' ');
 bits.setAttribute('aria-label',bits.title);bits.setAttribute('role','img');
 for(const byte of bits.title.split(' ')){
  const group=cell(bits,'');
  for(const bit of byte)cell(group,'','i').className=bit==='1'?'on':''
 }
}
function seek(i){stop();point=Math.max(0,Math.min(log.length-1,i));render()}
function toggle(){
 if(live){stop();return}
 if(!log.length)return;
 if(point>=log.length-1)point=0;
 live=true;playbackLabel();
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
const panes={sourceTab:'left',asmTab:'middle',varsTab:'right'};
function layout(){
 const pane=document.body.dataset.pane;
 for(const [id,name] of Object.entries(panes)){
   const active=name===(innerWidth>740&&pane==='left'?'right':pane);
   $(id).classList.toggle('active',active);
   $(id).setAttribute('aria-pressed',active)
 }
 focusLine(lineNo,true);plot();centerListing()
}
for(const [id,name] of Object.entries(panes))$(id).onclick=()=>{document.body.dataset.pane=name;layout()};
$('radix').onclick=()=>{hex=!hex;text('radix',hex?'HEX':'DEC');render(false)};
window.addEventListener('resize',layout);
if(!/Mac|iPhone|iPad/.test(navigator.platform))document.querySelector('kbd').textContent='Ctrl ↵';
document.addEventListener('keydown',e=>{
 if($('guide').open)return;
 if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();run();return}
 if(e.key==='Enter'&&[ $('entry'),$('args') ].includes(e.target))run();
 if(!e.target.matches('input,textarea,select')&&log.length){if(e.key==='ArrowLeft')seek(point-1);if(e.key==='ArrowRight')seek(point+1)}
});
// Deep links only select a built-in example. No code is read from the URL.
language();
if(location.hash==='#factorial'){
 load('factorial');
 const nested=log.findIndex(t=>t.calls.length===4);
 if(nested>=0){document.body.dataset.pane='right';seek(nested)}
}else load('collatz');
layout();
