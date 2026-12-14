// Build the self-contained page with Node.js 18+. No network or package install.
const fs=require('node:fs');
const path=require('node:path');
const src=file=>fs.readFileSync(path.join(__dirname,'src',file),'utf8').replace(/\r\n/g,'\n');
const output=src('page.html').replace('/* STYLE */',()=>src('style.css'))
  .replace('/* ENGINE */',()=>['compare.js','workbook.js','app.js'].map(src).join('\n'));
const target=path.join(__dirname,'quote-diff.html');
if (process.argv.includes('--check')) {
  require('node:assert/strict').equal(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n'),output,'Run node build.cjs');
} else fs.writeFileSync(target,output);
