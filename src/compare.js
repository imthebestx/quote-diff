/* Quote Diff · price comparisons use exact millionths, never rounded input. */
const Quote = (() => {
  const kinds = ['rise','drop','added','missing','review','unchanged'];
  const fields = {
    id: ['货号','商品编号','商品编码','产品编号','产品编码','物料编码','物料号','货品编号','商品货号','编码','SKU','SKU编码','Item ID','Item No','Item Code','Product ID','Code','ID'],
    price: ['单价','报价','新单价','原单价','含税单价','未税单价','价格','采购价','采购单价','供货价','Unit Price','Price','Cost'],
    name: ['品名','名称','商品名称','产品名称','物料名称','货品名称','产品','品项','Item Name','Description','Product Name','Name','Product'],
    spec: ['规格','规格型号','型号','包装规格','型号规格','Variant','Model','Spec','Size'],
    unit: ['单位','计价单位','计量单位','UOM','Unit'],
    currency: ['币种','货币','Currency']
  };
  const clean = v => String(v ?? '').trim();
  const header = v => clean(v).normalize('NFKC').toLowerCase().replace(/\([^()]*\)|[\s_.:*-]/g,'');
  const aliases=Object.fromEntries(Object.entries(fields).map(([key,names])=>[key,new Set(names.map(header))]));
  // Recognize imported headers independently of the interface language.
  function registerHeaders(pack) {
    for(const key of Object.keys(fields)) {
      for(const name of [pack[key],...(pack.aliases[key]??[])]) aliases[key].add(header(name));
    }
  }
  function columns(row) {
    const names = Array.from(row,header);
    return Object.fromEntries(Object.entries(aliases).map(([k,valid])=>[k,names.findIndex(n=>valid.has(n))]));
  }
  function detect(rows) {
    const candidates = rows.slice(0,50).map((r,i)=>{
      const c=columns(r.cells);
      return {i,score: (c.id>=0?5:0)+(c.price>=0?5:0)+(c.name>=0?1:0)};
    });
    return candidates.sort((a,b)=>b.score-a.score)[0]?.i ?? 0;
  }

  // Preserve zero-padded SKUs and case. Do not parse ambiguous decimal separators.
  function money(raw) {
    const s=clean(raw).normalize('NFKC');
    const m=/^(¥|￥|\$|€|£|CNY|USD|EUR|GBP|RMB)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)\s*(元)?$/i.exec(s);
    if (!m) return null;
    const [a,b='']=m[2].replaceAll(',','').split('.');
    if (a.length>9 || /[1-9]/.test(b.slice(6))) return null;
    const currency=unitCode(m[1] || m[3]);
    if (m[3] && currency!=='CNY') return null;
    return {n:BigInt(a || '0')*1000000n + BigInt(b.slice(0,6).padEnd(6,'0')),currency};
  }
  function unitCode(raw) {
    const s=clean(raw).normalize('NFKC').toUpperCase();
    return ({'¥':'CNY','元':'CNY','人民币':'CNY','RMB':'CNY','美元':'USD','$':'USD','€':'EUR','£':'GBP'})[s] ?? s;
  }
  function number(n) {
    if (n==null) return '—';
    const abs=n<0n?-n:n;
    let tail=String(abs%1000000n).padStart(6,'0').replace(/0+$/,'').padEnd(2,'0');
    return (n<0n?'-':'')+String(abs/1000000n)+'.'+tail;
  }
  function percent(d,old) {
    if (d==null || !old) return '—';
    const basis=((d<0n?-d:d)*10000n+old/2n)/old;
    return (d>0n?'+':d<0n?'-':'')+String(basis/100n)+'.'+String(basis%100n).padStart(2,'0')+'%';
  }
  function compare(a,b,withSpec=false) {
    const groups=new Map(), out=[];
    for (const [side,source] of [a,b].entries()) {
      const {rows,cols,start}=source;
      const active=Object.values(cols).filter(v=>v>=0);
      if (!(cols.id>=0 && cols.price>=0) || new Set(active).size!==active.length)
        throw Error('mappingError');
      if (withSpec && !(cols.spec>=0)) throw Error('specError');
      for (const row of rows.slice(start+1)) {
        const get=k=>clean(row.cells[cols[k]]);
        if (!row.cells.some(clean)) continue;
        const item={line:row.line,id:get('id'),name:get('name'),spec:get('spec'),unit:get('unit'),
          raw:get('price'),price:money(get('price')),currency:unitCode(get('currency'))};
        const issues = row.errors?.filter(e=>active.includes(e.col)).map(e=>e.message);
        const p=item.price;
        item.problem = issues?.length ? [...new Set(issues)] : (!item.id?'noId':withSpec&&!item.spec?'noSpec':!p?'invalidPrice':
          p.currency&&item.currency&&item.currency!==p.currency?'symbolConflict':'');
        item.currency ||= p?.currency || '';
        const key=(!item.id || withSpec&&!item.spec) ? Symbol() : JSON.stringify([item.id,withSpec?item.spec:'']);
        if (!groups.has(key)) groups.set(key,[[],[]]);
        groups.get(key)[side].push(item);
      }
    }
    function emit(x,y,reason='') {
      const p=x?.price?.n,q=y?.price?.n;
      reason ||= x?.problem || y?.problem || '';
      if (x && y && !reason) {
        if (x.currency && y.currency && x.currency!==y.currency) reason='currencyConflict';
        else if (x.unit && y.unit && x.unit!==y.unit) reason='unitConflict';
        else if (x.spec && y.spec && x.spec!==y.spec) reason='variantConflict';
        else if (['unit','currency','spec'].some(k=>a.cols[k]>=0&&b.cols[k]>=0&&!!x[k]!==!!y[k])) reason='incomplete';
      }
      const d=!reason && x && y?q-p:null;
      const kind=reason?4:!x?2:!y?3:d>0n?0:d<0n?1:5;
      const pair=k=>x?.[k]&&y?.[k]&&x[k]!==y[k]?x[k]+' → '+y[k]:y?.[k]||x?.[k]||'';
      out.push({kind,id:pair('id'),name:pair('name'),spec:pair('spec'),unit:pair('unit'),currency:pair('currency'),
        old:x,new:y,p,q,d,rate:percent(d,p),reason:reason || (d!=null&&!p?'zeroPrice':'')});
    }
    for (const [xs,ys] of groups.values()) {
      if (xs.length>1 || ys.length>1) {
        const reason={key:'duplicate',old:xs.length,new:ys.length};
        for (const x of xs) emit(x,null,reason);
        for (const y of ys) emit(null,y,reason);
      } else emit(xs[0],ys[0]);
    }
    return out.sort((a,b)=>a.kind-b.kind);
  }

  function parseCSV(text) {
    text=text.replace(/^\uFEFF/,'');
    if (text.includes('\0')) throw Error('encoding');
    // A title may occupy line one. Prefer the delimiter with a consistent
    // column count across lines, ignoring quoted fields (including newlines).
    const sample=text.slice(0,32768).replace(/"(?:[^"]|"")*"/g,'').split(/\r\n?|\n/,50);
    function score(sep) {
      const counts=new Map();
      let best=0;
      for (const line of sample) {
        const width=line.split(sep).length;
        if (width<2) continue;
        const hits=(counts.get(width)||0)+1;
        counts.set(width,hits);
        best=Math.max(best,hits*1000+Math.min(width,512));
      }
      return best;
    }
    const sep=[',','\t',';'].sort((a,b)=>score(b)-score(a))[0];
    const rows=[];
    let cells=[],v='',quoted=false,line=1,begin=1,total=0;
    function field() {
      if (++total>400000 || cells.length>=512) throw Error('tooManyCells');
      cells.push(v);v='';
    }
    for (let i=0;i<text.length;i++) {
      const c=text[i];
      if (quoted) {
        if (c==='"') {
          if (text[i+1]==='"') {v+='"';i++} else quoted=false;
        } else { v+=c; if (c==='\n') line++; }
      } else if (c==='"'&&!v) quoted=true;
      else if (c===sep) field();
      else if (c==='\n' || c==='\r') {
        if (c==='\r'&&text[i+1]==='\n') i++;
        field(); if (cells.some(clean)) rows.push({cells,line:begin});
        cells=[];begin=++line;
      } else v+=c;
    }
    if (quoted) throw Error('unclosedQuote');
    field();if(cells.some(clean))rows.push({cells,line:begin});
    return rows;
  }
  return {kinds,registerHeaders,columns,detect,compare,number,percent,money,parseCSV};
})();
if (typeof module!=='undefined') module.exports=Quote;
