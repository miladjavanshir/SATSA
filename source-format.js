/* Source-format paste: isolated CSS cascade -> safe, persistent inline HTML.
   No scripts, external CSS/fonts, network images, embedded documents or OLE run. */
(() => {
  'use strict';
  const PROPS = (`color background-color font-family font-size font-weight font-style font-variant
    text-align text-decoration-line text-decoration-style text-decoration-color text-transform
    line-height letter-spacing word-spacing text-indent direction unicode-bidi vertical-align
    white-space overflow-wrap word-break box-sizing
    padding-top padding-right padding-bottom padding-left margin-top margin-right margin-bottom margin-left
    border-top-width border-right-width border-bottom-width border-left-width
    border-top-style border-right-style border-bottom-style border-left-style
    border-top-color border-right-color border-bottom-color border-left-color border-collapse border-spacing
    border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius
    table-layout list-style-type list-style-position caption-side empty-cells`).split(/\s+/);
  const DIMS = ['width','height','min-width','max-width','min-height','max-height'];
  const SAFE = new Set([...PROPS,...DIMS,'font','background','border','border-width','border-style','border-color',
    'border-top','border-right','border-bottom','border-left','padding','margin','list-style','display']);
  const forbidden = /url\s*\(|expression\s*\(|javascript:|@import|[<>\\]/i;
  /* --- Frame containment ---------------------------------------------------
     Source geometry is measured in a 1200px-wide frame, so the absolutely sized
     widths / min-widths copied from Word, Excel or websites would spill out of
     the Rich Textbox they are pasted into. Everything below rewrites those
     inline sizes so a pasted block always reflows inside its own box.
     Only physical properties are written: BookCloud.cleanHtml keeps exactly those. */
  const UNIT_PX = {px:1,pt:96/72,pc:16,cm:96/2.54,mm:96/25.4,in:96,q:96/101.6};
  const absPx = v => {
    const m = String(v||'').trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|pt|pc|cm|mm|in|q)$/i);
    return m ? Number(m[1]) * UNIT_PX[m[2].toLowerCase()] : null;
  };
  const pctVal = v => {
    const m = String(v||'').trim().match(/^(-?\d+(?:\.\d+)?)%$/);
    return m ? Number(m[1]) : null;
  };
  const IMAGE_TAGS = /^(IMG|VIDEO|CANVAS|SVG|PICTURE|IFRAME|EMBED|OBJECT)$/;
  const CELL_TAGS = /^(TD|TH|COL|COLGROUP)$/;
  const BLOCK_EDGE = /^(P|DIV|LI|UL|OL|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|TABLE|TR|TD|TH|SECTION|ARTICLE|PRE|HR|CAPTION|FIGURE|FIGCAPTION)$/;
  const BLOCK_ALIGN = /^(P|DIV|LI|UL|OL|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE|TD|TH|CAPTION|DD|DT|SECTION|ARTICLE|FIGCAPTION|ADDRESS|CENTER|TABLE|TR)$/;
  const NEG = /(^|[\s(])-/;
  function containTree(root){
    if(!root) return root;
    const nodes = [root,...root.querySelectorAll('*')];
    for(const el of nodes){
      const st = el.style;
      if(!st) continue;
      const tag = el && el.tagName ? el.tagName : '';
      const get = p => String(st.getPropertyValue(p)||'').trim();
      const set = (p,v) => st.setProperty(p,v,'important');
      // ۱) هیچ عنصری با موقعیت‌دهی مطلق/چسبان از کادر بیرون نمی‌زند
      const pos = get('position').toLowerCase();
      if(pos==='absolute'||pos==='fixed'||pos==='sticky') set('position','static');
      // ۲) کمینه‌اندازه‌ها بزرگ‌ترین عامل سرریز جدول‌های ورد هستند
      for(const p of ['min-width','min-inline-size']) if(get(p)) set(p,'0');
      // ۳) بیشینه‌اندازه هرگز از عرض کادر بیشتر نمی‌شود
      for(const p of ['max-width','max-inline-size']){
        const v = get(p);
        if(!v) continue;
        const pct = pctVal(v);
        if(!v.trim() || /^none$/i.test(v) || absPx(v)!=null || (pct!=null && pct>100)) set(p,'100%');
      }
      const imgLike = IMAGE_TAGS.test(tag), cellLike = CELL_TAGS.test(tag);
      // ۴) عرض‌های مطلق: جدول/سلول سیال می‌شوند تا شبکه داخل کادر جا شود
      for(const p of ['width','inline-size']){
        const v = get(p);
        if(!v) continue;
        const pct = pctVal(v), abs = absPx(v);
        if(pct!=null && pct>100) set(p,'100%');
        else if(abs!=null){
          if(imgLike) set(p,'auto');        // عنصر جانشینی: اندازهٔ ذاتی + max-width
          else if(cellLike) set(p,'auto');  // سلول: عرض را جدول توزیع می‌کند
          else set(p,'100%');               // بلوک/جدول: سیال و درون کادر
        }
      }
      // ۵) تصویر/ویدئوی محدودشده نسبت تصویر را حفظ می‌کند
      if(imgLike){
        if(absPx(get('width'))!=null||pctVal(get('width'))!=null) set('height','auto');
        set('max-width','100%');
      }
      if(tag==='TABLE'){
        set('max-width','100%');
        if(String(get('table-layout')).toLowerCase()==='fixed') set('table-layout','auto');
      }
      // ۶) جعبهٔ مدل: padding و border داخل عرض حساب می‌شوند
      set('box-sizing','border-box');
      // ۷) حاشیهٔ منفی یا حاشیهٔ کنار عرض ۱۰۰٪، محتوا را بیرون می‌برد
      for(const p of ['margin','margin-top','margin-right','margin-bottom','margin-left','margin-inline','margin-inline-start','margin-inline-end']){
        const v = get(p);
        if(!v) continue;
        if(NEG.test(v) || /-/.test(v.split(/\s+/)[0]||'')) set(p,'0');
      }
      const wPct = pctVal(get('width'))!=null ? pctVal(get('width')) : pctVal(get('inline-size'));
      if(wPct!=null && wPct>=100){ set('margin-left','0'); set('margin-right','0'); }
      // ۸) تورفتگی منفی و فاصلهٔ سخت: متن باید داخل کادر بشکند
      const ti = get('text-indent');
      if(ti && /^-/.test(ti)) set('text-indent','0');
      const ws = String(get('white-space')).toLowerCase();
      if(ws==='nowrap'||ws==='pre'||ws==='pre-line'||ws==='break-spaces') set('white-space','pre-wrap');
      if(!imgLike) set('overflow-wrap','anywhere');
      /* فاصلهٔ سفیدِ حاصل از شکستن خطِ خودِ HTML منبع (میان </p> و <p> بعدی) در
         editor با white-space:pre-wrap به خط خالی دیده می‌شد؛ حذفش ظاهر را تغییر
         نمی‌دهد ولی ترتیب متن را مرتب نگه می‌دارد. */
      if(!imgLike&&!/^(PRE|TEXTAREA)$/.test(tag)){
        for(const n of [...(el.childNodes||[])]){
          if(n.nodeType===3&&!n.nodeValue.trim()){
            const prev=n.previousElementSibling,next=n.nextElementSibling,parentBlock=/^(BODY|DIV|SECTION|ARTICLE|BLOCKQUOTE|LI|TD|TH)$/.test(el.tagName||'');
            const edge=parentBlock&&(!prev||!next);
            const betweenBlocks=prev?BLOCK_EDGE.test(prev.tagName||''):BLOCK_EDGE.test(next&&next.tagName||'');
            if(/\n/.test(n.nodeValue)&&(edge||betweenBlocks))n.remove();
          }
        }
      }
    }
    return root;
  }
  function contain(html){
    const box = document.createElement('div');
    box.innerHTML = String(html||'');
    containTree(box);
    return box.innerHTML;
  }
  function cssText(style) {
    const out=[];
    for(const p of SAFE) {
      const v=style.getPropertyValue(p);
      if(v&&!forbidden.test(v))out.push(`${p}:${v}${style.getPropertyPriority(p)?' !important':''}`);
    }
    return out.join(';');
  }
  function sheetText(text) {
    try {
      const sheet=new CSSStyleSheet();sheet.replaceSync(text.replace(/<!--|-->/g,''));
      const walk=rules=>[...rules].map(rule=>{
        if(rule.selectorText&&rule.style) return `${rule.selectorText}{${cssText(rule.style)}}`;
        if(rule.type===CSSRule.MEDIA_RULE&&matchMedia(rule.conditionText).matches)return walk(rule.cssRules);
        if(rule.type===CSSRule.SUPPORTS_RULE&&CSS.supports(rule.conditionText))return walk(rule.cssRules);
        return '';
      }).join('\n');
      return walk(sheet.cssRules);
    }catch(_){return '';}
  }
  function mso(el) {
    const raw=el.getAttribute('style')||'';
    const get=n=>raw.match(new RegExp('(?:^|;)\\s*'+n+'\\s*:\\s*([^;]+)','i'))?.[1]?.trim();
    const set=(p,v)=>{if(v&&!el.style.getPropertyValue(p))el.style.setProperty(p,v);};
    const color=get('mso-highlight')||get('mso-shading');
    if(color&&CSS.supports('color',color))set('background-color',color);
    set('font-family',get('mso-bidi-font-family')||get('mso-ascii-font-family'));
    set('font-size',get('mso-bidi-font-size'));
    for(const side of ['', '-top','-right','-bottom','-left']) {
      const b=get('mso-border'+side+'-alt');
      if(b) {
        const val=b.replace(/\bsingle\b/gi,'solid').replace(/\bwindowtext\b/gi,'black');
        if(CSS.supports('border'+side,val))set('border'+side,val);
      }
    }
    for(const p of ['width','height']) {
      const v=el.getAttribute(p);
      if(v&&/^\d+(\.\d+)?%?$/.test(v))set(p,v.endsWith('%')?v:v+'px');
    }
    const bg=el.getAttribute('bgcolor');if(bg&&CSS.supports('color',bg))set('background-color',bg);
    const al=el.getAttribute('align');if(/^(left|right|center|justify)$/i.test(al||'')&&el.tagName!=='TABLE')set('text-align',al);
    const va=el.getAttribute('valign');if(/^(top|middle|bottom|baseline)$/i.test(va||''))set('vertical-align',va);
    if(el.tagName==='FONT') {
      set('font-family',el.getAttribute('face'));set('color',el.getAttribute('color'));
    }
    el.setAttribute('style',cssText(el.style));
  }
  function convert(html,text) {
    if(!window.BookCloud?.sanitizerReady())return '';
    // Already frozen fragments must not be measured or wrapped again.
    const doc=new DOMParser().parseFromString(String(html||''),'text/html');
    if(doc.body.firstElementChild?.matches('[data-paste-source="1"]')&&doc.body.children.length===1){
      frozenAlign(doc.body);
      return contain(BookCloud.cleanHtml(doc.body.innerHTML));
    }
    const styles=[...doc.querySelectorAll('style')].map(n=>sheetText(n.textContent||'')).join('\n');
    doc.querySelectorAll('script,style,link,meta,base,title,iframe,object,embed,applet,svg,math,xml').forEach(n=>n.remove());
    // Unwrap Office namespaces without dropping their ordinary text / fallback image.
    [...doc.body.querySelectorAll('*')].forEach(el=>{
      if(el.tagName.includes(':'))el.replaceWith(...el.childNodes);
    });
    doc.body.querySelectorAll('img').forEach(img=>{
      if(!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(img.getAttribute('src')||'')) {
        const note=doc.createElement('span');note.textContent='['+(img.getAttribute('alt')||'تصویر در کلیپ‌بورد موجود نیست')+']';img.replaceWith(note);
      }
    });
    [doc.body,...doc.body.querySelectorAll('*')].forEach(mso);
    /* تراز اعلام‌شدهٔ منبع را روی spanها با یک نشانهٔ داده‌ای ثبت می‌کنیم؛
       چون محاسبهٔ getComputedStyle برای span همیشه یک ترازِ گرافیکی (بسته به
       جهت) برمی‌گرداند و ترازِ واقعی منبع گم می‌شود. */
    for(const el of doc.body.querySelectorAll('*')){
      if(ALIGN_BLOCKS.test(el.tagName||''))continue;
      const declared=String((el.style&&el.style.getPropertyValue('text-align'))||el.getAttribute('align')||'').trim().toLowerCase();
      if(/^(left|right|center|justify)$/.test(declared))el.setAttribute('data-src-align',declared);
    }
    if(!html)doc.body.style.whiteSpace='pre-wrap';
    if(!doc.body.textContent.trim()&&!doc.body.querySelector('img,table,hr')&&text)doc.body.textContent=text;
    /* نشانهٔ تراز را پیش از پاک‌سازی روی بلوک‌ها منتقل می‌کنیم؛ sanitizer آن را حذف می‌کند. */
    if(typeof applyPhysicalAlignment==='function'){
      const probe=document.createElement('div');
      probe.innerHTML=doc.body.innerHTML;
      applyPhysicalAlignment(probe,documentDirection(doc));
      doc.body.innerHTML=probe.innerHTML;
    }
    const clean=DOMPurify.sanitize(doc.body.innerHTML,{
      ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,
      ALLOWED_TAGS:['p','br','b','strong','i','em','u','s','strike','span','div','font','ul','ol','li','a','blockquote','pre','code','h1','h2','h3','h4','h5','h6','sub','sup','table','caption','thead','tbody','tfoot','tr','th','td','hr','img','mark','colgroup','col','figure','figcaption'],
      ALLOWED_ATTR:['id','class','style','href','title','dir','color','face','size','align','colspan','rowspan','start','type','src','alt','width','height','valign','bgcolor','border','cellpadding','cellspacing','span']
    });
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-same-origin');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:-20000px;top:0;width:1200px;height:900px;visibility:hidden;pointer-events:none';
    document.body.appendChild(frame);
    try {
      const fd=frame.contentDocument;fd.open();
      fd.write('<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:;"></head><body></body></html>');fd.close();
      const style=fd.createElement('style');style.textContent=styles;fd.head.appendChild(style);
      // Browser defaults (not application typography) form the source baseline.
      fd.body.setAttribute('style',doc.body.getAttribute('style')||'');
      /* جهت سند منبع (dir روی html/body) باید داخل قاب بماند؛ وگرنه «راست‌چین»
         ورد به «شروع سند» تبدیل می‌شود و در صفحهٔ فارسی/انگلیسی جابه‌جا می‌شود. */
      const sourceDir=documentDirection(doc);
      if(sourceDir)fd.body.setAttribute('dir',sourceDir);
      /* قاب باید «سندِ منبع» باشد، نه یک fragment در سندِ LTR برنامه؛ وگرنه
         direction ارثیِ هر span به ltr می‌چسبد و «تراز span» معنا را از دست می‌دهد. */
      fd.documentElement.setAttribute('dir',sourceDir||'ltr');
      fd.body.innerHTML=clean;
      /* جهتِ اصلی هر عنصر پیش از هر تغییری خوانده می‌شود؛ تباینِ «چپ‌چین شدنِ
         ضمنی» فقط با همین جهت معنا دارد. */
      const origDir=new Map();
      for(const el of [fd.body,...fd.body.querySelectorAll('*')]){
        const d=effectiveDirection(el,fd.body)||sourceDir||'';
        if(d)origDir.set(el,d);
      }
      const docDirection=sourceDir||(/^(fa|ar|he|ur|ps|sd|ku|ckb|dv)(-|$)/.test(String(doc.documentElement.getAttribute('lang')||doc.body.getAttribute('lang')||'').toLowerCase())?'rtl':(RTL_TEXT.test(doc.body.textContent||'')?'rtl':'ltr'));
      applyPhysicalAlignment(fd.body,sourceDir);
      const nodes=[fd.body,...fd.body.querySelectorAll('*')];
      /* ترازِ span فقط وقتی معنا دارد که جهتش هم از سند منبع آمده باشد؛
         قاب همیشه LTR است و جهت ارثی، ترازِ «وسط/راست» منبع را خراب می‌کند. */
      const sourceDefaultDir=docDirection;
      for(const el of nodes){
        if(BLOCK_ALIGN.test(el.tagName||''))continue;
        const cs=frame.contentWindow.getComputedStyle(el);
        const cur=String(cs.getPropertyValue('direction')||'');
        const declaredSpan=el.style&&String(el.style.getPropertyValue('text-align')||'').trim();
        const markerSpan=String(el.getAttribute&&el.getAttribute('data-src-align')||'');
        if(!declaredSpan&&!markerSpan)continue;
        const want=sourceSpanDirection(el,sourceDefaultDir);
        if(want&&cur!==want)el.style.setProperty('direction',want,'important');
      }
      // Read the complete cascade before writing anything, to avoid changing layout midway.
      const snapshots=nodes.map(el=>{
        const cs=frame.contentWindow.getComputedStyle(el), values=[];
        /* ترازِ span در محیطِ سند منبع: اگر مرورگر روی span ترازِ گرافیکی نداشت،
           نشانهٔ منبع برای مرحلهٔ بعد نگه داشته می‌شود. */
        if(!BLOCK_ALIGN.test(el.tagName||'')){
          const declared=declaredSpanAlign(el);
          if(declared){
            el.setAttribute('data-src-align',declared);
            const want=sourceSpanDirection(el,docDirection);
            if(want)setStyleValue(values,'direction',want);
            setStyleValue(values,'text-align','');
          }
        }
        for(const p of PROPS)values.push([p,cs.getPropertyValue(p)]);
        // Table/column/cell widths are materialized to keep the grid's geometry.
        // Ordinary text blocks keep auto width and reflow only where the source permits it.
        for(const p of DIMS) {
          let value=el.style.getPropertyValue(p);
          if(!value) {
            const authored=[...style.sheet.cssRules].some(rule=>rule.selectorText&&rule.style.getPropertyValue(p)&&(()=>{try{return el.matches(rule.selectorText);}catch(_){return false;}})());
            if(authored||/^(TABLE|TD|TH|COL|COLGROUP|TR)$/.test(el.tagName)||!['width','height'].includes(p))value=cs.getPropertyValue(p);
          }
          if(value)values.push([p,value]);
        }
        return values;
      });
      nodes.forEach((el,i)=>{
        el.removeAttribute('class');el.removeAttribute('id');el.removeAttribute('style');
        for(const [p,v] of snapshots[i])if(v)el.style.setProperty(p,v.replace(/(-?\d+\.\d{3,})(?=px|pt|em|rem|%|cm|mm|in|\b)/g,n=>String(Math.round(Number(n)*100)/100)),'important');
      });
      /* getComputedStyle برای هر پاراگراف، ترازِ «پیش‌فرضِ» خودش را هم برمی‌گرداند
         (left در LTR و right در RTL). منبع اگر ترازی اعلام نکرده باشد، نوشتنِ آن
         مقدار در خروجی فقط ارزشِ «چپ‌چین/راست‌چین صریح» را جعل می‌کند و باعث
         می‌شود متنِ بدون تراز، جابه‌جا دیده شود؛ پس حذف می‌شود. */
      const stripDefaultAlign=el=>{
        if(!el||!el.style)return;
        const align=String(el.style.getPropertyValue('text-align')||'').trim().toLowerCase();
        if(!/^(left|right)$/.test(align))return;
        const dir=String(el.style.getPropertyValue('direction')||'').trim().toLowerCase()||origDir.get(el)||'';
        const defaultAlign=dir==='ltr'?'left':(dir==='rtl'?'right':'');
        if(defaultAlign&&align===defaultAlign){
          el.style.removeProperty('text-align');
          if(el.getAttribute('align')===align)el.removeAttribute('align');
        }
      };
      for(const el of nodes)stripDefaultAlign(el);
      const wrapper=document.createElement('div');wrapper.setAttribute('data-paste-source','1');
      wrapper.setAttribute('style',fd.body.getAttribute('style')||'');
      /* direction / unicode-bidi / text-align / text-indent از استایلِ بدنهٔ سند
         منبع، ویژگی «قاب» است نه ویژگی «محتوا». با پاک‌کردنشان و گذاشتن
         dir سند منبع، متنِ بدون تراز هم مثل همان سند خوانده می‌شود. */
      for(const p of ['direction','unicode-bidi','text-align','text-indent'])wrapper.style.removeProperty(p);
      if(sourceDir)wrapper.setAttribute('dir',sourceDir);
      // Body margins are a document viewport detail, not copied-content spacing.
      for(const p of ['margin-top','margin-right','margin-bottom','margin-left'])wrapper.style.setProperty(p,'0','important');
      if(frame.contentWindow.getComputedStyle(fd.body).backgroundColor==='rgba(0, 0, 0, 0)')wrapper.style.setProperty('background-color','#fff','important');
      // قاب هدف هر چقدر هم باریک باشد، قطعهٔ منبع باید داخل همان قاب بماند.
      wrapper.style.setProperty('width','auto','important');
      wrapper.style.setProperty('max-width','100%','important');
      wrapper.style.setProperty('min-width','0','important');
      wrapper.style.setProperty('box-sizing','border-box','important');
      wrapper.style.setProperty('overflow-wrap','anywhere','important');
      wrapper.innerHTML=fd.body.innerHTML;
      /* نشانهٔ ترازِ span (که sanitizer و اندازه‌گیری حذفشان کرده‌اند) روی بلوکِ
         بی‌تراز منتقل می‌شود تا پس از درج هم همان تراز دیده شود. */
      for(const sp of wrapper.querySelectorAll('[data-src-align]')){
        const align=String(sp.getAttribute('data-src-align')||'').toLowerCase();
        if(!/^(left|right|center|justify)$/.test(align)){sp.removeAttribute('data-src-align');continue;}
        let block=sp.parentElement;
        while(block&&block!==wrapper&&!BLOCK_ALIGN.test(block.tagName||''))block=block.parentElement;
        if(!block||block===wrapper)continue;
        const own=String((block.style&&block.style.getPropertyValue('text-align'))||block.getAttribute('align')||'').trim().toLowerCase();
        if(!own){block.style.setProperty('text-align',align,'important');block.setAttribute('align',align);}
        sp.removeAttribute('data-src-align');
      }
      containTree(wrapper);
      /* پس از «فریز» استایل‌ها هم یک بار تراز فیزیکی/صفت align نوشته می‌شود تا
         مسیرهای درجِ مرورگر (execCommand) نتوانند تراز راست/چپ را حذف کنند. */
      applyPhysicalAlignment(wrapper,sourceDir||documentDirection(doc));
      return BookCloud.cleanHtml(wrapper.outerHTML);
    } finally {frame.remove();}
  }
  /* --- Text alignment of the source ------------------------------------------
     Word / Google Docs / outlook.com state a paragraph's alignment either as
     style="text-align:…" or as the legacy align="…" attribute. Two things used
     to destroy it on the way into the Rich Textbox:
       1) Some sources (and Chrome's own clipboard writer) declare alignment as
          start/end or leave the block direction to the source document. After
          insertion in a page whose direction is the opposite one — or when the
          source document direction is lost — "start" is no longer "the right
          side".
       2) document.execCommand('insertHTML') deliberately drops
          text-align:right in an RTL page and text-align:left in an LTR page
          (they equal the page's "start"), so a right-aligned Word paragraph
          was pasted left-aligned.
     Before the fragment is measured and frozen, every explicit alignment is
     therefore resolved to a physical value (left / right / center / justify),
     written both as inline style and as the legacy align attribute — the latter
     is never stripped by execCommand — and the block direction that gave the
     alignment its meaning is kept next to it. ------------------------------- */
  const ALIGN_BLOCKS=/^(P|DIV|LI|UL|OL|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE|TD|TH|CAPTION|DD|DT|SECTION|ARTICLE|FIGCAPTION|ADDRESS|CENTER)$/;
  const RTL_TEXT=/[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const dirAttr=el=>String((el&&el.getAttribute&&el.getAttribute('dir'))||'').trim().toLowerCase();
  function documentDirection(doc){
    const html=dirAttr(doc&&doc.documentElement),body=dirAttr(doc&&doc.body);
    return /^(ltr|rtl)$/.test(html)?html:(/^(ltr|rtl)$/.test(body)?body:'');
  }
  function effectiveDirection(el,root){
    for(let n=el;n&&n.nodeType===1;n=n.parentElement){
      const d=dirAttr(n);
      if(d==='ltr'||d==='rtl')return d;
      const st=(n.style&&n.style.getPropertyValue('direction')||'').trim().toLowerCase();
      if(st==='ltr'||st==='rtl')return st;
      if(n===root)break;
    }
    return '';
  }
  function physicalAlign(value,dir){
    const v=String(value||'').trim().toLowerCase().split(/\s+/)[0];
    if(!v)return '';
    if(/^(left|right|center|justify)$/.test(v))return v;
    if(v==='start')return dir==='ltr'?'left':'right';
    if(v==='end')return dir==='ltr'?'right':'left';
    if(v==='middle')return 'center';
    return '';
  }
  function applyPhysicalAlignment(root,docDir){
    if(!root)return root;
    /* جهت سند منبع: dir خودش، وگرنه زبانِ بدنهٔ سند (lang=FA/AR/HE) */
    const bodyEl=root.querySelector&&root.querySelector('body');
    const langHint=String((root.getAttribute&&root.getAttribute('lang'))||(bodyEl&&bodyEl.getAttribute('lang'))||'').toLowerCase();
    const docBase=docDir||(/^(fa|ar|he|ur|ps|sd|ku|ckb|dv)(-|$)/.test(langHint)?'rtl':'');
    const nodes=[root,...root.querySelectorAll('*')];
    for(const el of nodes){
      if(!el.style)continue;
      /* قابِ paste-source فقط ظرف است، نه بلوک متن؛ ترازِ آن را ننویس. */
      if(el!==root&&el.hasAttribute&&el.hasAttribute('data-paste-source'))continue;
      const block=ALIGN_BLOCKS.test(el.tagName||'');
      if(block&&el.getAttribute&&el.hasAttribute('data-src-align')){
        const m=physicalAlign(el.getAttribute('data-src-align'),sourceSpanDirection(el,docBase));
        el.removeAttribute('data-src-align');
        if(m){el.style.setProperty('text-align',m,'important');el.setAttribute('align',m);}
      }
      /* جهت سند منبع: صریح (dir خودِ سند)، وگرنه زبان سند، وگرنه زبانِ متنِ همان بلوک */
      const docDirection=docBase||(RTL_TEXT.test(root.textContent||'')?'rtl':'ltr');
      /* جهت مؤثر برای حل start/end: جهت بلوک، وگرنه جهت سند منبع، وگرنه زبانِ خودش */
      let dir=effectiveDirection(el,root);
      if(block&&!dir)dir=docDirection;
      /* تراز «اعلام‌شدهٔ» منبع (text-align یا align یا نشانهٔ قبلی) — پیش از آنکه
         مقدارِ پیش‌فرضِ مرورگر وارد شود. */
      const declared=String(el.style.getPropertyValue('text-align')||'').trim()
        ||String(el.getAttribute&&el.getAttribute('align')||'').trim();
      let align=declared?physicalAlign(declared,dir):'';
      if(!align&&block){
        /* بلوکی که فقط فرزندانش برای منبع تراز داشتند (span) */
        const marked=el.querySelector&&el.querySelector('[data-src-align]');
        if(marked)align=physicalAlign(marked.getAttribute('data-src-align'),sourceSpanDirection(marked,docBase||dir));
      }
      if(!align)continue;
      if(!block){
        /* تراز روی عنصر درون‌خطی اثری ندارد؛ به نزدیک‌ترین بلوکِ بی‌تراز منتقل می‌شود
           وگرنه به‌عنوان نشانهٔ درون‌خطی برای مرحلهٔ پس از درج نگه داشته می‌شود. */
        const host=el.parentElement&&el.parentElement.closest('p,div,li,h1,h2,h3,h4,h5,h6,td,th,blockquote,caption');
        if(host&&root.contains(host)&&!host.style.getPropertyValue('text-align')&&!host.getAttribute('align')){
          host.style.setProperty('text-align',align,'important');
          host.setAttribute('align',align);
          el.style.removeProperty('text-align');
        }else{
          el.setAttribute('data-src-align',align);
        }
        continue;
      }
      /* «شروعِ» همان جهت، ترازِ پیش‌فرض خودِ بلوک است و نوشتنش لازم نیست؛ فقط
         ترازِ متفاوت با شروع نوشته می‌شود تا صفت اضافی ساخته نشود. */
      const startEquivalent=dir&&((dir==='ltr'&&align==='left')||(dir==='rtl'&&align==='right'))&&!/^(start|end)$/i.test(declared);
      if(startEquivalent){
        el.style.removeProperty('text-align');
        el.removeAttribute('align');
      }else{
        /* هر دو شکل نوشته می‌شود: صفت align را execCommand حذف نمی‌کند و استایل
           هم مقدار دقیقِ نمایش را در همهٔ مرورگرها تضمین می‌کند. */
        el.style.setProperty('text-align',align,'important');
        el.setAttribute('align',align);
      }
      if(dir){
        if(!el.style.getPropertyValue('direction'))el.style.setProperty('direction',dir,'important');
        if(!dirAttr(el))el.setAttribute('dir',dir);
      }
    }
    return root;
  }
  /* قطعهٔ از پیش منجمدشده (محتوای ذخیره‌شده یا کپی‌شده): صفت align را با تراز
     موجود هم‌تراز می‌کند تا پس از درج/بازخوانی هم همان تراز بماند. */
  /* جهتِ «منبعی» هر span برای انتقال تراز به بلوک: از سند، وگرنه زبانِ خودِ متن. */
  function sourceSpanDirection(sp,docs){
    const own=String((sp.style&&sp.style.getPropertyValue('direction'))||'').trim().toLowerCase();
    if(own==='rtl'||own==='ltr')return own;
    return docs||(RTL_TEXT.test(sp.textContent||'')?'rtl':'ltr');
  }
  function setStyleValue(values,prop,value){
    for(const row of values)if(row[0]===prop){row[1]=value;return;}
    values.push([prop,value]);
  }
  function declaredSpanAlign(el){
    const st=String((el.style&&el.style.getPropertyValue('text-align'))||'').trim().toLowerCase();
    if(/^(left|right|center|justify)$/.test(st))return st;
    const at=String((el.getAttribute&&el.getAttribute('align'))||'').trim().toLowerCase();
    if(/^(left|right|center|justify)$/.test(at))return at;
    return '';
  }
  function frozenAlign(root){
    if(!root)return root;
    const wraps=[...(root.matches&&root.matches('[data-paste-source="1"]')?[root]:[]),
      ...(root.querySelectorAll?[...root.querySelectorAll('[data-paste-source="1"]')]:[])];
    const scopes=wraps.length?wraps:[root];
    for(const scope of scopes){
      for(const el of scope.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,td,th,blockquote,caption')){
        if(el.getAttribute('align'))continue;
        const align=physicalAlign(el.style&&el.style.getPropertyValue('text-align'),effectiveDirection(el,scope));
        if(align)el.setAttribute('align',align);
      }
    }
    return root;
  }
  const fileData=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
  async function withImages(html,text,files=[]) {
    const images=files.filter(f=>/^image\/(png|jpeg|webp)$/i.test(f.type));
    if(!images.length)return {html,text};
    const data=await Promise.all(images.map(fileData));
    const doc=new DOMParser().parseFromString(html||'','text/html');
    const missing=[...doc.body.querySelectorAll('img')].filter(n=>!/^(data:)/i.test(n.getAttribute('src')||''));
    if(missing.length)data.forEach((src,i)=>missing[i]?.setAttribute('src',src));
    else if(!html||/<(?:object|embed|svg|v:|o:OLEObject)\b/i.test(html)){
      doc.body.replaceChildren();
      data.forEach(src=>{const img=doc.createElement('img');img.src=src;doc.body.appendChild(img);});
    }
    return {html:doc.documentElement.outerHTML,text};
  }
  window.SourceFormat=Object.freeze({convert,withImages,contain,containTree,applyPhysicalAlignment,frozenAlign});
})();
