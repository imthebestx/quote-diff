const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const i18n=require('../src/i18n');
const q=require('../src/compare');
const languages=Object.keys(i18n.names);
const packs=languages.map(lang=>require('../src/locales/'+lang+'.json'));
const en=packs[0];
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file),'utf8');

test('choose supported language, including script and region variants',()=>{
  const cases={'zh-Hans-HK':'zh-CN','zh-Hant-CN':'zh-TW','zh-MO':'zh-TW','zh-HK':'zh-TW',
    'zh-SG':'zh-CN','ar-EG':'ar','hi-IN':'hi','fr-CA':'fr','de-AT':'de','pt-PT':'pt-BR','ja-JP':'en'};
  for(const [input,expected] of Object.entries(cases))assert.equal(i18n.resolve([input]),expected);
  assert.equal(i18n.resolve(['ja-JP','de-DE']),'de');
  assert.equal(i18n.resolve([]),'en');
});

test('all eight translations have the same keys and placeholders',()=>{
  assert.equal(packs.length,8);
  const vars=s=>(s.match(/\{\w+\}/g)||[]).sort();
  for(const pack of packs){
    assert.deepEqual(Object.keys(pack).sort(),Object.keys(en).sort());
    assert.equal(pack.products.length,12);
    for(const [k,v] of Object.entries(en))if(typeof v==='string'){
      assert.ok(pack[k].trim(),k);
      assert.deepEqual(vars(pack[k]),vars(v),k);
    }
    assert.equal(i18n.translate(pack,'row',{n:7}).includes('7'),true);
    for(const key of ['results','old','new'])assert.ok(pack[key].length<=31 && !/[\\/?*:\[\]]/.test(pack[key]));
  }
});

test('all static UI keys, statuses and workbook errors have labels',()=>{
  const keys=[...q.kinds];
  for(const [,key] of read('page.html').matchAll(/data-t="(\w+)"/g))keys.push(key);
  for(const file of ['app.js','compare.js','workbook.js']){
    for(const [,key] of read(file).matchAll(/(?:\bt\(|warn\(|Error\(|message:)'(\w+)'/g))keys.push(key);
  }
  for(const key of keys)assert.equal(typeof en[key],'string',key);
});

test('sample columns and aliases are recognized across languages',()=>{
  packs.forEach(q.registerHeaders);
  const keys=['currency','spec','price','unit','name','id'];
  for(const pack of packs){
    const headers=keys.map(k=>pack[k]);
    const columns=q.columns(headers);
    keys.forEach((k,i)=>assert.equal(columns[k],i,headers.join(' / ')));
    assert.equal(q.detect([{cells:['2026']},{cells:headers}]),1);
    for(const [k,names] of Object.entries(pack.aliases)){
      for(const alias of names)assert.equal(q.columns([alias])[k],0,alias);
    }
  }
});

test('review reasons and decimal values do not depend on language',()=>{
  const row={cells:['01','1,234.56'],line:2};
  const a={rows:[{cells:['SKU','Price']},row],start:0,cols:q.columns(['SKU','Price'])};
  const b={...a,rows:[...a.rows,{...row,line:3}]};
  const results=q.compare(a,b);
  assert.equal(results[0].p,1234560000n);
  assert.equal(results.length,3);
  assert.deepEqual(results[0].reason,{key:'duplicate',old:1,new:2});
  for(const pack of packs)assert.doesNotMatch(i18n.translate(pack,'duplicate',results[0].reason),/[{}]/);
});
