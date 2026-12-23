// Refresh every design-system specimen from the page it was taken from, so the design system always
// shows the current component. The root element of each specimen is looked up in the rendered page and
// its markup replaces the old copy. State classes (.ds-*) and state attributes (disabled, checked,
// aria-*) on the old copy are kept.
//
// Where a specimen comes from (attributes on its .ds-frame):
//   data-ds-src="page.html?state=x >> css selector"   the first element that matches
//   data-ds-src="page.html?state=x"                   the closest match by root class, classes and text
//   data-ds-plain (on the article)                    no generated state cells
//   data-ds-keep                                      a hand-made variant no page shows: never replaced
//   nothing                                           the closest match on the article's "from" page; when it is
//                                                     too different the old copy stays and is reported (KEPT)
// A specimen that is not found is never emptied: the old copy stays and is reported (NOT FOUND).
//
// Usage: dev server on :8786, then  node build-ds-specimens.mjs   (needs ~/tools/pw playwright)
//   --pages=a.html,b.html   refresh only the specimens that come from these pages
//   --file=PATH             work on another copy of design-system.html
// Exit code 3: design-system.html changed on disk during the run, nothing was written.
import {chromium} from '/home/hp/tools/pw/node_modules/playwright/index.mjs';
import fs from 'fs';
const ROOT=new URL('.',import.meta.url).pathname, BASE='http://localhost:8786/';
const arg=n=>(process.argv.find(a=>a.startsWith('--'+n+'='))||'').split('=').slice(1).join('=');
const FILE=arg('file')||ROOT+'design-system.html', ONLY=arg('pages')?new Set(arg('pages').split(',')):null;
const before=fs.readFileSync(FILE,'utf8');
const b=await chromium.launch();
let code=0;
// never leave a browser behind, whatever happens
const guard=setTimeout(async()=>{console.log('TIMEOUT');try{b.process?.()?.kill('SIGKILL');await Promise.race([b.close(),new Promise(r=>setTimeout(r,3000))]);}finally{process.exit(4);}},240000);
for(const s of ['SIGTERM','SIGINT'])process.on(s,async()=>{await b.close().catch(()=>{});process.exit(5);});
try{code=await run();}catch(e){console.log('ERROR: '+(e&&e.message||e));code=1;}
finally{clearTimeout(guard);await b.close().catch(()=>{});}
process.exit(code);

