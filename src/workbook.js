/* A deliberately small OOXML reader and writer for ordinary price lists.
   No formula execution, external relationships, style imports or macros. */
const Book = (() => {
  const enc=new TextEncoder(), dec=new TextDecoder();
  const crcTable=Array.from({length:256},(_,n)=>{
    for(let j=0;j<8;j++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  function crc(data) {
    let x=-1;
    for(const v of data) x=crcTable[(x^v)&255]^(x>>>8);
    return (x^-1)>>>0;
  }
  function entries(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
    let pos=bytes.length-22;
    while(pos>=0 && pos>=bytes.length-65557 && u32(pos)!==0x06054b50) pos--;
    if(pos<0 || pos<bytes.length-65557) throw Error('badBook');
    const count=u16(pos+10), index=new Map();
    pos=u32(pos+16);
    if(count>5000) throw Error('tooManyFiles');
    for(let i=0;i<count;i++) {
      if(u32(pos)!==0x02014b50) throw Error('badDirectory');
      const next=pos+46+u16(pos+28);
      const name=dec.decode(bytes.subarray(pos+46,next));
      index.set(name,{at:u32(pos+42),length:u32(pos+20),size:u32(pos+24),method:u16(pos+10),sum:u32(pos+16)});
      pos=next+u16(pos+30)+u16(pos+32);
    }
    return async function read(path,optional=false) {
      const entry=index.get(path);
      if (!entry && optional) return null;
      if (!entry) throw Error('missingSheet');
      const {at,length,size,method,sum}=entry;
      if(size>24*1024*1024 || ![0,8].includes(method) || u32(at)!==0x04034b50)
        throw Error('compression');
      const offset=at+30+u16(at+26)+u16(at+28);
      const compressed=bytes.subarray(offset,offset+length);
      let data=compressed;
      if(method===8) {
        const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        data=new Uint8Array(size);
        let n=0;
        while(true){
          const {done,value}=await reader.read();
          if(done) break;
          if(n+value.length>size) {await reader.cancel();throw Error('damaged')}
          data.set(value,n);n+=value.length;
        }
        if(n!==size) throw Error('damaged');
      }
      if(size!==data.length || crc(data)!==sum) throw Error('damaged');
      const xml=dec.decode(data);
      if(/<!DOCTYPE/i.test(xml)) throw Error('invalidXml');
      const doc=new DOMParser().parseFromString(xml,'application/xml');
      if(doc.getElementsByTagName('parsererror').length) throw Error('invalidXml');
      return doc;
    };
  }
  const all=(el,tag)=>Array.from(el?.getElementsByTagNameNS('*',tag)??[]);
  const attr=(el,key)=>el.getAttribute(key)||'';
  const rich=el=>all(el,'t').filter(t=>t.parentElement.localName!=='rPh').map(t=>t.textContent).join('');
  const colName=n=>n<26?String.fromCharCode(n+65):colName(Math.floor(n/26)-1)+colName(n%26);
  async function open(file) {
    if(file.size>12*1024*1024) throw Error('sizeLimit');
    const raw=new Uint8Array(await file.arrayBuffer());
    if(/\.(csv|tsv)$/i.test(file.name)) {
      let text;
      try {text=new TextDecoder('utf-8',{fatal:true}).decode(raw)} catch {text=new TextDecoder('gb18030').decode(raw)}
      const data=Quote.parseCSV(text);
      return {names:[/\.csv$/i.test(file.name)?'CSV':'TSV'],sheet:async()=>data};
    }
    if(!/\.xlsx$/i.test(file.name)) throw Error('unsupported');
    const read=entries(raw);
    const wb=await read('xl/workbook.xml'), rel=await read('xl/_rels/workbook.xml.rels');
    const refs=new Map(all(rel,'Relationship').filter(n=>attr(n,'Type').endsWith('/worksheet') && attr(n,'TargetMode')!=='External')
      .map(n=>[attr(n,'Id'),attr(n,'Target')]));
    const sheets=[];
    for(const s of all(wb,'sheet')){
      const target=refs.get(Array.from(s.attributes).find(a=>a.localName==='id')?.value);
      if(target) sheets.push({name:attr(s,'name'),path:target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'')});
    }
    if(!sheets.length) throw Error('noSheets');
    const strings=all(await read('xl/sharedStrings.xml',true),'si').map(rich);
    const styles=await read('xl/styles.xml',true);
    const formats=new Map(all(styles,'numFmt').map(f=>[attr(f,'numFmtId'),attr(f,'formatCode')]));
    const masks=all(all(styles,'cellXfs')[0],'xf').map(x=>{
      const id=attr(x,'numFmtId');
      return formats.get(id)||(['9','10'].includes(id)?'%':['14','15','16','17','18','19','20','21','22'].includes(id)?'yyyy':'');
    });
    return {names:sheets.map(s=>s.name),sheet:async i=>{
      const doc=await read(sheets[i].path);
      const rows=[];
      let count=0;
      for(const r of all(doc,'row')){
        const cells=[],errors=[];
        for(const cell of all(r,'c')) {
          if(++count>400000)throw Error('tooManyCells');
          const label=attr(cell,'r').match(/^[A-Z]+/)?.[0];
          const col=label?[...label].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1:cells.length;
          if(col<0 || col>=512) throw Error('tooManyCols');
          const type=attr(cell,'t'),mask=masks[Number(attr(cell,'s'))]||'';
          let v=all(cell,'v')[0]?.textContent??'';
          if(type==='s') v=strings[Number(v)]??'';
          if(type==='inlineStr') v=rich(cell);
          if(all(cell,'f').length) {
            errors.push({col,message:'formula'});
            if(!v)v='[ƒx]';
          } else if(type==='e') errors.push({col,message:'excelError'});
          else if(v && (!type||type==='n')){
            if(/^0{2,30}$/.test(mask)&&/^\d+$/.test(v)) v=v.padStart(mask.length,'0');
            if(/%|yy|dd|hh:|m\/d/i.test(mask)) errors.push({col,message:'formatError'});
            if(/^[0-9]{16,}$/.test(v)) errors.push({col,message:'longId'});
          }
          cells[col]=v;
        }
        if(cells.some(s=>s.trim()))rows.push({cells,line:Number(attr(r,'r'))||rows.length+1,errors});
      }
      return rows;
    }};
  }

  // Stored (uncompressed) ZIP entries make exported workbooks readable offline.
  function zip(entries) {
    const files=[],directory=[];
    let offset=0;
    for(const [path,text] of Object.entries(entries)){
      const name=enc.encode(path),data=enc.encode(text),checksum=crc(data);
      const make=(central)=>{
        const buf=new Uint8Array((central?46:30)+name.length),dv=new DataView(buf.buffer);
        const w=(p,n)=>dv.setUint16(p,n,true),d=(p,n)=>dv.setUint32(p,n,true);
        d(0,central?0x02014b50:0x04034b50);
        const s=central?2:0;
        if(central){w(4,20);d(42,offset)}
        w(s+4,20);w(s+12,33);d(s+14,checksum);d(s+18,data.length);d(s+22,data.length);w(s+26,name.length);
        buf.set(name,central?46:30);return buf;
      };
      const local=make(false);
      files.push(local,data);directory.push(make(true));offset+=local.length+data.length;
    }
    const end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    for(const p of [8,10]) end.setUint16(p,directory.length,true);
    end.setUint32(12,directory.reduce((s,d)=>s+d.length,0),true);end.setUint32(16,offset,true);
    return new Blob([...files,...directory,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  function workbook(rows,title='Results',{report=false,rtl=false}={}) {
    const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const rel='http://schemas.openxmlformats.org/package/2006/relationships';
    const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const fmt='<numFmts count="1"><numFmt numFmtId="164" formatCode="0.00####"/></numFmts>';
    const sizes=rows[0].map((h,j)=>Math.max(16,Math.min(38,h.length+4),
      report?[20,22,34,22,18,18,18,18,18,18,16,16,54,22,22,22,22][j]:[22,34,22,18,20][j]));
    const cells=rows.map((row,i)=>'<row r="'+(i+1)+'" ht="'+(i?20:26)+'" customHeight="1">'+row.map((v,j)=>{
      const key=' r="'+colName(j)+(i+1)+'"';
      if(v==null)return '';
      if(typeof v==='number' && Number.isFinite(v))return '<c'+key+' s="'+(report&&(j===10||j===11)?0:2)+'"><v>'+v+'</v></c>';
      if(String(v).length>32767) throw Error('cellLimit');
      return '<c'+key+' s="'+(i?0:1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
    }).join('')+'</row>').join('');
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+office+'"><sheets><sheet name="'+xml(title)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+office+'/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml':'<styleSheet xmlns="'+ns+'">'+fmt+'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF175B4C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="'+(rtl?1:0)+'"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+sizes.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+cells+'</sheetData><autoFilter ref="A1:'+colName(sizes.length-1)+rows.length+'"/></worksheet>'
    });
  }
  return {open,workbook,colName};
})();
