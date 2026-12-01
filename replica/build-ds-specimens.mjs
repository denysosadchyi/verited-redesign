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
  return {rep,html:'<!doctype html>\n'+document.documentElement.outerHTML};
},results);
fs.writeFileSync(ROOT+'design-system.html',report.html);
console.log([...new Set(report.rep)].join('\n'));
await b.close();