async function run(){
const ds=await (await b.newContext({javaScriptEnabled:false,viewport:{width:1280,height:900}})).newPage();
// the file on disk, not the dev server's copy: that one carries the live-reload script
await ds.route('**/design-system.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:before}));
await ds.goto(BASE+'design-system.html');
const jobs=await ds.evaluate(()=>{
  document.querySelectorAll('[data-ds-gen]').forEach(e=>e.remove());
  const out=[],slugs={};
  document.querySelectorAll('article.ds-comp').forEach((a,ai)=>{
    const from=a.querySelector('p.ds-p a.ds-link'),name=a.querySelector('h3').textContent;
    let slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');slugs[slug]=(slugs[slug]||0)+1;if(slugs[slug]>1)slug+='-'+slugs[slug];
    a.querySelectorAll('.ds-frame').forEach((f,fi)=>{
      if(f.hasAttribute('data-ds-keep'))return;
      let r=f.firstElementChild;
      while(r&&r.matches('.ds-ctx,.ds-in')&&r.children.length===1)r=r.firstElementChild;
      if(!r||r.tagName==='TEMPLATE')return;
      const src=f.getAttribute('data-ds-src');if(!src&&(!from||r.matches('.ds-ctx,.ds-in')))return;
      const [page,sel]=(src||from.getAttribute('href')).split(' >> ');
      const cls=[...r.classList].filter(c=>!/^(ds-|sr$|sr--|is-in$)/.test(c));if(!cls.length&&!sel)return;
      r.setAttribute('data-ds-job',ai+'.'+fi);
      const lab=f.closest('.ds-state')?.querySelector('.ds-state__label')?.textContent||'';
      out.push({ai,fi,id:slug+(fi?'-'+(fi+1):''),name:name+(lab&&lab.toLowerCase()!=='default'?' / '+lab:''),page,sel:sel||null,exact:!!src,cls,html:r.outerHTML});
    });
  });return out;}).then(l=>ONLY?l.filter(j=>ONLY.has(j.page.split('?')[0])):l);
const byPage={};jobs.forEach(j=>(byPage[j.page]??=[]).push(j));
const src=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();
// ids made with Math.random() come out the same on every run, so an unchanged page gives no diff
await src.addInitScript(()=>{let s=1;Math.random=()=>(s=s*16807%2147483647)/2147483647;});
await src.route('**/__version',r=>r.abort());   // no live reload while the pages are read
await src.route(/\.(mp4|webm)(\?|$)/,r=>r.abort());
const results=[];
for(const [page,list] of Object.entries(byPage)){
  let got=[];
  const res=await src.goto(BASE+page).catch(()=>null);
  if(res&&res.ok()){await src.waitForTimeout(500);
  got=await src.evaluate(list=>{
    // long lists are cut to their first rows: the specimen shows the component, not the catalogue
    const TRIM={'.ss-chips > *':8,'.ss-cat-section':3,'.subject-picker__popular > *':12};
    const RENAMED={'customer-says-card':'testimonial'};   // components renamed since the specimen was captured
    const UTIL=/^(d-|w-|h-|m[tbxyse]?-|p[tbxyse]?-|gap-|flex|align-|justify-|position-|text-|fw-|fs-|btn$|block$|row$|container|is-)/;
    const NOISE=/^(ds-|sr$|sr--|is-in$|is-fine|iconify)/;
    const sig=e=>{const cl={},tx={};[e,...e.querySelectorAll('*')].forEach(x=>{for(const c of x.classList)if(!NOISE.test(c))cl[c]=(cl[c]||0)+1;});
      (e.textContent.toLowerCase().match(/[\w$.]+/g)||[]).forEach(w=>{tx[w]=(tx[w]||0)+1;});return {cl,tx};};
    const jac=(a,b)=>{let i=0,u=0;const k=new Set([...Object.keys(a),...Object.keys(b)]);if(!k.size)return 1;k.forEach(x=>{i+=Math.min(a[x]||0,b[x]||0);u+=Math.max(a[x]||0,b[x]||0);});return i/u;};
    const memo=new Map(),sigOf=e=>{let s=memo.get(e);if(!s)memo.set(e,s=sig(e));return s;};
    return list.map(j=>{
      let best=null,bs=-9,n=0;
      if(j.sel){best=document.querySelector(j.sel);bs=best?1:-9;}
      else{
        const box=document.createElement('template');box.innerHTML=j.html;const old=sig(box.content.firstElementChild);
        const cls=j.cls.map(c=>RENAMED[c]||c),main=cls.find(c=>!UTIL.test(c))||cls[0];
        const cands=[...document.querySelectorAll('.'+CSS.escape(main))];n=cands.length;
        cands.forEach(e=>{const s=sigOf(e),rc=[...e.classList].filter(c=>!NOISE.test(c)&&!/^is-/.test(c)),jc=cls.filter(c=>!/^is-/.test(c));
          const rd=rc.filter(c=>!jc.includes(c)).length+jc.filter(c=>!rc.includes(c)).length;
          const sc=.5*jac(old.cl,s.cl)+.5*jac(old.tx,s.tx)-.05*rd;if(sc>bs){bs=sc;best=e;}});
        if(best&&!j.exact&&n>1&&bs<.45)return {html:null,score:bs};
      }
      if(!best)return null;
      const c=best.cloneNode(true);
      // shown even when the page keeps it closed; a floating one is laid out in the flow
      // the design system runs the same state switch as the pages: without this it would hide the copy again
      [c,...c.querySelectorAll('[data-state-show]')].forEach(e=>e.removeAttribute('data-state-show'));
      if(c.matches('dialog')&&c.classList.contains('bx-modal'))c.setAttribute('open','');
      // the calendar script reads the month from the title it later rewrites to the full date
      if(c.matches('.mcal[data-today]')){const t=[...c.querySelector('.block__title').childNodes].filter(n=>n.nodeType===3).pop();if(t)t.data=new Date(c.getAttribute('data-today')+'T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});}
      if(c.hasAttribute('hidden')){c.removeAttribute('hidden');if(/pop|menu/.test(c.className))c.classList.add('ds-open');}
      // undo what components.js adds on load, or the design system would get it twice
      c.querySelectorAll('.vsel').forEach(v=>{const s=v.querySelector('select');if(!s)return;s.classList.remove('vsel__native');['tabindex','aria-hidden'].forEach(k=>s.removeAttribute(k));v.replaceWith(s);});
      c.querySelectorAll('.tel-country').forEach(e=>e.replaceChildren());
      if(c.matches('.vsel'))c.querySelector('select')?.setAttribute('data-native','');
      c.querySelectorAll('.subject-picker__popular > [data-ss-pick] > svg:first-child').forEach(e=>e.remove());
      [c,...c.querySelectorAll('*')].forEach(e=>{e.classList.remove('sr','sr--title','is-in','is-fine-text');if(e.getAttribute('class')==='')e.removeAttribute('class');
        ['src','href','poster','data-go'].forEach(k=>{const v=e.getAttribute(k);if(!v||/^(#|[a-z]+:)/i.test(v)&&!v.startsWith(location.origin))return;const u=new URL(v,location.href);if(u.origin!==location.origin)return;e.setAttribute(k,u.pathname.replace(/^\//,'')+u.search+u.hash);});
        const ss=e.getAttribute('srcset');if(ss)e.setAttribute('srcset',ss.split(',').map(p=>{const [u,...d]=p.trim().split(/\s+/);if(/^[a-z]+:/i.test(u))return p.trim();return [new URL(u,location.href).pathname.replace(/^\//,''),...d].join(' ');}).join(', '));
        e.removeAttribute('style');[...e.attributes].forEach(at=>{if(/^data-d-.*-saved$/.test(at.name))e.removeAttribute(at.name);});});
      Object.entries(TRIM).forEach(([q,n])=>{const seen=new Map();c.querySelectorAll(q).forEach(e=>{const k=(seen.get(e.parentNode)||0)+1;seen.set(e.parentNode,k);if(k>n)e.remove();});});
      return {html:c.outerHTML,score:bs};
    });},list);}
  list.forEach((j,i)=>{const {html,...k}=j;results.push({...k,...(got[i]||{html:null,score:null})});});
}
// class names the product really uses: modifiers that only exist in the CSS get no state cell
const SKIP=/(^|\/)(assets|design-system\.html|app\.html|nav\.html|rhythm-)/;
const js=fs.readFileSync(ROOT+'assets/components.js','utf8'),used=new Set(js.match(/[\w-]+/g));
const stems=[...new Set((js.match(/[\w-]+--(?=['"])/g)||[]))];   // 'pill--'+kind
fs.readdirSync(ROOT,{recursive:true}).filter(f=>f.endsWith('.html')&&!SKIP.test(f)).forEach(f=>{
  for(const m of fs.readFileSync(ROOT+f,'utf8').matchAll(/class="([^"]*)"/g))m[1].split(/\s+/).forEach(c=>used.add(c));});
const report=await ds.evaluate(({results,used,stems})=>{
  used=new Set(used);const live=m=>used.has(m)||stems.some(s=>m.startsWith(s));
  const arts=document.querySelectorAll('article.ds-comp');const rep=[];
  results.forEach(r=>{
    const old=arts[r.ai].querySelector('[data-ds-job="'+r.ai+'.'+r.fi+'"]');
    if(!r.html){rep.push((r.score==null?'NOT FOUND: ':'KEPT: ')+r.name+' ('+r.page+(r.sel?' >> '+r.sel:'')+')');return;}
    const box=document.createElement('template');box.innerHTML=r.html;const nw=box.content.firstElementChild;
    // carry state classes/attributes from the old copy onto matching elements of the new one
    const STATE=['disabled','checked','aria-disabled','aria-invalid','aria-selected','aria-expanded','aria-current','open'];
    const key=e=>e.tagName+'|'+[...e.classList].filter(c=>!c.startsWith('ds-')).sort().join('.');
    const newAll=[nw,...nw.querySelectorAll('*')],nth=list=>{const n={};return list.map(e=>{const k=key(e);n[k]=(n[k]||0)+1;return k+'#'+n[k];});};
    const at=new Map();nth(newAll).forEach((k,i)=>at.set(k,newAll[i]));
    const oldAll=[old,...old.querySelectorAll('*')],keys=nth(oldAll);
    oldAll.forEach((o,i)=>{
      const ds=[...o.classList].filter(c=>c.startsWith('ds-'));
      // with a named source the page decides the states inside; only the root's own state is kept
      const st=r.exact&&o!==old?[]:STATE.filter(a=>o.hasAttribute(a));
      if(!ds.length&&!st.length)return;
      const t=o===old?nw:at.get(keys[i]);if(!t)return;
      ds.forEach(c=>t.classList.add(c));st.forEach(a=>t.setAttribute(a,o.getAttribute(a)));
    });
    // a control the page starts disabled is shown enabled where the component has its own "Disabled" cell
    const lab=e=>e?.querySelector('.ds-state__label')?.textContent;
    if(nw.hasAttribute('disabled')&&lab(old.closest('.ds-state'))!=='Disabled'&&[...arts[r.ai].querySelectorAll('.ds-state:not([data-ds-gen])')].some(e=>lab(e)==='Disabled'))nw.removeAttribute('disabled');
    // ids, their references and radio groups are unique per specimen
    const pre='ds-'+r.id+'-',ids=new Set(newAll.map(e=>e.id).filter(Boolean));
    newAll.forEach(e=>{if(e.id)e.id=pre+e.id;
      ['for','aria-controls','aria-labelledby','aria-describedby','aria-activedescendant','list'].forEach(k=>{const v=e.getAttribute(k);if(v)e.setAttribute(k,v.split(' ').map(x=>ids.has(x)?pre+x:x).join(' '));});
      if(e.type==='radio'&&e.name)e.setAttribute('name',pre+e.name);});
    old.removeAttribute('data-ds-job');
    if(old.outerHTML!==nw.outerHTML)rep.push('updated: '+r.name);
    old.replaceWith(nw);
  });
  document.querySelectorAll('[data-ds-job]').forEach(e=>e.removeAttribute('data-ds-job'));
  /* State matrix: every specimen shows every state its component defines in components.css.
     For each article the first (default) cell is cloned once per missing state:
     :hover/:focus/:active (forced with .ds-hover/.ds-focus/.ds-active, see ds-states.css),
     :disabled for form controls, every BEM modifier (.block--x) of its classes that the product uses and
     no other specimen shows yet, and "open" for
     anything that hides a popover/menu/dialog until clicked. Generated cells carry data-ds-gen
     and are rebuilt on every run. */
  const sel=[];const walk=rs=>[...rs].forEach(r=>{if(r.selectorText)sel.push(r.selectorText);if(r.cssRules&&!r.selectorText)walk(r.cssRules);});
  [...document.styleSheets].filter(s=>/components\.css/.test(s.href||'')).forEach(s=>walk(s.cssRules));
  const parts=sel.flatMap(s=>s.split(/,(?![^(]*\))/)).map(s=>s.trim());
  const PSE={hover:/:hover/,focus:/:focus(-visible|-within)?/,active:/:active/};
  const pseudoSets={};Object.keys(PSE).forEach(k=>{pseudoSets[k]=[];
    parts.forEach(p=>{const q=p.replace(/:not\([^)]*\)/g,'');const comps=q.split(/\s*[\s>+~]\s*/);
      comps.forEach(cp=>{if(!PSE[k].test(cp))return;const cl=(cp.match(/\.[\w-]+/g)||[]).map(x=>x.slice(1));if(cl.length)pseudoSets[k].push(cl);});});});
  const allCls=new Set(parts.flatMap(p=>(p.match(/\.[\w-]+/g)||[]).map(x=>x.slice(1))));
  // a modifier is shown once: not again in every article that shares the class
  const shown=new Set([...document.querySelectorAll('.ds-frame *')].flatMap(e=>[...e.classList]));
  let gid=0;const COMPOSITE=22;
  document.querySelectorAll('article.ds-comp').forEach(a=>{
    if(a.hasAttribute('data-ds-plain'))return;
    const ul=a.querySelector('.ds-states');const first=ul&&ul.querySelector('.ds-state');if(!first)return;
    const frame=first.querySelector('.ds-frame');if(!frame||frame.querySelector('template'))return;
    let root=frame.firstElementChild;while(root&&root.matches('.ds-ctx,.ds-in')&&root.children.length===1)root=root.firstElementChild;
    if(!root||root.matches('.ds-ctx,.ds-in'))return;
    const labels=[...ul.querySelectorAll('.ds-state__label')].map(l=>l.textContent.trim().toLowerCase());
    const has=t=>labels.some(l=>l.includes(t));
    const els=()=>null;
    const add=(label,code,fn,extraFrame)=>{
      const li=first.cloneNode(true);li.setAttribute('data-ds-gen','');const lb=li.querySelector('.ds-state__label');lb.textContent=label;[...li.children].forEach(e=>{if(e.matches('code'))e.remove();});if(code){const c=document.createElement('code');c.className='ds-code ds-code--small';c.textContent=code;lb.after(c);}
      const f=li.querySelector('.ds-frame');f.removeAttribute('data-ds-src');f.removeAttribute('data-ds-keep');let r=f.firstElementChild;while(r&&r.matches('.ds-ctx,.ds-in')&&r.children.length===1)r=r.firstElementChild;
      const list=[r,...r.querySelectorAll('*')];
      // keep ids unique and labels pointing at their own copy
      gid++;list.forEach(e=>{if(e.id)e.id='g'+gid+'-'+e.id;});list.forEach(e=>{['for','aria-controls'].forEach(k=>{const v=e.getAttribute(k);if(v&&list.some(n=>n.id==='g'+gid+'-'+v))e.setAttribute(k,'g'+gid+'-'+v);});if(e.type==='radio'&&e.name)e.setAttribute('name','g'+gid+'-'+e.name);});
      if(fn(r,list)===false)return;if(extraFrame)f.classList.add(extraFrame);ul.appendChild(li);};
    const base=[root,...root.querySelectorAll('*')];
    const idx=e=>base.indexOf(e);
    const target=k=>base.find(e=>e.classList.length&&pseudoSets[k].some(cl=>cl.every(c=>e.classList.contains(c))));
    // a big composite gets no hover/focus/press cells: those belong to the small parts inside it
    if(base.length<=COMPOSITE)[['hover','Hover','ds-hover'],['focus','Focus','ds-focus'],['active','Pressed','ds-active']].forEach(([k,lab,cls])=>{
      if(has(lab.toLowerCase()))return;const t=target(k);if(!t)return;
      add(lab,'',(r,l)=>{l[idx(t)].classList.add(cls);});});
    const ctl=base.find(e=>/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&e.type!=='hidden');
    if(ctl&&base.length<=COMPOSITE&&!has('disabled')&&base.filter(e=>/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)).length<=3)
      add('Disabled','',(r,l)=>{l.forEach(e=>{if(/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName))e.setAttribute('disabled','');});});
    const blocks=[...root.classList].filter(c=>!c.includes('--')&&!c.startsWith('ds-')&&allCls.has(c));
    // nor modifiers: a modifier of a composite needs its own content, so it gets a cell with a source
    const mods=base.length>COMPOSITE?[]:[...allCls].filter(m=>blocks.some(b=>m.startsWith(b+'--'))&&!root.classList.contains(m)&&live(m)&&!shown.has(m)).slice(0,10);
    mods.forEach(m=>{const nm=m.split('--')[1].replace(/-/g,' ');if(has(nm))return;shown.add(m);add(nm[0].toUpperCase()+nm.slice(1),'.'+m,r=>{const b=blocks.find(b=>m.startsWith(b+'--'));[...r.classList].filter(c=>c.startsWith(b+'--')).forEach(c=>r.classList.remove(c));r.classList.add(m);});});
    const pop=base.find(e=>e.hasAttribute('hidden')&&(/dialog|menu|listbox/.test(e.getAttribute('role')||'')||/pop|dropdown|menu/.test(e.className)));
    if(pop&&!has('open'))add('Open','',(r,l)=>{const p=l[idx(pop)];p.removeAttribute('hidden');p.classList.add('ds-open');l.forEach(e=>{if(e.getAttribute('aria-expanded')==='false')e.setAttribute('aria-expanded','true');});},'ds-frame--open');
  });
  return {rep,html:'<!doctype html>\n'+document.documentElement.outerHTML};
},{results,used:[...used],stems});
const uniq=[...new Set(report.rep)];if(uniq.length)console.log(uniq.join('\n'));
// write only when something changed: every write live-reloads open pages and aborts a click in progress
if(before===report.html)return 0;
if(fs.readFileSync(FILE,'utf8')!==before){console.log('CHANGED ON DISK, nothing written');return 3;}
const tmp=FILE+'.tmp-'+process.pid;fs.writeFileSync(tmp,report.html);fs.renameSync(tmp,FILE);
console.log('written');return 0;
}
