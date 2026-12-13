/* Isolated, read-only table view. Opening requires a user gesture. */
(function(){
  'use strict';
  const text=()=>document.documentElement.lang==='en'
    ?{title:'Table view',exit:'Close · Esc',fullscreen:'Enter full screen',hint:'Your browser needs a click to enter full screen.',blocked:'The browser blocked the new window. Allow pop-ups and try again.'}
    :{title:'نمایش جدول',exit:'بازگشت · Esc',fullscreen:'نمایش تمام‌صفحه',hint:'برای نمایش تمام‌صفحه در مرورگر، روی دکمه کلیک کنید.',blocked:'مرورگر پنجرهٔ جدید را مسدود کرد. بازشدن پنجره‌ها را مجاز کنید و دوباره تلاش کنید.'};
  function openTable(table){
    if(!table||!table.isConnected)return;
    const msg=text();
    let view;
    try{view=window.open('','_blank',`popup=yes,width=${Math.max(800,screen.availWidth||1200)},height=${Math.max(600,screen.availHeight||800)},left=0,top=0,scrollbars=yes,resizable=yes`);}catch(_){}
    if(!view){alert(msg.blocked);return;}
    const doc=view.document;
    const source=document.documentElement;
    doc.documentElement.lang=source.lang||'fa';doc.documentElement.dir=source.dir||'rtl';
    const base=doc.createElement('base');base.href=document.baseURI;doc.head.append(base);
    const title=doc.createElement('title');title.textContent=msg.title;doc.head.append(title);
    const meta=doc.createElement('meta');meta.name='viewport';meta.content='width=device-width,initial-scale=1';doc.head.append(meta);
    document.querySelectorAll('head link[rel="stylesheet"],head style').forEach(el=>doc.head.append(el.cloneNode(true)));
    doc.body.className=document.body.className;
    for(const attr of [...document.body.attributes])if(attr.name.startsWith('data-'))doc.body.setAttribute(attr.name,attr.value);
    const style=doc.createElement('style');
    style.textContent=`html,body{width:100%;height:100%;min-height:100%;margin:0!important;overflow:hidden!important}
      body{background:var(--surface,#fff)!important;color:var(--ink,#111)}
      .table-view-screen{position:fixed;inset:0;overflow:auto;padding:52px 12px 12px;box-sizing:border-box}
      .table-view-screen table{min-width:100%!important;max-width:none!important;width:max-content!important;table-layout:auto!important}
      .table-view-screen .editor{max-height:none!important;max-block-size:none!important;overflow:visible!important;min-height:0}
      .table-view-screen .text-toolbox,.table-view-screen .tbl-col-resizer,.table-view-screen .tbl-row-resizer,.table-view-screen .tbl-box-resizer{display:none!important}
      .table-view-controls{position:fixed;top:8px;inset-inline-end:12px;z-index:999999;display:flex;gap:8px;align-items:center;background:var(--surface,#fff);color:var(--ink,#111);padding:4px;border-radius:9px;box-shadow:0 2px 10px #0003;font:14px sans-serif}
      .table-view-controls button{border:1px solid var(--line,#888);background:var(--surface,#fff);color:var(--ink,#111);border-radius:7px;padding:7px 10px;cursor:pointer}
      .table-view-controls button:focus-visible{outline:3px solid var(--primary,#006f6a)}
      .table-view-controls [hidden]{display:none!important}`;
    doc.head.append(style);
    const controls=doc.createElement('div');controls.className='table-view-controls';
    const hint=doc.createElement('span');hint.textContent=msg.hint;hint.hidden=true;
    const enter=doc.createElement('button');enter.type='button';enter.textContent=msg.fullscreen;enter.hidden=true;
    const exit=doc.createElement('button');exit.type='button';exit.textContent=msg.exit;
    controls.append(hint,enter,exit);doc.body.append(controls);
    const screenEl=doc.createElement('main');screenEl.className='table-view-screen';
    /* Preserve the common ancestor classes used by table design selectors. */
    const wrap=doc.createElement('div');wrap.className=table.classList.contains('extra-data-table')?'extra-table-card':'table-wrap';
    const clone=table.cloneNode(true);
    clone.querySelectorAll('.text-toolbox,.tbl-col-resizer,.tbl-row-resizer,.tbl-box-resizer,script').forEach(n=>n.remove());
    clone.querySelectorAll('[contenteditable]').forEach(el=>{el.setAttribute('contenteditable','false');el.setAttribute('aria-readonly','true');el.removeAttribute('role');el.removeAttribute('tabindex');});
    clone.querySelectorAll('.cell-ctrl-selected,.cell-selected').forEach(el=>el.classList.remove('cell-ctrl-selected','cell-selected'));
    for(const el of [clone,...clone.querySelectorAll('*')])for(const attr of [...el.attributes])if(/^on/i.test(attr.name))el.removeAttribute(attr.name);
    wrap.append(clone);screenEl.append(wrap);doc.body.append(screenEl);
    let entered=false,closing=false;
    const close=()=>{if(closing)return;closing=true;try{view.close();}catch(_){};};
    const fail=()=>{if(view.closed)return;enter.hidden=false;hint.hidden=false;};
    const request=()=>{
      try{
        if(!doc.documentElement.requestFullscreen){fail();return;}
        Promise.resolve(doc.documentElement.requestFullscreen()).then(()=>{entered=true;hint.hidden=true;enter.hidden=true;}).catch(fail);
      }catch(_){fail();}
    };
    exit.addEventListener('click',close);
    enter.addEventListener('click',request);
    doc.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}},true);
    doc.addEventListener('fullscreenchange',()=>{if(doc.fullscreenElement){entered=true;hint.hidden=true;enter.hidden=true;}else if(entered)close();});
    try{view.focus();}catch(_){}
    request();
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-table-fullscreen]');if(!button)return;
    const table=button.dataset.tableFullscreen==='extra'
      ?button.closest('.extra-table-card')?.querySelector('table.extra-data-table')
      :document.querySelector('.table-wrap > .table-scroll > table.data-table');
    openTable(table);
  });
})();
