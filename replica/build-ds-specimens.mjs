// Refresh every design-system specimen from the page it was taken from, so the design system always
// shows the current component. For each specimen ("· from <page>") the root element is matched in the
// rendered page by tag + class set (best text match wins) and its markup replaces the old copy.
// State classes (.ds-*) and state attributes (disabled, checked, aria-*) on the old copy are kept.
// Usage: dev server on :8786, then  node build-ds-specimens.mjs   (needs ~/tools/pw playwright)
import {chromium} from '/home/hp/tools/pw/node_modules/playwright/index.mjs';
import fs from 'fs';
const ROOT=new URL('.',import.meta.url).pathname, BASE='http://localhost:8786/';
const b=await chromium.launch();
const ds=await (await b.newContext({javaScriptEnabled:false,viewport:{width:1280,height:900}})).newPage();
await ds.goto(BASE+'design-system.html');
const jobs=await ds.evaluate(()=>{
  document.querySelectorAll('[data-ds-gen]').forEach(e=>e.remove());
  const out=[];
  document.querySelectorAll('article.ds-comp').forEach((a,ai)=>{
    const from=a.querySelector('p.ds-p a.ds-link');if(!from)return;
    a.querySelectorAll('.ds-frame').forEach((f,fi)=>{
      let r=f.firstElementChild;
      while(r&&r.classList.contains('ds-ctx')&&r.children.length===1)r=r.firstElementChild;
      if(!r||r.tagName==='TEMPLATE')return;
      if(r.classList.contains('ds-ctx'))return;
      const cls=[...r.classList].filter(c=>!c.startsWith('ds-'));if(!cls.length)return;
      out.push({ai,fi,page:from.getAttribute('href'),tag:r.tagName.toLowerCase(),cls,text:r.textContent.replace(/\s+/g,' ').trim().slice(0,200)});
    });
  });return out;});
