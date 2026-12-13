/* Display-only machine translation. Never writes translations into editable sources. */
(()=>{
'use strict';
const URL_BASE='https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=';
const richSelector='.editor,[data-form-rich]';
const plainSelector='input[type="text"],input:not([type]),textarea';
const plainAllowed=el=>!el.closest('#authModal,.auto-translation-preview,[data-no-auto-translate]')&&!/email|e-mail|mail|password|passcode|username|identity|login|search|url|website|phone|tel|otp|verification|card|bank/i.test([el.id,el.name,el.autocomplete,el.type].join(' '));
const sourceOf=el=>el.matches(plainSelector)?el.value:el.innerHTML;
const records=new Map(), uiText=new Map(), cache=new Map(), pending=new Map();
let generation=0,timer=0,working=false,rerun=false,internal=0,lang=document.documentElement.lang==='en'?'en':'fa';
const ROOT=document.body;
const withInternal=fn=>{internal++;try{return fn()}finally{queueMicrotask(()=>internal--);}};
const canTranslate=(s,to)=>{
 const t=s.trim(); if(t.length<2||/^(https?:\/\/|www\.|\S+@\S+|[#\d\s.,+()\-:;/\\]+$)/i.test(t))return false;
 return to==='en'?/[\u0621-\u063a\u0641-\u064a\u0671-\u06d3]/.test(t):/[A-Za-z]{3}/.test(t);
};
const cachePut=(k,v)=>{if(cache.size>=2500)cache.delete(cache.keys().next().value);cache.set(k,v);};
let active=0;const queue=[];
function enqueue(task){return new Promise((resolve,reject)=>{queue.push({task,resolve,reject});drain()})}
function drain(){while(active<3&&queue.length){const x=queue.shift();active++;x.task().then(x.resolve,x.reject).finally(()=>{active--;drain()})}}
async function translate(s,to){
 if(!canTranslate(s,to))return s;
 if(s.length>1200){const parts=[];let rest=s;while(rest.length>1200){let cut=rest.lastIndexOf(' ',1200);if(cut<600)cut=1200;else cut++;parts.push(rest.slice(0,cut));rest=rest.slice(cut)}if(rest)parts.push(rest);return (await Promise.all(parts.map(part=>translate(part,to)))).join(' ')}
 const key=to+'\0'+s;if(cache.has(key))return cache.get(key);if(pending.has(key))return pending.get(key);
 const epoch=generation;
 const p=enqueue(async()=>{
   if(epoch!==generation)throw Error('translation_cancelled');
   let lastError;
   for(let attempt=0;attempt<2;attempt++){
    if(epoch!==generation)throw Error('translation_cancelled');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try{
     const r=await fetch(URL_BASE+to,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:new URLSearchParams({q:s}),signal:controller.signal,referrerPolicy:'no-referrer'});
     if(!r.ok)throw Error('translation_unavailable');const data=await r.json();
     if(!Array.isArray(data?.[0]))throw Error('translation_invalid');
     const result=data[0].map(part=>part?.[0]||'').join('');if(!result.trim())throw Error('translation_empty');cachePut(key,result);return result;
    }catch(error){lastError=error;if(attempt===0)await new Promise(resolve=>setTimeout(resolve,600));}
    finally{clearTimeout(timeout)}
   }
   throw lastError||Error('translation_unavailable');
 });pending.set(key,p);try{return await p}finally{pending.delete(key)}
}
const isVisible=e=>!!(e?.isConnected&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
const label=()=>lang==='en'?'Machine translation — click to edit original':'ترجمهٔ ماشینی — برای ویرایش متن اصلی کلیک کنید';
function removeRecord(el){const r=records.get(el);if(!r)return;withInternal(()=>{r.preview.remove();el.removeAttribute('data-auto-translation-hidden');});records.delete(el)}
function restoreAll(){for(const el of [...records.keys()])removeRecord(el);for(const [n,r] of uiText){if(n.isConnected&&n.nodeValue===r.translated)withInternal(()=>n.nodeValue=r.original);}uiText.clear();}
function schedule(delay=600){clearTimeout(timer);timer=setTimeout(scan,delay)}
function showError(){const s=document.getElementById('autoTranslateStatus');if(s){s.hidden=false;s.textContent=lang==='en'?'Some text could not be translated; the original is shown.':'ترجمهٔ بخشی از متن ممکن نشد؛ متن اصلی نمایش داده می‌شود.'}}
function clearError(){const s=document.getElementById('autoTranslateStatus');if(s){s.hidden=true;s.textContent=''}}
function textNodes(root){const out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(n.parentElement?.closest('script,style,noscript,svg,code,pre,[data-no-auto-translate]'))continue;out.push(n)}return out}
async function translateEditor(el,gen,to){
 if(!el.isConnected||!isVisible(el)||el.closest('#authModal,[hidden],.auto-translation-preview')||el.contains(document.activeElement))return;
 if(el.parentElement?.closest(richSelector))return;
 const before=el.innerHTML;if(!before.trim())return;
 let old=records.get(el);if(old&&old.source===before&&old.lang===to)return;if(old)removeRecord(el);
 const copy=el.cloneNode(true);copy.removeAttribute('id');copy.removeAttribute('contenteditable');copy.removeAttribute('data-form-rich');
 copy.querySelectorAll('[contenteditable],[id],[data-form-rich]').forEach(x=>{x.removeAttribute('contenteditable');x.removeAttribute('id');x.removeAttribute('data-form-rich')});
 // Prevent pasted markup or links from adding executable behaviour in the preview.
 copy.querySelectorAll('*').forEach(x=>{for(const a of [...x.attributes])if(/^on/i.test(a.name))x.removeAttribute(a.name)});
 const nodes=textNodes(copy).filter(n=>canTranslate(n.nodeValue,to));if(!nodes.length)return;
 try{
  const results=await Promise.all(nodes.map(n=>translate(n.nodeValue,to)));
  if(gen!==generation||to!==lang||!el.isConnected||el.innerHTML!==before||el.contains(document.activeElement)||!isVisible(el))return;
  nodes.forEach((n,i)=>{n.nodeValue=results[i]});
  const view=document.createElement(el.tagName==='SPAN'?'span':'div');view.className='auto-translation-preview';view.setAttribute('lang',to+'-x-mtfrom-'+(to==='en'?'fa':'en'));view.setAttribute('dir',to==='en'?'ltr':'rtl');view.setAttribute('title',label());view.setAttribute('data-no-auto-translate','');
  const cs=getComputedStyle(el);for(const key of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','padding','minHeight','backgroundColor','color','textAlign','whiteSpace','wordBreak','overflowWrap','borderRadius'])view.style[key]=cs[key];
  view.innerHTML=copy.innerHTML;
  const canEdit=el.getAttribute('contenteditable')==='true';
  if(canEdit){view.tabIndex=0;view.setAttribute('role','button');view.setAttribute('aria-label',label());const edit=()=>{removeRecord(el);el.focus({preventScroll:true})};view.addEventListener('click',e=>{e.preventDefault();edit()});view.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit()}})}
  withInternal(()=>{el.insertAdjacentElement('afterend',view);el.setAttribute('data-auto-translation-hidden','1')});records.set(el,{preview:view,source:before,lang:to});
 }catch(_){if(gen===generation)showError()}
}
async function translatePlain(el,gen,to){
 if(!el.isConnected||!isVisible(el)||!plainAllowed(el)||el===document.activeElement||el.closest('[hidden]'))return;
 const original=el.value;if(!canTranslate(original,to))return;
 try{
  const result=await translate(original,to);
  if(gen!==generation||to!==lang||!el.isConnected||el.value!==original||el===document.activeElement||!isVisible(el))return;
  const view=document.createElement('div');view.className='auto-translation-preview auto-translation-plain';view.setAttribute('lang',to+'-x-mtfrom-'+(to==='en'?'fa':'en'));view.setAttribute('dir',to==='en'?'ltr':'rtl');view.setAttribute('data-no-auto-translate','');view.title=label();view.textContent=result;
  const cs=getComputedStyle(el);for(const key of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','padding','height','minHeight','width','maxWidth','backgroundColor','color','textAlign','whiteSpace','wordBreak','overflowWrap','border','borderRadius','boxShadow'])view.style[key]=cs[key];
  if(el.tagName==='TEXTAREA'){view.style.whiteSpace='pre-wrap';view.style.height=cs.height;}
  if(!el.disabled&&!el.readOnly){view.tabIndex=0;view.setAttribute('role','button');view.setAttribute('aria-label',label());const edit=()=>{removeRecord(el);el.focus({preventScroll:true})};view.addEventListener('click',e=>{e.preventDefault();edit()});view.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit()}})}
  withInternal(()=>{el.insertAdjacentElement('afterend',view);el.setAttribute('data-auto-translation-hidden','1')});records.set(el,{preview:view,source:original,lang:to});
 }catch(_){if(gen===generation)showError()}
}
function uiEligible(n,to){
 const p=n.parentElement;if(!p)return false;
 const option=p.tagName==='OPTION'&&p.parentElement?.id==='styleSelect'&&p.hasAttribute('value');
 if(!(option?isVisible(p.parentElement):isVisible(p)))return false;
 if(p.closest('script,style,noscript,svg,code,pre,textarea,input,#langBtn,#fmtBar,[contenteditable],.auto-translation-preview,[data-no-auto-translate],[hidden]'))return false;
 if(p.closest('select')&&!option)return false;
 // Avoid translating status messages or controls whose labels are managed by the app.
 if(p.closest('[role="status"],.status,.toast,[aria-live]'))return false;
 return canTranslate(n.nodeValue,to);
}
async function translateUI(n,gen,to){
 let previous=uiText.get(n);if(previous&&n.nodeValue===previous.translated)return;
 if(previous)uiText.delete(n);
 if(!uiEligible(n,to))return;const original=n.nodeValue;
 try{let translated=await translate(original,to);if(gen!==generation||to!==lang||!n.isConnected||n.nodeValue!==original||!uiEligible(n,to))return;
  withInternal(()=>n.nodeValue=translated);uiText.set(n,{original,translated});
 }catch(_){if(gen===generation)showError()}
}
async function scan(){
 if(working){rerun=true;return}working=true;
 try{
  const gen=generation,to=lang;
  for(const [el,r] of records){if(!el.isConnected||sourceOf(el)!==r.source||r.lang!==to)removeRecord(el)}
  for(const [n] of uiText)if(!n.isConnected)uiText.delete(n);
  const editors=[...document.querySelectorAll(richSelector)].filter(e=>!records.has(e));
  const plains=[...document.querySelectorAll(plainSelector)].filter(e=>!records.has(e)&&plainAllowed(e));
  const w=document.createTreeWalker(ROOT,NodeFilter.SHOW_TEXT);let n;const ui=[];while(n=w.nextNode())if(uiEligible(n,to)&&!n.parentElement.closest(richSelector))ui.push(n);
  await Promise.all([...editors.map(e=>translateEditor(e,gen,to)),...plains.map(e=>translatePlain(e,gen,to)),...ui.map(n=>translateUI(n,gen,to))]);
 }finally{working=false;if(rerun){rerun=false;schedule(300)}}
}
function updateNotice(){const n=document.getElementById('autoTranslateNotice');if(n)n.textContent=lang==='en'?'Machine translation uses Google; text is sent for translation. Click translated editable text to edit the original.':'ترجمهٔ ماشینی از Google استفاده می‌کند و متن برای ترجمه ارسال می‌شود. برای ویرایش، روی متن ترجمه‌شده کلیک کنید.';}
function languageChanged(){const next=document.documentElement.lang==='en'?'en':'fa';if(next!==lang){generation++;restoreAll();lang=next;clearError();updateNotice()}schedule(350)}
new MutationObserver(languageChanged).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
new MutationObserver(mutations=>{if(internal)return;if(mutations.some(m=>{const p=m.target.nodeType===1?m.target:m.target.parentElement;return p&&!p.closest('.auto-translation-preview,#autoTranslateStatus')}))schedule(800)}).observe(ROOT,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class','style','open','aria-expanded']});
for(const eventName of ['shown.bs.modal','shown.bs.collapse','shown.bs.tab','toggle'])document.addEventListener(eventName,()=>schedule(350),true);
document.addEventListener('focusout',e=>{if(e.target.matches?.(richSelector+','+plainSelector))schedule(700)});
document.addEventListener('input',e=>{if(e.target.matches?.(plainSelector))schedule(700)},true);
document.addEventListener('invalid',e=>{if(records.has(e.target))removeRecord(e.target)},true);
let plainFingerprint='';setInterval(()=>{if(document.hidden)return;const next=[...document.querySelectorAll(plainSelector)].filter(plainAllowed).map(e=>e.value).join('\0');if(next!==plainFingerprint){plainFingerprint=next;schedule(500)}},2000);
document.addEventListener('app:pagechange',()=>{generation++;restoreAll();clearError();schedule(900)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(500)});
updateNotice();schedule(1400);
})();
