const test=require('node:test');
const assert=require('node:assert/strict');
const q=require('../src/compare');
function input(data){
  const cells=[['货号','含税单价（元）','规格','单位','币种'],...data];
  return {rows:cells.map((cells,i)=>({cells,line:i+1})),start:0,cols:q.columns(cells[0])};
}
const diff=(a,b,spec=false)=>q.compare(input(a),input(b),spec);
const statuses=rows=>rows.map(r=>q.kinds[r.kind]);

test('a reorder plus an insertion and deletion do not shift comparisons',()=>{
  const r=diff([['01',10],['02',20],['03',0]],[['03',2],['1',1],['01',8]]);
  assert.deepEqual(statuses(r),['rise','drop','added','missing']);
  assert.equal(r[0].rate,'—');
  assert.equal(r[1].rate,'-20.00%');
  assert.equal(r[1].new.line,4);
});
test('duplicate keys are never guessed, even when prices are equal',()=>{
  const a=[['A',0,'大'],['A',0,'小']],b=[['A',0,'小']];
  assert.deepEqual(statuses(diff(a,b)),Array(3).fill('review'));
  assert.deepEqual(statuses(diff(a,b,true)),['missing','unchanged']);
  assert.deepEqual(statuses(diff([['A',0]],b,true)),['added','review']);
});
test('empty keys and invalid prices require review',()=>{
  assert.deepEqual(statuses(diff([['',45],['a','面议']],[['b',''],['a',8]])),Array(3).fill('review'));
});
test('uses exact decimal arithmetic',()=>{
  assert.equal(diff([['x','0.1']],[['x','0.3']])[0].d,200000n);
  assert.equal(q.number(q.money('￥ 1,234.567891').n),'1234.567891');
  assert.equal(q.number(-10000n),'-0.01');
  assert.equal(q.percent(1n,3n),'+33.33%');
  for(const raw of ['-12','NaN','1,1','2.0000001','9e9','9元/箱','1%'])assert.equal(q.money(raw),null);
});
test('conflicting currencies, units and specifications are not price changes',()=>{
  const pairs=[['A','¥10'],['B',6,'A','盒'],['C',1,'100克'],['D',5,'','','CNY']];
  const next=[['A','$10'],['B',7,'A','袋'],['C',1,'200克'],['D',5,'','','USD']];
  assert.deepEqual(statuses(diff(pairs,next)),Array(4).fill('review'));
});
test('CSV handles BOM, multiline quoted text and escapes',()=>{
  const rows=q.parseCSV('\uFEFF品名,货号,单价\r\n"纸巾,\n""柔软""",001,8\r\n纸,002,9');
  assert.equal(rows[1].cells[0],'纸巾,\n"柔软"');
  assert.equal(rows[2].line,4);assert.equal(rows[1].cells[1],'001');
  assert.throws(()=>q.parseCSV('a,"b'));
});
test('headers can follow a title row',()=>{
  const rows=q.parseCSV('价目表\nSKU\tUnit Price\tName\n1\t8\tTea');
  assert.equal(q.detect(rows),1);
  assert.equal(q.columns(rows[1].cells).price,1);
});
test('a thousand prices produce one addition and two changes',()=>{
  const a=Array.from({length:1000},(_,i)=>['P'+i,1000+i*10]);
  const b=a.map(row=>row.slice());
  b[119][1]+=120;b[699][1]-=50;b.splice(500,0,['N0001',2707]);
  const result=diff(a,b);
  assert.equal(result.length,1001);
  assert.deepEqual(statuses(result.filter(r=>r.kind!==5)),['rise','drop','added']);
});
