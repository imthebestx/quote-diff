'use strict';
const $=id=>document.getElementById(id);
const parts=['a','b'], fields=['id','price','name','spec','unit','currency'];
const icons=['↑','↓','+','−','!','＝'];
for(const pack of Object.values(locales))Quote.registerHeaders(pack);
let lang=I18n.initial(), words=locales[lang];
const t=(key,values)=>I18n.translate(words,key,values);
const side=i=>t(i?'new':'old');
const fmt=n=>n.toLocaleString(lang);
const rtl=()=>lang==='ar';
const listText=keys=>keys.map(k=>t(k)).join(lang.startsWith('zh')?'、':rtl()?'، ':', ');
function reasonText(reason){
  if(!reason)return '';
  if(Array.isArray(reason))return listText(reason);
  return typeof reason==='object'?t(reason.key,reason):t(reason);
}
function samples(){
  const product=(i,id,spec,price)=>[id,words.products[i],spec,t(i===3?'box':'piece'),price];
  const base=[
    ['id','name','spec','unit','price'].map(k=>t(k)),
    product(0,'0007','600 ml',136),product(1,'0009','1 L',61.5),
    product(2,'0011','250 ml',24.8),product(3,'0014',t('pack'),19),
    product(4,'0018','10 g',6.5),product(5,'0023','350 ml',38),
    product(6,'0025','01',42),product(7,'0028',t('medium'),9),
    product(8,'0030','2 kg',85),product(9,'0031','24 cm',31),
    product(10,'0033','300 ml',17.5)
  ];
  const change=(i,price)=>[...base[i].slice(0,4),price];
  return [base,[base[0],base[3],base[7],product(11,'0036','500 g',52),
    change(1,148),change(2,58.5),base[6],change(4,21),base[8],change(9,79),
    change(10,32.5),change(11,t('pending'))]];
}
function demoData(i){
  return {
    name:t(i?'newSample':'oldSample')+'.xlsx',
    rows:samples()[i].map((cells,j)=>({cells,line:j+1})),
    book:{names:[side(i)]},sheetIndex:0,demo:true,sampleIndex:i
  };
}
const slots=[null,null], versions=[0,0];
let results=[],shown=[],page=0,filter=-1;
const limit=50;
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let warning=null;
const loading=[false,false];
function warn(key='',params={}) {
  warning=key?{key,params}:null;
  renderWarning();
}
function renderWarning(){
  const values={...warning?.params};
  if(values.fields)values.fields=listText(values.fields);
  if(values.side!=null)values.side=side(values.side);
  if(values.error)values.error=t(values.error);
  $('message').textContent=warning?t(warning.key,values)+(values.kept?' '+t('kept'):''):'';
  $('message').hidden=!warning;
}
function updateActions(){
  const busy=loading.some(Boolean),missing=slots.indexOf(null);
  $('run').disabled=busy;
  $('swap').disabled=busy||!slots.some(Boolean);
  $('export').disabled=busy||!shown.length;
  if(!$('empty').hidden){
    $('examples').hidden=busy||slots.some(Boolean);
    $('empty').querySelector('span').textContent=busy?t('loading'):
      missing<0?t('ready'):slots.some(Boolean)?t('nextFile',{side:side(missing)}):t('empty');
  }
}
function invalidate() {
  $('result').hidden=true;$('empty').hidden=false;
  results=[];shown=[];$('list').replaceChildren();warn();updateActions();
}
function toggleMap(on){
  $('maps').hidden=!on;
  $('mapping').textContent=t(on?'hideMap':'map');
  $('mapping').setAttribute('aria-expanded',String(on));
}
function fill(select,options,index) {
  select.replaceChildren(...options.map(([v,t])=>new Option(t,String(v))));
  select.value=String(index);
}
function form(i){
  const s=slots[i],key=parts[i], panel=$(key+'Map');
  panel.innerHTML='<b>'+side(i)+'</b>';
  if(!s){panel.innerHTML+='<p>'+t('importFirst')+'</p>';return}
  const selector=(text,options,value,cb)=>{
    const label=document.createElement('label'), select=document.createElement('select');
    label.textContent=text;label.append(select);panel.append(label);
    fill(select,options,value);
    select.onchange=()=>{invalidate(); cb(Number(select.value));renderSource(i)};
  };
  selector(t('header'),s.rows.slice(0,50).map((r,j)=>[j,t('row',{n:r.line})+' · '+r.cells.join(' / ').slice(0,80)]),s.start,j=>{
    s.start=j;s.cols=Quote.columns(s.rows[j].cells);form(i);
  });
  const header=s.rows[s.start].cells;
  const options=[[-1,t('unset')],...Array.from(header,(v,j)=>[j,Book.colName(j)+' · '+(String(v??'').trim().slice(0,80)||t('unnamed'))])];
  for (const k of fields) selector(t(k)+(['id','price'].includes(k)?' *':''),options,s.cols[k],j=>s.cols[k]=j);
}
function renderSource(i){
  const s=slots[i],id=parts[i];
  $(id+'Title').textContent=side(i);
  $(id).setAttribute('aria-busy',String(loading[i]));
  $(id+'Name').textContent=loading[i]?t('loading'):s?s.name:t('choose');
  $(id+'Name').title=$(id+'Name').textContent;
  $(id+'Pick').textContent=t(s?'replace':'pick');
  $(id+'Pick').setAttribute('aria-label',$(id+'Pick').textContent+' · '+side(i));
  const info=$(id+'Info');info.replaceChildren();
  if(!s){info.textContent=t('format');return}
  const sel=document.createElement('select');
  fill(sel,s.book.names.map((n,j)=>[j,n]),s.sheetIndex);
  sel.setAttribute('aria-label',side(i)+' · '+t('sheet'));
  sel.onchange=()=>load(i,s.name,s.book,Number(sel.value),s.demo);
  if(s.book.names.length>1)info.append(sel);
  const x=document.createElement('span'),h=s.rows[s.start].cells;
  const heading=k=>{
    const col=s.cols[k], label=String(h[col]??'').trim()||t('unnamed');
    return col<0?t(k)+' · '+t('unset'):'['+Book.colName(col)+'] '+label;
  };
  x.textContent=t('summary',{n:fmt(s.rows.length-s.start-1),id:heading('id'),price:heading('price')});
  x.title=x.textContent;info.append(x);
}
function refresh(){
  for(let i=0;i<2;i++) {renderSource(i);form(i)}
  updateActions();
}
for(const [i,id] of parts.entries()){
  const card=$(id);
  card.innerHTML='<div class="row"><div class="box"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/></svg></div><div class="body"><small id="'+id+'Title"></small><strong dir="auto" id="'+id+'Name"></strong></div><button class="pick" id="'+id+'Pick"></button></div><div class="summary" id="'+id+'Info"></div><input type="file" accept=".xlsx,.csv,.tsv" hidden>';
  const input=card.querySelector('input');
  card.onclick=e=>{
    // The native button still supports keyboard use. Do not intercept sheet selection.
    if(e.target.closest('select,input,option')||loading[i])return;
    input.click();
  };
  input.onchange=()=>{const f=input.files[0];input.value='';if(f)readFile(i,f)};
  card.ondragover=e=>{e.preventDefault();card.classList.add('drag')};
  card.ondragleave=e=>{if(!card.contains(e.relatedTarget))card.classList.remove('drag')};
  card.ondrop=e=>{
    e.preventDefault();card.classList.remove('drag');
    if(e.dataTransfer.files.length===1) readFile(i,e.dataTransfer.files[0]);
    else warn('oneFile');
  };
}
function readFile(i,f) {
  load(i,f.name,Book.open(f),0,false);
}
async function load(i,name,bookPromise,sheetIndex,demo) {
  const version=++versions[i];
  // Keep the last comparison intact until the replacement is readable.
  loading[i]=true;renderSource(i);updateActions();
  try{
    const book=await bookPromise;
    const rows=await book.sheet(sheetIndex);
    if(versions[i]!==version)return;
    // Keep the sheet selector available even for a blank first sheet.
    if(!rows.length)rows.push({line:1,cells:[]});
    const start=Quote.detect(rows),cols=Quote.columns(rows[start].cells);
    // Only discard demo rows on success. The other file may still be loading.
    if(slots[1-i]?.demo){
      slots[1-i]=null;
      $('mode').value='id';toggleMap(false);
      renderSource(1-i);form(1-i);
    }
    slots[i]={name,book,rows,sheetIndex,cols,start,demo};
    invalidate();
    if(cols.id<0||cols.price<0||start===rows.length-1){
      toggleMap(true);warn('checkMap');
    }
  }catch(e){
    if(version!==versions[i])return;
    warn('importError',{side:i,error:e.message,kept:!!slots[i]});
  }
  loading[i]=false;renderSource(i);form(i);updateActions();
}
function reset(demo){
  invalidate();toggleMap(false);$('mode').value='id';
  for(let i=0;i<2;i++){
    versions[i]++;loading[i]=false;
    if(!demo){slots[i]=null;continue}
    const data=demoData(i);
    slots[i]={...data,start:0,cols:Quote.columns(data.rows[0].cells)};
  }
  refresh();if(demo)run();
}
function run(){
  invalidate();
  if(slots.some(s=>!s))return warn('needFiles');
  if(slots.some(s=>s.rows.length<=s.start+1))return warn('noData');
  try {
    const [a,b]=slots;
    results=Quote.compare(a,b,$('mode').value==='spec');
    if(!results.length)throw Error('noPrices');
    $('demo').hidden=!a.demo;
    const mismatched=['spec','unit','currency'].filter(k=>(a.cols[k]>=0)!==(b.cols[k]>=0));
    if(mismatched.length) warn('partial',{fields:mismatched});
    if(results.every(r=>r.kind===2||r.kind===3||r.kind===4))warn('noPairs');
    $('result').hidden=false;$('empty').hidden=true;
    renderStats();
    resetFilters();
  }catch(e){toggleMap(true);warn(e.message)}
}
function renderStats(){
    $('total').textContent=t('total',{n:fmt(results.length)});
    const counts=Quote.kinds.map(()=>0);
    results.forEach(r=>counts[r.kind]++);
    $('stats').innerHTML=Quote.kinds.map((k,i)=>'<button class="s'+i+'"><span><i></i>'+esc(t(k))+'</span><strong>'+fmt(counts[i])+'</strong></button>').join('');
    Array.from($('stats').children).forEach((b,i)=>b.onclick=()=>{filter=filter===i?-1:i;applyFilter()});
}
function resetFilters(){
  $('query').value='';$('order').value='status';filter=-1;
  applyFilter();
}
function applyFilter(keepPage=false){
  const q=$('query').value.trim().toLowerCase(),order=$('order').value;
  shown=results.filter(r=>(filter===-1||(filter===-2?r.kind!==5:r.kind===filter)) &&
    (!q || [r.id,r.name,r.spec,reasonText(r.reason)].join(' ').toLowerCase().includes(q)));
  if(order==='code')shown.sort((a,b)=>a.id.localeCompare(b.id,lang,{numeric:true}));
  if(order==='rise'||order==='drop')shown.sort((a,b)=>{
    if(a.d==null||!a.p)return b.d==null||!b.p?0:1;
    if(b.d==null||!b.p)return -1;
    return Math.sign(Number(a.d*b.p-b.d*a.p))*(order==='rise'?-1:1);
  });
  for(const [i,b] of [...$('stats').children,$('all'),$('only')].entries()){
    const active=(i<6?i:i===6?-1:-2)===filter;
    b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  }
  $('resetFilters').hidden=filter===-1&&!$('query').value&&order==='status';
  $('exportCount').textContent=filter!==-1||q?'('+fmt(shown.length)+')':'';
  updateActions();
  page=keepPage===true?Math.max(0,Math.min(page,Math.ceil(shown.length/limit)-1)):0;
  paint();
}
function display(item) {
  if (!item) return '—';
  return item.price ? Quote.number(item.price.n):item.raw || '—';
}
function paint(){
  const start=page*limit,end=Math.min(shown.length,start+limit);
  $('list').innerHTML=shown.slice(start,end).map(r=>{
    const fields=['<span class="pill">'+icons[r.kind]+' '+esc(t(Quote.kinds[r.kind]))+'</span>',esc(r.id||'—'),
      '<bdi>'+esc(r.name||'—')+'</bdi><small>'+[r.spec,r.unit,r.currency].filter(Boolean)
        .map(v=>'<bdi dir="'+(/^\d+[.,\d]* [a-z]+$/i.test(v)?'ltr':'auto')+'">'+esc(v)+'</bdi>').join(' · ')+'</small>',
      esc(display(r.old)),esc(display(r.new)),(r.d>0n?'+':'')+Quote.number(r.d),r.rate,
      rtl()?(r.new?.line||'—')+' ← '+(r.old?.line||'—'):(r.old?.line||'—')+' → '+(r.new?.line||'—'),
      esc(reasonText(r.reason)||'—')];
    return '<tr class="s'+r.kind+'">'+fields.map(f=>'<td>'+f+'</td>').join('')+'</tr>';
  }).join('')||'<tr><td colspan="9">'+esc(t('noMatches'))+'</td></tr>';
  $('list').closest('.scroll').scrollTop=0;
  $('prev').disabled=page===0;$('next').disabled=end>=shown.length;
  $('caption').textContent=shown.length?fmt(start+1)+'–'+fmt(end)+' / '+fmt(shown.length):fmt(0);
  $('page').textContent=fmt(page+1)+' / '+fmt(Math.max(1,Math.ceil(shown.length/limit)));
}
function save(rows,title,name,report=false){
  try{
    const url=URL.createObjectURL(Book.workbook(rows,title,{report,rtl:rtl()}));
    const link=document.createElement('a');
    link.href=url;link.download=name+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){warn('exportError',{error:e.message})}
}
$('export').onclick=()=>{
  const asNumber=v=>v==null?null:Number(Quote.number(v));
  const heading=['status','id','name','spec','unit','currency','oldPrice','newPrice','delta','rate',
    'oldLine','newLine','note','oldRaw','newRaw','oldSheet','newSheet'].map(k=>t(k));
  const sheets=slots.map(s=>s.book.names[s.sheetIndex]);
  const rows=shown.map(r=>[t(Quote.kinds[r.kind]),r.id,r.name,r.spec,r.unit,r.currency,
    asNumber(r.p),asNumber(r.q),asNumber(r.d),r.rate,r.old?.line,r.new?.line,reasonText(r.reason),r.old?.raw,r.new?.raw,...sheets]);
  save([heading,...rows],t('results'),t('title')+'-'+shown.length,true);
};
$('all').onclick=()=>{filter=-1;applyFilter()};
$('only').onclick=()=>{filter=-2;applyFilter()};
$('resetFilters').onclick=()=>{resetFilters();$('query').focus({preventScroll:true})};
$('query').oninput=applyFilter;$('order').onchange=applyFilter;
$('prev').onclick=()=>{page--;paint()};$('next').onclick=()=>{page++;paint()};
$('mapping').onclick=()=>toggleMap($('maps').hidden);
$('mode').onchange=()=>{invalidate();if($('mode').value==='spec')toggleMap(true)};
$('sample').onclick=()=>reset(true);$('clear').onclick=()=>reset(false);
$('swap').onclick=()=>{versions[0]++;versions[1]++;loading.fill(false);slots.reverse();invalidate();refresh();if(slots.every(Boolean))run()};
$('run').onclick=()=>{
  run();
  if(!$('result').hidden){
    const target=$('message').hidden?$('result'):$('message');
    if($('list').getBoundingClientRect().top>innerHeight-80)target.scrollIntoView({block:'start'});
  }
};
$('help').onclick=$('examples').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('oldExample').onclick=()=>save(samples()[0],side(0),t('oldSample'));
$('newExample').onclick=()=>save(samples()[1],side(1),t('newSample'));

function translatePage(){
  document.documentElement.lang=lang;
  document.documentElement.dir=rtl()?'rtl':'ltr';
  document.title='Quote Diff · '+t('title');
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  const attrs={language:'language',swap:'swap',stats:'filterStatus',query:'search',order:'sort'};
  for(const [id,key] of Object.entries(attrs))$(id).setAttribute('aria-label',t(key));
  $('swap').title=t('swap');
  $('query').placeholder=t('search');
  toggleMap(!$('maps').hidden);
}
fill($('language'),Object.entries(I18n.names),lang);
for(const option of $('language').options) option.lang=option.value;
$('language').onchange=()=>{
  lang=$('language').value;
  I18n.remember(lang);
  words=locales[lang];
  translatePage();
  // Only the built-in example has translated cells. Imported data is immutable.
  for(const s of slots)if(s?.demo)Object.assign(s,demoData(s.sampleIndex));
  refresh();
  renderWarning();
  if(!$('result').hidden){
    if(slots.every(s=>s?.demo))results=Quote.compare(...slots,$('mode').value==='spec');
    renderStats();
    applyFilter(true);
  }
};
translatePage();
reset(true);
