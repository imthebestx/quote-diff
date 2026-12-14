'use strict';
const $=id=>document.getElementById(id);
const parts=['a','b'], names=['原报价','新报价'];
const labels={id:'货号 *',price:'单价 *',name:'品名',spec:'规格',unit:'单位',currency:'币种'};
const icons=['↑','↓','+','−','!','＝'];
const base=[
 ['货号','品名','规格','单位','单价'],
 ['0007','便携手冲壶','600 ml','只',136],
 ['0009','冷萃分享壶','1 L','只',61.5],
 ['0011','双层玻璃杯','250 ml','只',24.8],
 ['0014','手冲滤纸','100 片','盒',19],
 ['0018','咖啡量勺','10 g','把',6.5],
 ['0023','不锈钢奶缸','350 ml','只',38],
 ['0025','陶瓷滤杯','01 号','只',42],
 ['0028','清洁毛刷','中号','把',9],
 ['0030','电子秤','2 kg','台',85],
 ['0031','木质托盘','24 cm','个',31],
 ['0033','陶瓷马克杯','300 ml','只',17.5]
];
const samples=[base,[base[0],base[3],base[7],['0036','密封咖啡罐','500 g','只',52],
  [...base[1].slice(0,4),148],[...base[2].slice(0,4),58.5],base[6],
  [...base[4].slice(0,4),21],base[8],[...base[9].slice(0,4),79],
  [...base[10].slice(0,4),32.5],[...base[11].slice(0,4),'待定']]];