const byPage={};jobs.forEach(j=>(byPage[j.page]??=[]).push(j));
const src=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();
const results=[];
for(const [page,list] of Object.entries(byPage)){
  await src.goto(BASE+page);await src.waitForTimeout(700);
  const got=await src.evaluate(list=>{
    const sim=(a,b)=>{let n=0;const A=a.split(' '),B=new Set(b.split(' '));A.forEach(w=>{if(B.has(w))n++});return n/Math.max(A.length,1);};
    return list.map(j=>{
      const RENAMED={'customer-says-card':'testimonial'};   // components renamed since the specimen was captured
      const find=cls=>[...document.querySelectorAll(j.tag+cls.map(c=>'.'+CSS.escape(c)).join(''))];
      let cands=find(j.cls);if(!cands.length&&j.cls.some(c=>RENAMED[c]))cands=[...document.querySelectorAll('.'+RENAMED[j.cls.find(c=>RENAMED[c])])];
      if(!cands.length)return null;
      // prefer the element whose class set is closest (JS may add runtime classes), then the closest text
      const extra=e=>e.classList.length-j.cls.length;const minX=Math.min(...cands.map(extra));cands=cands.filter(e=>extra(e)===minX);
      let best=cands[0],bs=-1;cands.forEach(e=>{const s=sim(j.text,e.textContent.replace(/\s+/g,' ').trim());if(s>bs){bs=s;best=e;}});
      const c=best.cloneNode(true);
      [c,...c.querySelectorAll('*')].forEach(e=>{e.classList.remove('sr','sr--title','is-in');if(e.getAttribute('class')==='')e.removeAttribute('class');
        ['src','href','poster','data-go'].forEach(k=>{const v=e.getAttribute(k);if(!v||/^(#|[a-z]+:)/i.test(v))return;const u=new URL(v,location.href);if(u.origin!==location.origin)return;e.setAttribute(k,u.pathname.replace(/^\//,'')+u.search+u.hash);});
        const ss=e.getAttribute('srcset');if(ss)e.setAttribute('srcset',ss.split(',').map(p=>{const [u,...d]=p.trim().split(/\s+/);if(/^[a-z]+:/i.test(u))return p.trim();return [new URL(u,location.href).pathname.replace(/^\//,''),...d].join(' ');}).join(', '));
        e.removeAttribute('style');[...e.attributes].forEach(at=>{if(/^data-d-.*-saved$/.test(at.name))e.removeAttribute(at.name);});});
      return {html:c.outerHTML,score:bs};
    });},list);
  list.forEach((j,i)=>results.push({...j,...(got[i]||{html:null})}));
}
const report=await ds.evaluate(results=>{
  const arts=document.querySelectorAll('article.ds-comp');const rep=[];let idn=0;
  results.forEach(r=>{
    const f=arts[r.ai].querySelectorAll('.ds-frame')[r.fi];let old=f.firstElementChild;
    while(old&&old.classList.contains('ds-ctx')&&old.children.length===1)old=old.firstElementChild;
    const h=arts[r.ai].querySelector('h3').textContent;
    if(!r.html){rep.push('NOT FOUND: '+h+' ('+r.page+')');return;}
    const box=document.createElement('div');box.innerHTML=r.html;const nw=box.firstElementChild;
    // carry state classes/attributes from the old copy onto matching elements of the new one
    const STATE=['disabled','checked','aria-disabled','aria-invalid','aria-selected','aria-expanded','aria-current','open'];
    const key=e=>e.tagName+'|'+[...e.classList].filter(c=>!c.startsWith('ds-')).sort().join('.');
    const newAll=[nw,...nw.querySelectorAll('*')];
    [old,...old.querySelectorAll('*')].forEach(o=>{
      const ds=[...o.classList].filter(c=>c.startsWith('ds-'));const st=STATE.filter(a=>o.hasAttribute(a));
      if(!ds.length&&!st.length)return;
      const t=o===old?nw:newAll.find(n=>key(n)===key(o)&&!n.__used);if(!t)return;t.__used=1;
      ds.forEach(c=>t.classList.add(c));st.forEach(a=>t.setAttribute(a,o.getAttribute(a)));
    });
    newAll.forEach(e=>{if(e.id)e.id='ds'+(++idn)+'-'+e.id;});
    newAll.forEach(e=>{if(e.tagName==='LABEL'&&e.htmlFor){const t=newAll.find(n=>n.id.endsWith('-'+e.htmlFor));if(t)e.htmlFor=t.id;}});
    if(old.outerHTML!==nw.outerHTML)rep.push('updated: '+h);
    old.replaceWith(nw);
  });
  /* State matrix: every specimen shows every state its component defines in components.css.
     For each article the first (default) cell is cloned once per missing state:
     :hover/:focus/:active (forced with .ds-hover/.ds-focus/.ds-active, see ds-states.css),
     :disabled for form controls, every BEM modifier (.block--x) of its classes, and "open" for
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
  let gid=0;
  document.querySelectorAll('article.ds-comp').forEach(a=>{
    const ul=a.querySelector('.ds-states');const first=ul&&ul.querySelector('.ds-state');if(!first)return;
    const frame=first.querySelector('.ds-frame');if(!frame||frame.querySelector('template'))return;
    let root=frame.firstElementChild;while(root&&root.classList.contains('ds-ctx')&&root.children.length===1)root=root.firstElementChild;
    if(!root||root.classList.contains('ds-ctx'))return;
    const labels=[...ul.querySelectorAll('.ds-state__label')].map(l=>l.textContent.trim().toLowerCase());
    const has=t=>labels.some(l=>l.includes(t));
    const els=()=>null;
    const add=(label,code,fn,extraFrame)=>{
      const li=first.cloneNode(true);li.setAttribute('data-ds-gen','');li.querySelector('.ds-state__label').textContent=label;li.querySelector('code').textContent=code;
      const f=li.querySelector('.ds-frame');let r=f.firstElementChild;while(r&&r.classList.contains('ds-ctx')&&r.children.length===1)r=r.firstElementChild;
      const list=[r,...r.querySelectorAll('*')];
      // keep ids unique and labels pointing at their own copy
      gid++;list.forEach(e=>{if(e.id)e.id='g'+gid+'-'+e.id;});list.forEach(e=>{['for','aria-controls'].forEach(k=>{const v=e.getAttribute(k);if(v&&list.some(n=>n.id==='g'+gid+'-'+v))e.setAttribute(k,'g'+gid+'-'+v);});});
      if(fn(r,list)===false)return;if(extraFrame)f.classList.add(extraFrame);ul.appendChild(li);};
    const base=[root,...root.querySelectorAll('*')];
    const idx=e=>base.indexOf(e);
    const target=k=>base.find(e=>e.classList.length&&pseudoSets[k].some(cl=>cl.every(c=>e.classList.contains(c))));
    [['hover',':hover','.ds-hover (forces :hover)','ds-hover'],['focus',':focus','.ds-focus (forces :focus)','ds-focus'],['active',':active','.ds-active (forces :active)','ds-active']].forEach(([k,lab,code,cls])=>{
      if(has(lab)||(k==='focus'&&has('focus')))return;const t=target(k);if(!t)return;
      add(lab,code,(r,l)=>{l[idx(t)].classList.add(cls);});});
    const ctl=base.find(e=>/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&e.type!=='hidden');
    if(ctl&&!has('disabled')&&base.filter(e=>/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)).length<=3)
      add(':disabled',':disabled',(r,l)=>{l.forEach(e=>{if(/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName))e.setAttribute('disabled','');});});
    const blocks=[...root.classList].filter(c=>!c.includes('--')&&!c.startsWith('ds-')&&allCls.has(c));
    const mods=[...allCls].filter(m=>blocks.some(b=>m.startsWith(b+'--'))&&!root.classList.contains(m)).slice(0,10);
    mods.forEach(m=>{if(has(m))return;add('.'+m,'.'+m,r=>{const b=blocks.find(b=>m.startsWith(b+'--'));[...r.classList].filter(c=>c.startsWith(b+'--')).forEach(c=>r.classList.remove(c));r.classList.add(m);});});
    const pop=base.find(e=>e.hasAttribute('hidden')&&(/dialog|menu|listbox/.test(e.getAttribute('role')||'')||/pop|dropdown|menu/.test(e.className)));
    if(pop&&!has('open'))add('open','[aria-expanded="true"]',(r,l)=>{const p=l[idx(pop)];p.removeAttribute('hidden');p.classList.add('ds-open');l.forEach(e=>{if(e.getAttribute('aria-expanded')==='false')e.setAttribute('aria-expanded','true');});},'ds-frame--open');
  });
  return {rep,html:'<!doctype html>\n'+document.documentElement.outerHTML};
},results);
// write only when something changed: every write live-reloads open pages and aborts a click in progress
/* the dev server injects a live-reload script into every served page: never save it back (copies piled up and each held an SSE connection, starving the browser's 6-per-host limit so nav clicks were aborted) */
report.html=report.html.replace(/<script>\(function\(\)\{if\(\/\\\/app\\\.html\$\/\.test\(location\.pathname\)\)return;\s*var es=new EventSource\('\/__reload'\);[^<]*<\/script>/g,'');
if(fs.readFileSync(ROOT+'design-system.html','utf8')!==report.html)fs.writeFileSync(ROOT+'design-system.html',report.html);
console.log([...new Set(report.rep)].join('\n'));
await b.close();
