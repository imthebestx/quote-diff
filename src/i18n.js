// Locale selection is independent of price parsing and column detection.
const I18n=(()=>{
  const names={
    en:'English','zh-CN':'简体中文','zh-TW':'繁體中文',ar:'العربية',
    hi:'हिन्दी',fr:'Français','pt-BR':'Português (Brasil)',de:'Deutsch'
  };
  function resolve(preferences){
    for(const tag of preferences){
      const [lang,...parts]=String(tag).toLowerCase().replaceAll('_','-').split('-');
      if(lang==='zh'){
        if(parts.includes('hans'))return 'zh-CN';
        return parts.some(p=>['hant','tw','hk','mo'].includes(p))?'zh-TW':'zh-CN';
      }
      if(lang==='pt')return 'pt-BR';
      if(Object.hasOwn(names,lang))return lang;
    }
    return 'en';
  }
  const key='quote-diff.language';
  function initial(){
    try{
      const saved=localStorage.getItem(key);
      if(Object.hasOwn(names,saved))return saved;
    }catch{} // Some file:// contexts block storage.
    return resolve(navigator.languages?.length?navigator.languages:[navigator.language]);
  }
  function remember(value){
    try{localStorage.setItem(key,value)}catch{}
  }
  function translate(pack,key,values={}){
    const pattern=Object.hasOwn(pack,key)&&typeof pack[key]==='string'?pack[key]:pack.unknown;
    return pattern.replace(/\{(\w+)\}/g,(_,k)=>values[k]??'');
  }
  return {names,resolve,initial,remember,translate};
})();
if(typeof module!=='undefined')module.exports=I18n;