const slots=[null,null], versions=[0,0];
let results=[],shown=[],page=0,filter=-1;
const limit=50;
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function warn(t='') {
  $('message').textContent=t;
  $('message').hidden=!t;
}
function invalidate() {
  $('result').hidden=true;$('empty').hidden=false;
  results=[];shown=[];$('list').replaceChildren();warn();
}
function toggleMap(on){
  $('maps').hidden=!on;
  $('mapping').textContent=on?'收起列设置':'调整列对应关系';
  $('mapping').setAttribute('aria-expanded',String(on));
}
function fill(select,options,index) {
  select.replaceChildren(...options.map(([v,t])=>new Option(t,String(v))));
  select.value=String(index);
}
function form(i){
  const s=slots[i],key=parts[i], panel=$(key+'Map');
  panel.innerHTML='<b>'+names[i]+'</b>';
  if(!s){panel.innerHTML+='<p>请先导入文件</p>';return}
  const selector=(text,options,value,cb)=>{
    const label=document.createElement('label'), select=document.createElement('select');
    label.textContent=text;label.append(select);panel.append(label);
    fill(select,options,value);
    select.onchange=()=>{invalidate(); cb(Number(select.value));renderSource(i)};
  };
  selector('表头行',s.rows.slice(0,50).map((r,j)=>[j,'第 '+r.line+' 行 · '+r.cells.join(' / ').slice(0,80)]),s.start,j=>{
    s.start=j;s.cols=Quote.columns(s.rows[j].cells);form(i);
  });
  const header=s.rows[s.start].cells;
  const options=[[-1,'未选择'],...Array.from(header,(v,j)=>[j,Book.colName(j)+' · '+(String(v??'').trim().slice(0,80)||'未命名')])];
  for (const [k,label] of Object.entries(labels)) selector(label,options,s.cols[k],j=>s.cols[k]=j);
}
function renderSource(i){
  const s=slots[i],id=parts[i];
  $(id+'Name').textContent=s?s.name:'点击选择或拖入文件';
  $(id+'Pick').textContent=s?'更换文件':'选择文件';
  const info=$(id+'Info');info.replaceChildren();
  if(!s){info.textContent='Excel (.xlsx) / CSV / TSV · 最大 12 MB';return}
  const sel=document.createElement('select');
  fill(sel,s.book.names.map((n,j)=>[j,n]),s.sheetIndex);
  sel.setAttribute('aria-label',names[i]+'工作表');
  sel.onchange=()=>load(i,s.name,s.book,Number(sel.value),s.demo);
  if(s.book.names.length>1)info.append(sel);
  const x=document.createElement('span'),h=s.rows[s.start].cells;
  x.textContent=(s.rows.length-s.start-1)+' 行  ·  货号 '+(h[s.cols.id]||'未选择')+'  /  单价 '+(h[s.cols.price]||'未选择');
  x.title=x.textContent;info.append(x);
}
function refresh(){
  for(let i=0;i<2;i++) {renderSource(i);form(i)}
}
for(const [i,id] of parts.entries()){
  const card=$(id);
  card.innerHTML='<div class="row"><div class="box"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/></svg></div><div class="body"><small>'+names[i]+'</small><strong id="'+id+'Name"></strong></div><button class="pick" id="'+id+'Pick" aria-label="选择'+names[i]+'"></button></div><div class="summary" id="'+id+'Info"></div><input type="file" accept=".xlsx,.csv,.tsv" hidden>';
  const input=card.querySelector('input');
  $(id+'Pick').onclick=()=>input.click();
  $(id+'Name').onclick=()=>input.click();
  input.onchange=()=>{const f=input.files[0];input.value='';if(f)readFile(i,f)};
  card.ondragover=e=>{e.preventDefault();card.classList.add('drag')};
  card.ondragleave=()=>card.classList.remove('drag');
  card.ondrop=e=>{
    e.preventDefault();card.classList.remove('drag');
    if(e.dataTransfer.files.length===1) readFile(i,e.dataTransfer.files[0]);
    else warn('每个区域请只放一个文件。');
  };
}
function readFile(i,f) {
  if(slots.some(s=>s?.demo)) reset(false);
  load(i,f.name,Book.open(f),0,false);
}
async function load(i,name,bookPromise,sheetIndex,demo) {
  const version=++versions[i];
  invalidate();slots[i]=null;renderSource(i);form(i);
  $(parts[i]+'Name').textContent='正在读取…';
  try{
    const book=await bookPromise;
    const rows=await book.sheet(sheetIndex);
    if(versions[i]!==version)return;
    // Keep the sheet selector available even for a blank first sheet.
    if(!rows.length)rows.push({line:1,cells:[]});
    const start=Quote.detect(rows),cols=Quote.columns(rows[start].cells);
    slots[i]={name,book,rows,sheetIndex,cols,start,demo};
    if(cols.id<0||cols.price<0||start===rows.length-1){
      toggleMap(true);warn('请检查工作表、表头行和货号、单价列。');
    }
  }catch(e){
    if(version!==versions[i])return;
    warn('无法导入'+names[i]+'。'+e.message);
  }
  renderSource(i);form(i);
}
function reset(demo){
  invalidate();toggleMap(false);$('mode').value='id';
  for(let i=0;i<2;i++){
    versions[i]++;
    if(!demo){slots[i]=null;continue}
    const rows=samples[i].map((cells,j)=>({cells,line:j+1}));
    slots[i]={name:'示例 · 咖啡器具 '+(i?'12':'11')+' 月.xlsx',rows,start:0,cols:Quote.columns(rows[0].cells),
      book:{names:['报价']},sheetIndex:0,demo:true};
  }
  refresh();if(demo)run();
}
function run(){
  invalidate();
  if(slots.some(s=>!s))return warn('请分别导入原报价和新报价。');
  if(slots.some(s=>s.rows.length<=s.start+1))return warn('表头后没有数据，请更换工作表或表头行。');
  try {
    const [a,b]=slots;
    results=Quote.compare(a,b,$('mode').value==='spec');
    if(!results.length)throw Error('未找到报价记录。');
    $('demo').hidden=!a.demo;
    const mismatched=['spec','unit','currency'].filter(k=>(a.cols[k]>=0)!==(b.cols[k]>=0));
    if(mismatched.length) warn('只有一侧选择了'+mismatched.map(k=>labels[k]).join('、')+'，请确认口径一致。');
    if(results.every(r=>r.kind===2||r.kind===3||r.kind===4))warn('没有可直接比较的同货号记录，请检查列对应关系、规格与前导零。');
    $('total').textContent='共 '+results.length.toLocaleString()+' 条';
    $('result').hidden=false;$('empty').hidden=true;
    $('query').value='';$('order').value='status';filter=-1;
    const counts=Quote.kinds.map(()=>0);
    results.forEach(r=>counts[r.kind]++);
    $('stats').innerHTML=Quote.kinds.map((k,i)=>'<button class="s'+i+'"><span><i></i>'+k+'</span><strong>'+counts[i].toLocaleString()+'</strong></button>').join('');
    Array.from($('stats').children).forEach((b,i)=>b.onclick=()=>{filter=filter===i?-1:i;applyFilter()});
    applyFilter();
  }catch(e){toggleMap(true);warn(e.message)}
}
function applyFilter(){
  const q=$('query').value.trim().toLowerCase(),order=$('order').value;
  shown=results.filter(r=>(filter===-1||(filter===-2?r.kind!==5:r.kind===filter)) &&
    (!q || [r.id,r.name,r.spec,r.reason].join(' ').toLowerCase().includes(q)));
  if(order==='code')shown.sort((a,b)=>a.id.localeCompare(b.id,'zh-CN',{numeric:true}));
  if(order==='rise'||order==='drop')shown.sort((a,b)=>{
    if(a.d==null||!a.p)return b.d==null||!b.p?0:1;
    if(b.d==null||!b.p)return -1;
    return Math.sign(Number(a.d*b.p-b.d*a.p))*(order==='rise'?-1:1);
  });
  for(const [i,b] of [...$('stats').children,$('all'),$('only')].entries()){
    const active=(i<6?i:i===6?-1:-2)===filter;
    b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  }
  $('export').disabled=!shown.length;page=0;paint();
}
function display(item) {
  if (!item) return '—';
  return item.price ? Quote.number(item.price.n):item.raw || '—';
}
function paint(){
  const start=page*limit,end=Math.min(shown.length,start+limit);
  $('list').innerHTML=shown.slice(start,end).map(r=>{
    const fields=['<span class="pill">'+icons[r.kind]+' '+Quote.kinds[r.kind]+'</span>',esc(r.id||'—'),
      esc(r.name||'—')+'<small>'+esc([r.spec,r.unit,r.currency].filter(Boolean).join(' · '))+'</small>',
      esc(display(r.old)),esc(display(r.new)),(r.d>0n?'+':'')+Quote.number(r.d),r.rate,
      (r.old?.line||'—')+' → '+(r.new?.line||'—'),esc(r.reason||'—')];
    return '<tr class="s'+r.kind+'">'+fields.map(f=>'<td>'+f+'</td>').join('')+'</tr>';
  }).join('')||'<tr><td colspan="9">没有符合条件的记录</td></tr>';
  $('list').closest('.scroll').scrollTop=0;
  $('prev').disabled=page===0;$('next').disabled=end>=shown.length;
  $('caption').textContent=shown.length?(start+1)+'–'+end+' / '+shown.length+' 条':'0 条';
  $('page').textContent=(page+1)+' / '+Math.max(1,Math.ceil(shown.length/limit));
}
function save(rows,title,name){
  try{
    const url=URL.createObjectURL(Book.workbook(rows,title));
    const link=document.createElement('a');
    link.href=url;link.download=name+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){warn('导出失败。'+e.message)}
}
$('export').onclick=()=>{
  const asNumber=v=>v==null?null:Number(Quote.number(v));
  const heading=['状态','货号','品名','规格','计价单位','币种','原单价','新单价','差额','涨跌幅','原行号','新行号','说明','原单价文本','新单价文本','原工作表','新工作表'];
  const sheets=slots.map(s=>s.book.names[s.sheetIndex]);
  const rows=shown.map(r=>[Quote.kinds[r.kind],r.id,r.name,r.spec,r.unit,r.currency,
    asNumber(r.p),asNumber(r.q),asNumber(r.d),r.rate,r.old?.line,r.new?.line,r.reason,r.old?.raw,r.new?.raw,...sheets]);
  save([heading,...rows],'比对结果','报价对比-'+shown.length+'条');
};
$('all').onclick=()=>{filter=-1;applyFilter()};
$('only').onclick=()=>{filter=-2;applyFilter()};
$('query').oninput=applyFilter;$('order').onchange=applyFilter;
$('prev').onclick=()=>{page--;paint()};$('next').onclick=()=>{page++;paint()};
$('mapping').onclick=()=>toggleMap($('maps').hidden);
$('mode').onchange=()=>{invalidate();if($('mode').value==='spec')toggleMap(true)};
$('sample').onclick=()=>reset(true);$('clear').onclick=()=>reset(false);
$('swap').onclick=()=>{versions[0]++;versions[1]++;slots.reverse();invalidate();refresh();if(slots.every(Boolean))run()};
$('run').onclick=run;
$('help').onclick=$('examples').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('oldExample').onclick=()=>save(samples[0],'原报价','原报价样表');
$('newExample').onclick=()=>save(samples[1],'新报价','新报价样表');
reset(true);
