// Build the self-contained page with Node.js 18+. No network or package install.
const fs=require('node:fs');
const path=require('node:path');
const src=file=>fs.readFileSync(path.join(__dirname,'src',file),'utf8').replace(/\r\n/g,'\n');
const locales=Object.fromEntries(fs.readdirSync(path.join(__dirname,'src','locales'))
  .filter(file=>file.endsWith('.json')).sort()
  .map(file=>[file.slice(0,-5),JSON.parse(src('locales/'+file))]));
// Keep directional controls in translated copy explicit in the source.
const embedded=JSON.stringify(locales).replace(/[<\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,
  ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'));
const output=src('page.html').replace('/* STYLE */',()=>src('style.css'))
  .replace('/* ENGINE */',()=>[
    'const locales = '+embedded+';',
    ...['i18n.js','compare.js','workbook.js','app.js'].map(src)
  ].join('\n'));
const target=path.join(__dirname,'quote-diff.html');
if (process.argv.includes('--check')) {
  require('node:assert/strict').equal(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n'),output,'Run node build.cjs');
} else fs.writeFileSync(target,output);
