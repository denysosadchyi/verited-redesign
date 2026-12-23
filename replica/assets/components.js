/* VeritEd replica: shared partials + navigation glue.
   Partials are captured verbatim from the live site DOM (verited.com) and injected
   synchronously in place of <template data-part="NAME"> placeholders. */
/* === States: generic ?state=<name>[,<name>…] preview switch (shared by every section; reuse it, do not add another) ===
   Any page can be opened in a named UI state for review, e.g. settings-profile.html?state=dirty or ?state=children-many,saved.
   ssState.is(name)            true when the URL asks for that state.
   ssState.on(name, fn)        fn() runs once, after every components.js block has wired the page, only when that state is asked for.
                               Register only when the page has the component the state belongs to (names can repeat across pages).
   [data-state-show="a b"]     element is visible only in states a or b (sets [hidden]).
   [data-state-hide="a b"]     element is hidden in states a or b. */
window.ssState=(function(){
  var list=(new URLSearchParams(location.search).get('state')||'').split(',').map(function(x){return x.trim();}).filter(Boolean),reg=[],done=false;
  var is=function(n){return list.indexOf(n)>-1;};
  var words=function(el,a){return (el.getAttribute(a)||'').split(/\s+/).filter(Boolean);};
  function run(){
    done=true;
    [].forEach.call(document.querySelectorAll('[data-state-show],[data-state-hide]'),function(el){
      var sh=words(el,'data-state-show');if(sh.length)el.hidden=!sh.some(is);if(words(el,'data-state-hide').some(is))el.hidden=true;});
    reg.forEach(function(r){if(is(r.n)){try{r.fn();}catch(e){if(window.console)console.error('state '+r.n,e);}}});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(run,0);});else setTimeout(run,0);
  return {list:list,is:is,on:function(n,fn){if(done){if(is(n))fn();}else reg.push({n:n,fn:fn});}};
})();
/* === BP: breakpoints. The one list of widths is the --bp-* tokens in assets/tokens.css
   (--bp-340 --bp-480 --bp-576 --bp-640 --bp-720 --bp-768 --bp-880 --bp-992 --bp-1024 --bp-1200 --bp-1280 --bp-1400 --bp-1440;
   names --bp-sm --bp-md --bp-lg --bp-xl --bp-xxl --bp-app-desktop). Media queries cannot read custom properties, so the widths
   are written out here exactly as components.css writes them: (max-width:N-0.02px) = below N, (min-width:Npx) = N and up.
   Every width check in this file passes a BP entry to window.matchMedia, never a raw number. === */
var BP={
  narrow:'(max-width:639.98px)',                          /* below --bp-640 */
  phone:'(max-width:767.98px)',                           /* below --bp-768 */
  tabletUp:'(min-width:768px)',                           /* --bp-768 and up */
  tablet:'(min-width:768px) and (max-width:1023.98px)',   /* --bp-768 up to below --bp-app-desktop */
  lgUp:'(min-width:992px)',                               /* --bp-992 and up */
  railAuto:'(max-width:1279.98px)'                        /* below --bp-1280: the sidebar rail starts collapsed */
};
/* === UI: shared internal helpers. One copy for every block below: reuse them, do not redefine them in a block. ===
   UI.q(sel,root) / UI.qa(sel,root)   querySelector / querySelectorAll as an array (root defaults to document)
   UI.each(list,fn)                   forEach over a NodeList or array
   UI.toast(msg)                      the shared booking toast (window.bxToast), no-op until it exists
   UI.err(ns,form,key,on,field)       inline field error: shows [data-<ns>-error=key], sets aria-invalid on [data-<ns>-field=field||key]
                                      (with a separate field, only on=true touches it); returns on
   UI.submit(form,bubbles)            requestSubmit, or a cancelable submit event where it is missing
   UI.photo(img,src,dropSrc)          avatar photo vs placeholder (svg / initials); dropSrc also drops src when cleared
   UI.iso(d) / UI.addDays(d,n)        YYYY-MM-DD key of a local date / a copy shifted by n days
   UI.dateText(iso)                   "Nov 26, 2026" for "2026-11-26" (the text of a date field), '' for no date
   UI.dismiss({isOpen,inside,close,prevent})  click outside -> close(false); Escape -> close(true) (prevent: preventDefault)
   UI.motion(name)                    a motion token (--motion-*, tokens.css): a time as a number of ms, anything else as text;
                                      null when the person asks for reduced motion or the token is missing
   UI.tokPx(el,name,fb)               a length token (--x, tokens.css) as px, read from el's computed style; fb without CSS (tests) */
var UI=(function(){
  var q=function(s,r){return (r||document).querySelector(s);};
  var qa=function(s,r){return [].slice.call((r||document).querySelectorAll(s));};
  var pad=function(n){return (n<10?'0':'')+n;};
  return {q:q,qa:qa,
    each:function(list,fn){[].forEach.call(list,fn);},
    toast:function(m,kind){if(window.bxToast)window.bxToast(m,kind);},
    err:function(ns,form,key,on,field){var e=q('[data-'+ns+'-error="'+key+'"]',form);if(e)e.hidden=!on;var f=q('[data-'+ns+'-field="'+(field||key)+'"]',form);if(f&&(on||!field))f.setAttribute('aria-invalid',on?'true':'false');return on;},
    submit:function(f,bubbles){if(!f)return;if(f.requestSubmit)f.requestSubmit();else f.dispatchEvent(new Event('submit',bubbles?{cancelable:true,bubbles:true}:{cancelable:true}));},
    photo:function(img,src,dropSrc){if(!img)return;var ph=img.parentNode.querySelector('svg,.avatar__initials');if(src){img.src=src;img.hidden=false;if(ph)ph.hidden=true;}else{if(dropSrc)img.removeAttribute('src');img.hidden=true;if(ph)ph.hidden=false;}},
    iso:function(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());},
    addDays:function(d,n){var x=new Date(d.getTime());x.setDate(x.getDate()+n);return x;},
    dateText:function(k){return k?new Date(k+'T00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';},
    tokPx:function(el,name,fb){var v=parseFloat(getComputedStyle(el||document.documentElement).getPropertyValue(name));return isNaN(v)?fb:v;},
    motion:function(name){if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
      var v=getComputedStyle(document.documentElement).getPropertyValue(name).trim(),n=/^([\d.]+)(m?s)$/.exec(v);
      return n?n[1]*(n[2]==='s'?1000:1):v||null;},
    dismiss:function(o){
      document.addEventListener('click',function(e){if(o.isOpen()&&!o.inside(e.target))o.close(false);});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&o.isOpen()){if(o.prevent)e.preventDefault();o.close(true);}});}
  };
})();
/* === Theme: light | dark | system, kept in localStorage 've-theme' (default light). Sets <html data-theme="light|dark"> on app pages only
   (pages with a dashboard sidebar: learner, parent, tutor, ops, booking); public and auth pages never get the attribute.
   UI.theme.get() / UI.theme.set(mode). The switch is themeRow(): every [data-theme-set] button follows the mode, also from other tabs and frames. */
(function(){
  var KEY='ve-theme',MODES=['light','dark','system'],root=document.documentElement;
  var app=!!document.querySelector('template[data-part^="dash-sidebar"],.dashboard-sidebar:not(.ds-static)');
  var mq=window.matchMedia('(prefers-color-scheme: dark)'),mode='light';
  function valid(m){return MODES.indexOf(m)>-1?m:'light';}
  function read(){try{return valid(localStorage.getItem(KEY));}catch(e){return mode;}}
  function apply(){
    if(app)root.dataset.theme=mode==='system'?(mq.matches?'dark':'light'):mode;
    if(app)UI.each(document.querySelectorAll('[data-theme-set]'),function(b){var on=b.getAttribute('data-theme-set')===mode;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('auth-tab--active',on);});
  }
  mode=read();apply();
  var onMq=function(){if(mode==='system')apply();};
  if(mq.addEventListener)mq.addEventListener('change',onMq);else if(mq.addListener)mq.addListener(onMq);
  window.addEventListener('storage',function(e){if(e.key===KEY||e.key===null){mode=valid(e.newValue);apply();}});
  document.addEventListener('click',function(e){var b=app&&e.target.closest&&e.target.closest('[data-theme-set]');if(b)UI.theme.set(b.getAttribute('data-theme-set'));});
  UI.theme={get:function(){return mode;},set:function(m){mode=valid(m);try{localStorage.setItem(KEY,mode);}catch(e){}apply();}};
})();
/* === People: photos of the demo people, by first name + last initial. UI.person(name) = path or '', UI.avatar(name, class, src) = the avatar
   (initials only for a name without a photo). p/ = images/people/ */
(function(){
  var P={'Akeem R':'uploads/file-1779217111032.jpg','Alex T':'p/m-dad.webp','Amara G':'p/w-braids.webp','Amelia T':'p/g-blond-bob.webp','Ana G':'p/w-brunette.webp','Ana P':'p/w-tied.webp','Ava T':'p/g-backpack.webp','Benjamin L':'p/m-asian.webp','Charlesi N':'images/avatar-parent.webp','Charlotte W':'p/w-yellow.webp','Chi C':'p/m-asian.webp','Dana W':'p/w-blonde.webp','Daniel K':'images/white.webp','Daniel N':'p/b-backpack.webp','Daniel O':'p/m-park.webp','Daniel R':'images/norman.webp','David L':'images/chismon.webp','David N':'p/m-books.webp','Emma P':'p/g-small.webp','Ethan B':'p/b-backpack.webp','Grace L':'images/asian.webp','Hannah H':'p/w-teacher.webp','Henry H':'p/b-laptop.webp','Isabella D':'p/g-small.webp','James C':'p/m-asian.webp','James M':'p/b-curls.webp','Jane P':'p/w-glasses.webp','Jasmine L':'p/w-bun.webp','Jordan P':'p/m-jacket.webp','Kevin B':'p/m-books.webp','Kevin T':'images/chismon.webp','Kim H':'p/w-teacher.webp','Leo M':'p/b-hoodie.webp','Liam C':'p/m-asian.webp','Liam P':'p/b-tablet.webp','Liam W':'p/b-tablet.webp','Lucas F':'images/white.webp','Lucas T':'p/m-park.webp','Marcus T':'images/white.webp','Maria G':'p/w-brunette.webp','Maximiliana K':'p/w-brunette.webp','Maya C':'p/g-headphones.webp','Maya L':'images/asian.webp','Maya N':'images/avatar-learner.webp','Mia A':'p/g-braids.webp','Michael R':'p/m-curly.webp','Noah P':'p/b-laptop.webp','Noah W':'p/b-smile.webp','Olivia M':'p/g-curly.webp','Priya N':'p/w-cardigan.webp','Priya S':'p/w-scarf.webp','Rosa O':'p/w-curls-glasses.webp','Sarah K':'p/w-asian.webp','Sofia G':'p/w-cardigan.webp','Sofia M':'p/w-cardigan.webp','Tom W':'images/norman.webp','Victor C':'uploads/file-1736852381277.jpeg','Zara O':'images/black.webp'};
  UI.person=function(n){var w=String(n||'').trim().split(/\s+/),v=w.length>1&&P[w[0]+' '+w[w.length-1].charAt(0)];return v?'../assets/site/'+v.replace(/^p\//,'images/people/'):'';};
  UI.initials=function(n){return String(n||'').trim().split(/\s+/).map(function(w){return w.charAt(0);}).join('').slice(0,2).toUpperCase();};
  UI.avatar=function(n,cls,src){src=src||UI.person(n);return '<span class="avatar '+cls+'"'+(src?'':' aria-hidden="true"')+'>'+(src?'<img src="'+src+'" alt="">':'<span class="avatar__initials">'+UI.initials(n)+'</span>')+'</span>';};
})();
(function(){
var PARTS={"public-header":"<nav class=\"fixed-top web-header  navbar navbar-expand-lg navbar-light\"><div class=\"container-fluid\"><span class=\"navbar-brand\"><a href=\"home.html\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"VeritEd\"></a></span><a href=\"javascript:void(0)\" aria-label=\"Open menu\" class=\"toggle-icon index-30 hamburger-menu d-none d-lg-block\"><div id=\"nav-icon1\" class=\"\"><span></span><span></span><span></span></div></a><a class=\"btn-ghost d-lg-none\" href=\"../auth/login.html\">Sign in</a><div class=\"navbar-collapse collapse\" id=\"navbarScroll\"><div class=\"web-header__links my-2 my-lg-0 gap-2 navbar-nav navbar-nav-scroll\"><div class=\"d-block d-lg-none mb-5 sm-logos\"><a href=\"home.html\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"VeritEd\"></a></div><a role=\"button\" class=\"nav-text fs-18 fw-600 custom-tutor  nav-link\" tabindex=\"0\" href=\"../public/find-a-tutor.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M192 112a80 80 0 1 1-80-80a80 80 0 0 1 80 80\" opacity=\".2\"/><path d=\"m229.66 218.34l-50.06-50.06a88.21 88.21 0 1 0-11.32 11.31l50.06 50.07a8 8 0 0 0 11.32-11.32M40 112a72 72 0 1 1 72 72a72.08 72.08 0 0 1-72-72\"/></g></svg>Find a Tutor</a><a class=\"nav-text fs-18 fw-600 custom-tutor nav-link\" href=\"../public/become-a-tutor.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 113.07v53.22a8 8 0 0 1-2 5.31c-11.3 12.59-38.9 36.4-86 36.4s-74.68-23.81-86-36.4a8 8 0 0 1-2-5.31v-53.22L128 160Z\" opacity=\".2\"/><path d=\"m251.76 88.94l-120-64a8 8 0 0 0-7.52 0l-120 64a8 8 0 0 0 0 14.12L32 117.87v48.42a15.9 15.9 0 0 0 4.06 10.65C49.16 191.53 78.51 216 128 216a130 130 0 0 0 48-8.76V240a8 8 0 0 0 16 0v-40.49a115.6 115.6 0 0 0 27.94-22.57a15.9 15.9 0 0 0 4.06-10.65v-48.42l27.76-14.81a8 8 0 0 0 0-14.12M128 200c-43.27 0-68.72-21.14-80-33.71V126.4l76.24 40.66a8 8 0 0 0 7.52 0L176 143.47v46.34c-12.6 5.88-28.48 10.19-48 10.19m80-33.75a97.8 97.8 0 0 1-16 14.25v-45.57l16-8.53Zm-20-47.31l-.22-.13l-56-29.87a8 8 0 0 0-7.52 14.12L171 128l-43 22.93L25 96l103-54.93L231 96Z\"/></g></svg>Become a Tutor</a></div><div class=\"web-header__auth\"><a class=\"btn-ghost\" href=\"../auth/login.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M200 40v176H40a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16Z\" opacity=\".2\"/><path d=\"m141.66 133.66l-40 40a8 8 0 0 1-11.32-11.32L116.69 136H24a8 8 0 0 1 0-16h92.69L90.34 93.66a8 8 0 0 1 11.32-11.32l40 40a8 8 0 0 1 0 11.32M200 32h-64a8 8 0 0 0 0 16h56v160h-56a8 8 0 0 0 0 16h64a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8\"/></g></svg>Sign in</a><a class=\"btn-ghost\" href=\"../auth/signup.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60\" opacity=\".2\"/><path d=\"M256 136a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8m-57.87 58.85a8 8 0 0 1-12.26 10.3C165.75 181.19 138.09 168 108 168s-57.75 13.19-77.87 37.15a8 8 0 0 1-12.25-10.3c14.94-17.78 33.52-30.41 54.17-37.17a68 68 0 1 1 71.9 0c20.65 6.76 39.23 19.39 54.18 37.17M108 152a52 52 0 1 0-52-52a52.06 52.06 0 0 0 52 52\"/></g></svg>Sign Up</a></div></div></div></nav>","sub-footer":"<section aria-label=\"Copyright\" class=\"sub-footer\"><p class=\"sub-footer__text\">Copyright 2025. All rights reserved.</p><div class=\"sub-footer__links\"><a class=\"sub-footer__link\" href=\"privacy-policy.html\">Privacy Policy</a><a class=\"sub-footer__link\" href=\"terms-services.html\">Terms and Conditions</a></div></section>","public-footer":"<footer class=\"site-footer\"><div class=\"site-footer__inner\"><div class=\"site-footer__brand\"><a href=\"home.html\"><img class=\"site-footer__logo\" src=\"../assets/site/images/verited-logo-white.svg\" alt=\"VeritEd home\"></a><p class=\"site-footer__tagline\">Follow our upcoming social media channels for the latest insights and updates.</p><ul class=\"social-icon site-footer__social\"><li><a href=\"https://www.facebook.com/profile.php?id=100076605723392\" target=\"_blank\" rel=\"noopener\" aria-label=\"Facebook\"><iconify-icon icon=\"ri:facebook-fill\" data-shadow=\"1\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m8 191.63V152h24a8 8 0 0 0 0-16h-24v-24a16 16 0 0 1 16-16h16a8 8 0 0 0 0-16h-16a32 32 0 0 0-32 32v24H96a8 8 0 0 0 0 16h24v63.63a88 88 0 1 1 16 0\"/></g></svg></iconify-icon></a></li><li><a href=\"https://www.instagram.com/veritedtutors/\" target=\"_blank\" rel=\"noopener\" aria-label=\"Instagram\"><iconify-icon icon=\"ant-design:instagram-filled\" data-shadow=\"1\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M176 32H80a48 48 0 0 0-48 48v96a48 48 0 0 0 48 48h96a48 48 0 0 0 48-48V80a48 48 0 0 0-48-48m-48 136a40 40 0 1 1 40-40a40 40 0 0 1-40 40\" opacity=\".2\"/><path d=\"M176 24H80a56.06 56.06 0 0 0-56 56v96a56.06 56.06 0 0 0 56 56h96a56.06 56.06 0 0 0 56-56V80a56.06 56.06 0 0 0-56-56m40 152a40 40 0 0 1-40 40H80a40 40 0 0 1-40-40V80a40 40 0 0 1 40-40h96a40 40 0 0 1 40 40Zm-88-96a48 48 0 1 0 48 48a48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32a32 32 0 0 1-32 32m64-84a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g></svg></iconify-icon></a></li><li><a href=\"https://twitter.com/VeritEdTutors\" target=\"_blank\" rel=\"noopener\" aria-label=\"Twitter\"><iconify-icon icon=\"bi:twitter-x\" data-shadow=\"1\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M208 216h-48L48 40h48Z\" opacity=\".2\"/><path d=\"m214.75 211.71l-62.6-98.38l61.77-67.95a8 8 0 0 0-11.84-10.76l-58.84 64.72l-40.49-63.63A8 8 0 0 0 96 32H48a8 8 0 0 0-6.75 12.3l62.6 98.37l-61.77 68a8 8 0 1 0 11.84 10.76l58.84-64.72l40.49 63.63A8 8 0 0 0 160 224h48a8 8 0 0 0 6.75-12.29M164.39 208L62.57 48h29l101.86 160Z\"/></g></svg></iconify-icon></a></li><li><a href=\"https://www.linkedin.com/company/verited.com/\" target=\"_blank\" rel=\"noopener\" aria-label=\"LinkedIn\"><iconify-icon icon=\"streamline:linkedin-solid\" data-shadow=\"1\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 40v176a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 24H40a16 16 0 0 0-16 16v176a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V40a16 16 0 0 0-16-16m0 192H40V40h176zM96 112v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0m88 28v36a8 8 0 0 1-16 0v-36a20 20 0 0 0-40 0v36a8 8 0 0 1-16 0v-64a8 8 0 0 1 15.79-1.78A36 36 0 0 1 184 140m-84-56a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g></svg></iconify-icon></a></li><li><a href=\"https://www.youtube.com/channel/UCgC-yh8tDHhgqr0lMMPu1lw\" target=\"_blank\" rel=\"noopener\" aria-label=\"YouTube\"><iconify-icon icon=\"bi:youtube\" data-shadow=\"1\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M226.59 71.53a16 16 0 0 0-9.63-11C183.48 47.65 128 48 128 48s-55.48-.35-89 12.58a16 16 0 0 0-9.63 11C27.07 80.54 24 98.09 24 128s3.07 47.46 5.41 56.47A16 16 0 0 0 39 195.42C72.52 208.35 128 208 128 208s55.48.35 89-12.58a16 16 0 0 0 9.63-10.95c2.34-9 5.41-26.56 5.41-56.47s-3.11-47.46-5.45-56.47M112 160V96l48 32Z\" opacity=\".2\"/><path d=\"m164.44 121.34l-48-32A8 8 0 0 0 104 96v64a8 8 0 0 0 12.44 6.66l48-32a8 8 0 0 0 0-13.32M120 145.05V111l25.58 17Zm114.33-75.53a24 24 0 0 0-14.49-16.4C185.56 39.88 131 40 128 40s-57.56-.12-91.84 13.12a24 24 0 0 0-14.49 16.4C19.08 79.5 16 97.74 16 128s3.08 48.5 5.67 58.48a24 24 0 0 0 14.49 16.41C69 215.56 120.4 216 127.34 216h1.32c6.94 0 58.37-.44 91.18-13.11a24 24 0 0 0 14.49-16.41c2.59-10 5.67-28.22 5.67-58.48s-3.08-48.5-5.67-58.48m-15.49 113a8 8 0 0 1-4.77 5.49c-31.65 12.22-85.48 12-86.12 12s-54.37.18-86-12a8 8 0 0 1-4.77-5.49C34.8 173.39 32 156.57 32 128s2.8-45.39 5.16-54.47A8 8 0 0 1 41.93 68c31.65-12.18 85.47-12 86.12-12s54.37-.18 86 12a8 8 0 0 1 4.77 5.49C221.2 82.61 224 99.43 224 128s-2.8 45.39-5.16 54.47Z\"/></g></svg></iconify-icon></a></li></ul></div><nav class=\"site-footer__nav\" aria-label=\"Footer\"><div><h2 class=\"site-footer__heading\">Explore</h2><ul class=\"site-footer__links\"><li><a class=\"site-footer__link\" href=\"home.html\">Home</a></li><li><a class=\"site-footer__link\" href=\"find-a-tutor.html\">Find a Tutor</a></li><li><a class=\"site-footer__link\" href=\"become-a-tutor.html\">Become a Tutor</a></li><li><a class=\"site-footer__link\" href=\"pricing.html\">Pricing</a></li><li><a class=\"site-footer__link\" href=\"value-code.html\">Value Code</a></li></ul></div><div><h2 class=\"site-footer__heading\">Support</h2><ul class=\"site-footer__links\"><li><a class=\"site-footer__link\" href=\"faq.html\">FAQ</a></li><li><a class=\"site-footer__link\" href=\"contact-us.html\">Contact Us</a></li><li><a class=\"site-footer__link\" href=\"terms-services.html\">Terms of Service</a></li><li><a class=\"site-footer__link\" href=\"privacy-policy.html\">Privacy Policy</a></li></ul></div></nav><form class=\"site-footer__subscribe\"><h2 class=\"site-footer__heading\">Subscribe to stay updated</h2><p class=\"site-footer__tagline\">We will keep you informed of updated features and learning success tips.</p><div class=\"site-footer__field\"><input type=\"email\" class=\"site-footer__input\" placeholder=\"Enter your email...\" aria-label=\"Email address\" id=\"f-1-Ppublicfooter64\"><button class=\"site-footer__btn vbtn vbtn--primary vbtn--md\" type=\"submit\">Subscribe</button></div></form></div></footer>","public-header~2":"<nav class=\"fixed-top web-header  navbar navbar-expand-lg navbar-light\"><div class=\"container-fluid\"><span class=\"navbar-brand\"><a href=\"home.html\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"VeritEd home\"></a></span><a href=\"javascript:void(0)\" aria-label=\"Open menu\" class=\"toggle-icon index-30 hamburger-menu d-none d-lg-block\"><div id=\"nav-icon1\" class=\"\"><span></span><span></span><span></span></div></a><a class=\"btn-ghost d-lg-none\" href=\"../auth/login.html\">Sign in</a><div class=\"navbar-collapse collapse\" id=\"navbarScroll\"><div class=\"web-header__links my-2 my-lg-0 gap-2 navbar-nav navbar-nav-scroll\"><div class=\"d-block d-lg-none mb-5 sm-logos\"><a href=\"home.html\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"VeritEd\"></a></div><a class=\"nav-text fs-18 fw-600 custom-tutor nav-link\" href=\"../public/become-a-tutor.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 113.07v53.22a8 8 0 0 1-2 5.31c-11.3 12.59-38.9 36.4-86 36.4s-74.68-23.81-86-36.4a8 8 0 0 1-2-5.31v-53.22L128 160Z\" opacity=\".2\"/><path d=\"m251.76 88.94l-120-64a8 8 0 0 0-7.52 0l-120 64a8 8 0 0 0 0 14.12L32 117.87v48.42a15.9 15.9 0 0 0 4.06 10.65C49.16 191.53 78.51 216 128 216a130 130 0 0 0 48-8.76V240a8 8 0 0 0 16 0v-40.49a115.6 115.6 0 0 0 27.94-22.57a15.9 15.9 0 0 0 4.06-10.65v-48.42l27.76-14.81a8 8 0 0 0 0-14.12M128 200c-43.27 0-68.72-21.14-80-33.71V126.4l76.24 40.66a8 8 0 0 0 7.52 0L176 143.47v46.34c-12.6 5.88-28.48 10.19-48 10.19m80-33.75a97.8 97.8 0 0 1-16 14.25v-45.57l16-8.53Zm-20-47.31l-.22-.13l-56-29.87a8 8 0 0 0-7.52 14.12L171 128l-43 22.93L25 96l103-54.93L231 96Z\"/></g></svg>Become a Tutor</a><a class=\"nav-text fs-18 fw-600 custom-tutor me-3 nav-link\" href=\"../public/find-a-tutor.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M192 112a80 80 0 1 1-80-80a80 80 0 0 1 80 80\" opacity=\".2\"/><path d=\"m229.66 218.34l-50.06-50.06a88.21 88.21 0 1 0-11.32 11.31l50.06 50.07a8 8 0 0 0 11.32-11.32M40 112a72 72 0 1 1 72 72a72.08 72.08 0 0 1-72-72\"/></g></svg>Find a Tutor</a></div><div class=\"web-header__auth\"><a class=\"btn-ghost\" href=\"../auth/login.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M200 40v176H40a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16Z\" opacity=\".2\"/><path d=\"m141.66 133.66l-40 40a8 8 0 0 1-11.32-11.32L116.69 136H24a8 8 0 0 1 0-16h92.69L90.34 93.66a8 8 0 0 1 11.32-11.32l40 40a8 8 0 0 1 0 11.32M200 32h-64a8 8 0 0 0 0 16h56v160h-56a8 8 0 0 0 0 16h64a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8\"/></g></svg>Sign in</a><a class=\"btn-ghost\" href=\"../auth/signup.html\"><svg class=\"web-header__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60\" opacity=\".2\"/><path d=\"M256 136a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8m-57.87 58.85a8 8 0 0 1-12.26 10.3C165.75 181.19 138.09 168 108 168s-57.75 13.19-77.87 37.15a8 8 0 0 1-12.25-10.3c14.94-17.78 33.52-30.41 54.17-37.17a68 68 0 1 1 71.9 0c20.65 6.76 39.23 19.39 54.18 37.17M108 152a52 52 0 1 0-52-52a52.06 52.06 0 0 0 52 52\"/></g></svg>Sign Up</a></div></div></div></nav>","dash-sidebar":"<aside class=\"dashboard-sidebar\"><div class=\"sb-top d-md-flex d-none\"><a class=\"sb-top__logo\" href=\"dashboard.html\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"VeritEd\" class=\"side-logo\"></a><button type=\"button\" class=\"sb-bell\" aria-label=\"Notifications, 1 unread\" title=\"Notifications\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 139.81 56 104a72 72 0 0 1 144 0c0 35.82 8.3 64.6 14.9 76a8 8 0 0 1-6.9 12\" opacity=\".2\"/><path d=\"M221.8 175.94c-5.55-9.56-13.8-36.61-13.8-71.94a80 80 0 1 0-160 0c0 35.34-8.26 62.38-13.81 71.94A16 16 0 0 0 48 200h40.81a40 40 0 0 0 78.38 0H208a16 16 0 0 0 13.8-24.06M128 216a24 24 0 0 1-22.62-16h45.24A24 24 0 0 1 128 216m-80-32c7.7-13.24 16-43.92 16-80a64 64 0 1 1 128 0c0 36.05 8.28 66.73 16 80Z\"/></g></svg><span class=\"sb-bell__dot\"></span></button></div><div class=\"side-links mt-md-4 d-flex justify-content-start w-100\"><ul class=\"w-100 small-screen-links\"><li class=\"d-md-block d-none\"><a aria-current=\"page\" class=\"side-link active-link active\" href=\"dashboard.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:squares-four-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M112 56v48a8 8 0 0 1-8 8H56a8 8 0 0 1-8-8V56a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8m88-8h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8m-96 96H56a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8m96 0h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8\" opacity=\".2\"/><path d=\"M200 136h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64h-48v-48h48zM104 40H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64H56V56h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64h-48V56h48zm-96 32H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64H56v-48h48z\"/></g></svg></div></div><div class=\"link-text fw-600\">Dashboard</div></div></a></li><li class=\"d-md-block d-none\"><a class=\"side-link mt-1 \" href=\"calendar.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:calendar-blank-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z\"/></g></svg></div></div><div class=\"link-text fw-600\">Calendar</div></div></a></li><li><a class=\"side-link mt-1 \" href=\"messages.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:chat-circle-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 0 1-144.07 83.11l-37.39 12.47a8 8 0 0 1-10.12-10.12l12.47-37.39A96 96 0 1 1 224 128\" opacity=\".2\"/><path d=\"M128 24a104 104 0 0 0-91.82 152.88l-11.35 34.05a16 16 0 0 0 20.24 20.24l34.05-11.35A104 104 0 1 0 128 24m0 192a87.87 87.87 0 0 1-44.06-11.81a8 8 0 0 0-6.54-.67L40 216l12.47-37.4a8 8 0 0 0-.66-6.54A88 88 0 1 1 128 216\"/></g></svg></div></div><div class=\"link-text fw-600\">Messages</div></div></a></li><li><a class=\"side-link mt-1 \" href=\"my-bookings.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon mt-1\"><iconify-icon icon=\"ph:calendar-check-duotone\" data-shadow=\"1\"><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-38.34-85.66a8 8 0 0 1 0 11.32l-48 48a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L116 164.69l42.34-42.35a8 8 0 0 1 11.32 0\"/></g></svg></iconify-icon></div></div><div class=\"link-text fw-600\">My Bookings</div></div></a></li><li class=\"d-md-block d-none\"><a class=\"side-link mt-1 \" href=\"transactions.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:arrows-left-right\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"m213.66 181.66l-32 32a8 8 0 0 1-11.32-11.32L188.69 184H48a8 8 0 0 1 0-16h140.69l-18.35-18.34a8 8 0 0 1 11.32-11.32l32 32a8 8 0 0 1 0 11.32m-139.32-64a8 8 0 0 0 11.32-11.32L67.31 88H208a8 8 0 0 0 0-16H67.31l18.35-18.34a8 8 0 0 0-11.32-11.32l-32 32a8 8 0 0 0 0 11.32Z\"/></svg></div></div><div class=\"link-text fw-600\">Transactions</div></div></a></li><li class=\"d-md-block d-none\"><a class=\"side-link mt-1 \" href=\"classroom.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position position-relative\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:chalkboard-teacher-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M192 80v96h-88a32 32 0 1 0-32-32h-8V80Z\" opacity=\".2\"/><path d=\"M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h13.39a8 8 0 0 0 7.23-4.57a48 48 0 0 1 86.76 0a8 8 0 0 0 7.23 4.57H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M80 144a24 24 0 1 1 24 24a24 24 0 0 1-24-24m136 56h-56.57a64.4 64.4 0 0 0-28.83-26.16a40 40 0 1 0-53.2 0A64.4 64.4 0 0 0 48.57 200H40V56h176ZM56 96V80a8 8 0 0 1 8-8h128a8 8 0 0 1 8 8v96a8 8 0 0 1-8 8h-16a8 8 0 0 1 0-16h8V88H72v8a8 8 0 0 1-16 0\"/></g></svg></div></div><div class=\"link-text fw-600\">Classroom</div></div></a></li><li class=\"d-md-none d-block\"><a class=\"side-link mt-1 \" href=\"https://www.verited.com/dashboard/setting\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:gear-six-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"m230.1 108.76l-31.85-18.14c-.64-1.16-1.31-2.29-2-3.41l-.12-36A104.6 104.6 0 0 0 162 32l-32 17.89h-4L94 32a104.6 104.6 0 0 0-34.11 19.25l-.16 36c-.7 1.12-1.37 2.26-2 3.41l-31.84 18.1a99.2 99.2 0 0 0 0 38.46l31.85 18.14c.64 1.16 1.31 2.29 2 3.41l.12 36A104.6 104.6 0 0 0 94 224l32-17.87h4L162 224a104.6 104.6 0 0 0 34.08-19.25l.16-36c.7-1.12 1.37-2.26 2-3.41l31.84-18.1a99.2 99.2 0 0 0 .02-38.48M128 168a40 40 0 1 1 40-40a40 40 0 0 1-40 40\" opacity=\".2\"/><path d=\"M128 80a48 48 0 1 0 48 48a48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32a32 32 0 0 1-32 32m109.94-52.79a8 8 0 0 0-3.89-5.4l-29.83-17l-.12-33.62a8 8 0 0 0-2.83-6.08a111.9 111.9 0 0 0-36.72-20.67a8 8 0 0 0-6.46.59L128 41.85L97.88 25a8 8 0 0 0-6.47-.6a111.9 111.9 0 0 0-36.68 20.75a8 8 0 0 0-2.83 6.07l-.15 33.65l-29.83 17a8 8 0 0 0-3.89 5.4a106.5 106.5 0 0 0 0 41.56a8 8 0 0 0 3.89 5.4l29.83 17l.12 33.63a8 8 0 0 0 2.83 6.08a111.9 111.9 0 0 0 36.72 20.67a8 8 0 0 0 6.46-.59L128 214.15L158.12 231a7.9 7.9 0 0 0 3.9 1a8.1 8.1 0 0 0 2.57-.42a112.1 112.1 0 0 0 36.68-20.73a8 8 0 0 0 2.83-6.07l.15-33.65l29.83-17a8 8 0 0 0 3.89-5.4a106.5 106.5 0 0 0-.03-41.52m-15 34.91l-28.57 16.25a8 8 0 0 0-3 3c-.58 1-1.19 2.06-1.81 3.06a7.94 7.94 0 0 0-1.22 4.21l-.15 32.25a95.9 95.9 0 0 1-25.37 14.3L134 199.13a8 8 0 0 0-3.91-1h-3.83a8.1 8.1 0 0 0-4.1 1l-28.84 16.1A96 96 0 0 1 67.88 201l-.11-32.2a8 8 0 0 0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.1 8.1 0 0 0-3-3.06l-28.6-16.29a90.5 90.5 0 0 1 0-28.26l28.52-16.28a8 8 0 0 0 3-3c.58-1 1.19-2.06 1.81-3.06a7.94 7.94 0 0 0 1.22-4.21l.15-32.25a95.9 95.9 0 0 1 25.37-14.3L122 56.87a8 8 0 0 0 4.1 1h3.64a8 8 0 0 0 4.1-1l28.84-16.1A96 96 0 0 1 188.12 55l.11 32.2a8 8 0 0 0 1.22 4.22c.62 1 1.23 2 1.8 3.06a8.1 8.1 0 0 0 3 3.06l28.6 16.29a90.5 90.5 0 0 1 .05 28.29Z\"/></g></svg></div></div><div class=\"link-text fw-600\">Account Settings</div></div></a></li><li class=\"d-md-none d-block\"><a class=\"side-link mt-1 \" href=\"../booking/create.html\"><div class=\"d-md-flex align-items-center gap-2\"><div class=\"small-position\"><div class=\"link-icon\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:calendar-plus-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-48-56a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8\"/></g></svg></div></div><div class=\"link-text fw-600\">Book Session</div></div></a></li></ul></div><button class=\"btn-request mt-3 w-100 visible-range d-md-block d-none vbtn vbtn--primary vbtn--md vbtn--block\" data-go=\"../booking/create.html\" title=\"Book Session\"><svg xmlns=\"http://www.w3.org/2000/svg\" class=\"btn-request__icon\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-48-56a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8\"/></g></svg><span class=\"btn-request__label\">Book Session</span></button></aside>","dash-topbar":"<header class=\"header-container d-flex flex-wrap align-items-center gap-md-2 py-2 py-md-3 justify-content-between justify-content-md-end px-md-5 px-3\"><div class=\"verit-logo d-md-none d-block order-0\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"\" class=\"img-fluid brand-logo--sm\"></div><div class=\"d-flex\"><div class=\"d-flex align-items-center me-2 order-1\"><div class=\"notify-alert mt-1 pe-md-4 pe-\"><ul><li><a class=\"position-relative \"><div class=\"noti pointer\"><span class=\"fs-22 noti-icon\"> <svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:bell-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 139.81 56 104a72 72 0 0 1 144 0c0 35.82 8.3 64.6 14.9 76a8 8 0 0 1-6.9 12\" opacity=\".2\"/><path d=\"M221.8 175.94c-5.55-9.56-13.8-36.61-13.8-71.94a80 80 0 1 0-160 0c0 35.34-8.26 62.38-13.81 71.94A16 16 0 0 0 48 200h40.81a40 40 0 0 0 78.38 0H208a16 16 0 0 0 13.8-24.06M128 216a24 24 0 0 1-22.62-16h45.24A24 24 0 0 1 128 216m-80-32c7.7-13.24 16-43.92 16-80a64 64 0 1 1 128 0c0 36.05 8.28 66.73 16 80Z\"/></g></svg></span></div></a></li></ul></div><div class=\"credential-wraper mt-2 d-md-block d-none\"><div class=\"fs-16 fw-600 text-end\">Charlesi N.</div><div class=\"fs-16 fw-400 text-capitalize\">parent</div></div></div><div class=\"toggle-container d-flex align-items-center order-2\"><div class=\"dropdown\"><a class=\"dropdown-toggle r-a\" id=\"dropdown-basic\" aria-expanded=\"false\" href=\"../parent/menu.html\"><div class=\"login-user position-relative\"><div class=\"mentor-image\"><img src=\"../assets/site/images/dummy.verit.png\" alt=\"dummy.verit\" class=\"w-100\"></div><div class=\"online-show-status\"><img src=\"../assets/site/images/show-status.png\" alt=\"\"></div></div></a></div></div></div></header>","dash-topbar~2":"<header class=\"header-container d-flex flex-wrap align-items-center gap-md-2 py-2 py-md-3 justify-content-between justify-content-md-end px-md-5 px-3\"><div class=\"verit-logo d-md-none d-block order-0\"><img src=\"../assets/site/images/verited-logo.svg\" alt=\"\" class=\"img-fluid brand-logo--sm\"></div><div class=\"d-flex\"><div class=\"d-flex align-items-center me-2 order-1\"><div class=\"notify-alert mt-1 pe-md-4 pe-\"><ul><li><a class=\"position-relative \"><div class=\"noti pointer\"><span class=\"fs-22 noti-icon\"> <svg xmlns=\"http://www.w3.org/2000/svg\" class=\"iconify iconify--ph\" width=\"1em\" height=\"1em\" data-icon=\"ph:bell-duotone\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 139.81 56 104a72 72 0 0 1 144 0c0 35.82 8.3 64.6 14.9 76a8 8 0 0 1-6.9 12\" opacity=\".2\"/><path d=\"M221.8 175.94c-5.55-9.56-13.8-36.61-13.8-71.94a80 80 0 1 0-160 0c0 35.34-8.26 62.38-13.81 71.94A16 16 0 0 0 48 200h40.81a40 40 0 0 0 78.38 0H208a16 16 0 0 0 13.8-24.06M128 216a24 24 0 0 1-22.62-16h45.24A24 24 0 0 1 128 216m-80-32c7.7-13.24 16-43.92 16-80a64 64 0 1 1 128 0c0 36.05 8.28 66.73 16 80Z\"/></g></svg></span></div></a></li></ul></div><div class=\"credential-wraper mt-2 d-md-block d-none\"><div class=\"fs-16 fw-600 text-end\">Maya N.</div><div class=\"fs-16 fw-400 text-capitalize\">Learner</div></div></div><div class=\"toggle-container d-flex align-items-center order-2\"><div class=\"dropdown\"><button class=\"dropdown-toggle r-btn\" id=\"dropdown-basic\" aria-expanded=\"false\" type=\"button\" aria-haspopup=\"menu\" aria-label=\"Account menu\"><div class=\"login-user position-relative\"><div class=\"mentor-image\"><img src=\"../assets/site/images/dummy.verit.png\" alt=\"dummy.verit\" class=\"w-100\"></div><div class=\"online-show-status\"><img src=\"../assets/site/images/show-status.png\" alt=\"\"></div></div></button></div></div></div></header>","help-fab":"<aside class=\"sm-chat\" aria-label=\"Help\"><div class=\"chat-container-help  \"><button class=\"chat-header lh-custom r-btn\" type=\"button\"><div class=\"sm-headersecond pointer\"><span class=\"fs-md-22\"><iconify-icon icon=\"ph:question-fill\"><svg width=\"1em\" height=\"1em\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 168a12 12 0 1 1 12-12a12 12 0 0 1-12 12m8-48.72v.72a8 8 0 0 1-16 0v-8a8 8 0 0 1 8-8c13.23 0 24-9 24-20s-10.77-20-24-20s-24 9-24 20v4a8 8 0 0 1-16 0v-4c0-19.85 17.94-36 40-36s40 16.15 40 36c0 17.38-13.76 31.93-32 35.28\"/></svg></iconify-icon></span><span class=\"fs-md-16 fw-500 \">Help</span></div></button></div></aside>","auth-side":"<div class=\"flex-1 d-lg-block d-none\"><div class=\"side-section deco-rings\"><div class=\"mac-section d-flex align-items-center \"><div class=\"device-stage device-stage--bleed\"><div class=\"device-laptop device-laptop--image\"><img class=\"device-laptop__frame\" src=\"../assets/site/images/device-laptop.webp\" alt=\"\" width=\"1836\" height=\"1091\"><div class=\"device-laptop__screen\"><iframe class=\"device-laptop__view\" src=\"../parent/dashboard-filled.html?mockup=1\" title=\"VeritEd parent dashboard preview\" tabindex=\"-1\" aria-hidden=\"true\" loading=\"lazy\"></iframe></div></div><div class=\"device-pop\" aria-hidden=\"true\" inert></div><div class=\"device-phone device-phone--image\"><div class=\"device-phone__screen\"><iframe class=\"device-phone__view\" src=\"../parent/dashboard-filled.html?mockup=1\" title=\"VeritEd parent dashboard on a phone\" tabindex=\"-1\" aria-hidden=\"true\" loading=\"lazy\"></iframe></div><img class=\"device-phone__frame\" src=\"../assets/site/images/device-phone.svg\" alt=\"\" width=\"436\" height=\"904\"></div></div></div><div class=\"verit-section \"><img src=\"../assets/site/images/verited-logo-white.svg\" alt=\"VeritEd\"><div class=\"fs-md-20 k-12 fw-600 mt-2\">STEM focused tutoring for K-12 and college students</div></div></div></div>"};
var ACTIVE={}
;
/* === Tutor: shell parts ===
   dash-sidebar-tutor / dash-topbar-tutor are derived from the parent parts, so the tutor shell inherits every sidebar, tab bar and rail rule.
   Sidebar: Dashboard · Calendar · Messages · Availability · My Bookings · Session Requests · Opportunities (institutional) · Transactions · Classroom (+ Account Settings in More);
   no Book Session: the CTA is "Set Availability". Top bar: Akeem R. / Tutor with his photo, no menu link (phones: More sheet, tablets: account popover).
   <template data-part="dash-sidebar-tutor" data-active="My Bookings"> marks the current item by its label (default Dashboard). */
(function(){
  var sbH=PARTS['dash-sidebar'],tbH=PARTS['dash-topbar~2'];if(!sbH||!tbH)return;
  var CLOCK='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8"/></g></svg>';
  var TRAY='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M216 48v112h-36.69a8 8 0 0 0-5.65 2.34l-19.32 19.32a8 8 0 0 1-5.65 2.34h-41.38a8 8 0 0 1-5.65-2.34l-19.32-19.32A8 8 0 0 0 76.69 160H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16m0 16v104h-28.69A15.86 15.86 0 0 0 168 156.69L148.69 176h-41.38L88 156.69A15.86 15.86 0 0 0 76.69 152H48V48Zm0 160H48v-40h28.69L96 187.31a15.86 15.86 0 0 0 11.31 4.69h41.38a15.86 15.86 0 0 0 11.31-4.69L179.31 168H208z"/></g></svg>';
  var BRIEF='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M128 152a184 184 0 0 1-96-26.92V208a8 8 0 0 0 8 8h176a8 8 0 0 0 8-8v-82.93A183.9 183.9 0 0 1 128 152" opacity=".2"/><path d="M104 112a8 8 0 0 1 8-8h32a8 8 0 0 1 0 16h-32a8 8 0 0 1-8-8m128-40v128a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V72a16 16 0 0 1 16-16h40v-8a24 24 0 0 1 24-24h48a24 24 0 0 1 24 24v8h40a16 16 0 0 1 16 16M96 56h64v-8a8 8 0 0 0-8-8h-48a8 8 0 0 0-8 8Zm120 57.61V72H40v41.61A184 184 0 0 0 128 136a184 184 0 0 0 88-22.39M216 200v-68.5A200.2 200.2 0 0 1 128 152a200.25 200.25 0 0 1-88-20.49V200Z"/></g></svg>';   /* ph:briefcase-duotone: Opportunities (institutional) */
  var box=document.createElement('div');box.innerHTML=sbH;var sb=box.firstElementChild,ul=sb.querySelector('.small-screen-links'),by={};
  [].slice.call(ul.children).forEach(function(li){var t=li.querySelector('.link-text');if(t)by[t.textContent.trim()]=li;});
  function item(from,label,href,icon,cls){var li=by[from].cloneNode(true),a=li.querySelector('.side-link');
    a.classList.remove('active-link','active');a.removeAttribute('aria-current');if(href)a.setAttribute('href',href);
    li.querySelector('.link-text').textContent=label;if(icon)li.querySelector('.link-icon').innerHTML=icon;li.className=cls;return li;}
  var W='d-md-block d-none';
  ul.innerHTML='';
  [item('Dashboard','Dashboard','dashboard.html',null,W),item('Calendar','Calendar','calendar.html',null,W),item('Messages','Messages','messages.html',null,''),
   item('Calendar','Availability','availability.html',CLOCK,W),item('My Bookings','My Bookings','my-bookings.html',null,''),
   item('Calendar','Session Requests','session-requests.html',TRAY,W),item('Calendar','Opportunities','opportunities.html',BRIEF,W),item('Transactions','Transactions','earnings.html',null,W),
   item('Classroom','Classroom','classroom.html',null,W),item('Account Settings','Account Settings',null,null,'d-md-none d-block')
  ].forEach(function(li){ul.appendChild(li);});
  var cta=sb.querySelector('.btn-request');
  if(cta){cta.setAttribute('data-go','availability.html');cta.title='Set Availability';var cl=cta.querySelector('.btn-request__label');if(cl)cl.textContent='Set Availability';}
  PARTS['dash-sidebar-tutor']=sb.outerHTML;
  PARTS['dash-topbar-tutor']=tbH.replace('>Maya N.<','>Akeem R.<').replace('>Learner<','>Tutor<')
    .replace(/src="[^"]*dummy\.verit\.png" alt="dummy\.verit"/,'src="../assets/site/uploads/file-1779217111032.jpg" alt="Akeem R."');
  PARTS['dash-topbar-tutor-inst']=PARTS['dash-topbar-tutor'].replace('>Akeem R.<','>Michael R.<').replace(/src="[^"]*" alt="Akeem R\."/,'src="'+UI.person('Michael R.')+'" alt="Michael R."'); // institutional tutor pages: sample tutor of Assignment #1047
  /* data-as="Sarah K." on a top bar template: another sample person is signed in; data-as-states="a b" limits it to those ?state= names,
     the photo is the one of that person (UI.person); data-as-photo="none" drops it. The sidebar profile row reads the same name. */
  ACTIVE['dash-topbar-tutor']=ACTIVE['dash-topbar-tutor-inst']=ACTIVE['dash-topbar-ops']=function(el,_,t){
    var as=t.getAttribute('data-as'),st=t.getAttribute('data-as-states');if(!as||(st&&!st.split(/\s+/).some(window.ssState.is)))return;
    var cred=el.querySelector('.credential-wraper'),img=el.querySelector('.mentor-image img');
    if(cred&&cred.children[0])cred.children[0].textContent=as;
    if(img){var src=t.getAttribute('data-as-photo')==='none'?'../assets/site/images/dummy.verit.png':UI.person(as);img.alt=as;if(src)img.setAttribute('src',src);}};
  ACTIVE['dash-sidebar-tutor']=function(el,label){label=label||'Dashboard';
    [].forEach.call(el.querySelectorAll('.side-link'),function(a){var t=a.querySelector('.link-text'),on=!!t&&t.textContent.trim()===label;
      a.classList.toggle('active-link',on);a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');});};
})();
/* === Ops: shell parts ===
   dash-sidebar-ops / dash-topbar-ops: the institutional Program Manager (VeritEd ops) shell, derived from the parent parts like the tutor shell,
   so every sidebar, tab bar and rail rule applies. Sidebar: Dashboard · Programs · Organizations · Opportunities · Tutors · Messages · Alerts · Reports ·
   Audit log · Users & roles; the CTA is "New Program" (program-new.html). Top bar: Dana W. / Program Manager.
   <template data-part="dash-sidebar-ops" data-active="Alerts"> marks the current item by its label (default Dashboard). */
(function(){
  var sbH=PARTS['dash-sidebar'],tbH=PARTS['dash-topbar~2'];if(!sbH||!tbH)return;
  var I={programs:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M232 80v88.89a7.11 7.11 0 0 1-7.11 7.11H200v-64a8 8 0 0 0-8-8h-72L90.13 81.6a8 8 0 0 0-4.8-1.6H64V56a8 8 0 0 1 8-8h45.33a8 8 0 0 1 4.8 1.6L152 72h72a8 8 0 0 1 8 8" opacity=".2"/><path d="M224 64h-69.33l-27.74-20.8a16.12 16.12 0 0 0-9.6-3.2H72a16 16 0 0 0-16 16v16H40a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h152.89A15.13 15.13 0 0 0 208 200.89V184h16.89A15.13 15.13 0 0 0 240 168.89V80a16 16 0 0 0-16-16m-32 136H40V88h45.33l29.87 22.4a8 8 0 0 0 4.8 1.6h72Zm32-32h-16v-56a16 16 0 0 0-16-16h-69.33L94.93 75.2a16.12 16.12 0 0 0-9.6-3.2H72V56h45.33l29.87 22.4A8 8 0 0 0 152 80h72Z"/></g></svg>',orgs:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M136 32v184H40V85.35a8 8 0 0 1 3.56-6.66l80-53.33A8 8 0 0 1 136 32" opacity=".2"/><path d="M240 208h-16V96a16 16 0 0 0-16-16h-64V32a16 16 0 0 0-24.88-13.32L39.12 72A16 16 0 0 0 32 85.34V208H16a8 8 0 0 0 0 16h224a8 8 0 0 0 0-16M208 96v112h-64V96ZM48 85.34L128 32v176H48ZM112 112v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m-32 0v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m0 56v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0m32 0v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0"/></g></svg>',opps:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M240 120a40 40 0 0 1-40 40h-40V80h40a40 40 0 0 1 40 40" opacity=".2"/><path d="M248 120a48.05 48.05 0 0 0-48-48h-39.8c-2.91-.17-53.62-3.74-101.91-44.24A16 16 0 0 0 32 40v160a16 16 0 0 0 26.29 12.25c37.77-31.68 77-40.76 93.71-43.3v31.72a16 16 0 0 0 7.12 13.33l11 7.33A16 16 0 0 0 194.5 212l11.77-44.36A48.07 48.07 0 0 0 248 120M48 199.93V40c42.81 35.91 86.63 45 104 47.24v65.48c-17.35 2.28-61.16 11.35-104 47.21m131 8v.11l-11-7.33V168h21.6ZM200 152h-32V88h32a32 32 0 1 1 0 64"/></g></svg>',tutors:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M192 80v96h-88a32 32 0 1 0-32-32h-8V80Z" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h13.39a8 8 0 0 0 7.23-4.57a48 48 0 0 1 86.76 0a8 8 0 0 0 7.23 4.57H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M80 144a24 24 0 1 1 24 24a24 24 0 0 1-24-24m136 56h-56.57a64.4 64.4 0 0 0-28.83-26.16a40 40 0 1 0-53.2 0A64.4 64.4 0 0 0 48.57 200H40V56h176ZM56 96V80a8 8 0 0 1 8-8h128a8 8 0 0 1 8 8v96a8 8 0 0 1-8 8h-16a8 8 0 0 1 0-16h8V88H72v8a8 8 0 0 1-16 0"/></g></svg>',alerts:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 147.81 56 112a72 72 0 0 1 144 0c0 35.82 8.3 56.6 14.9 68a8 8 0 0 1-6.9 12" opacity=".2"/><path d="M224 71.1a8 8 0 0 1-10.78-3.42a94.13 94.13 0 0 0-33.46-36.91a8 8 0 1 1 8.54-13.54a111.46 111.46 0 0 1 39.12 43.09A8 8 0 0 1 224 71.1M35.71 72a8 8 0 0 0 7.1-4.32a94.13 94.13 0 0 1 33.46-36.91a8 8 0 1 0-8.54-13.54a111.46 111.46 0 0 0-39.12 43.09A8 8 0 0 0 35.71 72m186.1 103.94A16 16 0 0 1 208 200h-40.8a40 40 0 0 1-78.4 0H48a16 16 0 0 1-13.79-24.06C43.22 160.39 48 138.28 48 112a80 80 0 0 1 160 0c0 26.27 4.78 48.38 13.81 63.94M150.62 200h-45.24a24 24 0 0 0 45.24 0M208 184c-10.64-18.27-16-42.49-16-72a64 64 0 0 0-128 0c0 29.52-5.38 53.74-16 72Z"/></g></svg>',reports:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M208 40v168h-56V40Z" opacity=".2"/><path d="M224 200h-8V40a8 8 0 0 0-8-8h-56a8 8 0 0 0-8 8v40H96a8 8 0 0 0-8 8v40H48a8 8 0 0 0-8 8v64h-8a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16M160 48h40v152h-40Zm-56 48h40v104h-40Zm-48 48h32v56H56Z"/></g></svg>',audit:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M216 144a32 32 0 1 1-32-32a32 32 0 0 1 32 32" opacity=".2"/><path d="M32 64a8 8 0 0 1 8-8h176a8 8 0 0 1 0 16H40a8 8 0 0 1-8-8m8 72h72a8 8 0 0 0 0-16H40a8 8 0 0 0 0 16m88 48H40a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16m109.66 13.66a8 8 0 0 1-11.32 0L206 177.36A40 40 0 1 1 217.36 166l20.3 20.3a8 8 0 0 1 0 11.36M184 168a24 24 0 1 0-24-24a24 24 0 0 0 24 24"/></g></svg>',users:'<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60" opacity=".2"/><path d="M144 157.68a68 68 0 1 0-71.9 0c-20.65 6.76-39.23 19.39-54.17 37.17a8 8 0 1 0 12.24 10.3C50.25 181.19 77.91 168 108 168s57.75 13.19 77.87 37.15a8 8 0 0 0 12.26-10.3c-14.95-17.78-33.53-30.41-54.13-37.17M56 100a52 52 0 1 1 52 52a52.06 52.06 0 0 1-52-52m196.25 43.07l-4.66-2.69a23.6 23.6 0 0 0 0-8.76l4.66-2.69a8 8 0 1 0-8-13.86l-4.67 2.7a23.9 23.9 0 0 0-7.58-4.39V108a8 8 0 0 0-16 0v5.38a23.9 23.9 0 0 0-7.58 4.39l-4.67-2.7a8 8 0 1 0-8 13.86l4.66 2.69a23.6 23.6 0 0 0 0 8.76l-4.66 2.69a8 8 0 0 0 8 13.86l4.67-2.7a23.9 23.9 0 0 0 7.58 4.39V164a8 8 0 0 0 16 0v-5.38a23.9 23.9 0 0 0 7.58-4.39l4.67 2.7a7.9 7.9 0 0 0 4 1.07a8 8 0 0 0 4-14.93M224 144a8 8 0 1 1 8-8a8 8 0 0 1-8 8"/></g></svg>'};
  var box=document.createElement('div');box.innerHTML=sbH;var sb=box.firstElementChild,ul=sb.querySelector('.small-screen-links'),by={};
  [].slice.call(ul.children).forEach(function(li){var t=li.querySelector('.link-text');if(t)by[t.textContent.trim()]=li;});
  function item(label,href,icon,cls){var li=by[icon?'Calendar':'Dashboard'].cloneNode(true),a=li.querySelector('.side-link');
    a.classList.remove('active-link','active');a.removeAttribute('aria-current');a.setAttribute('href',href);
    li.querySelector('.link-text').textContent=label;if(icon)li.querySelector('.link-icon').innerHTML=I[icon];li.className=cls;return li;}
  var W='d-md-block d-none';
  if(by.Messages){I.messages=by.Messages.querySelector('.link-icon').innerHTML;}
  ul.innerHTML='';
  [item('Dashboard','dashboard.html',null,W),item('Programs','program.html','programs',''),item('Organizations','organizations.html','orgs',W),
   item('Opportunities','opportunity.html','opps',''),item('Tutors','tutors.html','tutors',W),item('Messages','messages.html','messages',W),item('Alerts','alerts.html','alerts',''),
   item('Reports','reports.html','reports',W),item('Audit log','audit-log.html','audit',W),item('Users & roles','users.html','users',W)
  ].forEach(function(li){if(li.querySelector('.link-text').textContent==='Messages')li.setAttribute('data-sb-more-only','');ul.appendChild(li);}); /* four tabs + More on phones: Messages lives in the More sheet */
  var cta=sb.querySelector('.btn-request');
  if(cta){cta.setAttribute('data-go','program-new.html');cta.title='New Program';var cl=cta.querySelector('.btn-request__label');if(cl)cl.textContent='New Program';}
  sb.setAttribute('data-settings','settings-profile.html');   /* no sidebar item: Account settings sits in the account menu and the More sheet */
  PARTS['dash-sidebar-ops']=sb.outerHTML;
  PARTS['dash-topbar-ops']=tbH.replace('>Maya N.<','>Dana W.<').replace('>Learner<','>Program Manager<').replace(/src="[^"]*dummy\.verit\.png" alt="dummy\.verit"/,'src="../assets/site/images/people/w-blonde.webp" alt="Dana W."');
  ACTIVE['dash-sidebar-ops']=function(el,label){label=label||'Dashboard';
    [].forEach.call(el.querySelectorAll('.side-link'),function(a){var t=a.querySelector('.link-text'),on=!!t&&t.textContent.trim()===label;
      a.classList.toggle('active-link',on);a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');});};
})();
/* === Institution workspace shell (institution/*): the ops sidebar and top bar cut down to what a school district may see.
    Home is program.html. No alerts bell or messages: those pages do not exist here. Account settings: data-settings, taken over from the ops sidebar.
   Sidebar: program switcher (.program-switch, also in the app bar below 1024) · Overview · Students · Reports · Approvals · Team; the CTA is "Import roster".
   The four sections are states of the one page program.html. <template data-part="dash-sidebar-inst" data-active="Overview"
   data-active-states="Students: students enrolled | Reports: reports final"> = another item is current in these ?state= views.
   INST_COUNTS: the counters (.auth-tab__count.side-link__count) by ?state=; 0 = no counter.
   <template data-part="dash-topbar-inst" data-as="James C." data-as-role="School Admin" data-as-states="school-admin"> === */
(function(){
  var sbH=PARTS['dash-sidebar-ops'],tbH=PARTS['dash-topbar-ops'];if(!sbH||!tbH)return;
  function dom(h){var d=document.createElement('div');d.innerHTML=h;return d;}
  function home(root){[].forEach.call(root.querySelectorAll('a[href$="dashboard.html"]'),function(a){a.setAttribute('href','program.html');});}
  function drop(root,sel){[].forEach.call(root.querySelectorAll(sel),function(n){n.remove();});}
  var sb=dom(sbH),ul=sb.querySelector('.small-screen-links'),by={};
  [].slice.call(ul.children).forEach(function(li){var t=li.querySelector('.link-text');if(t)by[t.textContent.trim()]=li;});
  function item(from,label,href,tab){
    var li=by[from].cloneNode(true),a=li.querySelector('.side-link');
    li.className='';li.removeAttribute('data-sb-more-only');
    a.classList.remove('active-link','active');a.removeAttribute('aria-current');a.setAttribute('href',href);
    li.querySelector('.link-text').textContent=label;li.setAttribute('data-sb-tab',tab||'');return li;}
  var items=[item('Dashboard','Overview','program.html'),item('Tutors','Students','program.html?state=students'),item('Reports','Reports','program.html?state=reports'),
    item('Audit log','Approvals','program.html?state=approvals'),item('Users & roles','Team','team.html','wide')]; /* four tabs + More on phones: Team lives in the More sheet */
  ul.innerHTML='';items.forEach(function(li){ul.appendChild(li);});
  var cta=sb.querySelector('.btn-request');
  if(cta){cta.setAttribute('data-go','roster-upload.html');cta.title='Import roster';var cl=cta.querySelector('.btn-request__label');if(cl)cl.textContent='Import roster';if(window.ssState.is('closed'))cta.remove();} /* a closed program takes no roster */
  drop(sb,'.sb-bell');home(sb);
  /* Program switcher: the institution's programs in the shared Select; a School Admin has one program */
  var SWITCH='<div class="program-switch"><span class="program-switch__icon" aria-hidden="true">'+by.Programs.querySelector('.link-icon').innerHTML+'</span><span class="program-switch__label" aria-hidden="true">Program</span>'
    +'<select class="profile-input" aria-label="Program"><option selected>Grade 8 Math Intervention</option>'
    +(window.ssState.is('school-admin')?'':'<option>After-school Reading Lab</option>')+'</select></div>';
  sb.querySelector('.sb-top').insertAdjacentHTML('afterend',SWITCH);
  PARTS['dash-sidebar-inst']=sb.innerHTML;
  var tb=dom(tbH),img=tb.querySelector('.mentor-image img');
  drop(tb,'.notify-alert');home(tb);
  function who(root,name,role){
    var c=root.querySelector('.credential-wraper'),i=root.querySelector('.mentor-image img'),src=window.UI&&UI.person?UI.person(name):'';
    if(c&&c.children[0])c.children[0].textContent=name;
    if(c&&c.children[1]&&role)c.children[1].textContent=role;
    if(i){i.alt=name;if(src)i.setAttribute('src',src);}}
  who(tb,'Maria G.','District Admin');
  tb.querySelector('.verit-logo').insertAdjacentHTML('afterend',SWITCH);
  PARTS['dash-topbar-inst']=tb.innerHTML;
  function has(){return [].some.call(arguments,window.ssState.is);}
  var INST_COUNTS={Students:function(){return has('empty')?0:has('school-admin')?22:has('enrolled')?41:40;},
    Approvals:function(){return has('approvals-none','school-admin','closed','empty')?0:3;}};
  ACTIVE['dash-sidebar-inst']=function(el,label,t){
    (t.getAttribute('data-active-states')||'').split('|').forEach(function(r){var i=r.indexOf(':');if(i>0&&has.apply(null,r.slice(i+1).trim().split(/\s+/)))label=r.slice(0,i).trim();});
    [].forEach.call(el.querySelectorAll('.side-link'),function(a){var k=a.querySelector('.link-text').textContent.trim(),n=INST_COUNTS[k]?INST_COUNTS[k]():0;
      if(k==='Approvals')a.querySelector('.link-icon').innerHTML='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS.approval+'</svg>';
      if(n)a.insertAdjacentHTML('beforeend','<span class="auth-tab__count side-link__count">'+n+'</span>');});
    ACTIVE['dash-sidebar-ops'](el,label||'Overview');};
  ACTIVE['dash-topbar-inst']=function(el,_,t){
    var as=t.getAttribute('data-as'),st=t.getAttribute('data-as-states');
    if(!as||(st&&!st.split(/\s+/).some(window.ssState.is)))return;
    who(el,as,t.getAttribute('data-as-role'));};
  /* The School Admin view (?state=school-admin) stays on while moving between the institution pages. */
  if(window.ssState.is('school-admin'))document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href],[data-go]');if(!a)return;
    var k=a.hasAttribute('data-go')?'data-go':'href',v=a.getAttribute(k);
    if(!/^([\w-]+\.html)?(\?|$)/.test(v)||!v||/school-admin/.test(v))return;
    a.setAttribute(k,/[?&]state=/.test(v)?v.replace(/([?&]state=[^&#]*)/,'$1,school-admin'):v+(v.indexOf('?')>-1?'&':'?')+'state=school-admin');
  },true);
})();
/* === Parent / learner sidebar: ONE part for every app page ===
   <template data-part="dash-sidebar" data-active="My Bookings"> marks the current item by its label (no attribute = Dashboard, "none" = no item).
   data-home="../parent/" (pages outside the role folder, e.g. booking/): sidebar links are written for a page in the role folder;
   they are resolved from there and rewritten relative to this page (../parent/dashboard.html, ../booking/create.html -> create.html). */
function relHref(v,home){
  if(!v||/^(#|[a-z]+:|\/)/i.test(v))return v;
  var to=new URL(v,new URL(home,location.href)),here=location.pathname.split('/').slice(0,-1),there=to.pathname.split('/'),file=there.pop(),i=0;
  while(i<here.length&&i<there.length&&here[i]===there[i])i++;
  return new Array(here.length-i+1).join('../')+there.slice(i).concat(file).join('/')+to.search+to.hash;
}
ACTIVE['dash-sidebar']=function(el,label,t){
  var home=t.getAttribute('data-home');
  if(home)[].forEach.call(el.querySelectorAll('a[href]'),function(a){a.setAttribute('href',relHref(a.getAttribute('href'),home));});
  if(!t.hasAttribute('data-active'))return;
  [].forEach.call(el.querySelectorAll('.side-link'),function(a){var x=a.querySelector('.link-text'),on=!!x&&x.textContent.trim()===label;
    if(on){a.classList.add('active-link','active');a.setAttribute('aria-current','page');}
    else if(a.classList.contains('active')||a.classList.contains('active-link')||a.hasAttribute('aria-current')){a.classList.remove('active-link','active');a.removeAttribute('aria-current');}});
};
/* === Page header: ONE part for every inner app page (never the dashboard) ===
   <template data-part="page-head" data-title="Security" data-crumbs="Account Settings=settings-profile.html"></template>
   First child of <main>. Its own component (not a .block, no icon): h1.page-head__title (the page's only H1) on top, then the
   breadcrumbs (crumbsNav(), the .crumbs component). Crumbs: Home (dashboard.html) / each "Label=href" of data-crumbs ("|"-separated): the
   parents only, never the current page (the title above names it). hrefs are written for a page in the role folder, like the sidebar; data-home
   (pages outside it, e.g. data-home="../parent/" on booking/) resolves them via relHref().
   data-logo="…/orgs/abc-unified.svg": the logo of an organization, left of the title (.page-head__logo, an .org-logo--lg).
   data-avatar="…/people/g-headphones.webp": the photo of a person, in the same place (.avatar--lg). Every page about one person has it.
   data-sub="District · Los Angeles County, CA": one line about the entity, on the title's line (.page-head__sub; wraps under it when narrow).
   A state that shows one entity is its own page: give it its own template (data-title = the entity, data-crumbs = its list) with
   data-state-show="…" hidden, and data-state-hide="…" on the list's template; these attributes move to the header.
   A .pill child of the template is the entity's status: it follows the title on its line.
   Other element children of the template move to the right-hand actions slot (.page-head__actions). One or two filters of a one-card page
   without tabs or a counter go there too, before the button: <div class="list-filter"><select>…</div> (data-state-hide on it where the list
   is empty or loading); no .block__header--tools row for them alone. A child <template data-part="…">
   puts that part's markup there (calendar.html: gcal-sync). data-tools="part part" does the same for search / filter parts and
   runs their setup with the page-head template's own attributes (messages: chat-search; my-bookings: booking-search date-range). */
PARTS['page-head']='<header class="page-head"><div class="page-head__main"><h1 class="page-head__title"></h1></div></header>';
/* === Breadcrumbs: crumbsNav(trail[, home]) -> <nav class="crumbs"> (own component, see components.css "Breadcrumbs").
   trail = [[label, href], …]: the parents of the page, every one a link; the current page is its title, not a crumb. hrefs are resolved via
   relHref(href, home) when home is given. Adds the "…" fold item (phones) after the first crumb when the trail has 3+ items. */
function crumbsNav(trail,home){
  var nav=document.createElement('nav'),ol=document.createElement('ol'),
      SEP='<span class="crumbs__sep" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5"/></svg></span>';
  nav.className='crumbs';nav.setAttribute('aria-label','Breadcrumb');ol.className='crumbs__list';nav.appendChild(ol);
  function add(li){if(ol.children.length)li.insertAdjacentHTML('afterbegin',SEP);ol.appendChild(li);}
  trail.forEach(function(c,n){
    var li=document.createElement('li'),x=document.createElement('a');
    li.className='crumbs__item';x.className='crumbs__link';x.textContent=c[0];x.title=c[0];
    x.setAttribute('href',home?relHref(c[1],home):c[1]);li.appendChild(x);add(li);
    if(n===0&&trail.length>2){var m=document.createElement('li');m.className='crumbs__item crumbs__item--more';m.setAttribute('aria-hidden','true');
      m.appendChild(document.createTextNode('…'));add(m);}
  });
  return nav;
}
window.crumbsNav=crumbsNav;   /* reusable anywhere (public page heads below) */
/* Breadcrumbs as a part, for any page: <template data-part="crumbs" data-trail="Home=dashboard.html|Account Settings=settings-profile.html" [data-home]>
   "|"-separated "Label=href", the parents of the page only. */
PARTS['crumbs']='<nav class="crumbs" aria-label="Breadcrumb"></nav>';
ACTIVE['crumbs']=function(el,_,t){
  var trail=(t.getAttribute('data-trail')||'').split('|').filter(function(c){return c.trim();}).map(function(c){
    var i=c.indexOf('=');return i<0?[c.trim(),'']:[c.slice(0,i).trim(),c.slice(i+1).trim()];});
  el.appendChild(crumbsNav(trail,t.getAttribute('data-home')).firstChild);
};
/* data-tools="booking-search date-range": the named search / filter parts in one row (page head, or a card toolbar) */
function toolsEl(t){
  var tools=(t.getAttribute('data-tools')||'').split(/\s+/).filter(function(n){return PARTS[n];});if(!tools.length)return null;
  var w=document.createElement('div');w.className='page-head__actions page-head__tools';tools.forEach(function(n){
    var x=document.createElement('div');x.innerHTML=PARTS[n];x=x.firstElementChild;if(ACTIVE[n])ACTIVE[n](x,'',t);w.appendChild(x);});
  return w;
}
ACTIVE['page-head']=function(el,_,t){
  if(t.hasAttribute('data-join'))el.classList.add('page-head--join');
  var logo=t.getAttribute('data-logo');
  if(logo){var lg=document.createElement('span');lg.className='org-logo org-logo--lg page-head__logo';lg.setAttribute('aria-hidden','true');lg.innerHTML='<img src="'+logo+'" alt="">';el.insertBefore(lg,el.firstChild);}
  var photo=t.getAttribute('data-avatar');
  if(photo){var av=document.createElement('span');av.className='avatar avatar--lg page-head__logo';av.setAttribute('aria-hidden','true');av.innerHTML='<img src="'+photo+'" alt="">';el.insertBefore(av,el.firstChild);}
  var home=t.getAttribute('data-home'),title=t.getAttribute('data-title')||'',h=el.querySelector('.page-head__title');
  var trail=[['Home',/\/institution\//.test(location.pathname)?'program.html':'dashboard.html']].concat((t.getAttribute('data-crumbs')||'').split('|').filter(function(c){return c.trim();}).map(function(c){
    var i=c.indexOf('=');return i<0?[c.trim(),'']:[c.slice(0,i).trim(),c.slice(i+1).trim()];}));
  var nav=crumbsNav(trail,home);nav.classList.add('page-head__crumbs');h.parentNode.appendChild(nav);
  h.textContent=title;
  var sub=t.getAttribute('data-sub');
  var acts=[].slice.call(t.content.children),pills=acts.filter(function(k){return k.classList.contains('pill');});
  acts=acts.filter(function(k){return pills.indexOf(k)<0;});
  if(sub||pills.length){var hd=document.createElement('div');hd.className='page-head__heading';h.parentNode.insertBefore(hd,h);hd.appendChild(h);
    pills.forEach(function(k){hd.appendChild(document.importNode(k,true));});
    if(sub){var sp=document.createElement('p');sp.className='page-head__sub';sp.textContent=sub;hd.appendChild(sp);}}
  ['data-state-show','data-state-hide','hidden'].forEach(function(a){if(t.hasAttribute(a))el.setAttribute(a,t.getAttribute(a));});
  if(acts.length){var a=document.createElement('div');a.className='page-head__actions';acts.forEach(function(k){
    var p=k.tagName==='TEMPLATE'&&PARTS[k.getAttribute('data-part')];
    if(p){var b=document.createElement('div');b.innerHTML=p;while(b.firstChild)a.appendChild(b.firstChild);}
    else a.appendChild(document.importNode(k,true));});el.appendChild(a);}
  var w=toolsEl(t);if(w)el.appendChild(w);
};
/* === Help launcher: <template data-part="help-fab"> (app pages); data-variant="home" = public-site launcher (aside.sm-chat-home) === */
ACTIVE['help-fab']=function(el,_,t){if(t.getAttribute('data-variant')==='home')el.className='sm-chat-home';};
/* === Auth side panel: <template data-part="auth-side"> (laptop mockup with the live parent dashboard + white logo + tagline beside every login / signup / OTP card).
   The panel keeps the auth teal field and carries the home stat band rings (.deco-rings). Composition (.device-stage): laptop with the live
   parent dashboard, phone with its mobile layout, and the real Upcoming Appointments card (PARTS['appt-card']) popping out of the screen (.device-pop). === */
/* === Upcoming Appointments card: <template data-part="appt-card"> (parent dashboard, with its ?state= variants) and the auth-side pop card === */
PARTS['appt-card']="<div class=\"appointment-bar appointment-bar--hug appointment-margin\"><div class=\"d-flex align-items-center  gap-2\"><div class=\"callender-image \"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-68-76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-88 40a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g></svg></div><div class=\"appoint-text fw-700\">Upcoming Appointments</div></div><div class=\"d-flex mt-4 align-items-center justify-content-between gap-2\"><div class=\"calendar-nav-wrapper\"><button class=\"calendar-nav-btn\" title=\"Previous month\"><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z\"/></svg></button></div><h2 class=\"calendar-text pe-3 fw-700 r-h title-2xl\">December, 2026</h2><div class=\"calendar-nav-wrapper\"><button class=\"calendar-nav-btn\" title=\"Next month\"><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"m181.66 133.66l-80 80a8 8 0 0 1-11.32-11.32L164.69 128L90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32\"/></svg></button></div></div><div class=\"class-section mt-5 position-relative\"><ul class=\"list\" data-state-hide=\"appt-one appt-next-today appt-live appt-empty\"><li class=\"appt appt--next\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Tue</span><span class=\"date-chip__day\">1</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Algebra II</span><span class=\"pill pill--sm pill--on-dark\">Confirmed</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--xs\" src=\"../assets/site/uploads/file-1779217111032.jpg\" alt=\"\">Akeem R.</div><div class=\"appt__time\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></g></svg>4:00 PM · 60 min</div></div><div class=\"appt__footer\"><span class=\"pill pill--sm pill--on-dark\">Next · today</span><a class=\"list-action list-action--primary vbtn vbtn--on-dark vbtn--sm\" href=\"classroom.html\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M200 72v112a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V72a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M251.77 73a8 8 0 0 0-8.21.39L208 97.05V72a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-25l35.56 23.71A8 8 0 0 0 248 184a8 8 0 0 0 8-8V80a8 8 0 0 0-4.23-7M192 184H32V72h160zm48-22.95l-32-21.33v-23.44L240 95Z\"/></g></svg>Join</a></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Wed</span><span class=\"date-chip__day\">2</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Essay Writing</span><span class=\"pill pill--sm pill--success\">Confirmed</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--sm\" src=\"../assets/site/images/asian.webp\" alt=\"\">Grace L.</div><div class=\"appt__time\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></g></svg>5:30 PM · 45 min</div></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Thu</span><span class=\"date-chip__day\">3</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Chemistry</span><span class=\"pill pill--sm pill--warning\">Pending</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--sm\" src=\"../assets/site/images/white.webp\" alt=\"\">Daniel K.</div><div class=\"appt__time\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></g></svg>4:30 PM · 60 min</div></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Fri</span><span class=\"date-chip__day\">4</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">SAT Prep</span><span class=\"pill pill--sm pill--warning\">Pending</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--sm\" src=\"../assets/site/images/black.webp\" alt=\"\">Amara O.</div><div class=\"appt__time\"><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></g></svg>6:00 PM · 90 min</div></div></li></ul><ul class=\"list\" data-state-show=\"appt-one\" hidden><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Fri</span><span class=\"date-chip__day\">4</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Basic Math</span><span class=\"pill pill--sm pill--success\">Confirmed</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--sm\" src=\"../assets/site/uploads/file-1779217111032.jpg\" alt=\"\">Akeem R.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>4:00 PM · 60 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div><div class=\"appt__footer\"><a class=\"list-action vbtn vbtn--secondary vbtn--sm\" href=\"my-bookings.html?state=detail\">View Details</a></div></li></ul><ul class=\"list\" data-state-show=\"appt-next-today\" hidden><li class=\"appt appt--next\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Tue</span><span class=\"date-chip__day\">1</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Basic Math</span><span class=\"pill pill--sm pill--on-dark\">Confirmed</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--xs\" src=\"../assets/site/uploads/file-1779217111032.jpg\" alt=\"\">Akeem R.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>4:00 PM · 60 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div><div class=\"appt__footer\"><span class=\"pill pill--sm pill--on-dark\">Next · today · in 2 h</span><a class=\"list-action list-action--primary vbtn vbtn--on-dark vbtn--sm\" href=\"classroom.html?state=before\" aria-disabled=\"true\" tabindex=\"-1\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M251.77 73a8 8 0 0 0-8.21.39L208 97.05V72a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-25l35.56 23.71A8 8 0 0 0 256 176V80a8 8 0 0 0-4.23-7M192 184H32V72h160Zm48-22.95l-32-21.33v-23.44L240 95Z\"/></svg>Join</a></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Thu</span><span class=\"date-chip__day\">3</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Basic Math</span><span class=\"pill pill--sm pill--success\">Confirmed</span></div><div class=\"appt__tutor\">"+UI.avatar("Victor C.","avatar--sm")+"Victor C.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>5:30 PM · 60 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Mon</span><span class=\"date-chip__day\">7</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Georgian</span><span class=\"pill pill--sm pill--success\">Confirmed</span></div><div class=\"appt__tutor\">"+UI.avatar("Chi C.","avatar--sm")+"Chi C.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>6:00 PM · 45 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div></li></ul><ul class=\"list\" data-state-show=\"appt-live\" hidden><li class=\"appt appt--next\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Tue</span><span class=\"date-chip__day\">1</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Basic Math</span><span class=\"pill pill--sm pill--on-dark\">Live now</span></div><div class=\"appt__tutor\"><img class=\"avatar avatar--xs\" src=\"../assets/site/uploads/file-1779217111032.jpg\" alt=\"\">Akeem R.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>4:00 PM · 60 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div><div class=\"appt__footer\"><span class=\"pill pill--sm pill--on-dark\">Started 5 min ago</span><a class=\"list-action list-action--primary vbtn vbtn--on-dark vbtn--sm\" href=\"classroom.html?state=live\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M251.77 73a8 8 0 0 0-8.21.39L208 97.05V72a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-25l35.56 23.71A8 8 0 0 0 256 176V80a8 8 0 0 0-4.23-7M192 184H32V72h160Zm48-22.95l-32-21.33v-23.44L240 95Z\"/></svg>Join</a></div></li><li class=\"appt\"><div class=\"date-chip\"><span class=\"date-chip__dow\">Thu</span><span class=\"date-chip__day\">3</span></div><div class=\"appt__body\"><div class=\"appt__head\"><span class=\"appt__subject\">Basic Math</span><span class=\"pill pill--sm pill--success\">Confirmed</span></div><div class=\"appt__tutor\">"+UI.avatar("Victor C.","avatar--sm")+"Victor C.</div><div class=\"appt__time\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8\"/></svg>5:30 PM · 60 min</div><div class=\"bx-appt__child\"><svg viewBox=\"0 0 256 256\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56\"/></svg>For <b>Jay</b></div></div></li></ul></div></div>";
ACTIVE['auth-side']=function(el){var pop=el.querySelector('.device-pop');if(pop)pop.innerHTML=PARTS['appt-card'];};
/* Block icons: one map, keyed by block (Phosphor Duotone). To swap the icon pack, change only the svg strings in BLOCK_ICONS (and the viewBox in blockIcons). */
var BLOCK_ICONS={   /* Phosphor Duotone, viewBox 0 0 256 256 */
  activity:'<g fill="currentColor"><path d="M208 40v168h-56V40Z" opacity=".2"/><path d="M224 200h-8V40a8 8 0 0 0-8-8h-56a8 8 0 0 0-8 8v40H96a8 8 0 0 0-8 8v40H48a8 8 0 0 0-8 8v64h-8a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16M160 48h40v152h-40Zm-56 48h40v104h-40Zm-48 48h32v56H56Z"/></g>',
  tutors:'<g fill="currentColor"><path d="M136 108a52 52 0 1 1-52-52a52 52 0 0 1 52 52" opacity=".2"/><path d="M117.25 157.92a60 60 0 1 0-66.5 0a95.83 95.83 0 0 0-47.22 37.71a8 8 0 1 0 13.4 8.74a80 80 0 0 1 134.14 0a8 8 0 0 0 13.4-8.74a95.83 95.83 0 0 0-47.22-37.71M40 108a44 44 0 1 1 44 44a44.05 44.05 0 0 1-44-44m210.14 98.7a8 8 0 0 1-11.07-2.33A79.83 79.83 0 0 0 172 168a8 8 0 0 1 0-16a44 44 0 1 0-16.34-84.87a8 8 0 1 1-5.94-14.85a60 60 0 0 1 55.53 105.64a95.83 95.83 0 0 1 47.22 37.71a8 8 0 0 1-2.33 11.07"/></g>',
  rewards:'<g fill="currentColor"><path d="M216 113.07v53.22a8 8 0 0 1-2 5.31c-11.3 12.59-38.9 36.4-86 36.4s-74.68-23.81-86-36.4a8 8 0 0 1-2-5.31v-53.22L128 160Z" opacity=".2"/><path d="m251.76 88.94l-120-64a8 8 0 0 0-7.52 0l-120 64a8 8 0 0 0 0 14.12L32 117.87v48.42a15.9 15.9 0 0 0 4.06 10.65C49.16 191.53 78.51 216 128 216a130 130 0 0 0 48-8.76V240a8 8 0 0 0 16 0v-40.49a115.6 115.6 0 0 0 27.94-22.57a15.9 15.9 0 0 0 4.06-10.65v-48.42l27.76-14.81a8 8 0 0 0 0-14.12M128 200c-43.27 0-68.72-21.14-80-33.71V126.4l76.24 40.66a8 8 0 0 0 7.52 0L176 143.47v46.34c-12.6 5.88-28.48 10.19-48 10.19m80-33.75a97.8 97.8 0 0 1-16 14.25v-45.57l16-8.53Zm-20-47.31l-.22-.13l-56-29.87a8 8 0 0 0-7.52 14.12L171 128l-43 22.93L25 96l103-54.93L231 96Z"/></g>',
  appointments:'<g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-68-76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-88 40a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></g>',
  calendar:'<g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z"/></g>',
  messages:'<g fill="currentColor"><path d="M224 128a96 96 0 0 1-144.07 83.11l-37.39 12.47a8 8 0 0 1-10.12-10.12l12.47-37.39A96 96 0 1 1 224 128" opacity=".2"/><path d="M128 24a104 104 0 0 0-91.82 152.88l-11.35 34.05a16 16 0 0 0 20.24 20.24l34.05-11.35A104 104 0 1 0 128 24m0 192a87.87 87.87 0 0 1-44.06-11.81a8 8 0 0 0-6.54-.67L40 216l12.47-37.4a8 8 0 0 0-.66-6.54A88 88 0 1 1 128 216"/></g>',
  bookings:'<g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-38.34-85.66a8 8 0 0 1 0 11.32l-48 48a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L116 164.69l42.34-42.35a8 8 0 0 1 11.32 0"/></g>',
  transactions:'<g fill="currentColor"><path d="M224 80v112a8 8 0 0 1-8 8H56a16 16 0 0 1-16-16V56a16 16 0 0 0 16 16h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M216 64H56a8 8 0 0 1 0-16h136a8 8 0 0 0 0-16H56a24 24 0 0 0-24 24v128a24 24 0 0 0 24 24h160a16 16 0 0 0 16-16V80a16 16 0 0 0-16-16m0 128H56a8 8 0 0 1-8-8V78.63A23.8 23.8 0 0 0 56 80h160Zm-48-60a12 12 0 1 1 12 12a12 12 0 0 1-12-12"/></g>',
  classroom:'<g fill="currentColor"><path d="M192 80v96h-88a32 32 0 1 0-32-32h-8V80Z" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h13.39a8 8 0 0 0 7.23-4.57a48 48 0 0 1 86.76 0a8 8 0 0 0 7.23 4.57H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M80 144a24 24 0 1 1 24 24a24 24 0 0 1-24-24m136 56h-56.57a64.4 64.4 0 0 0-28.83-26.16a40 40 0 1 0-53.2 0A64.4 64.4 0 0 0 48.57 200H40V56h176ZM56 96V80a8 8 0 0 1 8-8h128a8 8 0 0 1 8 8v96a8 8 0 0 1-8 8h-16a8 8 0 0 1 0-16h8V88H72v8a8 8 0 0 1-16 0"/></g>',
  profile:'<g fill="currentColor"><path d="M192 96a64 64 0 1 1-64-64a64 64 0 0 1 64 64" opacity=".2"/><path d="M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56"/></g>',   /* ph:user-duotone */
  children:'<g fill="currentColor"><path d="M168 144a40 40 0 1 1-40-40a40 40 0 0 1 40 40M64 56a32 32 0 1 0 32 32a32 32 0 0 0-32-32m128 0a32 32 0 1 0 32 32a32 32 0 0 0-32-32" opacity=".2"/><path d="M244.8 150.4a8 8 0 0 1-11.2-1.6A51.6 51.6 0 0 0 192 128a8 8 0 0 1 0-16a24 24 0 1 0-23.24-30a8 8 0 1 1-15.5-4A40 40 0 1 1 219 117.51a67.94 67.94 0 0 1 27.43 21.68a8 8 0 0 1-1.63 11.21M190.92 212a8 8 0 1 1-13.85 8a57 57 0 0 0-98.15 0a8 8 0 1 1-13.84-8a72.06 72.06 0 0 1 33.74-29.92a48 48 0 1 1 58.36 0A72.06 72.06 0 0 1 190.92 212M128 176a32 32 0 1 0-32-32a32 32 0 0 0 32 32m-56-56a8 8 0 0 0-8-8a24 24 0 1 1 23.24-30a8 8 0 1 0 15.5-4A40 40 0 1 0 37 117.51a67.94 67.94 0 0 0-27.4 21.68a8 8 0 1 0 12.8 9.61A51.6 51.6 0 0 1 64 128a8 8 0 0 0 8-8"/></g>',   /* ph:users-three-duotone */
  security:'<g fill="currentColor"><path d="M216 56v56c0 96-88 120-88 120s-88-24-88-120V56a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 40H48a16 16 0 0 0-16 16v56c0 52.72 25.52 84.67 46.93 102.19c23.06 18.86 46 25.26 47 25.53a8 8 0 0 0 4.2 0c1-.27 23.91-6.67 47-25.53C198.48 196.67 224 164.72 224 112V56a16 16 0 0 0-16-16m0 72c0 37.07-13.66 67.16-40.6 89.42a129.3 129.3 0 0 1-39.4 22.2a128.3 128.3 0 0 1-38.92-21.81C61.82 179.51 48 149.3 48 112V56h160ZM82.34 141.66a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 11.32l-56 56a8 8 0 0 1-11.32 0Z"/></g>',   /* ph:shield-check-duotone */
  email:'<g fill="currentColor"><path d="m224 56l-96 88l-96-88Z" opacity=".2"/><path d="M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8m-20.57 16L128 133.15L52.57 64ZM216 192H40V74.19l82.59 75.71a8 8 0 0 0 10.82 0L216 74.19z"/></g>',   /* ph:envelope-simple-duotone */
  password:'<g fill="currentColor"><path d="M208 88H48a8 8 0 0 0-8 8v112a8 8 0 0 0 8 8h160a8 8 0 0 0 8-8V96a8 8 0 0 0-8-8m-80 72a20 20 0 1 1 20-20a20 20 0 0 1-20 20" opacity=".2"/><path d="M208 80h-32V56a48 48 0 0 0-96 0v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16M96 56a32 32 0 0 1 64 0v24H96Zm112 152H48V96h160zm-80-96a28 28 0 0 0-8 54.83V184a8 8 0 0 0 16 0v-17.17a28 28 0 0 0-8-54.83m0 40a12 12 0 1 1 12-12a12 12 0 0 1-12 12"/></g>',   /* ph:lock-key-duotone */
  delete:'<g fill="currentColor"><path d="M200 56v152a8 8 0 0 1-8 8H64a8 8 0 0 1-8-8V56Z" opacity=".2"/><path d="M216 48h-40v-8a24 24 0 0 0-24-24h-48a24 24 0 0 0-24 24v8H40a8 8 0 0 0 0 16h8v144a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16V64h8a8 8 0 0 0 0-16M96 40a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v8H96Zm96 168H64V64h128Zm-80-104v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0m48 0v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0"/></g>',   /* ph:trash-duotone */
  notifications:'<g fill="currentColor"><path d="M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 139.81 56 104a72 72 0 0 1 144 0c0 35.82 8.3 64.6 14.9 76a8 8 0 0 1-6.9 12" opacity=".2"/><path d="M221.8 175.94c-5.55-9.56-13.8-36.61-13.8-71.94a80 80 0 1 0-160 0c0 35.34-8.26 62.38-13.81 71.94A16 16 0 0 0 48 200h40.81a40 40 0 0 0 78.38 0H208a16 16 0 0 0 13.8-24.06M128 216a24 24 0 0 1-22.62-16h45.24A24 24 0 0 1 128 216m-80-32c7.7-13.24 16-43.92 16-80a64 64 0 1 1 128 0c0 36.05 8.28 66.73 16 80Z"/></g>',   /* ph:bell-duotone */
  referrals:'<g fill="currentColor"><path d="M208 128v72a8 8 0 0 1-8 8H56a8 8 0 0 1-8-8v-72Z" opacity=".2"/><path d="M216 72h-35.08c.39-.33.79-.65 1.17-1A29.53 29.53 0 0 0 192 49.57A32.62 32.62 0 0 0 158.44 16A29.53 29.53 0 0 0 137 25.91a55 55 0 0 0-9 14.48a55 55 0 0 0-9-14.48A29.53 29.53 0 0 0 97.56 16A32.62 32.62 0 0 0 64 49.57A29.53 29.53 0 0 0 73.91 71c.38.33.78.65 1.17 1H40a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16v64a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16v-64a16 16 0 0 0 16-16V88a16 16 0 0 0-16-16m-67-35.49a13.7 13.7 0 0 1 10-4.5h.49A16.62 16.62 0 0 1 176 49.08a13.7 13.7 0 0 1-4.5 10c-9.49 8.4-25.24 11.36-35 12.4c1.2-10.59 4.5-25.98 12.5-34.97m-64.09.36A16.63 16.63 0 0 1 96.59 32h.49a13.7 13.7 0 0 1 10 4.5c8.39 9.48 11.35 25.2 12.39 34.92c-9.72-1-25.44-4-34.92-12.39a13.7 13.7 0 0 1-4.5-10a16.6 16.6 0 0 1 4.82-12.16ZM40 88h80v32H40Zm16 48h64v64H56Zm144 64h-64v-64h64Zm16-80h-80V88h80z"/></g>',   /* ph:gift-duotone */
  invite:'<g fill="currentColor"><path d="M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60" opacity=".2"/><path d="M256 136a8 8 0 0 1-8 8h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1 0-16h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 8 8m-57.87 58.85a8 8 0 0 1-12.26 10.3C165.75 181.19 138.09 168 108 168s-57.75 13.19-77.87 37.15a8 8 0 0 1-12.25-10.3c14.94-17.78 33.52-30.41 54.17-37.17a68 68 0 1 1 71.9 0c20.65 6.76 39.23 19.39 54.18 37.17M108 152a52 52 0 1 0-52-52a52.06 52.06 0 0 0 52 52"/></g>',   /* ph:user-plus-duotone */
  support:'<g fill="currentColor"><path d="m195.88 195.88l-39.6-39.6a40 40 0 0 0 0-56.56l39.6-39.6a96 96 0 0 1 0 135.76M60.12 60.12a96 96 0 0 0 0 135.76l39.6-39.6a40 40 0 0 1 0-56.56Z" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m39.1 131.79a47.84 47.84 0 0 0 0-55.58l28.5-28.49a87.83 87.83 0 0 1 0 112.56ZM96 128a32 32 0 1 1 32 32a32 32 0 0 1-32-32m88.28-67.6l-28.49 28.5a47.84 47.84 0 0 0-55.58 0L71.72 60.4a87.83 87.83 0 0 1 112.56 0M60.4 71.72l28.5 28.49a47.84 47.84 0 0 0 0 55.58l-28.5 28.49a87.83 87.83 0 0 1 0-112.56M71.72 195.6l28.49-28.5a47.84 47.84 0 0 0 55.58 0l28.49 28.5a87.83 87.83 0 0 1-112.56 0"/></g>',   /* ph:lifebuoy-duotone */
  tickets:'<g fill="currentColor"><path d="M200 128a32 32 0 0 0 32 32v32a8 8 0 0 1-8 8H96V56h128a8 8 0 0 1 8 8v32a32 32 0 0 0-32 32" opacity=".2"/><path d="M232 104a8 8 0 0 0 8-8V64a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v32a8 8 0 0 0 8 8a24 24 0 0 1 0 48a8 8 0 0 0-8 8v32a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16v-32a8 8 0 0 0-8-8a24 24 0 0 1 0-48M32 167.2a40 40 0 0 0 0-78.4V64h56v128H32Zm192 0V192H104V64h120v24.8a40 40 0 0 0 0 78.4"/></g>',   /* ph:ticket-duotone */
  settings:'<g fill="currentColor"><path d="M128 80a24 24 0 1 1-24-24a24 24 0 0 1 24 24m40 72a24 24 0 1 0 24 24a24 24 0 0 0-24-24" opacity=".2"/><path d="M40 88h33a32 32 0 0 0 62 0h81a8 8 0 0 0 0-16h-81a32 32 0 0 0-62 0H40a8 8 0 0 0 0 16m64-24a16 16 0 1 1-16 16a16 16 0 0 1 16-16m112 104h-17a32 32 0 0 0-62 0H40a8 8 0 0 0 0 16h97a32 32 0 0 0 62 0h17a8 8 0 0 0 0-16m-48 24a16 16 0 1 1 16-16a16 16 0 0 1-16 16"/></g>',   /* ph:sliders-horizontal-duotone */
  hours:'<g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8"/></g>',   /* ph:clock-duotone */
  unavailable:'<g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-50.34-74.34L139.31 152l18.35 18.34a8 8 0 0 1-11.32 11.32L128 163.31l-18.34 18.35a8 8 0 0 1-11.32-11.32L116.69 152l-18.35-18.34a8 8 0 0 1 11.32-11.32L128 140.69l18.34-18.35a8 8 0 0 1 11.32 11.32"/></g>',   /* ph:calendar-x-duotone */
  summary:'<g fill="currentColor"><path d="M216 64v128h-88V64Z" opacity=".2"/><path d="M224 128a8 8 0 0 1-8 8h-88a8 8 0 0 1 0-16h88a8 8 0 0 1 8 8m-96-56h88a8 8 0 0 0 0-16h-88a8 8 0 0 0 0 16m88 112h-88a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16M82.34 42.34L56 68.69L45.66 58.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 132.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 196.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32"/></g>',   /* ph:list-checks-duotone */
  requests:'<g fill="currentColor"><path d="M216 48v112h-36.69a8 8 0 0 0-5.66 2.34l-19.31 19.32a8 8 0 0 1-5.66 2.34h-41.37a8 8 0 0 1-5.66-2.34l-19.31-19.32a8 8 0 0 0-5.66-2.34H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16m0 16v104h-28.7a15.86 15.86 0 0 0-11.3 4.69L148.69 176h-41.38L88 156.68A15.9 15.9 0 0 0 76.69 152H48V48Zm0 160H48v-40h28.69L96 187.32a15.9 15.9 0 0 0 11.31 4.68h41.38a15.86 15.86 0 0 0 11.31-4.69L179.31 168H208z"/></g>',   /* ph:tray-duotone */
  payouts:'<g fill="currentColor"><path d="M232 96H24l104-64Z" opacity=".2"/><path d="M24 104h24v64H32a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16h-16v-64h24a8 8 0 0 0 4.19-14.81l-104-64a8 8 0 0 0-8.38 0l-104 64A8 8 0 0 0 24 104m40 0h32v64H64Zm80 0v64h-32v-64Zm48 64h-32v-64h32ZM128 41.39L203.74 88H52.26ZM248 208a8 8 0 0 1-8 8H16a8 8 0 0 1 0-16h224a8 8 0 0 1 8 8"/></g>',   /* ph:bank-duotone */
  info:'<g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M144 176a8 8 0 0 1-8 8a16 16 0 0 1-16-16v-40a8 8 0 0 1 0-16a16 16 0 0 1 16 16v40a8 8 0 0 1 8 8m88-48A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88m-92-32a12 12 0 1 0-12-12a12 12 0 0 0 12 12"/></g>',   /* ph:info-duotone */
};
/* Institutional (ops) keys: Program Health card, its health groups (.health-card__title[data-block-icon]), Alerts, Programs */
BLOCK_ICONS['health']='<g fill="currentColor"><path d="M232 152v24a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8v-22.87C24 95.65 70.15 48.2 127.63 48A104 104 0 0 1 232 152" opacity=".2"/><path d="M207.06 72.67A111.24 111.24 0 0 0 128 40h-.4C66.07 40.21 16 91 16 153.13V176a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16v-24a111.25 111.25 0 0 0-32.94-79.33M224 176H119.71l54.76-75.3a8 8 0 0 0-12.94-9.42L99.92 176H32v-22.87c0-3.08.15-6.12.43-9.13H56a8 8 0 0 0 0-16H35.27c10.32-38.86 44-68.24 84.73-71.66V80a8 8 0 0 0 16 0V56.33A96.14 96.14 0 0 1 221 128h-21a8 8 0 0 0 0 16h23.67c.21 2.65.33 5.31.33 8Z"/></g>';
BLOCK_ICONS['alerts']='<g fill="currentColor"><path d="M208 192H48a8 8 0 0 1-6.88-12C47.71 168.6 56 147.81 56 112a72 72 0 0 1 144 0c0 35.82 8.3 56.6 14.9 68a8 8 0 0 1-6.9 12" opacity=".2"/><path d="M224 71.1a8 8 0 0 1-10.78-3.42a94.13 94.13 0 0 0-33.46-36.91a8 8 0 1 1 8.54-13.54a111.46 111.46 0 0 1 39.12 43.09A8 8 0 0 1 224 71.1M35.71 72a8 8 0 0 0 7.1-4.32a94.13 94.13 0 0 1 33.46-36.91a8 8 0 1 0-8.54-13.54a111.46 111.46 0 0 0-39.12 43.09A8 8 0 0 0 35.71 72m186.1 103.94A16 16 0 0 1 208 200h-40.8a40 40 0 0 1-78.4 0H48a16 16 0 0 1-13.79-24.06C43.22 160.39 48 138.28 48 112a80 80 0 0 1 160 0c0 26.27 4.78 48.38 13.81 63.94M150.62 200h-45.24a24 24 0 0 0 45.24 0M208 184c-10.64-18.27-16-42.49-16-72a64 64 0 0 0-128 0c0 29.52-5.38 53.74-16 72Z"/></g>';
BLOCK_ICONS['programs']='<g fill="currentColor"><path d="M232 80v88.89a7.11 7.11 0 0 1-7.11 7.11H200v-64a8 8 0 0 0-8-8h-72L90.13 81.6a8 8 0 0 0-4.8-1.6H64V56a8 8 0 0 1 8-8h45.33a8 8 0 0 1 4.8 1.6L152 72h72a8 8 0 0 1 8 8" opacity=".2"/><path d="M224 64h-69.33l-27.74-20.8a16.12 16.12 0 0 0-9.6-3.2H72a16 16 0 0 0-16 16v16H40a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h152.89A15.13 15.13 0 0 0 208 200.89V184h16.89A15.13 15.13 0 0 0 240 168.89V80a16 16 0 0 0-16-16m-32 136H40V88h45.33l29.87 22.4a8 8 0 0 0 4.8 1.6h72Zm32-32h-16v-56a16 16 0 0 0-16-16h-69.33L94.93 75.2a16.12 16.12 0 0 0-9.6-3.2H72V56h45.33l29.87 22.4A8 8 0 0 0 152 80h72Z"/></g>';
BLOCK_ICONS['roster']='<g fill="currentColor"><path d="M168 144a40 40 0 1 1-40-40a40 40 0 0 1 40 40M64 56a32 32 0 1 0 32 32a32 32 0 0 0-32-32m128 0a32 32 0 1 0 32 32a32 32 0 0 0-32-32" opacity=".2"/><path d="M244.8 150.4a8 8 0 0 1-11.2-1.6A51.6 51.6 0 0 0 192 128a8 8 0 0 1 0-16a24 24 0 1 0-23.24-30a8 8 0 1 1-15.5-4A40 40 0 1 1 219 117.51a67.94 67.94 0 0 1 27.43 21.68a8 8 0 0 1-1.63 11.21M190.92 212a8 8 0 1 1-13.85 8a57 57 0 0 0-98.15 0a8 8 0 1 1-13.84-8a72.06 72.06 0 0 1 33.74-29.92a48 48 0 1 1 58.36 0A72.06 72.06 0 0 1 190.92 212M128 176a32 32 0 1 0-32-32a32 32 0 0 0 32 32m-56-56a8 8 0 0 0-8-8a24 24 0 1 1 23.24-30a8 8 0 1 0 15.5-4A40 40 0 1 0 37 117.51a67.94 67.94 0 0 0-27.4 21.68a8 8 0 1 0 12.8 9.61A51.6 51.6 0 0 1 64 128a8 8 0 0 0 8-8"/></g>';
BLOCK_ICONS['staffing']='<g fill="currentColor"><path d="M192 80v96h-88a32 32 0 1 0-32-32h-8V80Z" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h13.39a8 8 0 0 0 7.23-4.57a48 48 0 0 1 86.76 0a8 8 0 0 0 7.23 4.57H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M80 144a24 24 0 1 1 24 24a24 24 0 0 1-24-24m136 56h-56.57a64.4 64.4 0 0 0-28.83-26.16a40 40 0 1 0-53.2 0A64.4 64.4 0 0 0 48.57 200H40V56h176ZM56 96V80a8 8 0 0 1 8-8h128a8 8 0 0 1 8 8v96a8 8 0 0 1-8 8h-16a8 8 0 0 1 0-16h8V88H72v8a8 8 0 0 1-16 0"/></g>';
BLOCK_ICONS['sessions']='<g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-38.34-85.66a8 8 0 0 1 0 11.32l-48 48a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L116 164.69l42.34-42.35a8 8 0 0 1 11.32 0"/></g>';
/* === Empty state (components.css ".empty-state"; rules: CLAUDE.md "Empty states"): the ONLY way to show "nothing here".
   <template data-part="empty-state" data-kind="…" [data-title] [data-text] [data-cta="Label=href|none"] [data-size="sm|fill"] [data-tag="h2"]
   [data-state-*] [hidden]>optional buttons</template>; buttons inside the template replace the kind's own button; every other data-* and hidden
   move to the element. JS: UI.empty(kind, {title,text,cta,actions,size,tag,attrs}). A kind = [scene of EMPTY_ART, title, text, button label, button href]. */
var EMPTY={
  tutors:['tutors','No tutors yet','Book a session and your tutor appears here.','Find a tutor','../booking/create.html'],
  students:['students','No students yet','Families who book you appear here.','Edit availability','availability.html'],
  appointments:['calendar','No sessions this month','Your booked sessions appear here.','Book Session','../booking/create.html'],
  'tutor-appointments':['calendar','No sessions this month','Sessions families book with you appear here.'],
  classroom:['classroom','No classes yet','Your next class opens here 30 minutes before it starts.','Book Session','../booking/create.html'],
  'tutor-classroom':['classroom','No classes yet','Your next class opens here 30 minutes before it starts.','Edit availability','availability.html'],
  transactions:['transactions','No transactions yet','Payments and refunds appear here after your first booking.','Book Session','../booking/create.html'],
  payouts:['payouts','No earnings yet','Each completed session adds its payment here.'],
  children:['children','No children added yet','Add a child to book sessions for them.'],
  slots:['hours','No added slots yet','Pick a date and time, then add it to this list.'],
  times:['pick-date','Pick a highlighted date','Available times for that day appear here.'],
  notifications:['notifications','You’re all caught up','Bookings, messages and reminders appear here.'],
  tickets:['tickets','No support tickets','Requests you send to support appear here with their status.'],
  rating:['rating','No ratings yet','Reviews appear here after the first completed sessions.'],
  hours:['hours','No open hours','This tutor has not added any available times yet.'],
  messages:['messages','No messages yet',''],
  pick:['pick-chat','Select a conversation',''],
  active:['bookings','No upcoming sessions','Book a session and it appears here with its Join button.','Book Session','../booking/create.html'],
  'tutor-active':['bookings','No upcoming sessions','New bookings appear here. Open more hours so families can book you.','Edit availability','availability.html'],
  completed:['completed','No completed sessions','Finished sessions and their ratings appear here.'],
  cancelled:['cancelled','No cancelled sessions','Cancelled sessions appear here with the reason.'],
  approvals:['completed','Nothing to approve','Tutors proposed for your students appear here for your approval.'],
  absent:['absent','No missed sessions','Sessions that someone did not join appear here.'],
  subjects:['subjects','No subjects yet','Pick from the list. You can add as many as you need.'],
  search:['search','No subjects found','Nothing matches “<span data-empty-q></span>”. Try a broader word, like Math or Writing.'],
  requests:['requests','No pending requests','New session requests from families appear here.'],
  opportunities:['requests','No new opportunities','You will get a notification when a program matches your subjects and hours.'],
  alerts:['alerts','No alerts yet','Alerts start once a program has a roster and scheduled sessions.'],
  audit:['audit','No events yet','Every view, export and change to student data is listed here.'],
  health:['health','Nothing to measure yet','Attendance, growth and staffing appear here once the program has students and sessions.'],
  organization:['organization','No customers yet','Add a district, school or nonprofit to start setting up programs.'],
  reports:['reports','No reports yet','The first monthly report appears here after a full month of sessions.'],
  assessment:['assessment','No scores yet','Scores can be entered once students have taken the test.'],
  recording:['recording-off','Recording is off','Sessions in this program are not recorded.'],
  'no-access':['no-access','You don’t have access','Ask the Program Manager to open it for you.']};
/* Scenes: soft 3D clay renders, 540 x 360 transparent WebP in site/images/empty/<scene>.webp, found next to this script so the path
   works from any page. Keys = data-scene in the design system gallery. */
var EMPTY_ART=['absent','alerts','assessment','audit','bookings','calendar','cancelled','children','classroom','completed','health','hours','messages','no-access','notifications','organization','paid','payouts','pick-chat','pick-date','rating','recording-off','reports','requests','search','students','subjects','tickets','transactions','tutors'];
var EMPTY_ART_DIR=((document.currentScript||{}).src||'../assets/components.js').replace(/components\.js.*$/,'')+'site/images/empty/';
var EMPTY_CAL='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z"/></svg>';
UI.emptyScenes=EMPTY_ART;
/* Round country flag by ISO code (.flag-round) */
var FLAG_DIR=EMPTY_ART_DIR.replace(/site\/images\/empty\/$/,'')+'ext/cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/';
UI.flag=function(cc){return '<span class="flag-round" aria-hidden="true"><img src="'+FLAG_DIR+cc.toLowerCase().split('').map(function(x){return (0x1f1e6+x.charCodeAt(0)-97).toString(16);}).join('-')+'.svg" alt="" loading="lazy"></span>';};
UI.emptyArt=function(scene){return '<img class="empty-art" src="'+EMPTY_ART_DIR+(EMPTY_ART.indexOf(scene)<0?'requests':scene)+'.webp" width="540" height="360" alt="" decoding="async">';};
UI.empty=function(kind,o){
  o=o||{};var k=EMPTY[kind]||EMPTY.messages,tag=o.tag||'h3',txt=o.text==null?k[2]:o.text,cta=o.actions||o.cta==='none'?'':o.cta==null?(k[3]?k[3]+'='+k[4]:''):o.cta,i=cta.indexOf('=');
  return '<div class="empty-state'+(o.size?' empty-state--'+o.size:'')+'"'+(o.attrs?' '+o.attrs:'')+'>'+UI.emptyArt(k[0])+'<'+tag+' class="empty-state__title">'+(o.title||k[1])+'</'+tag+'>'+(txt?'<p class="empty-state__text">'+txt+'</p>':'')+
    (o.actions?'<div class="empty-state__actions">'+o.actions+'</div>':'')+
    (cta?'<a class="vbtn vbtn--primary vbtn--'+(o.size==='sm'?'sm':'md')+'" href="'+cta.slice(i+1)+'">'+EMPTY_CAL+cta.slice(0,i)+'</a>':'')+'</div>';};
/* the Upcoming Appointments card with nothing in it (?state=appt-empty): added here, UI.empty is not defined above */
PARTS['appt-card']=PARTS['appt-card'].replace(/<\/div><\/div>$/,UI.empty('appointments',{size:'sm',attrs:'data-state-show="appt-empty" hidden'})+'$&');
/* a list that only changes its line ("No slots available for this date") */
UI.emptyText=function(el,title,text){var t=el.querySelector('.empty-state__title'),p=el.querySelector('.empty-state__text');if(t)t.textContent=title;if(p){p.textContent=text||'';p.hidden=!text;}};
PARTS['empty-state']='<div></div>';
ACTIVE['empty-state']=function(el,_,t){
  var g=function(n){return t.getAttribute('data-'+n);},b=document.createElement('div');
  b.innerHTML=UI.empty(g('kind'),{title:g('title'),text:g('text'),cta:g('cta'),size:g('size'),tag:g('tag'),actions:t.innerHTML.trim()});b=b.firstChild;
  el.className=b.className;while(b.firstChild)el.appendChild(b.firstChild);
  [].forEach.call(t.attributes,function(a){if(a.name==='hidden'||a.name==='role'||(/^data-/.test(a.name)&&!/^data-(part|kind|title|text|cta|size|tag|class|base)$/.test(a.name)))el.setAttribute(a.name,a.value);});
};
BLOCK_ICONS['dosage']='<g fill="currentColor"><path d="M176 128a48 48 0 1 1-48-48a48 48 0 0 1 48 48" opacity=".2"/><path d="M221.87 83.16A104.1 104.1 0 1 1 195.67 49l22.67-22.68a8 8 0 0 1 11.32 11.32l-96 96a8 8 0 0 1-11.32-11.32l27.72-27.72a40 40 0 1 0 17.87 31.09a8 8 0 1 1 16-.9a56 56 0 1 1-22.38-41.65l22.75-22.75a87.88 87.88 0 1 0 23.13 29.67a8 8 0 0 1 14.44-6.9"/></g>';
BLOCK_ICONS['documentation']='<g fill="currentColor"><path d="M208 48v168a8 8 0 0 1-8 8H56a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8h40a39.83 39.83 0 0 0-8 24v8h80v-8a39.83 39.83 0 0 0-8-24h40a8 8 0 0 1 8 8" opacity=".2"/><path d="M168 152a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m-8-40H96a8 8 0 0 0 0 16h64a8 8 0 0 0 0-16m56-64v168a16 16 0 0 1-16 16H56a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h36.26a47.92 47.92 0 0 1 71.48 0H200a16 16 0 0 1 16 16M96 64h64a32 32 0 0 0-64 0m104-16h-26.75A47.9 47.9 0 0 1 176 64v8a8 8 0 0 1-8 8H88a8 8 0 0 1-8-8v-8a47.9 47.9 0 0 1 2.75-16H56v168h144Z"/></g>';
BLOCK_ICONS['assessment']='<g fill="currentColor"><path d="M224 56v160l-32-16l-32 16l-32-16l-32 16l-32-16l-32 16V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v160a8 8 0 0 0 11.58 7.16L64 208.94l28.42 14.22a8 8 0 0 0 7.16 0L128 208.94l28.42 14.22a8 8 0 0 0 7.16 0L192 208.94l28.42 14.22A8 8 0 0 0 232 216V56a16 16 0 0 0-16-16m0 163.06l-20.42-10.22a8 8 0 0 0-7.16 0L160 207.06l-28.42-14.22a8 8 0 0 0-7.16 0L96 207.06l-28.42-14.22a8 8 0 0 0-7.16 0L40 203.06V56h176Zm-155.58-35.9a8 8 0 0 0 10.74-3.58L76.94 152h38.12l5.78 11.58a8 8 0 1 0 14.32-7.16l-32-64a8 8 0 0 0-14.32 0l-32 64a8 8 0 0 0 3.58 10.74M96 113.89L107.06 136H84.94ZM136 128a8 8 0 0 1 8-8h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 0 16h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1-8-8"/></g>';
/* -- ops: setup & import -- keys: program setup wizard and roster import cards */
BLOCK_ICONS['organization']='<g fill="currentColor"><path d="M136 32v184H40V85.35a8 8 0 0 1 3.56-6.66l80-53.33A8 8 0 0 1 136 32" opacity=".2"/><path d="M240 208h-16V96a16 16 0 0 0-16-16h-64V32a16 16 0 0 0-24.88-13.32L39.12 72A16 16 0 0 0 32 85.34V208H16a8 8 0 0 0 0 16h224a8 8 0 0 0 0-16M208 96v112h-64V96ZM48 85.34L128 32v176H48ZM112 112v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m-32 0v16a8 8 0 0 1-16 0v-16a8 8 0 1 1 16 0m0 56v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0m32 0v16a8 8 0 0 1-16 0v-16a8 8 0 0 1 16 0"/></g>';
BLOCK_ICONS['recording']='<g fill="currentColor"><path d="M200 72v112a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V72a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M251.77 73a8 8 0 0 0-8.21.39L208 97.05V72a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-25l35.56 23.71A8 8 0 0 0 248 184a8 8 0 0 0 8-8V80a8 8 0 0 0-4.23-7M192 184H32V72h160zm48-22.95l-32-21.33v-23.44L240 95Z"/></g>';
BLOCK_ICONS['approval']='<g fill="currentColor"><path d="M232 128c0 12.51-17.82 21.95-22.68 33.69c-4.68 11.32 1.42 30.65-7.78 39.85s-28.53 3.1-39.85 7.78C150 214.18 140.5 232 128 232s-22-17.82-33.69-22.68c-11.32-4.68-30.65 1.42-39.85-7.78s-3.1-28.53-7.78-39.85C41.82 150 24 140.5 24 128s17.82-22 22.68-33.69c4.68-11.31-1.42-30.65 7.78-39.85s28.54-3.1 39.85-7.78C106.05 41.82 115.5 24 128 24s22 17.82 33.69 22.68c11.32 4.68 30.65-1.42 39.85 7.78s3.1 28.53 7.78 39.85C214.18 106.05 232 115.5 232 128" opacity=".2"/><path d="M225.86 102.82c-3.77-3.94-7.67-8-9.14-11.57c-1.36-3.27-1.44-8.69-1.52-13.94c-.15-9.76-.31-20.82-8-28.51s-18.75-7.85-28.51-8c-5.25-.08-10.67-.16-13.94-1.52c-3.56-1.47-7.63-5.37-11.57-9.14C146.28 23.51 138.44 16 128 16s-18.27 7.51-25.18 14.14c-3.94 3.77-8 7.67-11.57 9.14c-3.25 1.36-8.69 1.44-13.94 1.52c-9.76.15-20.82.31-28.51 8s-7.8 18.75-8 28.51c-.08 5.25-.16 10.67-1.52 13.94c-1.47 3.56-5.37 7.63-9.14 11.57C23.51 109.72 16 117.56 16 128s7.51 18.27 14.14 25.18c3.77 3.94 7.67 8 9.14 11.57c1.36 3.27 1.44 8.69 1.52 13.94c.15 9.76.31 20.82 8 28.51s18.75 7.85 28.51 8c5.25.08 10.67.16 13.94 1.52c3.56 1.47 7.63 5.37 11.57 9.14c6.9 6.63 14.74 14.14 25.18 14.14s18.27-7.51 25.18-14.14c3.94-3.77 8-7.67 11.57-9.14c3.27-1.36 8.69-1.44 13.94-1.52c9.76-.15 20.82-.31 28.51-8s7.85-18.75 8-28.51c.08-5.25.16-10.67 1.52-13.94c1.47-3.56 5.37-7.63 9.14-11.57c6.63-6.9 14.14-14.74 14.14-25.18s-7.51-18.27-14.14-25.18m-11.55 39.29c-4.79 5-9.75 10.17-12.38 16.52c-2.52 6.1-2.63 13.07-2.73 19.82c-.1 7-.21 14.33-3.32 17.43s-10.39 3.22-17.43 3.32c-6.75.1-13.72.21-19.82 2.73c-6.35 2.63-11.52 7.59-16.52 12.38S132 224 128 224s-9.15-4.92-14.11-9.69s-10.17-9.75-16.52-12.38c-6.1-2.52-13.07-2.63-19.82-2.73c-7-.1-14.33-.21-17.43-3.32s-3.22-10.39-3.32-17.43c-.1-6.75-.21-13.72-2.73-19.82c-2.63-6.35-7.59-11.52-12.38-16.52S32 132 32 128s4.92-9.15 9.69-14.11s9.75-10.17 12.38-16.52c2.52-6.1 2.63-13.07 2.73-19.82c.1-7 .21-14.33 3.32-17.43s10.39-3.22 17.43-3.32c6.75-.1 13.72-.21 19.82-2.73c6.35-2.63 11.52-7.59 16.52-12.38S124 32 128 32s9.15 4.92 14.11 9.69s10.17 9.75 16.52 12.38c6.1 2.52 13.07 2.63 19.82 2.73c7 .1 14.33.21 17.43 3.32s3.22 10.39 3.32 17.43c.1 6.75.21 13.72 2.73 19.82c2.63 6.35 7.59 11.52 12.38 16.52S224 124 224 128s-4.92 9.15-9.69 14.11m-40.65-43.77a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0"/></g>';
BLOCK_ICONS['upload']='<g fill="currentColor"><path d="M216 48v160H40V48a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16" opacity=".2"/><path d="M224 144v64a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-64a8 8 0 0 1 16 0v56h160v-56a8 8 0 0 1 16 0M93.66 77.66L120 51.31V144a8 8 0 0 0 16 0V51.31l26.34 26.35a8 8 0 0 0 11.32-11.32l-40-40a8 8 0 0 0-11.32 0l-40 40a8 8 0 0 0 11.32 11.32"/></g>';
BLOCK_ICONS['mapping']='<g fill="currentColor"><path d="M208 80v96H48V80Z" opacity=".2"/><path d="m213.66 181.66l-32 32a8 8 0 0 1-11.32-11.32L188.69 184H48a8 8 0 0 1 0-16h140.69l-18.35-18.34a8 8 0 0 1 11.32-11.32l32 32a8 8 0 0 1 0 11.32m-139.32-64a8 8 0 0 0 11.32-11.32L67.31 88H208a8 8 0 0 0 0-16H67.31l18.35-18.34a8 8 0 0 0-11.32-11.32l-32 32a8 8 0 0 0 0 11.32Z"/></g>';
BLOCK_ICONS['validation']='<g fill="currentColor"><path d="M216 64v128h-88V64Z" opacity=".2"/><path d="M224 128a8 8 0 0 1-8 8h-88a8 8 0 0 1 0-16h88a8 8 0 0 1 8 8m-96-56h88a8 8 0 0 0 0-16h-88a8 8 0 0 0 0 16m88 112h-88a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16M82.34 42.34L56 68.69L45.66 58.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 132.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32m0 64L56 196.69l-10.34-10.35a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0-11.32-11.32"/></g>';
BLOCK_ICONS['subprocessors']='<g fill="currentColor"><path d="M216 80c0 26.51-39.4 48-88 48s-88-21.49-88-48s39.4-48 88-48s88 21.49 88 48" opacity=".2"/><path d="M128 24c-53.83 0-96 24.6-96 56v96c0 31.4 42.17 56 96 56s96-24.6 96-56V80c0-31.4-42.17-56-96-56m80 104c0 9.62-7.88 19.43-21.61 26.92C170.93 163.35 150.19 168 128 168s-42.93-4.65-58.39-13.08C55.88 147.43 48 137.62 48 128v-16.64c17.06 15 46.23 24.64 80 24.64s62.94-9.68 80-24.64ZM69.61 53.08C85.07 44.65 105.81 40 128 40s42.93 4.65 58.39 13.08C200.12 60.57 208 70.38 208 80s-7.88 19.43-21.61 26.92C170.93 115.35 150.19 120 128 120s-42.93-4.65-58.39-13.08C55.88 99.43 48 89.62 48 80s7.88-19.43 21.61-26.92m116.78 149.84C170.93 211.35 150.19 216 128 216s-42.93-4.65-58.39-13.08C55.88 195.43 48 185.62 48 176v-16.64c17.06 15 46.23 24.64 80 24.64s62.94-9.68 80-24.64V176c0 9.62-7.88 19.43-21.61 26.92"/></g>';
BLOCK_ICONS['privacy']='<g fill="currentColor"><path d="M216 56v56c0 96-88 120-88 120s-88-24-88-120V56a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 40H48a16 16 0 0 0-16 16v56c0 52.72 25.52 84.67 46.93 102.19c23.06 18.86 46 25.26 47 25.53a8 8 0 0 0 4.2 0c1-.27 23.91-6.67 47-25.53C198.48 196.67 224 164.72 224 112V56a16 16 0 0 0-16-16m0 72c0 37.07-13.66 67.16-40.6 89.42a129.3 129.3 0 0 1-39.4 22.2a128.3 128.3 0 0 1-38.92-21.81C61.82 179.51 48 149.3 48 112V56h160ZM82.34 141.66a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 11.32l-56 56a8 8 0 0 1-11.32 0Z"/></g>';
BLOCK_ICONS['requirements']='<g fill="currentColor"><path d="M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60" opacity=".2"/><path d="M144 157.68a68 68 0 1 0-71.9 0c-20.65 6.76-39.23 19.39-54.17 37.17a8 8 0 0 0 12.25 10.3C50.25 181.19 77.91 168 108 168s57.75 13.19 77.87 37.15a8 8 0 0 0 12.25-10.3c-14.94-17.78-33.52-30.41-54.12-37.17M56 100a52 52 0 1 1 52 52a52.06 52.06 0 0 1-52-52m197.66 33.66l-32 32a8 8 0 0 1-11.32 0l-16-16a8 8 0 0 1 11.32-11.32L216 148.69l26.34-26.35a8 8 0 0 1 11.32 11.32"/></g>';
/* -- ops: audit & access -- keys: audit log and users & roles cards (same glyphs as their sidebar items) */
BLOCK_ICONS['audit']='<g fill="currentColor"><path d="M216 144a32 32 0 1 1-32-32a32 32 0 0 1 32 32" opacity=".2"/><path d="M32 64a8 8 0 0 1 8-8h176a8 8 0 0 1 0 16H40a8 8 0 0 1-8-8m8 72h72a8 8 0 0 0 0-16H40a8 8 0 0 0 0 16m88 48H40a8 8 0 0 0 0 16h88a8 8 0 0 0 0-16m109.66 13.66a8 8 0 0 1-11.32 0L206 177.36A40 40 0 1 1 217.36 166l20.3 20.3a8 8 0 0 1 0 11.36M184 168a24 24 0 1 0-24-24a24 24 0 0 0 24 24"/></g>';
BLOCK_ICONS['users']='<g fill="currentColor"><path d="M168 100a60 60 0 1 1-60-60a60 60 0 0 1 60 60" opacity=".2"/><path d="M144 157.68a68 68 0 1 0-71.9 0c-20.65 6.76-39.23 19.39-54.17 37.17a8 8 0 1 0 12.24 10.3C50.25 181.19 77.91 168 108 168s57.75 13.19 77.87 37.15a8 8 0 0 0 12.26-10.3c-14.95-17.78-33.53-30.41-54.13-37.17M56 100a52 52 0 1 1 52 52a52.06 52.06 0 0 1-52-52m196.25 43.07l-4.66-2.69a23.6 23.6 0 0 0 0-8.76l4.66-2.69a8 8 0 1 0-8-13.86l-4.67 2.7a23.9 23.9 0 0 0-7.58-4.39V108a8 8 0 0 0-16 0v5.38a23.9 23.9 0 0 0-7.58 4.39l-4.67-2.7a8 8 0 1 0-8 13.86l4.66 2.69a23.6 23.6 0 0 0 0 8.76l-4.66 2.69a8 8 0 0 0 8 13.86l4.67-2.7a23.9 23.9 0 0 0 7.58 4.39V164a8 8 0 0 0 16 0v-5.38a23.9 23.9 0 0 0 7.58-4.39l4.67 2.7a7.9 7.9 0 0 0 4 1.07a8 8 0 0 0 4-14.93M224 144a8 8 0 1 1 8-8a8 8 0 0 1-8 8"/></g>';
/* === Settings side: <template data-part="settings-side" data-role="parent|learner|tutor|institution|ops" data-active="Profile|Security|Notifications|Referrals|Support">
   Who you are (photo, name, role) + the settings menu. The photo is changed on the Profile page itself. Tutor has no Referrals page,
   institution and ops have no Referrals and no Support page, so their menus leave these items out. */
/* STAFF: the people of the institution and ops workspaces, as listed on institution/team.html and ops/users.html (settings-side + settings-page).
   staffRole(): the institution pages show James in the School Admin view (?state=school-admin), like their top bar. */
var STAFF={
  institution:{name:'Maria Gonzalez',role:'District Admin',tz:'(GMT-08:00) Pacific',email:'m.gonzalez@abcusd.org',phone:'+1 (562) 555-0118',
    access:[['users','Role','District Admin'],['organization','Organization','ABC Unified School District'],['classroom','Schools','All schools']],by:'VeritEd manages your role and schools.'},
  'school-admin':{name:'James Chen',role:'School Admin',tz:'(GMT-08:00) Pacific',email:'j.chen@abcusd.org',phone:'+1 (562) 555-0163',
    access:[['users','Role','School Admin'],['organization','Organization','ABC Unified School District'],['classroom','Schools','Lincoln Middle School']],by:'Your District Admin manages your role and schools.'},
  ops:{name:'Dana Wright',role:'Program Manager',email:'d.wright@verited.com',phone:'+1 (202) 555-0127',
    access:[['users','Role','Program Manager'],['organization','Organization','ABC Unified School District'],['programs','Programs','Grade 8 Math Intervention']],by:'A Super Admin manages your role and access.'}};
Object.keys(STAFF).forEach(function(k){STAFF[k].photo=UI.person(STAFF[k].name);STAFF[k].skip='Referrals Support';});
function staffRole(role){return role==='institution'&&window.ssState.is('school-admin')?'school-admin':role;}
(function(){
  /* menu icons = the shared Phosphor Duotone map (BLOCK_ICONS), same glyph style as the app sidebar and the card headers */
  var ICON=function(k){return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[k]+'</svg>';};
  var MENU=[['Profile','settings-profile.html','profile'],['Security','settings-security.html','security'],['Notifications','settings-notifications.html','notifications'],
    ['Referrals','settings-referrals.html','referrals'],['Support','settings-support.html','support']];
  var ROLE={parent:{name:'Charlesi Nolan',role:'Parent',photo:'../assets/site/images/avatar-parent.webp'},
    learner:{name:'Maya Nolan',role:'Learner',photo:'../assets/site/images/avatar-learner.webp'},
    tutor:{name:'Akeem R.',role:'Tutor',photo:'../assets/site/uploads/file-1779217111032.jpg',skip:'Referrals'}};
  PARTS['settings-side']='<aside class="block set-side" aria-label="Your account"><div class="set-profile"><span class="avatar avatar--lg"><img src="" alt=""></span><div class="set-profile__text"><p class="set-profile__name"></p><span class="set-profile__role"></span></div></div><nav class="set-menu" aria-label="Account settings"></nav></aside>';
  ACTIVE['settings-side']=function(el,label,t){
    var k=t.getAttribute('data-role'),r=ROLE[k]||STAFF[staffRole(k)]||ROLE.parent,q=function(s){return el.querySelector(s);};
    q('.avatar img').setAttribute('src',r.photo);q('.set-profile__name').textContent=r.name;q('.set-profile__role').textContent=r.role;
    q('.set-menu').innerHTML=MENU.filter(function(m){return (r.skip||'').indexOf(m[0])<0;}).map(function(m){
      var cur=m[0]===label;
      return '<a class="nav-item set-menu__link" href="'+m[1]+'"'+(cur?' aria-current="page"':'')+'>'+ICON(m[2])+'<span>'+m[0]+'</span></a>';}).join('');
  };
})();
/* === Settings pages: <template data-part="settings-page" data-role="parent|learner|tutor|institution|ops" data-active="Profile|Security|Notifications|Referrals|Support">
   The whole body of an account-settings page below the page head: .set-shell = the "settings-side" part (profile card + menu) and the
   .set-content cards. Profile (photo, details; parent: children), Security (.set-fold rows Email and Password that open their form, Delete
   account), Notifications (.switch--row lists), Referrals (credit, three steps, link), Support (request form + My Requests). Every role
   uses the same markup; only the data differs (SET below). Staff (institution, ops: STAFF above) get "Role and access" as read-only facts on Profile;
   on Security "Two-step sign-in" (app row -> auth/mfa-setup.html, recovery codes; ?state=recovery-confirm, recovery-codes) in place of the email
   form and Delete account, because an admin gives and takes their access. The institution has no bell, so no "In the app" switch (app:0). Behaviour and ?state= variants: "Settings" + "States: settings" further down. */
(function(){
  var VIEW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var SET={
    parent:{email:'parent@example.com',name:'Charlesi Nolan',photo:'../assets/site/images/avatar-parent.webp',about:'my bookings and sessions',code:'TP7K2Q',
      alerts:[[1,'sessions','Session reminders','An hour before each class'],[1,'calendar','Booking changes','When a class is confirmed, moved or cancelled'],
        [1,'messages','New messages','When a tutor writes to you'],[0,'transactions','Payments','Receipts, refunds and credit']],
      topics:['Session issue','Payment or refund','Tutor feedback','Account and login','Technical problem','Other'],
      tickets:[['#1042','Tutor joined 15 minutes late','Session issue','pill--warning','Open','Nov 28, 2026'],
        ['#1037','Refund for a cancelled session','Payment or refund','pill--brand','In progress','Nov 21, 2026'],
        ['#1021','Can\'t upload a profile photo','Technical problem','pill--success','Resolved','Nov 9, 2026']]},
    tutor:{email:'tutor@example.com',name:'Akeem R.',photo:'../assets/site/uploads/file-1779217111032.jpg',about:'my students, bookings and sessions',must:1,
      alerts:[[1,'requests','Session requests','When a family books you or asks for another time'],[1,'sessions','Session reminders','An hour before each class, and when a family moves or cancels it'],
        [1,'messages','New messages','When a family writes to you'],[0,'payouts','Payouts','When a payment lands in your balance and when it is sent to Stripe']],
      topics:['Session issue','Payouts and Stripe','Student or family feedback','Account and login','Technical problem','Other'],
      tickets:[['#1045','Payout for Nov 27 not received','Payouts and Stripe','pill--warning','Open','Nov 30, 2026'],
        ['#1033','Student did not join the session','Session issue','pill--brand','In progress','Nov 22, 2026'],
        ['#1019','Calendar sync shows the wrong time','Technical problem','pill--success','Resolved','Nov 8, 2026']]}};
  SET.learner=Object.assign({},SET.parent,{email:'learner@example.com',name:'Maya Nolan',photo:'../assets/site/images/avatar-learner.webp',code:'TL4M8R'});
  SET.institution=Object.assign({},STAFF.institution,{app:0,mfa:'../auth/mfa-setup.html?state=institution',
    alerts:[[1,'documentation','Progress reports','When a new report is ready to read'],[1,'approval','Approval requests','When a tutor or a change waits for your decision'],
      [1,'upload','Roster imports','When an import is done, with the rows that need a fix'],[1,'users','Team access','When a colleague joins, changes role or loses access']]});
  SET['school-admin']=Object.assign({},SET.institution,STAFF['school-admin']);
  /* alert types and their order: ops/alerts.html, High to Low */
  SET.ops=Object.assign({},STAFF.ops,{mfa:'../auth/mfa-setup.html',
    alerts:[[1,'staffing','No tutor assigned','When enrolled students still have no tutor'],[1,'sessions','Tutor missed session','When a tutor does not join a session'],
      [1,'tutors','Tutor reassignment required','When a tutor leaves and students need a new one'],[1,'requests','Opportunity with no responses','When nobody applies for a tutor opportunity'],
      [1,'hours','Tutor hasn’t confirmed','When a tutor does not answer an offer'],[1,'dosage','Student below dosage','When a student completes too few sessions'],
      [0,'documentation','Missing session record','When a tutor has not completed a session record'],[0,'assessment','Assessment missing','When a student has no assessment on file'],
      [1,'messages','New messages','When a tutor or an organization writes to you']]});
  function tile(k){return '<span class="set-row__icon"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[k]+'</svg></span>';}
  function sw(x){return '<label class="switch switch--row">'+tile(x[1])+'<span class="switch__text"><span class="switch__label">'+x[2]+'</span><span class="switch__hint">'+x[3]+'</span></span><input class="switch__input" type="checkbox" role="switch"'+(x[0]?' checked':'')+' data-set-toast-on="'+x[2]+' turned on" data-set-toast-off="'+x[2]+' turned off"></label>';}
  function head(t,icon,act){return '<div class="block__header"><h2 class="block__title" data-block-icon="'+icon+'">'+t+'</h2>'+(act?'<div class="block__actions">'+act+'</div>':'')+'</div>';}
  function card(t,icon,body,act){return '\n<section class="block">'+head(t,icon,act)+'<div class="block__body">'+body+'</div></section>';}
  /* .set-fold: a settings row that opens its form in place. ?state=email-… / password-… opens the matching one */
  function fold(k,icon,label,value,form){var st=(location.search.match(/[?&]state=(email|password)-/)||[])[1];
    return '<details class="set-fold"'+(st===k?' open':'')+'><summary class="set-row">'+tile(icon)+'<span class="set-row__text"><span class="set-row__label">'+label+'</span><span class="set-row__value" '+(k==='email'?' data-set-email-text':'')+'>'+value+'</span></span><span class="vbtn vbtn--secondary vbtn--sm set-fold__open">Change</span><span class="vbtn vbtn--ghost vbtn--sm set-fold__close">Close</span></summary><div class="set-fold__body">'+form+'</div></details>';}
  var TZ='<select class="profile-input" id="pf-tz"><optgroup label="United States &amp; Canada"><option>(GMT-10:00) Hawaii</option><option>(GMT-09:00) Alaska</option><option>(GMT-08:00) Pacific Time (US &amp; Canada)</option><option>(GMT-07:00) Arizona</option><option>(GMT-07:00) Mountain Time (US &amp; Canada)</option><option>(GMT-06:00) Central Time (US &amp; Canada)</option><option selected>(GMT-05:00) Eastern Time (US &amp; Canada)</option><option>(GMT-04:00) Atlantic Time (Canada)</option><option>(GMT-03:30) Newfoundland</option></optgroup><optgroup label="Latin America"><option>(GMT-06:00) Mexico City</option><option>(GMT-05:00) Bogota, Lima</option><option>(GMT-03:00) Buenos Aires, Sao Paulo</option></optgroup><optgroup label="Europe &amp; Africa"><option>(GMT+00:00) London, Dublin, Lisbon</option><option>(GMT+01:00) Berlin, Paris, Madrid</option><option>(GMT+02:00) Kyiv, Athens, Cairo</option><option>(GMT+03:00) Nairobi, Istanbul</option></optgroup><optgroup label="Asia &amp; Pacific"><option>(GMT+04:00) Dubai</option><option>(GMT+05:30) Mumbai, New Delhi</option><option>(GMT+08:00) Singapore, Hong Kong</option><option>(GMT+09:00) Tokyo, Seoul</option><option>(GMT+10:00) Sydney, Melbourne</option><option>(GMT+12:00) Auckland</option></optgroup></select>';
  var KIDS='<section class="block"><div class="block__header"><h2 class="block__title" data-block-icon="children">List of children</h2><div class="block__actions"><button type="button" class="vbtn vbtn--secondary vbtn--sm" data-bx-open="child-modal" data-set-child-add><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add Child</span></button></div></div><div class="block__body"><ul class="child-list" data-set-children aria-label="Children"><li class="child-row" data-first="Emma" data-last="Parker" data-grade="Elementary (K-5)"><span class="avatar avatar--md"><img src="../assets/site/images/people/g-small.webp" alt=""></span><span class="child-row__text"><span class="child-row__name">Emma Parker</span><span class="child-row__grade">Elementary (K-5)</span></span><span class="child-row__actions"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-bx-open="child-modal" data-set-child-edit aria-label="Edit Emma Parker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm set-del" data-bx-open="child-del-modal" data-set-child-del aria-label="Delete Emma Parker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button></span></li><li class="child-row" data-first="Liam" data-last="Parker" data-grade="Middle (6-8)"><span class="avatar avatar--md"><img src="../assets/site/images/people/b-tablet.webp" alt=""></span><span class="child-row__text"><span class="child-row__name">Liam Parker</span><span class="child-row__grade">Middle (6-8)</span></span><span class="child-row__actions"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-bx-open="child-modal" data-set-child-edit aria-label="Edit Liam Parker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm set-del" data-bx-open="child-del-modal" data-set-child-del aria-label="Delete Liam Parker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button></span></li></ul>'+UI.empty('children',{size:'sm',attrs:'data-set-children-empty hidden'})+'</div></section>';
  function row(x){return '<tr class="data-table__row"><td class="data-table__cell data-table__cell--primary"><span class="data-table__name"><span class="data-table__title" data-t="no">'+x[0]+'</span></span></td><td class="data-table__cell data-table__cell--sub"><span class="data-table__name"><span class="data-table__title" data-t="subject">'+x[1]+'</span><span class="data-table__subtitle" data-t="topic">'+x[2]+'</span></span></td><td class="data-table__cell data-table__cell--status"><span class="'+({'pill--warning':'pill pill--sm pill--warning','pill--brand':'pill pill--sm pill--brand','pill--success':'pill pill--sm pill--success'})[x[3]]+'">'+x[4]+'</span></td><td class="data-table__cell data-table__cell--date" data-t="date">'+x[5]+'</td><td class="data-table__cell data-table__cell--action"><a class="vbtn vbtn--secondary vbtn--sm" href="#">'+VIEW+'<span class="data-table__action-label">View</span></a></td></tr>';}
  /* staff cards: read-only facts, two-step sign-in */
  function ACCESS(r){return card('Role and access','approval','<dl class="kv-list">'+r.access.map(function(x){
      return '<div class="kv-list__row"><dt class="kv-list__label"><svg class="kv-list__icon" viewBox="0 0 256 256" aria-hidden="true">'+BLOCK_ICONS[x[0]]+'</svg><span>'+x[1]+'</span></dt><dd class="kv-list__value"><span>'+x[2]+'</span></dd></div>';}).join('')+'</dl><p class="set-hint">'+r.by+'</p>');}
  function line(icon,label,value,act){return '<div class="set-row">'+tile(icon)+'<span class="set-row__text"><span class="set-row__label">'+label+'</span><span class="set-row__value">'+value+'</span></span>'+act+'</div>';}
  function TWOSTEP(r){return card('Two-step sign-in','password','<div>'+
      line('security','Authenticator app','Google Authenticator, on since Oct 6, 2026','<a class="vbtn vbtn--secondary vbtn--sm" href="'+r.mfa+'">Change</a>')+
      line('documentation','Recovery codes','Use one to sign in if you lose your phone','<button type="button" class="vbtn vbtn--secondary vbtn--sm" data-bx-open="codes-modal">Get new codes</button>')+
      '<div class="set-fold__body" data-state-show="recovery-codes" hidden><p class="set-hint" role="status">Save these codes. Each code works once, and you won’t see them again.</p><ul class="code-list" aria-label="Recovery codes">'+
      ['4TQX-9KMB','R7CD-2VNE','W3HS-K8PY','6JFA-U5ZG','N9XM-D4TR','E2BK-7QWC','Y8GP-H3VS','M5UZ-6RNJ'].map(function(c){return '<li><code>'+c+'</code></li>';}).join('')+
      '</ul><div class="set-form__actions"><button type="button" class="vbtn vbtn--primary vbtn--md" data-toast="Recovery codes downloaded">Download codes</button></div></div></div>');}
  var BODY={
    Profile:function(r,role){var req=r.must?'<span class="bx-field__req" aria-hidden="true">*</span>':'';
      return card('Personal information','profile','<form class="set-form" data-set-form="save" data-set-toast="Profile updated successfully" data-set-dirty novalidate><div class="set-photo set-form__full"><span class="avatar avatar--2xl"><img id="set-photo-img" src="'+r.photo+'" alt="Your photo"><span class="avatar__initials" hidden>'+UI.initials(r.name)+'</span></span><div class="set-photo__text"><button type="button" class="vbtn vbtn--secondary vbtn--sm" data-set-pick="set-photo">Change photo</button><input type="file" accept="image/*" id="set-photo" class="set-file" tabindex="-1" aria-label="Choose a profile photo" data-set-preview="set-photo-img" data-set-photo-toast="Profile photo updated" data-set-max-mb="5"><p class="set-hint">JPG or PNG, up to 5 MB</p><div class="error" data-set-error="photo" role="alert" hidden>Photo must be a JPG or PNG under 5 MB</div></div></div>'+
        '<div class="bx-field"><label class="bx-field__label" for="pf-name">Full name'+req+'</label><input class="profile-input" id="pf-name" type="text" autocomplete="name" value="'+r.name+'" required data-set-field="name" aria-describedby="pf-name-err"><div class="error" id="pf-name-err" data-set-error="name" hidden>Please enter your full name</div></div>'+
        '<div class="bx-field"><label class="bx-field__label" for="pf-phone">Phone number'+req+'</label><input class="profile-input" id="pf-phone" type="tel" autocomplete="tel" value="'+(r.phone||'+1 (202) 555-0142')+'"'+(r.must?' required':'')+' data-set-field="phone" data-set-rule="phone" aria-describedby="pf-phone-err"><div class="error" id="pf-phone-err" data-set-error="phone" hidden>Enter a valid phone number, e.g. +1 202 555 0142</div></div>'+
        '<div class="bx-field"><label class="bx-field__label" for="pf-email">Email address</label><input class="profile-input" id="pf-email" type="email" value="'+r.email+'" readonly aria-describedby="pf-email-hint" data-set-email-current><p class="set-hint" id="pf-email-hint">'+(r.access?'The address you were invited with':'Change it in <a class="register-text-color" href="settings-security.html">Security</a>')+'</p></div>'+
        '<div class="bx-field"><label class="bx-field__label" for="pf-tz">Time zone</label>'+(r.tz?TZ.replace('<option selected>','<option>').replace('<option>'+r.tz,'<option selected>'+r.tz):TZ)+'</div>'+
        (r.access?'':'<label class="switch switch--row set-form__full set-form__line">'+tile('messages')+'<span class="switch__text"><span class="switch__label">Text messages</span><span class="switch__hint">Automated texts from VeritEd about '+r.about+'. Message and data rates may apply. Reply STOP to opt out.</span></span><input class="switch__input" type="checkbox" role="switch" id="pf-sms" checked></label>')+
        '<div class="set-form__actions set-form__line"><span class="set-form__status" data-set-status aria-live="polite"></span><button type="submit" class="vbtn vbtn--primary vbtn--md">Save changes</button></div></form>')+(role==='parent'?KIDS:role==='learner'?SCHOOL_CARD():r.access?ACCESS(r):'');},
    Security:function(r){return card('Login details','security','<div>'+(r.access?'':fold('email','email','Email address',r.email,'<form class="set-form" data-set-form="email" novalidate><div class="set-form set-form__full" data-step="1"><div class="status-banner status-banner--outline status-banner--compact status-banner--success set-form__full" data-set-success="email" role="status" hidden><span class="status-banner__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg></span><div class="status-banner__text"><p class="status-banner__body" data-set-success-text></p></div></div><input type="hidden" value="EMAIL" data-set-email-current><div class="bx-field set-form__full"><label class="bx-field__label" for="se-email">New email address</label><input class="profile-input" id="se-email" type="email" autocomplete="email" placeholder="name@example.com" data-set-field="email" aria-describedby="se-email-err"><div class="error" id="se-email-err" data-set-error="email" hidden>Please enter a valid email address</div></div><div class="set-form__actions"><button type="submit" class="vbtn vbtn--primary vbtn--md">Send code</button></div></div><div class="set-form set-form__full" data-step="2" hidden><p class="set-intro set-form__full">We sent a 6-digit code to <strong data-set-email-out></strong>.</p><div class="bx-field set-form__full"><span class="bx-field__label" id="se-otp-label">Verification code</span><div class="set-otp" role="group" aria-labelledby="se-otp-label"><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 1" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 2" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 3" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 4" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 5" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="one-time-code" aria-label="OTP character 6" type="text" inputmode="numeric" value=""></div><div class="error" data-set-error="otp" hidden>Please enter the 6-digit code</div><div class="error" data-set-error="otp-wrong" hidden>That code is incorrect. Check your email and try again</div><div class="error" data-set-error="otp-expired" hidden>This code has expired. Request a new one</div></div><div class="set-form__actions"><button type="button" class="vbtn vbtn--ghost vbtn--md" data-set-back>Change email</button><button type="button" class="vbtn vbtn--secondary vbtn--md" data-set-resend>Resend code</button><button type="submit" class="vbtn vbtn--primary vbtn--md">Verify email</button></div></div></form>'.replace('EMAIL',r.email)))+fold('password','password','Password','Last changed Oct 12, 2026','<form class="set-form" data-set-form="password" novalidate><div class="status-banner status-banner--outline status-banner--compact status-banner--success set-form__full" data-set-success="password" role="status" hidden><span class="status-banner__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg></span><div class="status-banner__text"><p class="status-banner__body" data-set-success-text>Password updated. Use your new password the next time you log in.</p></div></div><div class="bx-field set-form__full"><label class="bx-field__label" for="sp-old">Current password</label><input class="profile-input" id="sp-old" type="password" autocomplete="current-password" data-set-field="old" aria-describedby="sp-old-err sp-old-wrong"><div class="error" id="sp-old-err" data-set-error="old" hidden>Please enter your current password</div><div class="error" id="sp-old-wrong" data-set-error="old-wrong" hidden>Your current password is incorrect</div></div><div class="bx-field"><label class="bx-field__label" for="sp-new">New password</label><input class="profile-input" id="sp-new" type="password" autocomplete="new-password" data-set-field="new" aria-describedby="sp-new-hint sp-new-err"><p class="set-hint" id="sp-new-hint">At least 8 characters, one capital letter and one number</p><div class="error" id="sp-new-err" data-set-error="new" hidden>Your new password does not meet the rules above</div></div><div class="bx-field"><label class="bx-field__label" for="sp-confirm">Confirm password</label><input class="profile-input" id="sp-confirm" type="password" autocomplete="new-password" data-set-field="confirm" aria-describedby="sp-confirm-err"><div class="error" id="sp-confirm-err" data-set-error="confirm" hidden>Passwords do not match</div></div><div class="set-form__actions"><button type="submit" class="vbtn vbtn--primary vbtn--md">Update Password</button></div></form>')+'</div>')+(r.access?TWOSTEP(r):
      '\n<section class="block" aria-label="Delete account"><div class="block__body"><div class="set-row">'+tile('delete')+'<span class="set-row__text"><span class="set-row__label">Delete account</span><span class="set-row__value">Removes your account and all its data. This cannot be undone.</span></span><button type="button" class="vbtn vbtn--ghost vbtn--sm bk-danger" data-bx-open="account-del-modal">Delete</button></div></div></section>\n');},
    Notifications:function(r){return card('Where we reach you','notifications','<div class="switch-list">'+(r.app===0?[]:[[1,'alerts','In the app','Even when you are not active in VeritEd']]).concat([[1,'email','By email',r.email]]).map(sw).join('')+'</div>')+
      card('What we tell you about','activity','<div class="switch-list">'+r.alerts.map(sw).join('')+'</div>')+'\n';},
    Referrals:function(r){return card('Your credit','transactions','<div class="ref-balance"><div class="ref-balance__text"><span class="ref-balance__label">Available to use or withdraw</span><span class="ref-balance__amount">$5.00</span><span class="set-hint" data-ref-hint hidden>Invite a friend to earn your first $5 credit</span></div><button type="button" class="vbtn vbtn--primary vbtn--md" data-bx-open="withdraw-modal" data-ref-withdraw>Withdraw</button></div><div class="scholar-rewards-stats ref-stats"><div class="scholar-rewards-stat" data-stat-icon="sessions"><span>Friends joined</span><strong data-ref-friends>1</strong></div><div class="scholar-rewards-stat" data-stat-icon="points"><span>Earned from invites</span><strong data-ref-earned>$5.00</strong></div><div class="scholar-rewards-stat" data-stat-icon="credit"><span>Credit used</span><strong>$0.00</strong></div></div>')+
      card('Invite friends','invite','<ol class="set-steps"><li class="set-steps__item"><span class="set-steps__title">Share your link</span><span class="set-steps__text">Invite as many friends as you like</span></li><li class="set-steps__item"><span class="set-steps__title">A friend signs up</span><span class="set-steps__text">They finish their first session</span></li><li class="set-steps__item"><span class="set-steps__title">You both get $5</span><span class="set-steps__text">The credit lands here</span></li></ol><div class="bx-field"><label class="bx-field__label" for="invite-link">Invitation link</label><div class="copy-field"><input class="profile-input" id="invite-link" type="text" readonly value="https://verited.com/auth/email-signup?referralCode='+r.code+'"><button type="button" class="vbtn vbtn--secondary vbtn--lg" data-copy="invite-link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg><span>Copy link</span></button></div></div>')+'\n';},
    Support:function(r){return '\n<section class="block"><div class="block__header"><h2 class="block__title" data-block-icon="support">New request</h2></div><div class="block__body"><form class="set-form" data-set-form="support" novalidate><div class="status-banner status-banner--outline status-banner--compact status-banner--success set-form__full" data-set-success="support" role="status" hidden><span class="status-banner__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg></span><div class="status-banner__text"><p class="status-banner__body" data-set-success-text></p></div></div><div class="bx-field"><label class="bx-field__label" for="su-topic">Topic</label><select class="profile-input" id="su-topic" data-set-field="topic" aria-describedby="su-topic-err"><option value="" disabled selected>Choose a topic</option>'+r.topics.map(function(x){return '<option>'+x+'</option>';}).join('')+'</select><div class="error" id="su-topic-err" data-set-error="topic" hidden>Please choose a topic</div></div><div class="bx-field"><label class="bx-field__label" for="su-session">Session ID (optional)</label><input class="profile-input" id="su-session" type="text" placeholder="VT-"></div><div class="bx-field set-form__full"><label class="bx-field__label" for="su-subject">Subject</label><input class="profile-input" id="su-subject" type="text" data-set-field="subject" aria-describedby="su-subject-err"><div class="error" id="su-subject-err" data-set-error="subject" hidden>Please add a subject</div></div><div class="bx-field set-form__full"><label class="bx-field__label" for="su-message">Message</label><textarea class="profile-input" id="su-message" rows="5" placeholder="Describe what happened" data-set-field="message" aria-describedby="su-message-err"></textarea><div class="error" id="su-message-err" data-set-error="message" hidden>Please describe your issue</div></div><div class="bx-field set-form__full"><span class="bx-field__label" id="su-files-label">Files (optional)</span><div class="set-attach"><button type="button" class="vbtn vbtn--secondary vbtn--sm" data-set-pick="su-files" aria-describedby="su-files-out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/></svg><span>Attach files</span></button><span class="set-attach__name" id="su-files-out" data-set-attach-out aria-live="polite">No file chosen</span><input type="file" multiple id="su-files" class="set-file" tabindex="-1" aria-labelledby="su-files-label" data-set-attach="su-files-out"></div></div><div class="set-form__actions set-form__line"><p class="set-hint set-form__note">We reply within 24 hours. Never send passwords or card numbers.</p><button type="submit" class="vbtn vbtn--primary vbtn--md">Send request</button></div></form></div></section>\n<section class="block"><div class="block__header"><h2 class="block__title" data-block-icon="tickets">My Requests</h2></div><div class="block__body"><table class="data-table data-table--tickets"><thead class="data-table__head"><tr class="data-table__row"><th class="data-table__cell" scope="col">Ticket No.</th><th class="data-table__cell" scope="col">Subject</th><th class="data-table__cell" scope="col">Status</th><th class="data-table__cell data-table__cell--date" scope="col">Date</th><th class="data-table__cell data-table__cell--action" scope="col"><span class="data-table__unit">Actions</span></th></tr></thead><tbody class="data-table__body" data-set-tickets>'+r.tickets.map(row).join('')+'</tbody></table>'+UI.empty('tickets',{attrs:'data-set-tickets-empty hidden'})+'</div></section>\n';}};
  var AFTER={'Profile-parent':'<dialog class="bx-modal" id="child-modal" aria-labelledby="child-modal-title"><form class="bx-modal__form" data-set-form="child" novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="child-modal-title">Add Child</h2></div><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button type="button" class="bx-upload" data-set-pick="child-photo"><span class="avatar avatar--lg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><img id="child-photo-img" data-set-child-img alt="" hidden></span><span class="bx-upload__label">Upload child\'s image</span></button><input type="file" accept="image/*" id="child-photo" class="set-file" tabindex="-1" aria-label="Choose a photo of your child" data-set-preview="child-photo-img" data-set-max-mb="5"><div class="error" id="child-photo-err" data-set-error="photo" role="alert" hidden>Photo must be a JPG or PNG under 5 MB</div><div class="set-form"><div class="bx-field"><label class="bx-field__label" for="child-first">First name</label><input class="profile-input" id="child-first" type="text" placeholder="Add child\'s name" data-set-field="first" aria-describedby="child-first-err"><div class="error" id="child-first-err" data-set-error="first" hidden>Please add your child\'s first name</div></div><div class="bx-field"><label class="bx-field__label" for="child-last">Last name</label><input class="profile-input" id="child-last" type="text" placeholder="Add child\'s last name" data-set-field="last" aria-describedby="child-last-err"><div class="error" id="child-last-err" data-set-error="last" hidden>Please add your child\'s last name</div></div><div class="bx-field"><label class="bx-field__label" for="child-grade">Grade</label><select class="profile-input" id="child-grade" data-set-field="grade" aria-describedby="child-grade-err"><option value="" disabled selected>Select grade</option><option>Elementary (K-5)</option><option>Middle (6-8)</option><option>High (9-12)</option><option>Undergraduate</option><option>Postgraduate</option></select><div class="error" id="child-grade-err" data-set-error="grade" hidden>Please select a grade</div></div></div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><button type="submit" class="vbtn vbtn--primary vbtn--md">Save</button></div></form></dialog><dialog class="bx-modal" id="child-del-modal" aria-labelledby="child-del-modal-title" aria-describedby="child-del-modal-desc"><form class="bx-modal__form" data-set-form="child-del" novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="child-del-modal-title">Delete child?</h2><p class="bx-modal__desc" id="child-del-modal-desc"><strong data-set-child-name>This child</strong> will be removed from your account. Their booking history stays in your Transactions.</p></div><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><button type="submit" class="vbtn vbtn--md bx-danger">Delete</button></div></form></dialog>',
    Referrals:'<dialog class="bx-modal" id="withdraw-modal" aria-labelledby="withdraw-modal-title" aria-describedby="withdraw-modal-desc"><form class="bx-modal__form" data-go="settings-support.html" novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="withdraw-modal-title">Withdrawal unavailable</h2><p class="bx-modal__desc" id="withdraw-modal-desc">Our system is temporarily short of funds. Please try again later, or if the issue persists, contact VeritEd Support.</p></div><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Close</button><button type="submit" class="vbtn vbtn--primary vbtn--md">Contact Support</button></div></form></dialog>',
    Security:'<dialog class="bx-modal" id="account-del-modal" aria-labelledby="account-del-modal-title" aria-describedby="account-del-modal-desc"><form class="bx-modal__form" data-go="../auth/login.html" novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="account-del-modal-title">Delete account?</h2><p class="bx-modal__desc" id="account-del-modal-desc">All your data, including your profile, transactions and messages, will be permanently deleted. This can’t be undone.</p></div><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><button type="submit" class="vbtn vbtn--md bx-danger">Delete</button></div></form></dialog>'};
  AFTER['Security-institution']=AFTER['Security-school-admin']=AFTER['Security-ops']='<dialog class="bx-modal" id="codes-modal" aria-labelledby="codes-modal-title" aria-describedby="codes-modal-desc"><div class="bx-modal__form"><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="codes-modal-title">Get new recovery codes?</h2><p class="bx-modal__desc" id="codes-modal-desc">You will see 8 new codes. Your old codes stop working right away.</p></div>'+AFTER.Security.match(/<button type="button" class="bx-modal__close".*?<\/button>/)[0]+'</div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><a class="vbtn vbtn--primary vbtn--md" href="?state=recovery-codes">Get new codes</a></div></div></dialog>';
  function inner(role,active){var r=SET[role]||SET.parent,b=BODY[active]||BODY.Security,after=AFTER[active+'-'+role]||AFTER[active]||'';
    return '<div class="dashboard-main pe-md-4">\n<div class="set-shell"><div class="set-content">'+b(r,role)+'\n</div></div>'+after+'\n</div>';}
  PARTS['settings-page']='<section class="d-md-flex">'+inner('parent','Security')+'</section>';
  ACTIVE['settings-page']=function(el,label,t){
    var role=t.getAttribute('data-role')||'parent';el.innerHTML=inner(staffRole(role),label);
    var box=document.createElement('div');box.innerHTML=PARTS['settings-side'];var side=box.firstElementChild;
    ACTIVE['settings-side'](side,label,{getAttribute:function(k){return k==='data-role'?role:null;},hasAttribute:function(){return false;}});
    var shell=el.querySelector('.set-shell');shell.insertBefore(side,shell.firstChild);
  };
})();
/* === Chat: <template data-part="chat" data-role="parent|learner|tutor|tutor-inst|ops"> (messages.html of every role; components.css "Chat") ===
   One chat UI for every role: the Chat History list on the left and the
   message pane (empty / "Select a conversation" / open thread with bubbles + composer) on the right. Only the people and the wording differ per role (CHAT below); parent and learner talk to their tutor,
   the tutor talks to families. ?state= variants (all roles): list, unread, thread, empty-thread, sending, failed, restricted,
   loading, error ([data-state-region], States: tutor). The phone back button is added by "Chat: phone back button".
   Institutional programs: tutor-inst (a tutor and program staff) and ops (program staff and their tutors). Their thread is tied to an
   assignment, opens with a record notice (r.notice) and links to the assignment (r.link). data-alt-role + data-alt-states="a b" on the
   template swap the role in those states: tutor/messages.html?state=program | program-empty. */
(function(){
  var TUTOR={who:'Akeem R.',sub:'Basic Math tutor',photo:'../assets/site/uploads/file-1779217111032.jpg',pick:'Pick a tutor from the list to read and send messages.',blank:'Book a session and your chat with the tutor opens here.',cta:['../booking/create.html','Book Session'],
    msgs:[['in','Hi! Jay did really well with fractions today.','4:48 PM'],['in','Great work today! I shared the worksheet for Thursday.','4:52 PM',['Fractions worksheet.pdf','PDF · 240 KB']],['out','Thank you! We will go through it on Wednesday.','4:55 PM · Read']],
    pending:'Can we move Thursday to 6:00 PM?',emptyNote:'Ask about homework, materials or your next session.',starters:['What should we prepare?','Can you share the worksheet?','Can we move a session?'],
    list:[['Akeem R.','Great work today! I shared the worksheet for Thursday.','4:52 PM',2],['Victor C.','See you on Thursday at 5:30 PM.','Yesterday',1],
      ['Chi C.','You: Thanks, we will practise the alphabet.','Nov 27',0],['Amara G.','The recording is ready in Classroom.','Nov 24',0]]};
  var CHAT={parent:TUTOR,learner:TUTOR,
    tutor:{who:'Charlesi Nolan',sub:'Parent of Jay · Basic Math',photo:'../assets/site/images/avatar-parent.webp',pick:'Pick a family from the list to read and send messages.',blank:'A chat opens here when a family books a session with you.',
      msgs:[['in','Hi Akeem! Could Jay have an extra session this week?','4:48 PM'],['in','Thursday at 5:30 PM would be ideal.','4:52 PM'],['out','Thursday works. I will share a fractions worksheet before then.','4:55 PM · Sent']],
      pending:'I have shared the worksheet for Thursday.',emptyNote:'Introduce yourself or share a plan for the first session.',starters:['Nice to meet you!','What would you like to focus on?','Here is the plan for our session'],
      list:[['Charlesi Nolan','Thursday at 5:30 PM would be ideal.','4:52 PM',2],['Maya Nolan','Thanks, see you on Thursday!','Yesterday',1],
        ['Daniel O.','You: Great progress on reading today.','Nov 27',0],['Priya S.','Can we move Monday to 4:00 PM?','Nov 24',0]]},
    'tutor-inst':{who:'Dana W.',sub:'Program Manager · #1047 · M8-04',thread:'program program-empty',empty:'program-empty',pick:'Pick a conversation to read and send messages.',blank:'Messages with program staff appear here.',
      link:['assignment.html','View assignment'],href:'messages.html?state=program',pending:'',
      emptyNote:'Ask about schedules, records or students in group M8-04.',starters:['Is any record missing?','Who is in the group this week?','I need to change a session'],
      notice:['Kept with the student record','Messages about Grade 8 Math Intervention are stored until Dec 20, 2027, then deleted. Only you and program staff are in this conversation. Parent contacts are not shared with tutors.'],
      msgs:[['in','Hi Michael, the record for Dec 8 (Session 17) is still missing. Can you add it before Thursday?','9:20 AM'],['out','Yes, I will submit it today. Ava T. was absent, so Thursday starts with a short recap.','9:34 AM · Read'],['in','Thanks. Please put the absence in the record too, so her minutes stay correct.','9:41 AM']],
      list:[['Dana W.','Thanks. Please put the absence in the record too, so her minutes stay correct.','9:41 AM',0]]},
    ops:{who:'Michael R.',sub:'Tutor · #1047 · M8-04 · Lincoln MS',home:'list',empty:'empty-thread',pick:'Pick a tutor to read and send messages about Grade 8 Math Intervention.',
      link:['assignment.html','View assignment'],href:'messages.html?state=thread',pending:'Is the Dec 8 record ready to review?',
      none:['No conversations yet','A conversation opens for each assignment when its tutor confirms.'],emptyNote:'Messages about assignment #1047 appear here.',starters:['Are you ready for the first session?','Please add the session record','Do you need any materials?'],
      notice:['Kept with the student record','Messages about Grade 8 Math Intervention are stored until Dec 20, 2027, then deleted. Only program staff and the assigned tutor are in this conversation.'],
      msgs:[['out','Hi Michael, the record for Dec 8 (Session 17) is still missing. Can you add it before Thursday?','9:20 AM · Read'],['in','Yes, I will submit it today. Ava T. was absent, so Thursday starts with a short recap.','9:34 AM'],['out','Thanks. Please put the absence in the record too, so her minutes stay correct.','9:41 AM · Delivered']],
      list:[['Michael R.','You: Thanks. Please put the absence in the record too, so her minutes stay correct.','9:41 AM',0],['Daniel R.','#1048 · M8-05: Both students joined on time today.','Yesterday',1],
        ['Priya N.','#1052 · M8-07: Can I see the interim scores for my group?','Dec 7',0],['Sarah K.','#1047 · ended Nov 12: The handover notes are in.','Nov 12',0]]}};
  var esc=function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
  var THREAD='thread empty-thread sending failed';
  var SEND='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M227.32 28.68a16 16 0 0 0-15.66-4.08h-.15L19.57 82.84a16 16 0 0 0-2.49 29.8L102 154l41.3 84.87a15.86 15.86 0 0 0 14.44 9.13q.69 0 1.38-.06a15.88 15.88 0 0 0 14-11.51l58.2-191.94v-.15a16 16 0 0 0-4-15.66m-69.49 203.17l-.05.14l-40.06-82.3l48-48a8 8 0 0 0-11.31-11.31l-48 48l-82.33-40.06h.14L216 40Z"/></svg>';
  var ALERT='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m-8-80V80a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0m20 36a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></svg>';
  var RECORD='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></svg>';
  var GLASS='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M192 112a80 80 0 1 1-80-80a80 80 0 0 1 80 80" opacity=".2"/><path d="m229.66 218.34l-50.06-50.06a88.21 88.21 0 1 0-11.32 11.31l50.06 50.07a8 8 0 0 0 11.32-11.32M40 112a72 72 0 1 1 72 72a72.08 72.08 0 0 1-72-72"/></g></svg>';
  var CAL='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z"/></svg>';
  var FILE='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></svg>';
  var CLIP='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M209.66,122.34a8,8,0,0,1,0,11.32l-82.05,82a56,56,0,0,1-79.2-79.21L147.67,35.73a40,40,0,1,1,56.61,56.55L105,193A24,24,0,1,1,71,159L154.3,74.38A8,8,0,1,1,165.7,85.6L82.39,170.31a8,8,0,1,0,11.27,11.36L192.93,81A24,24,0,1,0,159,47L59.76,147.68a40,40,0,1,0,56.53,56.62l82.06-82A8,8,0,0,1,209.66,122.34Z"/></svg>';
  /* under every bubble: the time, and for own messages the delivery status as an icon (its name is read out and shown on hover) */
  var STATUS={Sending:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z"/></svg>',Sent:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></svg>',Delivered:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M149.61,85.71l-89.6,88a8,8,0,0,1-11.22,0L10.39,136a8,8,0,1,1,11.22-11.41L54.4,156.79l84-82.5a8,8,0,1,1,11.22,11.42Zm96.1-11.32a8,8,0,0,0-11.32-.1l-84,82.5-18.83-18.5a8,8,0,0,0-11.21,11.42l24.43,24a8,8,0,0,0,11.22,0l89.6-88A8,8,0,0,0,245.71,74.39Z"/></svg>',Read:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M149.61,85.71l-89.6,88a8,8,0,0,1-11.22,0L10.39,136a8,8,0,1,1,11.22-11.41L54.4,156.79l84-82.5a8,8,0,1,1,11.22,11.42Zm96.1-11.32a8,8,0,0,0-11.32-.1l-84,82.5-18.83-18.5a8,8,0,0,0-11.21,11.42l24.43,24a8,8,0,0,0,11.22,0l89.6-88A8,8,0,0,0,245.71,74.39Z"/></svg>',Failed:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm-8,56a8,8,0,0,1,16,0v56a8,8,0,0,1-16,0Zm8,104a12,12,0,1,1,12-12A12,12,0,0,1,128,184Z"/></svg>'};
  var RETRY='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z"/></svg>';
  function icon(n){return '<span class="chat-status chat-status--'+n.toLowerCase()+'" role="img" aria-label="'+n+'" title="'+n+'">'+STATUS[n]+'</span>';}
  function meta(t){var p=t.split(' · ');return '<p class="chat-msg__meta">'+esc(p[0])+(p[1]?icon(p[1]):'')+'</p>';}
  function msg(d,bubble,foot){return '<div class="chat-msg chat-msg--'+d+'">'+bubble+foot+'</div>';}
  function pending(r,state,foot){return '<div class="chat-group chat-group--out chat-group--'+state+'" data-state-show="'+state+'" hidden><div class="chat-group__stack">'+msg('out','<p class="chat-bubble chat-bubble--out'+(state==='failed'?'':' chat-bubble--'+state)+'">'+esc(r.pending)+'</p>',foot)+'</div></div>';}
  /* messages in a row from one person = one .chat-group (their avatar once, at the last bubble); m[3] = [file name, type and size] */
  function groups(r){var g=[];r.msgs.forEach(function(m){if(g.length&&g[g.length-1][0][0]===m[0])g[g.length-1].push(m);else g.push([m]);});
    var face=UI.avatar(r.who,'avatar--xs',r.photo);
    return g.map(function(ms){var d=ms[0][0];return '<div class="chat-group chat-group--'+d+'">'+(d==='in'?face:'')+'<div class="chat-group__stack">'+ms.map(function(m){
      return msg(d,'<p class="chat-bubble chat-bubble--'+d+'">'+esc(m[1])+(m[3]?'<span class="chat-file"><span class="chat-file__icon">'+FILE+'</span><span class="chat-file__name">'+esc(m[3][0])+'</span><span class="chat-file__meta">'+esc(m[3][1])+'</span></span>':'')+'</p>',meta(m[2]));}).join('')+'</div></div>';}).join('');}
  function blank(kind,title,text,attrs,cta){return UI.empty(kind,{size:'fill',tag:'h2',title:esc(title),text:esc(text),attrs:attrs,cta:cta||'none'});}
  function html(r){
    var TH=r.thread||THREAD,LIST=r.thread?'':'list unread',EMPTY=r.empty||'empty-thread',SHOWN=(LIST+' '+TH).trim();
    /* home:"list" (ops): the list is the default screen and "empty" is its own state */
    var none=r.home?'data-state-show="empty" hidden':'data-state-hide="'+SHOWN+'"',some=r.home?'data-state-hide="empty"':'data-state-show="'+SHOWN+'" hidden',pick=r.home?'data-state-hide="empty '+TH+'"':'data-state-show="'+LIST+'" hidden';
    /* nothing at all: the list column goes away, one empty state takes the whole width */
    var hist=r.home?'data-state-hide="empty"':'data-state-show="'+SHOWN+' loading error" hidden';
    var none1=r.none?r.none[0]:'No messages yet',link=r.link||['my-bookings.html?state=detail','View booking'];
    var photo=UI.avatar(r.who,'avatar--md'+(r.photo?' avatar--status':''),r.photo);
    var notice=r.notice?'<div class="status-banner status-banner--brand"><span class="status-banner__icon">'+RECORD+'</span><div class="status-banner__text"><p class="status-banner__title">'+esc(r.notice[0])+'</p><p class="status-banner__body">'+esc(r.notice[1])+'</p></div></div>':'';
    var h='<section class="flex-1 pe-md-4 pe-0"><div></div><div class="d-flex ">'+
      '<div class="chat-history open" '+hist+'><div class=""><h2 class="visually-hidden">Conversations</h2><div class="margin-top-chat" data-state-region="chat history" data-state-rows="5">'+
      '<ul class="chat-list" aria-label="Conversations" '+some+'>'+
      r.list.map(function(c,i){
        var av=i===0?photo:UI.avatar(c[0],'avatar--md');
        var cls=i===0?' data-state-class="'+TH.split(' ').map(function(s){return s+':is-active';}).join(' ')+' unread:chat-item--unread"':c[3]?' data-state-class="unread:chat-item--unread"':'';
        return '<li><a class="chat-item" href="'+(r.href||'messages.html?state=thread')+'"'+cls+'>'+av+'<span class="chat-item__body"><span class="chat-item__name">'+esc(c[0])+'</span><span class="chat-item__last"'+(i===0?' data-state-text-'+EMPTY+'="No messages yet"':'')+'>'+esc(c[1])+'</span></span>'+
          '<span class="chat-item__side"><span class="chat-item__time">'+esc(c[2])+'</span>'+(c[3]?'<span class="chat-item__badge" aria-label="'+c[3]+' unread">'+c[3]+'</span>':'')+'</span></a></li>';}).join('')+
      '</ul></div></div></div>'+
      '<div class="flex-1 pe-md-4 pe-0"><div class="chat-messages px-md-4 px-2 ">'+
      '<div class="status-banner status-banner--danger" role="alert" data-state-show="restricted" hidden><span class="status-banner__icon">'+ALERT+'</span><div class="status-banner__text"><p class="status-banner__title">Chat restricted</p><p class="status-banner__body">Chat is temporarily restricted for 1 hour due to repeated off-platform contact attempts.</p></div></div>'+
      blank('messages',none1,r.none?r.none[1]:r.blank,none+' data-state-region="messages" data-state-rows="4"',r.cta?esc(r.cta[1])+'='+r.cta[0]:'')+
      blank('pick','Select a conversation',r.pick,pick)+
      '<div class="chat-thread" data-state-show="'+TH+'" hidden><div class="chat-thread__head">'+photo+'<div class="chat-thread__who"><h2 class="chat-thread__name">'+esc(r.who)+'</h2><p class="chat-thread__sub">'+esc(r.sub)+'</p></div><a class="vbtn vbtn--secondary vbtn--sm" href="'+link[0]+'">'+CAL+link[1]+'</a></div>'+
      '<div class="chat-thread__body" aria-live="polite">'+notice+'<div data-state-hide="'+EMPTY+'"><p class="chat-thread__day">Today</p>'+
      groups(r)+'</div>'+
      pending(r,'sending','<p class="chat-msg__meta" role="status">Now'+icon('Sending')+'</p>')+
      pending(r,'failed',icon('Failed')+'<p class="chat-msg__meta" role="alert"><span class="chat-msg__error">Not delivered</span><button type="button" class="chat-msg__retry">'+RETRY+'Retry</button></p>')+
      '<div class="chat-thread__empty" data-state-show="'+EMPTY+'" hidden><span class="chat-hello">'+photo+'</span><h3 class="empty-state__title">Say hello to '+esc(r.who)+'</h3><p class="empty-state__text">'+esc(r.emptyNote)+'</p>'+
      '<div class="chat-starters" role="group" aria-label="Suggested messages">'+r.starters.map(function(t){return '<button type="button" class="pill pill--outline pill--lg pill--interactive">'+esc(t)+'</button>';}).join('')+'</div></div></div>'+
      '<form class="chat-composer" action="#" onsubmit="return false"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" aria-label="Attach a file" data-state-disable="restricted">'+CLIP+'</button><label class="visually-hidden" for="chat-msg">Message</label><input class="chat-composer__input" id="chat-msg" type="text" placeholder="Type a message" autocomplete="off" data-state-disable="restricted"><button type="submit" class="vbtn vbtn--primary vbtn--icon vbtn--sm" aria-label="Send" data-state-disable="sending restricted">'+SEND+'</button></form></div>'+
      '</div></div></div></section>';
    return h;
  }
  /* search of the list, in the page header (page-head data-tools="chat-search", data-role="ops?"), shown while the list is */
  function search(label){return '<div class="page-search search-input position-relative"><input type="text" class="input-search" placeholder="Search by name" aria-label="'+label+'"><div class="search-image">'+GLASS+'</div></div>';}
  PARTS['chat-search']=search('Search conversations');
  PARTS['booking-search']=search('Search bookings by name');
  /* the same search field in a .list-filter row: <template data-part="list-search" data-label="Search students" data-placeholder="Search by name or ID"></template> */
  PARTS['list-search']=search('Search');
  ACTIVE['list-search']=function(el,_,t){var i=el.querySelector('input'),l=t.getAttribute('data-label'),p=t.getAttribute('data-placeholder');if(l)i.setAttribute('aria-label',l);if(p)i.placeholder=p;};
  ACTIVE['chat-search']=function(el,_,t){if(t.getAttribute('data-role')==='ops')el.setAttribute('data-state-hide','empty');else{el.setAttribute('data-state-show','list unread '+THREAD+' program program-empty');el.hidden=true;}};
  PARTS['chat']=html(CHAT.parent);
  ACTIVE['chat']=function(el,_,t){var alt=(t.getAttribute('data-alt-states')||'').split(/\s+/).some(window.ssState.is),r=CHAT[t.getAttribute(alt?'data-alt-role':'data-role')];if(r&&r!==CHAT.parent)el.innerHTML=html(r).replace(/^<section[^>]*>|<\/section>$/g,'');};
})();
/* === Recording player: <template data-part="rec-player" [data-length="60:00"]> static picture of a player (classroom of every role, ops/recordings.html; components.css ".rec-player"). It plays nothing. === */
PARTS['rec-player']='<div class="rec-player" role="group" aria-label="Session recording"><img class="rec-player__poster" src="../assets/video/step-1.jpg" alt=""><div class="rec-player__bar"><button type="button" class="rec-player__btn" aria-label="Play"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M240 128a15.74 15.74 0 0 1-7.6 13.51L88.32 229.65a16 16 0 0 1-16.2.3A15.86 15.86 0 0 1 64 216.13V39.87a15.86 15.86 0 0 1 8.12-13.82a16 16 0 0 1 16.2.3l144.08 88.14A15.74 15.74 0 0 1 240 128"/></svg></button><span class="rec-player__time">0:00 / <span data-length>60:00</span></span><span class="rec-player__track" aria-hidden="true"></span><button type="button" class="rec-player__btn" aria-label="Volume"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M155.51 24.81a8 8 0 0 0-8.42.88L77.25 80H32a16 16 0 0 0-16 16v64a16 16 0 0 0 16 16h45.25l69.84 54.31A8 8 0 0 0 160 224V32a8 8 0 0 0-4.49-7.19M144 207.64L84.91 161.69A7.94 7.94 0 0 0 80 160H32V96h48a7.94 7.94 0 0 0 4.91-1.69L144 48.36Zm54-106.08a40 40 0 0 1 0 52.88a8 8 0 0 1-12-10.58a24 24 0 0 0 0-31.72a8 8 0 0 1 12-10.58M248 128a79.9 79.9 0 0 1-20.37 53.34a8 8 0 0 1-11.92-10.67a64 64 0 0 0 0-85.33a8 8 0 1 1 11.92-10.67A79.83 79.83 0 0 1 248 128"/></svg></button><button type="button" class="rec-player__btn" aria-label="Full screen"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M216 48v48a8 8 0 0 1-16 0V56h-40a8 8 0 0 1 0-16h48a8 8 0 0 1 8 8M96 200H56v-40a8 8 0 0 0-16 0v48a8 8 0 0 0 8 8h48a8 8 0 0 0 0-16m112-48a8 8 0 0 0-8 8v40h-40a8 8 0 0 0 0 16h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8M96 40H48a8 8 0 0 0-8 8v48a8 8 0 0 0 16 0V56h40a8 8 0 0 0 0-16"/></svg></button></div></div>';
ACTIVE['rec-player']=function(el,_,t){var n=t.getAttribute('data-length');if(n)el.querySelector('[data-length]').textContent=n;};
/* === QR code: <template data-part="qr-code"> placeholder picture of a code (auth/mfa-setup.html; components.css "QR code"). It encodes nothing. === */
PARTS['qr-code']='<div class="qr-code" role="img" aria-label="QR code for your authenticator app"><svg viewBox="0 0 25 25" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M0 0h7v1h-7zM8 0h5v1h-5zM14 0h2v1h-2zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h3v1h-3zM12 1h2v1h-2zM15 1h2v1h-2zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM11 2h1v1h-1zM15 2h1v1h-1zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h3v1h-3zM13 3h2v1h-2zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h1v1h-1zM15 4h1v1h-1zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h2v1h-2zM12 5h5v1h-5zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM12 6h3v1h-3zM18 6h7v1h-7zM10 7h1v1h-1zM14 7h3v1h-3zM0 8h1v1h-1zM5 8h2v1h-2zM8 8h1v1h-1zM11 8h2v1h-2zM15 8h3v1h-3zM20 8h1v1h-1zM24 8h1v1h-1zM1 9h2v1h-2zM7 9h1v1h-1zM10 9h4v1h-4zM15 9h3v1h-3zM19 9h2v1h-2zM23 9h1v1h-1zM3 10h4v1h-4zM8 10h2v1h-2zM12 10h1v1h-1zM16 10h1v1h-1zM18 10h2v1h-2zM0 11h1v1h-1zM5 11h1v1h-1zM7 11h1v1h-1zM12 11h1v1h-1zM16 11h6v1h-6zM0 12h1v1h-1zM3 12h1v1h-1zM6 12h1v1h-1zM8 12h1v1h-1zM12 12h2v1h-2zM15 12h3v1h-3zM19 12h1v1h-1zM21 12h3v1h-3zM1 13h1v1h-1zM5 13h3v1h-3zM9 13h3v1h-3zM14 13h2v1h-2zM19 13h2v1h-2zM22 13h2v1h-2zM2 14h1v1h-1zM4 14h1v1h-1zM6 14h2v1h-2zM10 14h2v1h-2zM13 14h7v1h-7zM21 14h1v1h-1zM23 14h2v1h-2zM0 15h3v1h-3zM5 15h2v1h-2zM8 15h1v1h-1zM10 15h1v1h-1zM13 15h1v1h-1zM17 15h1v1h-1zM21 15h4v1h-4zM0 16h1v1h-1zM2 16h3v1h-3zM8 16h7v1h-7zM18 16h1v1h-1zM20 16h5v1h-5zM8 17h3v1h-3zM17 17h2v1h-2zM20 17h1v1h-1zM23 17h1v1h-1zM0 18h7v1h-7zM14 18h5v1h-5zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h3v1h-3zM12 19h1v1h-1zM16 19h2v1h-2zM22 19h3v1h-3zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h1v1h-1zM11 20h3v1h-3zM15 20h1v1h-1zM18 20h2v1h-2zM22 20h3v1h-3zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM11 21h1v1h-1zM14 21h2v1h-2zM17 21h5v1h-5zM23 21h1v1h-1zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM10 22h5v1h-5zM16 22h1v1h-1zM18 22h2v1h-2zM21 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h1v1h-1zM11 23h2v1h-2zM14 23h4v1h-4zM20 23h1v1h-1zM22 23h1v1h-1zM24 23h1v1h-1zM0 24h7v1h-7zM8 24h8v1h-8zM19 24h2v1h-2zM22 24h3v1h-3z"/></svg></div>';
/* === Date range filter: <template data-part="date-range" data-id="input id"> (My Bookings toolbar: learner / parent / tutor;
   components.css .range-input > .input-range + .date-image calendar glyph) === */
PARTS['date-range']='<div class="range-input position-relative"><input type="text" placeholder="Select dates" class="input-range" aria-label="Select date range"><div class="date-image"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M216 48v40H40V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8" opacity=".2"/><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-68-76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-88 40a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></g></svg></div></div>';
ACTIVE['date-range']=function(el,_,t){var i=el.querySelector('.input-range'),id=t.getAttribute('data-id');if(i&&id)i.id=id;['data-from','data-to'].forEach(function(n){if(i&&t.hasAttribute(n))i.setAttribute(n,t.getAttribute(n));});};
/* === My Bookings: card toolbar: status tabs left, search and dates right (data-tools; components.css ".bk-board") ===
   <template data-part="booking-head">; a tab without rows shows the shared empty state (data-size="fill"). */
/* class-stage (Classroom): one session, a scene per state: before, live, ended. data-name data-subject data-date data-time [data-student],
   data-states = states of the page that show the stage (default all; "recording" = ended with the video modal open) */
PARTS['class-stage']='<section class="class-stage"></section>';
ACTIVE['class-stage']=function(el,_,t){
  var g=function(n){return t.getAttribute('data-'+n)||'';},st=(g('states')||'before live ended recording').split(' '),name=g('name');
  var play='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M240 128a15.74 15.74 0 0 1-7.6 13.51L88.32 229.65a16 16 0 0 1-16.2.3A15.86 15.86 0 0 1 64 216.13V39.87a15.86 15.86 0 0 1 8.12-13.82a16 16 0 0 1 16.2.3l144.08 88.14A15.74 15.74 0 0 1 240 128"/></svg>';
  var facts='<dl class="class-stage__facts">'+[['Subject','subject'],['Date','date'],['Time','time'],['Student','student']].map(function(f){
    return g(f[1])?'<div class="class-stage__fact"><dt>'+f[0]+'</dt><dd>'+g(f[1])+'</dd></div>':'';}).join('')+'</dl>';
  function scene(on,mod,pill,time,action,hint){
    return '<div class="class-stage__scene '+mod+'" data-state-show="'+on+'" hidden><div class="class-stage__top">'+pill+'<span class="class-stage__time">'+time+'</span></div>'+
      '<div class="class-stage__main"><span class="class-stage__photo">'+UI.avatar(name,'avatar--2xl')+'</span><h2 class="class-stage__name">Session with '+name+'</h2>'+action+'<p class="class-stage__hint">'+hint+'</p></div>'+facts+'</div>';}
  var rec=st.indexOf('recording')>-1;
  el.setAttribute('aria-label','Session with '+name);el.setAttribute('data-state-show',st.join(' '));el.hidden=true;
  el.innerHTML=
    scene('before','class-stage__scene--mesh','<span class="pill pill--md pill--on-dark">Upcoming</span>','Starts in 55 min',
      '<button type="button" class="vbtn vbtn--on-dark vbtn--lg" disabled>Join class</button>','Join opens in 25 min')+
    scene('live','class-stage__scene--mesh class-stage__scene--live','<span class="pill pill--md pill--on-dark" data-live>Live now</span>','55 min left',
      '<a class="vbtn vbtn--on-dark vbtn--live vbtn--lg" href="classroom.html?state=live" data-live>Join class</a>','Trouble joining? <a href="settings-support.html">See the guide</a>')+
    scene(rec?'ended recording':'ended','class-stage__scene--quiet','<span class="pill pill--md pill--neutral">Ended</span>','60 min',
      '<button type="button" class="vbtn vbtn--primary vbtn--lg" data-bx-open="rec-modal"'+(rec?' data-state-click="recording"':'')+'>'+play+'Watch video</button>','The recording stays available for 30 days.');
};
PARTS['booking-head']='<div class="block__header block__header--tools"><div class="auth-tabs--sm" role="group" aria-label="Booking status">'+
  ['Active','Completed','Cancelled','Absent'].map(function(n,i){var k=n.toLowerCase();return '<button class="auth-tab'+(i?'':' auth-tab--active')+'" type="button" aria-pressed="'+!i+'" data-bx-filter="'+k+'" data-state-click="tab-'+k+'">'+n+'</button>';}).join('')+'</div></div>';
ACTIVE['booking-head']=function(el,_,t){var w=toolsEl(t);if(w)el.appendChild(w);};

/* Account menu and theme switch */
BLOCK_ICONS['theme']='<g fill="currentColor"><path d="M224 128a96 96 0 0 1-96 96V32a96 96 0 0 1 96 96" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24M40 128a88.11 88.11 0 0 1 80-87.63v175.26A88.11 88.11 0 0 1 40 128m96 87.63V40.37a88 88 0 0 1 0 175.26"/></g>';
BLOCK_ICONS['theme-light']='<g fill="currentColor"><path d="M184 128a56 56 0 1 1-56-56a56 56 0 0 1 56 56" opacity=".2"/><path d="M120 40V16a8 8 0 0 1 16 0v24a8 8 0 0 1-16 0m72 88a64 64 0 1 1-64-64a64.07 64.07 0 0 1 64 64m-16 0a48 48 0 1 0-48 48a48.05 48.05 0 0 0 48-48M58.34 69.66a8 8 0 0 0 11.32-11.32l-16-16a8 8 0 0 0-11.32 11.32Zm0 116.68l-16 16a8 8 0 0 0 11.32 11.32l16-16a8 8 0 0 0-11.32-11.32M192 72a8 8 0 0 0 5.66-2.34l16-16a8 8 0 0 0-11.32-11.32l-16 16A8 8 0 0 0 192 72m5.66 114.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32-11.32ZM48 128a8 8 0 0 0-8-8H16a8 8 0 0 0 0 16h24a8 8 0 0 0 8-8m80 80a8 8 0 0 0-8 8v24a8 8 0 0 0 16 0v-24a8 8 0 0 0-8-8m112-88h-24a8 8 0 0 0 0 16h24a8 8 0 0 0 0-16"/></g>';
BLOCK_ICONS['theme-dark']='<g fill="currentColor"><path d="M227.89 147.89A96 96 0 1 1 108.11 28.11a96.09 96.09 0 0 0 119.78 119.78" opacity=".2"/><path d="M233.54 142.23a8 8 0 0 0-8-2a88.08 88.08 0 0 1-109.8-109.8a8 8 0 0 0-10-10a104.84 104.84 0 0 0-52.91 37A104 104 0 0 0 136 224a103.1 103.1 0 0 0 62.52-20.88a104.84 104.84 0 0 0 37-52.91a8 8 0 0 0-1.98-7.98m-44.64 48.11A88 88 0 0 1 65.66 67.11a89 89 0 0 1 31.4-26A106 106 0 0 0 96 56a104.11 104.11 0 0 0 104 104a106 106 0 0 0 14.92-1.06a89 89 0 0 1-26.02 31.4"/></g>';
BLOCK_ICONS['theme-system']='<g fill="currentColor"><path d="M224 64v112a16 16 0 0 1-16 16H48a16 16 0 0 1-16-16V64a16 16 0 0 1 16-16h160a16 16 0 0 1 16 16" opacity=".2"/><path d="M208 40H48a24 24 0 0 0-24 24v112a24 24 0 0 0 24 24h160a24 24 0 0 0 24-24V64a24 24 0 0 0-24-24m8 136a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8Zm-48 48a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8"/></g>';
BLOCK_ICONS['logout']='<g fill="currentColor"><path d="M224 56v144a16 16 0 0 1-16 16H48V40h160a16 16 0 0 1 16 16" opacity=".2"/><path d="M120 216a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h64a8 8 0 0 1 0 16H56v160h56a8 8 0 0 1 8 8m109.66-93.66l-40-40a8 8 0 0 0-11.32 11.32L204.69 120H112a8 8 0 0 0 0 16h92.69l-26.35 26.34a8 8 0 0 0 11.32 11.32l40-40a8 8 0 0 0 0-11.32"/></g>';
BLOCK_ICONS['rating']='<g fill="currentColor"><path d="m229.06 108.79l-48.7 42l14.88 62.79a8.4 8.4 0 0 1-12.52 9.17L128 189.09l-54.72 33.65a8.4 8.4 0 0 1-12.52-9.17l14.88-62.79l-48.7-42A8.46 8.46 0 0 1 31.73 94l63.91-5.2l24.62-59.6a8.36 8.36 0 0 1 15.48 0l24.62 59.6l63.91 5.2a8.46 8.46 0 0 1 4.79 14.79" opacity=".2"/><path d="M239.18 97.26A16.38 16.38 0 0 0 224.92 86l-59-4.76l-22.78-55.09a16.36 16.36 0 0 0-30.27 0L90.11 81.23L31.08 86a16.46 16.46 0 0 0-9.37 28.86l45 38.83L53 211.75a16.38 16.38 0 0 0 24.5 17.82l50.5-31.08l50.53 31.08A16.4 16.4 0 0 0 203 211.75l-13.76-58.07l45-38.83a16.43 16.43 0 0 0 4.94-17.59m-15.34 5.47l-48.7 42a8 8 0 0 0-2.56 7.91l14.88 62.8a.37.37 0 0 1-.17.48c-.18.14-.23.11-.38 0l-54.72-33.65a8 8 0 0 0-8.38 0l-54.72 33.67c-.15.09-.19.12-.38 0a.37.37 0 0 1-.17-.48l14.88-62.8a8 8 0 0 0-2.56-7.91l-48.7-42c-.12-.1-.23-.19-.13-.5s.18-.27.33-.29l63.92-5.16a8 8 0 0 0 6.72-4.94l24.62-59.61c.08-.17.11-.25.35-.25s.27.08.35.25L153 91.86a8 8 0 0 0 6.75 4.92l63.92 5.16c.15 0 .24 0 .33.29s0 .4-.16.5"/></g>';
/* === Notifications popover (components.css ".bx-modal--popover", .notif-*): one dialog#notif-drawer per page, added by the bell
   wiring below, opened by every bell ([data-bx-open]) and anchored to it (bxPopover). Content = part "notif-panel" (data-role="parent|learner|tutor|ops"):
   head with count and close, Mark all read / Delete all, the list ([data-notif] behaviour, Settings JS), the empty state.
   <main data-notif-open> (notifications.html) and ?state=notifications open it on load; the ?state= names of the list
   apply only on notifications.html. Row icon and tone come from TYPES by the kind of event. === */
var notifDrawer;
(function(){
  var DOTS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>';
  var CLOSE='<button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg></button>';
  /* title → [BLOCK_ICONS key, tone of .block__icon--<tone>; '' = neutral] */
  var TYPES={
    'Session Created':['bookings','success'],'Session Rescheduled':['hours','warning'],'Session Cancelled':['unavailable','danger'],
    'Session reminder':['notifications','brand'],'New session request':['requests','brand'],'Absent for Session':['profile','danger'],
    'Support update':['support','brand'],'New message':['messages','brand'],'How was your session?':['rating','warning'],
    'Payment received':['transactions','success'],'Connect your Stripe account':['payouts','warning'],'Verification under review':['security',''],
    'No Tutor Assigned':['alerts','danger'],'Tutor Missed Session':['unavailable','danger'],'Missing Session Record':['documentation','warning']
  };
  function tile(k){var t=TYPES[k]||['info',''];
    return '<span class="block__icon'+(t[1]?' block__icon--'+t[1]:'')+'"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[t[0]]+'</svg></span>';}
  var DATA={
  ops:[
    [1,'No Tutor Assigned','Amelia Thomas and James Moore have been enrolled in Grade 8 Math Intervention for 9 days without a tutor.','2 hours ago'],
    [1,'New message','Michael R.: Yes, I will submit it today.','3 hours ago'],
    [0,'Tutor Missed Session','Marcus T. did not join the Dec 8, 4:00 PM session with Liam Wilson.','Yesterday'],
    [0,'Missing Session Record','Michael R. has not completed the record for the Dec 8 session with M8-04.','Yesterday']
  ],
  learner:[
    [1,'Session Created','Hello Maya Nolan, your online session with Alex Morgan is scheduled for Dec 4, 4:00 PM. Please confirm your attendance at least 2 hours before the start time.','2 hours ago'],
    [1,'Session Rescheduled','Your Algebra II session with Priya Shah has moved to Dec 6, 5:30 PM.','Yesterday'],
    [0,'Support update','Your request #1037 &ldquo;Refund for a cancelled session&rdquo; is now in progress.','Nov 26'],
    [0,'How was your session?','Rate your Chemistry session with Daniel Kim to help other families choose a tutor.','Nov 24'],
    [0,'Session Cancelled','Your Geometry session on Nov 20, 3:00 PM was cancelled by the tutor. The credit is back in your balance.','Nov 19']
  ],
  parent:[
    [1,'Session Created','Hello Charlesi Nolan, your online session with Alex Morgan is scheduled for Dec 4, 4:00 PM. Please confirm your attendance at least 2 hours before the start time.','2 hours ago'],
    [1,'Session Rescheduled','Your Algebra II session with Priya Shah has moved to Dec 6, 5:30 PM.','Yesterday'],
    [0,'Support update','Your request #1037 &ldquo;Refund for a cancelled session&rdquo; is now in progress.','Nov 26'],
    [0,'How was your session?','Rate your Chemistry session with Daniel Kim to help other families choose a tutor.','Nov 24'],
    [0,'Session Cancelled','Your Geometry session on Nov 20, 3:00 PM was cancelled by the tutor. The credit is back in your balance.','Nov 19']
  ],
  tutor:[
    [1,'Session Created','Hello Alex M., your online session with Jordan Lee (Algebra II) is scheduled for Dec 4, 4:00 PM. Please confirm your attendance at least 2 hours before the start time.','1 hour ago','Session Created: Algebra II with Jordan Lee-Montgomery, rescheduled from Thursday to Friday afternoon'],
    [1,'Session reminder','Your Chemistry session with Priya Shah starts tomorrow at 5:30 PM. You can join the classroom 30 minutes early.','3 hours ago'],
    [1,'New session request','The Kim family asked for a session on Dec 9, 6:00 PM (America/New_York), outside your availability. Add availability to accept it.','Yesterday'],
    [0,'Connect your Stripe account','Please connect your Stripe account through your VeritEd dashboard to enable seamless payouts.','Nov 28'],
    [0,'Payment received','Jordan Lee paid $35.00 for the Nov 27 Algebra II session. Your share of $29.75 is added to your available balance.','Nov 27'],
    [0,'Verification under review','Your identity verification is being reviewed. This usually takes 1-2 business days.','Nov 25'],
    [0,'Absent for Session','Daniel Kim was marked absent for the Geometry session on Nov 20, 3:00 PM.','Nov 20']
  ]};
  /* [unread, title, text (HTML), time, long title for ?state=long] */
  function item(it,n){
    var id='nm-'+n,toggle=it[0]?'Mark as Read':'Mark as unread';
    return '<li class="'+(it[0]?'notif-item notif-item--unread':'notif-item')+'">'+tile(it[1])+
      '<div class="notif-item__body"><div class="notif-item__head"><span class="notif-item__title"'+(it[4]?' data-state-text-long="'+it[4]+'"':'')+'>'+it[1]+'</span><span class="notif-item__dot" role="img" aria-label="'+(it[0]?'Unread':'Read')+'"></span></div><p class="notif-item__text">'+it[2]+'</p><span class="notif-item__time">'+it[3]+'</span></div>'+
      '<div class="act-menu-wrap"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-notif-menu aria-haspopup="menu" aria-expanded="false" aria-controls="'+id+'" aria-label="Actions for '+it[1]+'">'+DOTS+'</button>'+
      '<div class="act-menu" id="'+id+'" role="menu" hidden><button type="button" class="act-menu__item" role="menuitem" data-notif-act="toggle">'+toggle+'</button><button type="button" class="act-menu__item act-menu__item--danger" role="menuitem" data-notif-act="delete">Delete</button></div></div></li>';
  }
  var uid=0;
  /* "Very many" (?state=many): 30 rows of 128, grouped by day; the other 98 are only counted (data-notif-more on the list).
     Rows repeat the role's samples with other people, subjects and dates; one-off account notices appear once. */
  var MANY_MORE=98,PEOPLE=['Alex Morgan','Priya Shah','Daniel Kim','Jordan Lee','Nina Brooks','Omar Haddad'],
    SUBJECTS=['Algebra II','Chemistry','Geometry','English','Physics'],AHEAD=/^(Session Created|Session Rescheduled|New session request|Session reminder)$/;
  var DAYS=[
    ['Today',['12 min ago','38 min ago','1 hour ago','2 hours ago','3 hours ago','5 hours ago','7 hours ago','9 hours ago'],[2,2,2,2,2,2,2,2]],
    ['Yesterday',['9:40 PM','7:15 PM','6:02 PM','4:30 PM','2:48 PM','1:05 PM','11:20 AM','9:55 AM','8:10 AM'],[1,1,1,1,1,1,1,1,1]],
    ['Earlier',['Nov 29','Nov 29','Nov 28','Nov 27','Nov 26','Nov 25','Nov 24','Nov 22','Nov 21','Nov 19','Nov 17','Nov 15','Nov 12'],[-1,-1,-2,-3,-4,-5,-6,-8,-9,-11,-13,-15,-18]]
  ];
  function vary(it,c,day){
    var swap=function(s,list){return s.replace(new RegExp(list.join('|'),'g'),function(m){return list[(list.indexOf(m)+c)%list.length];});};
    var d=new Date(2026,11,2+day+(AHEAD.test(it[1])?3:0));
    return swap(swap(it[2],PEOPLE),SUBJECTS).replace(/(Nov|Dec) \d+/g,(d.getMonth()===11?'Dec ':'Nov ')+d.getDate()).replace(/#(\d+)/,function(m,n){return '#'+(n-c);});
  }
  function manyRows(role){
    var data=DATA[role]||DATA.parent,again=data.filter(function(it){return !/Stripe|Verification/.test(it[1]);}),i=0;
    return DAYS.map(function(g,gi){
      return '<li class="notif-day">'+g[0]+'</li>'+g[1].map(function(time,k){
        var first=i<data.length,j=first?i:(i-data.length)%again.length,it=first?data[j]:again[j],c=first?0:1+Math.floor((i-data.length)/again.length);i++;
        return item([gi===0&&k!==5&&k!==7?1:0,it[1],vary(it,c,g[2][k]),time],++uid);
      }).join('');
    }).join('')+'<li class="notif-more"><button type="button" class="vbtn vbtn--ghost vbtn--sm">Show earlier</button></li>';
  }
  /* title count: exact up to 99, then 99+ (screen readers get the real number) */
  UI.notifCount=function(el,total){if(el)el.innerHTML=!total?'':total>99?'<span aria-hidden="true">(99+)</span><span class="visually-hidden">('+total+')</span>':'('+total+')';};
  UI.notifMany=function(list){
    list.innerHTML=manyRows(list.getAttribute('data-role'));
    list.classList.add('notif-list--days');list.setAttribute('data-notif-more',MANY_MORE);
  };
  /* st: the list takes ?state= names (notifications.html only) */
  function inner(role,id,st){
    return '<div class="bx-modal__head"><h2 class="bx-modal__title" id="'+id+'"><span class="block__icon"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS.notifications+'</svg></span><span>Notifications <span data-notif-count></span></span></h2>'+CLOSE+'</div>'+
      '<div class="notif-toolbar"'+(st?' data-state-hide="error"':'')+'><button type="button" class="vbtn vbtn--ghost vbtn--sm" data-notif-all="read">Mark all read</button><button type="button" class="vbtn vbtn--ghost vbtn--sm" data-notif-all="delete">Delete all</button></div>'+
      '<div class="bx-modal__body"'+(st?' data-state-region="notifications" data-state-modes="error"':'')+'>'+
      '<ul class="notif-list" data-role="'+(role||'parent')+'" aria-labelledby="'+id+'"'+(st?' data-state-list':'')+'>'+(DATA[role]||DATA.parent).map(function(it){return item(it,++uid);}).join('')+'</ul>'+
      ''+UI.empty('notifications',{attrs:'data-notif-empty hidden'})+'</div>';
  }
  PARTS['notif-panel']='<div class="bx-modal__form" data-notif></div>';
  /* data-variant="many|empty": the two extreme states (design-system specimens) */
  ACTIVE['notif-panel']=function(el,_,t){
    el.innerHTML=inner(t.getAttribute('data-role'),'notif-title-'+(++uid),false);
    var v=t.getAttribute('data-variant'),list=el.querySelector('.notif-list');
    if(!v)return;   /* a specimen is not wired on every page, so the variant paints its own count and empty state */
    if(v==='many')UI.notifMany(list);else{list.innerHTML='';list.hidden=true;el.querySelector('[data-notif-empty]').hidden=false;}
    UI.notifCount(el.querySelector('[data-notif-count]'),list.querySelectorAll('.notif-item').length+(+list.getAttribute('data-notif-more')||0));
  };
  /* Anchors dialog.bx-modal--popover to the button that opened it. Sizes come from the --bx-pop-* tokens. Side: right of the
     anchor, else left, else below or above (phones: below or above only). openModal calls d._bxPlace once the dialog is shown. */
  function bxPopover(d){
    var anchor=null,shown=function(n){return !!n&&n.getClientRects().length>0;};
    function place(){
      if(!d.open)return;
      var cs=getComputedStyle(d),px=function(n){return parseFloat(cs.getPropertyValue(n))||0;};
      var edge=px('--bx-pop-edge'),gap=px('--bx-pop-gap'),pad=px('--pop-panel-radius')+px('--bx-pop-arrow-size')*.71;
      var vw=document.documentElement.clientWidth,vh=window.innerHeight,w=d.offsetWidth;
      var a=shown(anchor)?anchor:[].filter.call(document.querySelectorAll('[data-bx-open="'+d.id+'"]'),shown)[0];
      var set=function(n,v){d.style.setProperty(n,Math.round(v)+'px');};
      var clamp=function(v,lo,hi){return Math.max(lo,Math.min(v,hi));};
      var full=Math.min(px('--bx-pop-h'),vh-edge*2),r=a&&a.getBoundingClientRect(),side='none',top=edge,left=(vw-w)/2,max=full;
      if(r){
        var cx=r.left+r.width/2,cy=r.top+r.height/2,wide=window.matchMedia('(min-width:768px)').matches;
        if(wide&&vw-r.right-gap-edge>=w){side='right';left=r.right+gap;}
        else if(wide&&r.left-gap-edge>=w){side='left';left=r.left-gap-w;}
        else{side=vh-r.bottom>=r.top?'bottom':'top';left=clamp(cx-w/2,edge,vw-edge-w);
          max=Math.min(full,(side==='bottom'?vh-r.bottom:r.top)-gap-edge);}
      }
      set('--bx-pop-max-h',max);
      var h=d.offsetHeight;
      if(side==='right'||side==='left'){top=clamp(cy-pad,edge,vh-edge-h);max=Math.min(full,vh-edge-top);set('--bx-pop-max-h',max);set('--bx-pop-arrow',clamp(cy-top,pad,h-pad));}
      else if(r){top=side==='bottom'?r.bottom+gap:r.top-gap-h;set('--bx-pop-arrow',clamp(cx-left,pad,w-pad));}
      d.setAttribute('data-side',side);set('--bx-pop-top',top);set('--bx-pop-left',left);
    }
    d._bxPrep=function(o){anchor=o;};
    d._bxPlace=place;
    window.addEventListener('resize',place);window.addEventListener('load',place);
    if(window.ResizeObserver)new ResizeObserver(place).observe(d);   /* rows deleted or swapped: keep the arrow on the anchor */
  }
  notifDrawer=function(role,st){
    var d=document.createElement('dialog');d.className='bx-modal bx-modal--popover';d.id='notif-drawer';d.setAttribute('aria-labelledby','notif-title');
    d.innerHTML='<div class="bx-modal__form" data-notif>'+inner(role,'notif-title',st)+'</div>';document.body.appendChild(d);bxPopover(d);
  };
})();

/* === Booking flow parts (booking/*; components.css "Booking flow") ===
   booking-steps    data-step="request|tutor|review|done": progress of the three steps; done steps link back
   booking-foot     data-back data-back-label data-next-label [data-go] [data-next-hook="data-bx-pay"] [data-next-type="submit"] [data-hint]:
                    Back left, what is missing, the one primary button right
   booking-summary  data-step="request|tutor|review": "Your booking", filled in step by step
   tutor-list       tutors who match; tutor-intro the picked one; tutor-sheet drawer with the full profile
   slot-picker      date picker + start times; the calendar's data-* (today, min, max, selected, slots, leave, month) go on the template */
var FLOW_ICO={user:'M230.92 212c-15.23-26.33-38.7-45.21-66.09-54.16a72 72 0 1 0-73.66 0c-27.39 8.94-50.86 27.82-66.09 54.16a8 8 0 1 0 13.85 8c18.84-32.56 52.14-52 89.07-52s70.23 19.44 89.07 52a8 8 0 1 0 13.85-8M72 96a56 56 0 1 1 56 56a56.06 56.06 0 0 1-56-56',calendar:'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z',chat:'M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z',copy:'M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z',check:'M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z',trash:'M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z',plus:'M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z',star:'M234.29 114.85l-45 38.83L203 211.75a16.4 16.4 0 0 1-24.5 17.82L128 198.49l-50.53 31.08A16.4 16.4 0 0 1 53 211.75l13.76-58.07l-45-38.83A16.46 16.46 0 0 1 31.08 86l59-4.76l22.76-55.08a16.36 16.36 0 0 1 30.27 0l22.75 55.08l59 4.76a16.46 16.46 0 0 1 9.37 28.86Z'};
function flowIco(k){return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="'+FLOW_ICO[k]+'"/></svg>';}
var BF_TUTORS=[
  {name:'Akeem R.',photo:'../assets/site/uploads/file-1779217111032.jpg',school:'University of Cincinnati',line:'Business Analytics at University of Cincinnati',price:5,rating:'4.6',reviews:'1 review',
   about:'I am a Math tutor with a Masters degree.',link:'verited.com/t/akeem-r-3',
   hours:[['Sunday','04:00 AM – 05:00 AM'],['Monday','01:00 AM – 06:00 PM'],['Tuesday','06:00 AM – 06:00 PM'],['Wednesday','03:00 AM – 06:00 PM'],['Thursday','12:30 PM – 01:30 PM<br>11:00 AM – 12:00 PM'],['Friday','06:00 AM – 06:00 PM']],
   review:{name:'Charlesi N',photo:'../assets/site/images/avatar-parent.webp',when:'6 months ago',text:'Great session'}},
  {name:'Victor C.',photo:'../assets/site/uploads/file-1736852381277.jpeg',school:'Harrisburg Area Community College',line:'Harrisburg Area Community College',price:1,reviews:'No reviews yet',
   about:'I help students read, write and speak Georgian.',link:'verited.com/t/victor-c',hours:[['Monday','05:30 PM – 09:30 PM'],['Thursday','07:00 PM – 09:30 PM'],['Friday','05:30 PM – 08:00 PM']]}];
function bfMoney(n){return '$'+n.toFixed(2);}
function bfKv(rows){return '<dl class="kv-list">'+rows.map(function(r){return '<div class="kv-list__row'+(r[2]||'')+'"><dt class="kv-list__label">'+r[0]+'</dt><dd class="kv-list__value">'+r[1]+'</dd></div>';}).join('')+'</dl>';}
/* 07:00 PM -> 08:00 PM */
UI.booking={tutors:BF_TUTORS,money:bfMoney,ico:flowIco};
function bfEnd(t){var h=+t.slice(0,2),pm=/PM/.test(t);if(h===11)pm=!pm;h=h%12+1;return (h<10?'0':'')+h+t.slice(2,6)+(pm?'PM':'AM');}
UI.flowSteps=function(nav,n){
  var all=[['Request','create.html','Maya N. · Georgian'],['Tutor and time','match.html','Akeem R. · 1 session'],['Review and pay','review.html','']];
  nav.setAttribute('aria-label',n<3?'Booking, step '+(n+1)+' of 3':'Booking, all 3 steps done');
  nav.querySelector('.flow-steps__now').textContent=n<3?'Step '+(n+1)+' of 3 · '+all[n][0]:'All 3 steps done';
  nav.querySelector('.flow-steps__list').innerHTML=all.map(function(s,i){
    var done=i<n,back=done&&n<3,tag=back?'a':'span';
    return '<li class="flow-steps__item'+(done?' is-done':i===n?' is-current':'')+'"'+(i===n?' aria-current="step"':'')+'><'+tag+' class="flow-steps__link"'+(back?' href="../booking/'+s[1]+'"':'')+'><span class="flow-steps__track" aria-hidden="true"></span><span class="flow-steps__text">'+flowIco('check')+'<span class="flow-steps__label">'+s[0]+'</span>'+(back&&s[2]?'<span class="flow-steps__value">'+s[2]+'</span>':'')+'</span></'+tag+'></li>';}).join('');
};
PARTS['booking-steps']='<nav class="flow-steps"><p class="flow-steps__now"></p><ol class="flow-steps__list"></ol></nav>';
ACTIVE['booking-steps']=function(el,_,t){UI.flowSteps(el,['request','tutor','review','done'].indexOf(t.getAttribute('data-step')));};
PARTS['booking-foot']='<div class="booking-flow__foot"><a class="vbtn vbtn--secondary vbtn--md"></a><p class="booking-flow__hint" role="status" data-bf-hint></p><button type="button" class="vbtn vbtn--primary vbtn--md" data-bf-next><span></span></button></div>';
ACTIVE['booking-foot']=function(el,_,t){
  var A=function(k){return t.getAttribute('data-'+k);},b=el.firstElementChild,n=el.lastElementChild;
  b.href=A('back');b.textContent=A('back-label');n.firstChild.textContent=A('next-label');el.children[1].textContent=A('hint')||'';
  if(A('go'))n.setAttribute('data-go',A('go'));if(A('next-hook'))n.setAttribute(A('next-hook'),'');if(A('next-type'))n.type=A('next-type');
};
/* one start time: '' open, 'current' the session's present time */
UI.slotCard=function(time,st){
  return '<button class="slot-card'+(st==='current'?' is-current':' pointer')+' r-btn" type="button"'+(st?' disabled':' aria-pressed="false"')+' data-slot="'+time+'"><span class="slot-time">'+time+'</span><span class="slot-duration">60 min</span><span class="slot-status-label">'+(st==='current'?'Current time':'')+'</span></button>';};
UI.bookedSlot=function(label,time,key){
  return '<div class="bk-when"><div class="bk-when__text"><p class="bk-when__date">'+label+'</p><p class="bk-when__time">'+time+' – '+bfEnd(time)+'</p></div>'+(key?'<button type="button" class="vbtn vbtn--secondary vbtn--sm vbtn--icon" data-bf-remove="'+key+'" aria-label="Remove session, '+label+', '+time+'" title="Remove session">'+flowIco('trash')+'</button>':'')+'</div>';};
UI.tutorRow=function(t){return '<div class="bx-person">'+UI.avatar(t.name,'avatar--lg',t.photo)+'<div class="bx-person__body"><div class="bx-person__name">'+t.name+'</div><div class="bx-person__meta">Georgian · $'+t.price+'/hr</div></div></div>';};
PARTS['booking-summary']='<aside class="booking-summary" aria-labelledby="booking-summary-title"><h2 class="block__title" id="booking-summary-title" data-block-icon="bookings">Your booking</h2></aside>';
ACTIVE['booking-summary']=function(el,_,t){
  var step=t.getAttribute('data-step'),one=BF_TUTORS[0],day='Thursday, November 26, 2026';
  var row=function(k,l,v){return '<div class="kv-list__row"><dt class="kv-list__label">'+l+'</dt><dd class="kv-list__value'+(v?'':' is-empty')+'" data-sum="'+k+'">'+(v||'Not chosen yet')+'</dd></div>';};
  var on=step!=='request',req='<dl class="kv-list">'+row('who','For',on&&UI.avatar('Maya N.','avatar--sm','../assets/site/images/avatar-learner.webp')+'Maya N.')+row('subject','Subject',on&&'Georgian')+row('level','Level',on&&'High School (9 - 12)')+row('start','Start',on&&'Thu, Nov 26, 2026')+(on?'':row('tutor','Tutor')+row('sessions','Sessions'))+'</dl>';
  var total=function(n,l){return bfKv([[l,bfMoney(n),' kv-list__row--total']]);};
  el.insertAdjacentHTML('beforeend',step==='request'?req:step==='tutor'?
    req+'<div class="booking-summary__tutor" data-sum-tutor>'+UI.tutorRow(one)+'</div><div class="booking-summary__list" data-sum-list aria-live="polite"></div><div data-sum-total>'+total(0,'Total')+'</div>':
    UI.tutorRow(one)+'<div class="booking-summary__list"><p class="section-label">Sessions (1)</p>'+UI.bookedSlot(day,'07:00 PM')+'</div>'+bfKv([['Session fee (1)',bfMoney(one.price)],['Total payable',bfMoney(one.price),' kv-list__row--total']]));
};
PARTS['tutor-list']='<section class="tutor-list" aria-label="Tutors for Georgian"></section>';
ACTIVE['tutor-list']=function(el){
  el.innerHTML='<p class="section-label">2 tutors for Georgian</p>'+BF_TUTORS.map(function(t,i){
    return '<button type="button" class="bx-person bx-person--pick'+(i?'':' is-active')+'" data-bf-tutor="'+i+'" aria-pressed="'+!i+'">'+UI.avatar(t.name,'avatar--xl',t.photo)+'<span class="bx-person__body"><span class="bx-person__name">'+t.name+'</span><span class="bx-person__meta">'+t.school+'</span><span class="bx-person__meta">English'+(t.rating?' · '+t.rating+' of 5':' · New')+'</span><span class="bx-person__meta">Next: Nov 26, 07:00 PM</span><span class="bx-person__price">$'+t.price+'/hr</span></span></button>';}).join('');
};
UI.tutorIntro=function(t){
  return UI.avatar(t.name,'avatar--2xl',t.photo)+'<div class="tutor-intro__body"><h2 class="tutor-intro__name">'+t.name+'</h2><p class="tutor-intro__line">'+t.line+'</p><p class="tutor-intro__meta"><b>$'+t.price+'/hr</b>'+(t.rating?'<span class="rating">'+flowIco('star')+t.rating+'</span>':'')+'<span>'+t.reviews+'</span><span>English</span></p></div>'+
    '<div class="tutor-intro__actions"><a class="vbtn vbtn--secondary vbtn--sm" href="../parent/messages.html" aria-label="Chat with '+t.name+'">'+flowIco('chat')+'Chat</a><button type="button" class="vbtn vbtn--secondary vbtn--sm" data-bx-open="tutor-sheet">'+flowIco('user')+'Full profile</button></div>';};
PARTS['tutor-intro']='<div class="tutor-intro"></div>';
ACTIVE['tutor-intro']=function(el){el.innerHTML=UI.tutorIntro(BF_TUTORS[0]);};
UI.tutorSheet=function(t){
  var stars='',sec=function(l,b){return '<div class="bx-modal__section"><h3 class="section-label">'+l+'</h3>'+b+'</div>';},r=t.review;for(var i=0;i<5;i++)stars+='<span class="rating-display__star'+(i<4?' is-on':'')+'">'+flowIco('star')+'</span>';
  return sec('About','<p class="block-intro">'+t.about+'</p>')+
    bfKv([['Subjects','Georgian'],['Education',t.school],['Languages','English'],['Profile link',t.link+'<button type="button" class="kv-list__copy" data-copy="https://'+t.link+'" aria-label="Copy profile link" title="Copy profile link">'+flowIco('copy')+'</button>']])+
    sec('Availability',t.hours?bfKv(t.hours):'<p class="bx-modal__empty">No weekly hours yet</p>')+
    sec('Reviews',r?'<div class="bx-person">'+UI.avatar(r.name,'avatar--lg',r.photo)+'<div class="bx-person__body"><div class="bx-person__name">'+r.name+'</div><div class="bx-person__meta">'+r.when+'</div></div></div><div class="rating-display"><div class="rating-display__row"><span class="rating-display__stars" role="img" aria-label="'+t.rating+' of 5 stars">'+stars+'</span><span class="rating-display__text">'+t.rating+' of 5</span></div></div><p class="block-intro">'+r.text+'</p>':'<p class="bx-modal__empty">No reviews yet</p>');};
PARTS['tutor-sheet']='<dialog class="bx-modal bx-modal--drawer" id="tutor-sheet" aria-labelledby="tutor-sheet-title"><div class="bx-modal__form"><div class="bx-modal__head"><h2 class="bx-modal__title" id="tutor-sheet-title"></h2><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg></button></div><div class="bx-modal__body"></div></div></dialog>';
ACTIVE['tutor-sheet']=function(el){el.querySelector('.bx-modal__title').textContent=BF_TUTORS[0].name;el.querySelector('.bx-modal__body').innerHTML=UI.tutorSheet(BF_TUTORS[0]);};
PARTS['slot-picker']='<div class="slot-picker"><section class="mcal mcal--picker mcal--inset" aria-labelledby="slot-cal-title" data-mcal-picker><div class="block__header"><h3 class="block__title" id="slot-cal-title" data-block-icon="calendar" aria-live="polite">Calendar</h3><div class="block__actions mcal__nav"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-mcal-prev aria-label="Previous month"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z"/></svg></button><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-mcal-next aria-label="Next month"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="m181.66 133.66l-80 80a8 8 0 0 1-11.32-11.32L164.69 128L90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32"/></svg></button></div></div><div class="mcal__body"><div class="mcal__month"><div class="mcal__grid" role="grid" aria-labelledby="slot-cal-title"><div class="mcal__dow" role="row"></div><div class="mcal__weeks" role="rowgroup"></div></div></div><ul class="mcal__legend" aria-label="Legend"><li class="mcal__legend-item"><span class="mcal__mark" aria-hidden="true"></span>Available</li><li class="mcal__legend-item"><span class="mcal__mark mcal__mark--leave" aria-hidden="true"></span>On leave</li><li class="mcal__legend-item"><span class="mcal__mark mcal__mark--none" aria-hidden="true"></span>No slots</li><li class="mcal__legend-item"><span class="mcal__mark mcal__mark--today" aria-hidden="true"></span>Today</li></ul></div></section><div class="slot-picker__times"><div><h3 class="bx-slots-day" data-bx-day>Select a date</h3><p class="bx-slots-count" data-bx-count></p></div><div class="slot-grid" hidden></div>'+UI.empty('times',{size:'sm',attrs:'data-slots-empty role="status"'})+'<p class="bx-tz"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.12 104.12 0 0 0 128 24m87.62 96h-39.83c-1.79-36.51-15.85-62.21-27.4-76.84A88.19 88.19 0 0 1 215.62 120M128 215.16c-9.73-10.54-27.4-35.36-29.75-79.16h59.5c-2.35 43.8-20.02 68.62-29.75 79.16M98.25 120C100.6 76.2 118.27 51.38 128 40.84c9.73 10.54 27.4 35.36 29.75 79.16Zm11.36-76.84C98.06 57.79 84 83.49 82.21 120H42.38a88.19 88.19 0 0 1 67.23-76.84M42.38 136h39.83c1.79 36.51 15.85 62.21 27.4 76.84A88.19 88.19 0 0 1 42.38 136m104 76.84c11.55-14.63 25.61-40.33 27.4-76.84h39.83a88.19 88.19 0 0 1-67.22 76.84Z"/></svg><span>Times shown in <b>Africa/Abidjan</b> <a href="https://www.verited.com/dashboard/setting">Change</a></span></p></div></div>';
ACTIVE['slot-picker']=function(el,_,t){
  var c=el.firstElementChild;['today','min','max','selected','slots','leave','month'].forEach(function(k){var v=t.getAttribute('data-'+k);if(v)c.setAttribute('data-'+k,v);});
};

/* === Sign-up progress: <template data-part="signup-steps" data-step="1|2|3"> (auth/signup*, auth/otp*, tutor/signup-*; components.css "Auth form card") === */
PARTS['signup-steps']='<nav class="booking-stepper" aria-label="Sign-up steps"><div class="booking-step" data-step="account"><div class="booking-step-circle">1</div><span class="booking-step-label">Account</span></div><div class="booking-step" data-step="details"><div class="booking-step-circle">2</div><span class="booking-step-label">Your details</span></div><div class="booking-step" data-step="verify"><div class="booking-step-circle">3</div><span class="booking-step-label">Verification</span></div></nav>';
function signupSteps(nav,n){
  nav.setAttribute('aria-label','Sign-up, step '+n+' of 3');
  [].forEach.call(nav.querySelectorAll('.booking-step'),function(s,i){
    if(i+1<n)s.classList.add('done');
    if(i+1===n){s.classList.add('active');s.setAttribute('aria-current','step');}});
}
ACTIVE['signup-steps']=function(el,_,t){signupSteps(el,+t.getAttribute('data-step')||1);};
/* Sign-up step 2 card: <template data-part="signup-details" data-email data-go [data-name] [data-phone] [data-consent]> (the last three = filled screen) */
PARTS['signup-details']='<article class="login-card"><span class="login-card__brand"><img src="../assets/site/images/verited-logo.svg" alt="VeritEd"></span><nav class="booking-stepper" aria-label="Sign-up steps"><div class="booking-step" data-step="account"><div class="booking-step-circle">1</div><span class="booking-step-label">Account</span></div><div class="booking-step" data-step="details"><div class="booking-step-circle">2</div><span class="booking-step-label">Your details</span></div><div class="booking-step" data-step="verify"><div class="booking-step-circle">3</div><span class="booking-step-label">Verification</span></div></nav><header class="login-card__head"><h1 class="login-card__title">Welcome to VeritEd</h1><p class="login-card__lead">Tell us who you are to finish the account for <strong></strong>.</p></header><div class="login-card__body"><div class="bx-field"><label class="bx-field__label" for="f-1-B22">Full name</label><input class="profile-input" type="text" required="" value="" id="f-1-B22" autocomplete="name"></div><div class="bx-field"><label class="bx-field__label" for="f-2-B28">Phone number</label><div class="react-tel-input"><input class="tel-field" placeholder="" type="tel" value="" id="f-2-B28" autocomplete="tel"><div class="tel-country"></div></div></div><div class="check-row check-row--muted"><input class="consent-check" id="smsConsentCheckbox" type="checkbox"><label for="smsConsentCheckbox">Text me booking confirmations, reminders and session updates from VeritEd. Message frequency varies. Message and data rates may apply. Reply STOP to opt out, HELP for help. <a class="link-legal" href="../public/terms-services.html">Terms</a> and <a class="link-legal" href="../public/privacy-policy.html">Privacy Policy</a>.</label></div><button class="vbtn vbtn--primary vbtn--lg vbtn--block" type="button" data-go="">Create an account</button></div><p class="login-card__foot">Already have an account? <a class="link-legal" href="../auth/login.html">Log in</a></p></article>';
ACTIVE['signup-details']=function(el,_,t){
  var A=function(n){return t.getAttribute('data-'+n)||'';},f=el.querySelectorAll('.bx-field input');
  signupSteps(el.querySelector('.booking-stepper'),2);
  el.querySelector('.login-card__lead strong').textContent=A('email');
  f[0].setAttribute('value',A('name'));f[1].setAttribute('value',A('phone')||'+1');
  if(t.hasAttribute('data-consent'))el.querySelector('.consent-check').setAttribute('checked','');
  el.querySelector('.vbtn--primary').setAttribute('data-go',A('go'));
};
/* Sign-up step 3 card: <template data-part="signup-code" data-email data-go> */
PARTS['signup-code']='<article class="login-card"><span class="login-card__brand"><img src="../assets/site/images/verited-logo.svg" alt="VeritEd"></span><nav class="booking-stepper" aria-label="Sign-up steps"><div class="booking-step" data-step="account"><div class="booking-step-circle">1</div><span class="booking-step-label">Account</span></div><div class="booking-step" data-step="details"><div class="booking-step-circle">2</div><span class="booking-step-label">Your details</span></div><div class="booking-step" data-step="verify"><div class="booking-step-circle">3</div><span class="booking-step-label">Verification</span></div></nav><header class="login-card__head"><h1 class="login-card__title">Enter your verification code</h1><p class="login-card__lead">We sent a 4-digit code to <strong></strong>.</p></header><div class="login-card__body"><div class="set-otp" role="group" aria-label="4-digit code"><input class="otp-input" autocomplete="one-time-code" aria-label="Digit 1 of 4" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="off" aria-label="Digit 2 of 4" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="off" aria-label="Digit 3 of 4" type="text" inputmode="numeric" value=""><input class="otp-input" autocomplete="off" aria-label="Digit 4 of 4" type="text" inputmode="numeric" value=""></div><button class="vbtn vbtn--primary vbtn--lg vbtn--block" type="button" data-go="">Verify</button></div><p class="login-card__foot">Didn’t receive the code? <a class="link-legal" href="https://www.verited.com/auth/otp">Resend OTP</a></p><p class="login-card__legal">By continuing with sign up, you agree to VeritEd\'s <a class="link-legal" href="../public/privacy-policy.html">privacy policy</a> and <a class="link-legal" href="../public/terms-services.html">terms of service</a>.</p></article>';
ACTIVE['signup-code']=function(el,_,t){
  signupSteps(el.querySelector('.booking-stepper'),3);
  el.querySelector('.login-card__lead strong').textContent=t.getAttribute('data-email')||'';
  el.querySelector('.vbtn--primary').setAttribute('data-go',t.getAttribute('data-go')||'');
};

/* === Calendar card: <template data-part="mcal"> (parent / learner / tutor calendar.html; components.css "Month calendar (.mcal)") ===
   One card for every role: header (title, Month / Week / Day, Today, ‹ ›, CTA), the month grid (Sunday-first weeks, days of the next / previous month = .mcal__day--out),
   the floating "No sessions" banner (?state=empty; its X hides it until reload), the phone agenda and the phone CTA. The views, today / now and status live in the
   "Calendar: month, week and day views" script further down; a click on any session opens the shared #booking-detail modal (Booking extras).
   Template attributes (everything that differs per role):
     data-role      parent | learner | tutor → [data-mcal-role] on the card (the detail modal's wording and actions follow it)
     data-cta       CTA label (header, phone footer and empty card), e.g. "Book Session" / "Set availability"
     data-cta-href  CTA link
     data-today     "YYYY-MM-DD" today, data-now "HH:MM" now (passed to the card), data-month "YYYY-MM" shown month (default: today's)
   Template children = the sessions, one element per chip, placed into its day by data-date:
     <a class="cal-event" href="(no-JS / new-tab target)" data-date data-subject data-cat data-who data-start data-end
        [data-for] [data-price] [data-id] [data-state-show|hide|click …] hidden?></a>   (empty: time label + "Subject · Who" are written here)
     <span class="cal-more" data-date …>+1 more</span>  */
var MCAL_HEAD='<section class="block mcal" aria-labelledby="mcal-title" data-mcal><div class="block__header"><h2 class="block__title" id="mcal-title" data-block-icon="calendar"></h2><div class="block__actions mcal__nav"><div class="auth-tabs--sm" role="group" aria-label="Calendar view"><button class="auth-tab auth-tab--active" type="button" data-mcal-view="month" aria-pressed="true">Month</button><button class="auth-tab" type="button" data-mcal-view="week" aria-pressed="false">Week</button><button class="auth-tab" type="button" data-mcal-view="day" aria-pressed="false">Day</button></div><button class="mcal__today vbtn vbtn--secondary vbtn--sm" type="button">Today</button><button class="vbtn vbtn--ghost vbtn--icon vbtn--sm" type="button" aria-label="Previous month"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z"/></svg></button><button class="vbtn vbtn--ghost vbtn--icon vbtn--sm" type="button" aria-label="Next month"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="m181.66 133.66l-80 80a8 8 0 0 1-11.32-11.32L164.69 128L90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32"/></svg></button><a class="mcal__cta mcal__cta--head vbtn vbtn--primary vbtn--sm" href="../booking/create.html"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224 128a8 8 0 0 1-8 8h-80v80a8 8 0 0 1-16 0v-80H40a8 8 0 0 1 0-16h80V40a8 8 0 0 1 16 0v80h80a8 8 0 0 1 8 8"/></svg>Book Session</a></div></div><div class="block__body mcal__body">';
/* Google Calendar sync, for the page header slot: <template data-part="page-head" …><template data-part="gcal-sync"></template></template>.
   Two --inline banners, one shown at a time: connect (?state=gcal-connecting = busy button) and connected (?state=gcal-connected). */
PARTS['gcal-sync']='<div class="status-banner status-banner--inline" data-state-hide="gcal-connected"><span class="status-banner__icon status-banner__icon--plain" aria-hidden="true"><svg viewBox="0 0 48 48"><path fill="currentColor" class="logo-google--blue" d="M24 9.5c3.1 0 5.8 1.1 7.9 2.9l5.9-5.9C34.2 3.3 29.4 1 24 1 14.8 1 7 6.7 3.7 14.7l6.9 5.4C12.2 14 17.6 9.5 24 9.5z"/><path fill="currentColor" class="logo-google--green" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.4c-.5 2.8-2.1 5.2-4.5 6.8l7 5.4c4-3.7 6.2-9.2 6.2-16.2z"/><path fill="currentColor" class="logo-google--yellow" d="M10.6 28.6A14.6 14.6 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-6.9-5.4A23.9 23.9 0 0 0 .1 24c0 3.9.9 7.5 2.6 10.7l7.9-6.1z"/><path fill="currentColor" class="logo-google--red" d="M24 47c5.4 0 9.9-1.8 13.2-4.8l-7-5.4c-1.8 1.2-4.1 1.9-6.2 1.9-6.4 0-11.8-4.5-13.5-10.5l-7.9 6.1C6 41.3 14.4 47 24 47z"/></svg></span><div class="status-banner__text"><p class="status-banner__title">Google Calendar</p><p class="status-banner__body">Sync your VeritEd bookings so they appear here automatically.</p></div><div class="status-banner__actions"><button class="vbtn vbtn--secondary vbtn--sm" type="button" data-state-disable="gcal-connecting" data-state-class="gcal-connecting:is-busy" data-state-text-gcal-connecting="Connecting…">Connect</button></div></div><div class="status-banner status-banner--inline" data-state-show="gcal-connected" hidden><span class="status-banner__icon status-banner__icon--plain" aria-hidden="true"><svg viewBox="0 0 48 48"><path fill="currentColor" class="logo-google--blue" d="M24 9.5c3.1 0 5.8 1.1 7.9 2.9l5.9-5.9C34.2 3.3 29.4 1 24 1 14.8 1 7 6.7 3.7 14.7l6.9 5.4C12.2 14 17.6 9.5 24 9.5z"/><path fill="currentColor" class="logo-google--green" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.4c-.5 2.8-2.1 5.2-4.5 6.8l7 5.4c4-3.7 6.2-9.2 6.2-16.2z"/><path fill="currentColor" class="logo-google--yellow" d="M10.6 28.6A14.6 14.6 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-6.9-5.4A23.9 23.9 0 0 0 .1 24c0 3.9.9 7.5 2.6 10.7l7.9-6.1z"/><path fill="currentColor" class="logo-google--red" d="M24 47c5.4 0 9.9-1.8 13.2-4.8l-7-5.4c-1.8 1.2-4.1 1.9-6.2 1.9-6.4 0-11.8-4.5-13.5-10.5l-7.9 6.1C6 41.3 14.4 47 24 47z"/></svg></span><div class="status-banner__text"><p class="status-banner__title">Google Calendar connected <span class="pill pill--sm pill--success">Synced</span></p><p class="status-banner__body">Bookings sync to your Google account. Last synced 2 minutes ago.</p></div><div class="status-banner__actions"><button class="vbtn vbtn--ghost vbtn--sm" type="button">Disconnect</button></div></div>';
PARTS['mcal']=MCAL_HEAD+'<div class="mcal__month"><div class="mcal__grid" role="grid" aria-labelledby="mcal-title"><div class="mcal__dow" role="row"><span class="mcal__dow-cell" role="columnheader"><abbr title="Sunday">Sun</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Monday">Mon</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Tuesday">Tue</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Wednesday">Wed</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Thursday">Thu</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Friday">Fri</abbr></span><span class="mcal__dow-cell" role="columnheader"><abbr title="Saturday">Sat</abbr></span></div><div class="mcal__weeks" role="rowgroup"></div></div></div><div class="mcal__empty" data-state-show="empty" hidden><div class="mcal__empty-card">'+UI.emptyArt('calendar')+'<div class="mcal__empty-main"><p class="mcal__empty-title">No sessions</p><p class="mcal__empty-sub">Booked sessions will show up here</p></div><a class="vbtn vbtn--on-dark vbtn--sm" href="../booking/create.html">Book Session</a><button class="mcal__empty-x vbtn vbtn--ghost vbtn--icon vbtn--sm" type="button" aria-label="Dismiss" data-mcal-empty-close><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg></button></div></div><div class="mcal__agenda" data-mcal-agenda hidden></div><a class="mcal__cta mcal__cta--body vbtn vbtn--primary vbtn--lg vbtn--block" href="../booking/create.html"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224 128a8 8 0 0 1-8 8h-80v80a8 8 0 0 1-16 0v-80H40a8 8 0 0 1 0-16h80V40a8 8 0 0 1 16 0v80h80a8 8 0 0 1 8 8"/></svg>Book Session</a></div></section>';
ACTIVE['mcal']=function(el,_,t){
  var A=function(n){return t.getAttribute('data-'+n)||'';};
  var WDL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var p2=function(n){return (n<10?'0':'')+n;},key=function(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());};
  var today=A('today'),mon=A('month')||(today||key(new Date())).slice(0,7),y=+mon.slice(0,4),m=+mon.slice(5,7)-1;
  if(A('role'))el.setAttribute('data-mcal-role',A('role'));
  if(today)el.setAttribute('data-today',today);if(A('now'))el.setAttribute('data-now',A('now'));
  el.querySelector('.block__title').textContent=MONL[m]+' '+y;
  el.querySelector('.mcal__empty-title').textContent='No sessions in '+MONL[m];
  [].forEach.call(el.querySelectorAll('.mcal__cta,.mcal__empty-card a.vbtn'),function(a){
    if(A('cta-href'))a.setAttribute('href',A('cta-href'));if(A('cta')&&a.lastChild)a.lastChild.nodeValue=A('cta');});
  /* weeks: Sunday on / before the 1st to Saturday on / after the last day */
  var d=new Date(y,m,1),h='';d.setDate(1-d.getDay());
  var end=new Date(y,m+1,0);end.setDate(end.getDate()+6-end.getDay());
  while(d<=end){var wd=d.getDay();if(!wd)h+='<div class="mcal__week" role="row">';
    h+='<div class="mcal__day'+(d.getMonth()!==m?' mcal__day--out':'')+'" role="gridcell" data-date="'+key(d)+'"><button class="mcal__date" type="button" aria-label="'+WDL[wd]+', '+MONL[d.getMonth()]+' '+d.getDate()+'">'+d.getDate()+'</button></div>';
    if(wd===6)h+='</div>';d.setDate(d.getDate()+1);}
  el.querySelector('.mcal__weeks').innerHTML=h;
  /* sessions into their days */
  [].forEach.call(t.content.children,function(c){
    var k=c.getAttribute('data-date'),cell=k&&el.querySelector('.mcal__day[data-date="'+k+'"]');if(!cell)return;
    var box=cell.querySelector('.mcal__events');if(!box){box=document.createElement('div');box.className='mcal__events';cell.appendChild(box);}
    var n=document.importNode(c,true);
    if(n.classList.contains('cal-event')&&!n.textContent.trim()){
      var st=(n.getAttribute('data-start')||'0:0').split(':'),hh=+st[0]||0,mm=+st[1]||0,tm=document.createElement('span');
      tm.className='cal-event__time';tm.textContent=(hh%12||12)+(mm?':'+p2(mm):'')+(hh>=12?'p':'a');n.textContent='';n.appendChild(tm);
      n.appendChild(document.createTextNode([n.getAttribute('data-subject'),n.getAttribute('data-who')].filter(Boolean).join(' · ')));}
    box.appendChild(n);});
};
/* === Parts: enroll and discharge one student (ops + institution) ===
   <template data-part="modal-enroll-student" data-for="ops|institution"></template>     dialog #enroll-modal
   <template data-part="modal-discharge-student" data-for="ops|institution"></template>  dialog #discharge-modal
   Open with [data-bx-open="enroll-modal"] / [data-bx-open="discharge-modal"], or by URL on any page that holds the part:
   ?state=enroll · enroll-error (duplicate ID) · discharge. The confirm buttons go to the same page with ?state=enrolled / ?state=discharged.
   [data-for-only="ops|institution"] inside a part is kept only for that side. */
(function(){
  var head=function(id,title,desc){return '<div class="bx-modal__head"><div><h2 class="bx-modal__title" id="'+id+'-title">'+title+'</h2></div><button type="button" class="bx-modal__close" data-bx-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><p class="bx-modal__desc" id="'+id+'-desc">'+desc+'</p>';};
  var field=function(id,label,control,opt){return '<div class="bx-field"><label class="bx-field__label" for="'+id+'">'+label+(opt?'':'<span class="bx-field__req" aria-hidden="true">*</span>')+'</label>'+control+'</div>';};
  var select=function(id,first,list){return '<select class="profile-input" id="'+id+'" required><option value="">'+first+'</option>'+list.map(function(o){return '<option>'+o+'</option>';}).join('')+'</select>';};
  var text=function(id){return '<input class="profile-input" type="text" id="'+id+'" autocomplete="off" required>';};
  var row=function(t,only){return '<li class="permission-list__item permission-list__item--allowed"'+(only?' data-for-only="'+only+'"':'')+'><span class="permission-list__mark" aria-hidden="true"></span>'+t+'</li>';};
  PARTS['modal-enroll-student']='<dialog class="bx-modal" id="enroll-modal" aria-labelledby="enroll-modal-title" aria-describedby="enroll-modal-desc"><div class="bx-modal__form">'+
    head('enroll-modal','Add student','40 of 45 seats used. <span data-for-only="ops">The student waits for placement until you add them to a group.</span><span data-for-only="institution">The student waits for placement until VeritEd adds them to a group.</span>')+
    field('enroll-id','Student ID','<input class="profile-input" type="text" id="enroll-id" autocomplete="off" required data-invalid-on="enroll-error" aria-describedby="enroll-id-error"><div class="error" id="enroll-id-error" data-state-show="enroll-error" hidden>S-1001 is already enrolled in this program. Check the ID.</div>')+
    field('enroll-first','First name',text('enroll-first'))+
    field('enroll-last','Last name',text('enroll-last'))+
    field('enroll-school','School',select('enroll-school','Choose a school',['Lincoln MS','Roosevelt MS']))+
    field('enroll-grade','Grade',select('enroll-grade','Choose a grade',['Grade 6','Grade 7','Grade 8']))+
    field('enroll-course','Course',select('enroll-course','Choose a course',['Math 8','Algebra I']))+
    field('enroll-schedule','Schedule availability',select('enroll-schedule','Choose days',['Monday and Wednesday','Tuesday and Thursday','Any school day']))+
    '<div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><a class="vbtn vbtn--primary vbtn--md" href="?state=enrolled">Add student</a></div></div></dialog>';
  PARTS['modal-discharge-student']='<dialog class="bx-modal" id="discharge-modal" aria-labelledby="discharge-modal-title" aria-describedby="discharge-modal-desc"><div class="bx-modal__form">'+
    head('discharge-modal','Discharge Maya Chen?','Maya leaves Grade 8 Math Intervention after the last day you choose.')+
    field('discharge-reason','Reason',select('discharge-reason','Choose a reason',['Moved to another school','Goals met','Family request','Schedule conflict','Other']))+
    field('discharge-date','Last day','<input class="profile-input" type="date" id="discharge-date" value="2026-12-09" min="2026-12-09" required>')+
    field('discharge-note','Note (optional)','<textarea class="profile-input" id="discharge-note" rows="2"></textarea>',true)+
    '<p class="section-label">What happens</p><ul class="permission-list">'+
      row('VeritEd is notified.','institution')+
      row('Sessions after the last day are cancelled.')+
      row('A seat opens in group M8-04.')+
      row('Tutor Michael R. is notified and loses access to Maya’s record.')+
      row('School sessions leave Maya’s account.')+
      row('Records are kept as the agreement requires.')+
    '</ul><p class="set-hint" data-for-only="ops">If no students are left in a group, its assignment ends and tutor access closes. If one is left, you decide whether to keep the group or regroup.</p>'+
    '<div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close autofocus>Cancel</button><a class="vbtn vbtn--md bx-danger" href="?state=discharged">Discharge student</a></div></div></dialog>';
  function wire(el,t,states){
    var side=t.getAttribute('data-for')==='institution'?'institution':'ops';
    [].forEach.call(el.querySelectorAll('[data-for-only]'),function(n){if(n.getAttribute('data-for-only')!==side)n.remove();else n.removeAttribute('data-for-only');});
    states.forEach(function(s){window.ssState.on(s,function(){
      if(el.open)return;var b=document.querySelector('[data-bx-open="'+el.id+'"]');if(b)b.click();else el.showModal();});});
  }
  ACTIVE['modal-enroll-student']=function(el,_,t){
    wire(el,t,['enroll','enroll-error']);
    if(window.ssState.is('enroll-error'))el.querySelector('#enroll-id').value='S-1001';
  };
  ACTIVE['modal-discharge-student']=function(el,_,t){wire(el,t,['discharge']);};
})();
/* === School tutoring for a private family (learner and parent pages) ===
   UI.schoolPill      the "School" pill of a session the school booked. Set data-school="school name" on a calendar chip (.cal-event) or
                      data-bk-school="school name" on a My Bookings row (li[data-bk]): the pill is added in every view, the detail modal says
                      who manages the schedule, and price, Cancel, Reschedule, Rate, Book again and Chat are left out. Join stays the same.
   data-today-STATE   on <template data-part="mcal">: another "today" while ?state=STATE is on.
   SCHOOL_CARD()      learner profile, "School tutoring" card: ?state=school-code (form) | school-code-error | school-connected. */
UI.schoolPill='<span class="pill pill--sm pill--neutral">School</span>';
ACTIVE['mcal']=(function(base){return function(el,a,t){
  window.ssState.list.forEach(function(n){var v=t.getAttribute('data-today-'+n);if(v)t.setAttribute('data-today',v);});
  base(el,a,t);
  [].forEach.call(el.querySelectorAll('.cal-event[data-school]'),function(c){c.insertAdjacentHTML('beforeend',UI.schoolPill);});
};})(ACTIVE['mcal']);
function SCHOOL_CARD(){
  var bad=window.ssState.is('school-code-error');
  var kv=function(k,v){return '<div class="kv-list__row"><dt class="kv-list__label">'+k+'</dt><dd class="kv-list__value">'+v+'</dd></div>';};
  return '\n<section class="block" data-state-show="school-code school-code-error school-connected" hidden><div class="block__header"><h2 class="block__title" data-block-icon="classroom">School tutoring</h2></div><div class="block__body">'+
    '<div data-state-hide="school-connected"><p class="set-intro">If your school gives you tutoring on VeritEd, enter its code to see those sessions here. Your school can\'t see your private tutoring.</p>'+
    '<form class="set-form" data-go="settings-profile.html?state=school-connected" novalidate>'+
    '<div class="bx-field"><label class="bx-field__label" for="sc-code">School code</label><input class="profile-input" id="sc-code" type="text" autocomplete="off"'+(bad?' value="LMS-2025"':'')+' data-invalid-on="school-code-error" aria-describedby="sc-code-hint sc-code-err"><p class="set-hint" id="sc-code-hint">Your school gives you this code</p><div class="error" id="sc-code-err" role="alert" data-state-show="school-code-error" hidden>This code is wrong or has expired. Ask your school for a new one.</div></div>'+
    '<div class="bx-field"><label class="bx-field__label" for="sc-id">Student ID</label><input class="profile-input" id="sc-id" type="text" autocomplete="off"'+(bad?' value="S-1001"':'')+' aria-describedby="sc-id-hint"><p class="set-hint" id="sc-id-hint">Your ID at school, so we match the right student</p></div>'+
    '<div class="set-form__actions set-form__line"><button type="submit" class="vbtn vbtn--primary vbtn--md">Connect school</button></div></form></div>'+
    '<div data-state-show="school-connected" hidden><p class="set-intro">Your school sessions show in your calendar and bookings. Your school can\'t see your private tutoring.</p><dl class="kv-list">'+
    kv('School','<span class="org-name"><span class="org-logo org-logo--sm" aria-hidden="true"><img src="../assets/site/images/orgs/abc-unified.svg" alt=""></span>Lincoln Middle School</span>')+kv('Program','Grade 8 Math Intervention')+kv('Student ID','S-1001')+kv('Connected','Oct 6, 2026')+'</dl></div></div></section>';
}
/* === /School tutoring === */
ACTIVE['dash-topbar']=function(el,_,t){if(t.hasAttribute('data-menu-open'))el.setAttribute('data-menu-open','');};
/* === Institution access: invite === (used by ops/organizations.html, ops/users.html)
   1. data-as-role="Super Admin" on template dash-topbar-ops, next to data-as: also changes the role label and takes the person's photo.
   2. <template data-part="role-can" data-for="select-id" data-roles="district school privacy">: what the chosen role can and can't do.
      The first role in the list is shown; the select's change event switches it.
   3. data-show-for="select-id:value value" on any element: shown while the select has one of these values (draw the first look with hidden). */
(function(){
  var ops=ACTIVE['dash-topbar-ops'];
  ACTIVE['dash-topbar-ops']=function(el,a,t){
    ops(el,a,t);
    var role=t.getAttribute('data-as-role'),as=t.getAttribute('data-as'),st=t.getAttribute('data-as-states');
    if(!role||!as||(st&&!st.split(/\s+/).some(window.ssState.is)))return;
    var cred=el.querySelector('.credential-wraper'),img=el.querySelector('.mentor-image img'),src=UI.person(as);
    if(cred&&cred.children[1])cred.children[1].textContent=role;
    if(img&&src)img.setAttribute('src',src);};
  var ROLES={
    pm:['Program Manager',['View roster and student records in this scope','Enroll and discharge students','Export reports (logged)'],['Manage users or view the audit log']],
    tutor:['Tutor',['View assigned students','Enter session records'],['Export, enroll or discharge students','Manage users or view the audit log']],
    'super':['Super Admin',['View, edit and export in every organization (logged)','Manage users and view the audit log'],[]],
    district:['District Admin',['View rosters and student records in every school','Enroll and discharge students','Export reports (logged)','Manage users in their own district'],['Edit programs, assign tutors or view the audit log']],
    school:['School Admin',['View the roster and student records of their own school','Enroll and discharge students in their own school'],['Export any data','Edit programs, assign tutors or view the audit log']],
    privacy:['Data & privacy contact',['Export district data (logged)'],['View rosters or student records','Enroll or discharge students','Manage users or view the audit log']]};
  function esc(s){return s.replace(/&/g,'&amp;');}
  function item(ok){return function(s){return '<li class="permission-list__item permission-list__item--'+(ok?'allowed':'denied')+'"><span class="permission-list__mark" aria-hidden="true"></span><span class="visually-hidden">'+(ok?'Allowed: ':'Not allowed: ')+'</span>'+esc(s)+'</li>';};}
  PARTS['role-can']='<div aria-live="polite"></div>';
  ACTIVE['role-can']=function(el,_,t){
    el.innerHTML=(t.getAttribute('data-roles')||'').split(/\s+/).filter(function(k){return ROLES[k];}).map(function(k,i){var r=ROLES[k];
      return '<div class="bx-modal__section" data-show-for="'+(t.getAttribute('data-for')||'')+':'+k+'"'+(i?' hidden':'')+'><p class="section-label">'+esc(r[0])+(r[2].length?' can and can’t':' can')+'</p><ul class="permission-list">'+r[1].map(item(true)).join('')+r[2].map(item(false)).join('')+'</ul></div>';}).join('');};
  document.addEventListener('change',function(e){var id=e.target.tagName==='SELECT'&&e.target.id;if(!id)return;
    [].forEach.call(document.querySelectorAll('[data-show-for^="'+id+':"]'),function(n){n.hidden=n.getAttribute('data-show-for').slice(id.length+1).split(/\s+/).indexOf(e.target.value)<0;});});
})();
/* === end Institution access: invite === */
document.querySelectorAll('template[data-part]').forEach(function(t){
  var name=t.getAttribute('data-part');var html=PARTS[name];if(html==null)return;
  var box=document.createElement('div');box.innerHTML=html;var el=box.firstElementChild;
  if(ACTIVE[name])ACTIVE[name](el,t.getAttribute('data-active')||'',t);
  /* design-system specimens: partial URLs are written for a page in data-base (e.g. public/), rebase them to this page */
  var base=t.getAttribute('data-base');
  if(base){var b=new URL(base,location.href);[].forEach.call(el.querySelectorAll('[href],[src]'),function(n){['href','src'].forEach(function(k){var v=n.getAttribute(k);if(!v||/^(#|[a-z]+:|\/)/i.test(v))return;n.setAttribute(k,new URL(v,b).pathname);});});}
  var add=t.getAttribute('data-class');if(add)add.split(' ').forEach(function(k){if(k)el.classList.add(k);});
  t.replaceWith(el);
});
/* restore element nesting the HTML parser cannot express (e.g. <a> inside <a>, as rendered by React on the live site) */
[].slice.call(document.querySelectorAll('*')).filter(function(e){return e.tagName.indexOf('VR-')===0}).reverse().forEach(function(e){
  var n=document.createElement(e.tagName.slice(3).toLowerCase());for(var i=0;i<e.attributes.length;i++)n.setAttribute(e.attributes[i].name,e.attributes[i].value);
  while(e.firstChild)n.appendChild(e.firstChild);e.parentNode.replaceChild(n,e);
});
/* Settings + notifications wiring: the sidebar parts are verbatim live DOM, so Account Settings (live URL) is pointed at settings-profile.html,
   both bells open the notifications popover, and <main data-nav-current="Label"> moves the active sidebar item (empty value = none active).
   Runs before the More sheet and the tablet account menu read the sidebar items. */
(function(){
  var sb=document.querySelector('.dashboard-sidebar');if(!sb)return;
  var dash=sb.querySelector('a.side-link[href$="dashboard.html"]'),base=dash?dash.getAttribute('href').replace(/dashboard\.html$/,''):'';
  [].forEach.call(document.querySelectorAll('a[href="https://www.verited.com/dashboard/setting"]'),function(a){a.setAttribute('href',base+'settings-profile.html');});
  [].forEach.call(document.querySelectorAll('.sb-bell,.notify-alert a:not([href])'),function(b){
    if(b.tagName==='A'){b.setAttribute('href','#');b.setAttribute('role','button');b.setAttribute('aria-label','Notifications');}
    b.setAttribute('data-bx-open','notif-drawer');b.setAttribute('aria-haspopup','dialog');});
  /* Book Session starts at booking/create.html for both roles; a learner books for themself ("Myself" is chosen).
     The sidebar parts are shared, so the role is read from the top bar. */
  var cw=document.querySelector('.header-container .credential-wraper'),role=cw&&cw.children[1]?cw.children[1].textContent.trim().toLowerCase():'';
  if(role==='learner')[].forEach.call(sb.querySelectorAll('a[href$="create.html"],[data-go$="create.html"]'),function(n){
    var k=n.hasAttribute('data-go')?'data-go':'href';n.setAttribute(k,n.getAttribute(k)+'?state=self');});
  /* notifications.html: the ?state= names belong to the popover, so the page behind it keeps its default look */
  var behind=document.querySelector('main[data-notif-open]');
  if(behind)[].forEach.call(behind.querySelectorAll('*'),function(n){if(n.hasAttribute('data-state-show'))n.hidden=true;
    [].slice.call(n.attributes).forEach(function(a){if(a.name.indexOf('data-state-')===0)n.removeAttribute(a.name);});});
  notifDrawer(role==='program manager'||role==='super admin'?'ops':role,!!behind);
  var main=document.querySelector('main[data-nav-current]');if(!main)return;
  var want=main.getAttribute('data-nav-current').trim().toLowerCase();
  [].forEach.call(sb.querySelectorAll('a.side-link'),function(a){
    var t=a.querySelector('.link-text'),on=!!want&&(t||a).textContent.trim().toLowerCase()===want;
    a.classList.toggle('active-link',on);a.classList.toggle('active',on);
    if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
})();
/* App shell: the profile block (avatar, name, role) sits at the bottom of the dashboard sidebar; on phones it stays in the top bar.
   The row opens the account menu (accountMenu below). Name, role and photo are read from the role's top bar part, so one sidebar serves parent and learner. */
(function(){
  var sb=document.querySelector('.dashboard-sidebar'),hd=document.querySelector('.header-container');
  if(!sb||!hd||sb.querySelector('.sb-profile'))return;
  var cred=hd.querySelector('.credential-wraper');if(!cred||cred.children.length<2)return;
  var name=cred.children[0].textContent.trim(),role=cred.children[1].textContent.trim();
  var ini=name.split(/\s+/).map(function(w){return w.charAt(0);}).join('').slice(0,2).toUpperCase();
  var img=hd.querySelector('.mentor-image img'),src=img?img.getAttribute('src')||'':'',photo=src&&!/dummy/.test(src)?src:'';
  /* demo portrait per role (assets/site/images/avatar-<role>.webp), resolved next to the sidebar logo */
  var lg=sb.querySelector('.side-logo'),rk=/learner/i.test(role)?'learner':'parent';
  if(!photo&&lg)photo=lg.getAttribute('src').replace(/[^\/]*$/,'avatar-'+rk+'.webp');
  function avatar(mod){var a=document.createElement('span');a.className='avatar avatar--status '+mod;
    if(photo){var i=document.createElement('img');i.src=photo;i.alt='';a.appendChild(i);}else a.textContent=ini;
    return a;}
  var row=document.createElement('button');row.type='button';row.className='sb-profile d-md-flex d-none';
  row.setAttribute('aria-haspopup','menu');row.setAttribute('aria-expanded','false');
  row.setAttribute('aria-label',name+', '+role+': account menu');
  row.appendChild(avatar('avatar--md'));
  var t=document.createElement('span');t.className='sb-profile__text';
  var n=document.createElement('span');n.className='sb-profile__name';n.textContent=name;
  var r=document.createElement('span');r.className='sb-profile__role';r.textContent=role;
  t.appendChild(n);t.appendChild(r);row.appendChild(t);
  row.insertAdjacentHTML('beforeend','<svg class="sb-profile__more" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path fill="currentColor" d="M181.66 170.34a8 8 0 0 1 0 11.32l-48 48a8 8 0 0 1-11.32 0l-48-48a8 8 0 0 1 11.32-11.32L128 212.69l42.34-42.35a8 8 0 0 1 11.32 0m-96-84.68L128 43.31l42.34 42.35a8 8 0 0 0 11.32-11.32l-48-48a8 8 0 0 0-11.32 0l-48 48a8 8 0 0 0 11.32 11.32"/></svg>');
  sb.appendChild(row);
  hd.classList.add('has-sb-profile');
  /* phone top bar keeps the account entry: initials avatar instead of the grey silhouette */
  var lu=hd.querySelector('.login-user');if(lu){lu.textContent='';lu.appendChild(avatar('avatar--md'));}
})();
/* Help button icon: Phosphor "question" FILL (solid white circle, accent "?" knocked out). Replaces the duotone glyph baked into every page's Help launcher. */
(function(){
  var Q='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 168a12 12 0 1 1 12-12a12 12 0 0 1-12 12m8-48.72v.72a8 8 0 0 1-16 0v-8a8 8 0 0 1 8-8c13.23 0 24-9 24-20s-10.77-20-24-20s-24 9-24 20v4a8 8 0 0 1-16 0v-4c0-19.85 17.94-36 40-36s40 16.15 40 36c0 17.38-13.76 31.93-32 35.28"/></svg>';
  document.querySelectorAll(':is(.sm-chat,.sm-chat-home) .sm-headersecond .fs-md-22,.help-tab').forEach(function(h){
    var i=h.querySelector('iconify-icon');if(i){i.setAttribute('icon','ph:question-fill');i.removeAttribute('data-shadow');i.innerHTML=Q;return;}
    var o=h.querySelector('svg');if(o)o.outerHTML=Q;else h.insertAdjacentHTML('afterbegin',Q);
  });
})();
/* Theme row: icon, label and the Light / Dark / System switch (account menu, More sheet); wired by UI.theme */
function themeRow(){var ic=function(k){return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[k]+'</svg>';};
  return '<div class="theme-row"><span class="sb-sheet__icon">'+ic('theme')+'</span><span class="sb-sheet__label">Theme</span><div class="auth-tabs--sm theme-row__switch" role="group" aria-label="Theme">'+
    [['light','Light'],['dark','Dark'],['system','System']].map(function(m){var on=m[0]===UI.theme.get();return '<button class="auth-tab'+(on?' auth-tab--active':'')+'" type="button" data-theme-set="'+m[0]+'" aria-pressed="'+on+'" aria-label="'+m[1]+'" title="'+m[1]+'">'+ic('theme-'+m[0])+'</button>';}).join('')+'</div></div>';
}
/* Account menu: one menu per page, opened by the sidebar profile row (upward) and, on tablets, by the app-bar avatar (downward).
   accountMenu(prof, settings, extra, noHelp) -> {toggle(opener, e), close(restore)}
   settings = href of Account Settings ('' where the role has none: no Settings and no Help item); noHelp = no Help item either
   (institution and ops: no Support page); extra = sidebar items the tablet tab bar
   does not show, listed only when the avatar opens the menu. Appended to <body>, so the sidebar never clips it. Arrow keys, Home and End move between items;
   left / right move inside the Theme switch. Closes on outside click, Esc, Tab, resize and link tap. */
function accountMenu(prof,settings,extra,noHelp){
  var m=document.createElement('div'),opener=null;m.className='pop-panel acct-menu';m.id='acct-menu';m.hidden=true;m.tabIndex=-1;
  m.setAttribute('role','menu');m.setAttribute('aria-label','Account');
  var svg=function(k){return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[k]+'</svg>';},SEP='<div class="acct-menu__sep" role="separator"></div>';
  function item(label,href,icon,cls){var a=document.createElement('a');a.className='sb-sheet__item'+(cls||'');a.href=href;a.setAttribute('role','menuitem');a.tabIndex=-1;
    a.innerHTML='<span class="sb-sheet__icon">'+icon+'</span><span class="sb-sheet__label"></span>';a.lastChild.textContent=label;
    if(a.pathname===location.pathname){a.classList.add('is-active');a.setAttribute('aria-current','page');}
    m.appendChild(a);return a;}
  var sep=function(){m.insertAdjacentHTML('beforeend',SEP);return m.lastChild;};
  var head=document.createElement('div');head.className='acct-menu__head';
  head.appendChild(prof.querySelector('.avatar').cloneNode(true));
  var who=prof.querySelector('.sb-profile__text').cloneNode(true);who.className='sb-sheet__who';head.appendChild(who);m.appendChild(head);sep();
  var wide=extra.map(function(it){return item(it.label,it.href,it.svg?it.svg.outerHTML:'');});if(wide.length)wide.push(sep());
  if(settings){item('Account settings',settings,svg('settings'));if(!noHelp)item('Help & support',settings.replace(/settings-profile\.html$/,'settings-support.html'),svg('support'));sep();}
  m.insertAdjacentHTML('beforeend',themeRow());UI.each(m.querySelectorAll('[data-theme-set]'),function(b){b.tabIndex=-1;});sep();
  item('Log out','../auth/login.html',svg('logout'),' acct-menu__logout');
  document.body.appendChild(m);
  /* stops of the up / down keys: the visible links and the pressed theme button */
  function stops(){return UI.qa('[role="menuitem"],[data-theme-set][aria-pressed="true"]',m).filter(function(n){return !n.hidden;});}
  function place(up){var r=opener.getBoundingClientRect(),gap=UI.tokPx(m,'--acct-menu-gap',8),w=m.offsetWidth,vw=document.documentElement.clientWidth;
    m.style.setProperty('--acct-menu-x',Math.max(gap,Math.min(up?r.left:r.right-w,vw-w-gap))+'px');
    m.style.setProperty('--acct-menu-y',(up?window.innerHeight-r.top:r.bottom+gap)+'px');}
  function open(from,focusFirst){if(opener)close(false);opener=from;var up=from===prof;
    wide.forEach(function(n){n.hidden=up;});m.classList.toggle('acct-menu--down',!up);m.hidden=false;place(up);
    from.setAttribute('aria-expanded','true');(focusFirst?stops()[0]:m).focus({preventScroll:true});}
  function close(restore){if(!opener)return;var o=opener;opener=null;m.hidden=true;o.setAttribute('aria-expanded','false');if(restore)o.focus();}
  function toggle(from,e){if(opener===from)close(true);else open(from,!!e&&e.detail===0);}
  m.addEventListener('click',function(e){if(e.target.closest('a[href]'))close(false);});
  m.addEventListener('keydown',function(e){var k=e.key,at=document.activeElement,seg=at.closest('.theme-row__switch');
    if(k==='Tab'){close(true);return;}
    if(seg&&(k==='ArrowLeft'||k==='ArrowRight')){e.preventDefault();var b=UI.qa('.auth-tab',seg);b[(b.indexOf(at)+(k==='ArrowRight'?1:-1)+b.length)%b.length].focus();return;}
    if(['ArrowDown','ArrowUp','Home','End'].indexOf(k)<0)return;e.preventDefault();
    var s=stops(),i=s.indexOf(seg?seg.querySelector('[aria-pressed="true"]'):at),n=s.length;
    s[k==='Home'?0:k==='End'?n-1:k==='ArrowDown'?(i+1)%n:(i<0?n-1:(i-1+n)%n)].focus();});
  UI.dismiss({isOpen:function(){return !!opener;},inside:function(t){return m.contains(t)||opener.contains(t);},close:close,prevent:true});
  window.addEventListener('resize',function(){close(false);});
  prof.setAttribute('aria-controls',m.id);
  prof.addEventListener('click',function(e){toggle(prof,e);});
  prof.addEventListener('keydown',function(e){if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();if(opener!==prof)open(prof,true);}});
  return {toggle:toggle,close:close};
}
/* App shell navigation.
   Phones (<768): the sidebar is the bottom tab bar: 4 primary items (Dashboard, Messages, My Bookings, Book Session; tutor: Availability instead of Book Session) + More.
   Tablets (768-1023): the same tab bar and app bar, plus Calendar, Transactions, Classroom (li.sb-tab--wide); More keeps the profile and Account Settings.
   li[data-sb-tab] sets it per item instead of by label: "" = on the bar, "wide" = on tablets only (institution sidebar).
   A counter in the link (.side-link__count) joins its accessible name, the rail tooltip and the More sheet.
   More opens a bottom sheet (dialog) listing the profile row and every sidebar item; closes on backdrop, Esc, close button and item tap.
   Phone app bar: bell gets the blinking dot + label, the avatar opens the account menu (or the More sheet when it has no link).
   ≥1024: the sidebar collapses to an icon rail (toggle above the profile row); state in localStorage; default rail at 1024-1279 (room for the sticky Appointments column), expanded ≥1280. */
(function(){
  var PRIMARY=['Dashboard','Messages','Availability','My Bookings','Book Session','Programs','Opportunities','Alerts','Team'],WIDE=['Calendar','Transactions','Classroom','Session Requests','Organizations','Tutors'],SHORT={'Opportunities':'Openings','My Bookings':'Bookings','Book Session':'Book','Session Requests':'Requests'},KEY='ve-sidebar-collapsed';
  var ICON_MORE='<svg width="1em" height="1em" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m12-88a12 12 0 1 1-12-12a12 12 0 0 1 12 12m44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-88 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></g></svg>';
  var ICON_X='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg>';
  var ICON_SIDEBAR='<svg class="sb-collapse__icon" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M96 56v144H40a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8Z" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M40 56h48v144H40Zm176 144H104V56h112z"/></g></svg>';
  var root=document.documentElement,hd=document.querySelector('.header-container');
  function tip(el,label){if(!el||!label||el.querySelector(':scope>.sb-tip'))return;var t=document.createElement('span');t.className='sb-tip';t.setAttribute('aria-hidden','true');t.textContent=label;el.appendChild(t);}
  /* Help launcher: icon-only on phones, so it always carries an accessible name */
  document.querySelectorAll('.sm-chat .chat-header,.sm-chat-home .chat-header,.help-tab').forEach(function(b){if(!b.hasAttribute('aria-label'))b.setAttribute('aria-label','Help');});
  /* Phone app bar bell: same blinking dot as the sidebar bell, keyboard reachable */
  document.querySelectorAll('.header-container .noti').forEach(function(n){
    if(!n.querySelector('.sb-bell__dot')){var d=document.createElement('span');d.className='sb-bell__dot';n.appendChild(d);}
    var a=n.closest('a');var sbb=document.querySelector('.sb-bell');
    if(a&&!a.hasAttribute('href')){a.setAttribute('role','button');a.setAttribute('tabindex','0');a.setAttribute('aria-label',sbb&&sbb.getAttribute('aria-label')||'Notifications');}
  });
  var sheetFor=null;
  document.querySelectorAll('.dashboard-sidebar').forEach(function(sb){
    var ul=sb.querySelector('.small-screen-links');if(!ul||ul.querySelector('.sb-more'))return;
    var live=!sb.classList.contains('ds-static'),items=[],current=null;
    [].forEach.call(ul.children,function(li){var a=li.querySelector('.side-link');if(!a)return;
      var lt=a.querySelector('.link-text'),label=(lt||a).textContent.trim();
      var it={label:label,href:a.getAttribute('href')||'#',svg:a.querySelector('.link-icon svg'),active:a.classList.contains('active-link'),moreOnly:li.hasAttribute('data-sb-more-only'),count:a.querySelector('.side-link__count')};
      var own=li.getAttribute('data-sb-tab');it.wide=own==null?WIDE.indexOf(label)>-1:own==='wide';it.tab=own==null?PRIMARY.indexOf(label)>-1:own==='';
      items.push(it);if(it.active)current=it;
      var full=it.count?label+', '+it.count.textContent:label;a.setAttribute('aria-label',full);tip(a,full);
      if(it.wide)li.classList.add('sb-tab','sb-tab--wide');
      if(it.tab&&!it.moreOnly)li.classList.add('sb-tab');
      if(li.classList.contains('sb-tab')&&SHORT[label]&&lt){lt.setAttribute('data-short',SHORT[label]);a.title=label;}
    });
    /* data-settings="href" on the sidebar (ops, institution): settings pages without a sidebar item. The page is listed in the More sheet and the account menu only. */
    var own=sb.getAttribute('data-settings');
    if(own){var os=document.createElement('span');os.innerHTML='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS.settings+'</svg>';
      var si={label:'Account Settings',href:own,svg:os.firstChild,active:/\/settings-[\w-]+(\.html)?$/.test(location.pathname),moreOnly:true};
      items.push(si);if(si.active)current=si;}
    var li=document.createElement('li');li.className='sb-tab sb-tab--more';
    li.innerHTML='<button type="button" class="side-link sb-more'+(current&&(!current.tab||current.moreOnly)?' is-current':'')+'" aria-haspopup="dialog" aria-expanded="false" aria-label="More"><span class="d-md-flex"><span class="small-position"><span class="link-icon">'+ICON_MORE+'</span></span><span class="link-text">More</span></span></button>';
    ul.appendChild(li);
    var req=sb.querySelector('.btn-request'),prof=sb.querySelector('.sb-profile');
    if(req){var rl=req.querySelector('.btn-request__label'),rt=(rl||req).textContent.trim();req.setAttribute('aria-label',rt);tip(req,rt);}
    /* program switcher: the tooltip is the full program name; in the open sidebar it shows only while the name is cut (.is-cut) */
    var sw=sb.querySelector('.program-switch'),swSel=sw&&sw.querySelector('select');
    if(swSel){var swName=function(){return swSel.options[swSel.selectedIndex].text;};tip(sw,swName());
      var swCut=function(){var v=sw.querySelector('.vsel__value');sw.querySelector(':scope>.sb-tip').textContent=swName();sw.classList.toggle('is-cut',!!v&&v.scrollWidth>v.clientWidth);};
      ['mouseenter','focusin','change'].forEach(function(e){sw.addEventListener(e,swCut);});}
    if(prof){var pn=prof.querySelector('.sb-profile__name');tip(prof,pn?pn.textContent.trim():'');}
    if(!live)return;
    /* ≥1024: collapse to an icon rail */
    if(!sb.id)sb.id='dash-sidebar';
    var tg=document.createElement('button');tg.type='button';tg.className='sb-collapse';tg.setAttribute('aria-controls',sb.id);
    tg.innerHTML=ICON_SIDEBAR;tip(tg,'Expand sidebar');
    /* toggle sits at the bottom, just above the profile row; the rail swaps the wordmark for the V mark (assets/site/images/verited-mark.svg) */
    var lgo=sb.querySelector('.side-logo');
    if(prof)sb.insertBefore(tg,prof);else sb.appendChild(tg);
    if(lgo&&!sb.querySelector('.side-mark')){var mk=document.createElement('img');mk.className='side-mark';mk.alt=lgo.getAttribute('alt')||'VeritEd';
      mk.src=lgo.getAttribute('src').replace(/[^\/]*$/,'verited-mark.svg');lgo.parentNode.insertBefore(mk,lgo.nextSibling);}
    function pref(){try{return localStorage.getItem(KEY);}catch(e){return null;}}
    function apply(){var p=pref(),c=p==null?window.matchMedia(BP.railAuto).matches:p==='1';
      sb.classList.toggle('sb--collapsed',c);tg.setAttribute('aria-expanded',c?'false':'true');var lb=c?'Expand sidebar':'Collapse sidebar';tg.setAttribute('aria-label',lb);tg.title=lb;var tt=tg.querySelector('.sb-tip');if(tt)tt.textContent=lb;}
    apply();requestAnimationFrame(function(){requestAnimationFrame(function(){sb.classList.add('sb--ready');});});
    tg.addEventListener('click',function(){var c=!sb.classList.contains('sb--collapsed');try{localStorage.setItem(KEY,c?'1':'0');}catch(e){}apply();});
    window.addEventListener('resize',function(){if(pref()==null)apply();});
    window.addEventListener('storage',function(e){if(e.key===KEY)apply();});
    if(sheetFor)return;sheetFor=sb;
    /* More sheet */
    var sheet=document.createElement('div');sheet.className='sb-sheet';sheet.id='sb-sheet';sheet.hidden=true;
    sheet.innerHTML='<div class="sb-sheet__backdrop"></div><div class="sb-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="sb-sheet-title" tabindex="-1"><div class="sb-sheet__grip" aria-hidden="true"></div><div class="sb-sheet__head"><h2 class="sb-sheet__title" id="sb-sheet-title">More</h2><button type="button" class="sb-sheet__close" aria-label="Close">'+ICON_X+'</button></div><ul class="sb-sheet__list"></ul></div>';
    var panel=sheet.querySelector('.sb-sheet__panel'),list=sheet.querySelector('.sb-sheet__list');
    var dd=hd&&hd.querySelector('#dropdown-basic');
    if(prof){var ph=dd&&dd.getAttribute('href'),pr=document.createElement(ph&&ph!=='#'?'a':'div');pr.className='sb-sheet__profile';if(pr.tagName==='A')pr.href=ph;
      var av=prof.querySelector('.avatar');if(av)pr.appendChild(av.cloneNode(true));
      var tx=prof.querySelector('.sb-profile__text');if(tx){var t2=tx.cloneNode(true);t2.className='sb-sheet__who';pr.appendChild(t2);}
      panel.insertBefore(pr,list);}
    items.forEach(function(it){var l=document.createElement('li'),a=document.createElement('a');a.className='sb-sheet__item'+(it.active?' is-active':'');a.href=it.href;
      if(it.active)a.setAttribute('aria-current','page');
      var ic=document.createElement('span');ic.className='sb-sheet__icon';if(it.svg)ic.appendChild(it.svg.cloneNode(true));
      var lb=document.createElement('span');lb.className='sb-sheet__label';lb.textContent=it.label;
      a.appendChild(ic);a.appendChild(lb);if(it.count)a.appendChild(it.count.cloneNode(true));l.appendChild(a);list.appendChild(l);});
    panel.insertAdjacentHTML('beforeend',themeRow());
    document.body.appendChild(sheet);
    var more=li.querySelector('.sb-more'),openers=[more],opener=null,timer=0;more.setAttribute('aria-controls','sb-sheet');
    if(dd&&!dd.getAttribute('href')){dd.setAttribute('aria-haspopup','dialog');dd.setAttribute('aria-controls','sb-sheet');openers.push(dd);dd.addEventListener('click',function(){open(dd);});}
    function expanded(v){openers.forEach(function(o){o.setAttribute('aria-expanded',v?'true':'false');});}
    function focusables(){return [].slice.call(panel.querySelectorAll('a[href],button:not([disabled])'));}
    function open(from){clearTimeout(timer);opener=from||more;sheet.hidden=false;void sheet.offsetWidth;sheet.classList.add('is-open');root.classList.add('has-sb-sheet');expanded(true);panel.focus();}
    function close(restore){if(sheet.hidden||!sheet.classList.contains('is-open'))return;sheet.classList.remove('is-open');root.classList.remove('has-sb-sheet');expanded(false);
      var dur=parseFloat(getComputedStyle(panel).transitionDuration)||0;timer=setTimeout(function(){sheet.hidden=true;},dur*1000);
      if(restore!==false&&opener&&opener.focus)opener.focus();}
    more.addEventListener('click',function(){if(sheet.classList.contains('is-open'))close();else open(more);});
    sheet.querySelector('.sb-sheet__backdrop').addEventListener('click',function(){close();});
    sheet.querySelector('.sb-sheet__close').addEventListener('click',function(){close();});
    panel.addEventListener('click',function(e){if(e.target.closest('a[href]'))close(false);});
    document.addEventListener('keydown',function(e){if(!sheet.classList.contains('is-open'))return;
      if(e.key==='Escape'){e.preventDefault();close();return;}
      if(e.key==='Tab'){var f=focusables();if(!f.length)return;var first=f[0],last=f[f.length-1];
        if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel)){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
    /* Account menu: the profile row opens it at ≥1024; on tablets (768-1023, no More tab) the app-bar avatar does,
       with the sidebar items the tab bar does not show on top */
    if(prof){
      var set=items.filter(function(it){return it.label==='Account Settings';})[0];
      var acct=accountMenu(prof,set?set.href:'',items.filter(function(it){return it!==set&&!it.tab&&!it.wide;}),!!own);
      if(dd){
        var tab=window.matchMedia(BP.tablet);
        var acctAria=function(){acct.close(false);
          if(tab.matches){dd.setAttribute('aria-haspopup','menu');dd.setAttribute('aria-controls','acct-menu');dd.setAttribute('aria-expanded','false');}
          else if(dd.getAttribute('href')){dd.removeAttribute('aria-haspopup');dd.removeAttribute('aria-controls');}else{dd.setAttribute('aria-haspopup','dialog');dd.setAttribute('aria-controls','sb-sheet');}};
        acctAria();
        dd.addEventListener('click',function(e){if(!tab.matches)return;e.preventDefault();e.stopImmediatePropagation();acct.toggle(dd,e);},true);
        if(!dd.getAttribute('href')){dd.setAttribute('role','button');dd.tabIndex=0;dd.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();dd.click();}});}
        if(tab.addEventListener)tab.addEventListener('change',acctAria);else if(tab.addListener)tab.addListener(acctAria);
      }
    }
    var mq=window.matchMedia(BP.tabletUp);var onMq=function(){if(mq.matches)close(false);};
    if(mq.addEventListener)mq.addEventListener('change',onMq);else if(mq.addListener)mq.addListener(onMq);
    /* parent/menu.html, <template data-part="dash-topbar" data-menu-open>: the page is the open menu (More sheet on phones, account menu above) */
    if(hd&&hd.hasAttribute('data-menu-open')&&!/[?&]state=/.test(location.search)){if(!mq.matches)open(more);else if(prof)acct.toggle(window.matchMedia(BP.tablet).matches&&dd||prof);}
  });
})();
/* legacy card-title selector -> icon key (first match wins); .block__header titles are handled in blockIcons() below */
var BLOCK_TITLES=[
  ['.activity-section .acivity-text','activity'],['.table-section .acivity-text','tutors'],['.scholar-rewards-title','rewards'],
  ['.appointment-bar>.d-flex:first-child .appoint-text','appointments'],
  ['.health-card__title',''],['.group-card__title',''],['.doc-sheet__heading',''],['.alert-queue .alert-row','']
];
/* Card header icon is REQUIRED (user rule): every .block__header leads with exactly one .block__icon tile.
   Markup names it on the title: <h2 class="block__title" data-block-icon="key">. BLOCK_TITLE_ICONS is the one
   title -> key map, so the same title gets the same icon in every role. A header whose title has no data-block-icon
   still gets an icon (map, else "info") and a console.warn naming it; a data-block-icon that disagrees with the map
   warns too. .chat-thread__head (a twin) leads with the person's avatar, which counts as its tile. */
var BLOCK_TITLE_ICONS={
  'personal information':'profile','list of children':'children',
  'security settings':'security','change email':'email','change password':'password','delete account':'delete',
  'notifications':'notifications','notification preferences':'notifications',
  'referrals':'referrals','invite friends':'invite',
  'support center':'support','my requests':'tickets',
  'session settings':'settings','weekly hours':'hours','unavailable dates':'unavailable','availability summary':'summary',
  'requests':'requests','payouts':'payouts','classes':'classroom',
  'your tutors':'tutors','recent activity':'activity','scholar rewards':'rewards','transactions':'transactions',
  'program health':'health','programs':'programs','open alerts':'alerts','alerts':'alerts','my bookings':'bookings','bookings':'bookings','appointments':'appointments','upcoming appointments':'appointments','messages':'messages','calendar':'calendar'
};
var BLOCK_MONTH_RE=/^(january|february|march|april|may|june|july|august|september|october|november|december)\b/;
function blockTitleText(t){var s='';[].forEach.call(t.childNodes,function(n){if(n.nodeType===3)s+=n.nodeValue;else if(n.nodeType===1&&!n.classList.contains('block__icon')&&!n.hasAttribute('data-notif-count'))s+=n.textContent;});
  return s.replace(/\(\d+\)/g,'').replace(/\s+/g,' ').trim().toLowerCase();}
function blockTitleKey(t){var x=blockTitleText(t);return BLOCK_TITLE_ICONS[x]||(BLOCK_MONTH_RE.test(x)?'calendar':'');}
function blockIconEl(k){var i=document.createElement('span');i.className='block__icon';
  i.innerHTML='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+BLOCK_ICONS[k]+'</svg>';return i;}
function blockIcons(){BLOCK_TITLES.forEach(function(r){document.querySelectorAll(r[0]).forEach(function(t){
  if(t.querySelector(':scope>.block__icon'))return;var k=t.getAttribute('data-block-icon')||r[1];if(!BLOCK_ICONS[k])return;
  t.insertBefore(blockIconEl(k),t.firstChild);});});
  document.querySelectorAll('.block__header,.chat-thread__head').forEach(function(h){
    if(h.classList.contains('block__header--tools')||h.querySelector('.block__icon')||(h.classList.contains('chat-thread__head')&&h.querySelector(':scope>.avatar')))return;
    var t=h.querySelector('.block__title')||h.querySelector('h1,h2,h3,h4')||h,name=blockTitleText(t)||'(untitled)',
        own=t.getAttribute('data-block-icon'),mapped=blockTitleKey(t),k=own;
    if(!own||!BLOCK_ICONS[own]){k=mapped||'info';
      console.warn('[block icon] card header "'+name+'" has '+(own?'unknown data-block-icon="'+own+'"':'no data-block-icon')+'; defaulted to "'+k+'". Add data-block-icon="'+k+'" to its .block__title.');}
    else if(mapped&&mapped!==own)console.warn('[block icon] card header "'+name+'" uses data-block-icon="'+own+'" but BLOCK_TITLE_ICONS maps it to "'+mapped+'" (same title = same icon).');
    t.insertBefore(blockIconEl(k),t.firstChild);});
  /* icon tile of a fact: <dd class="kv-list__media" data-kv-icon="key"> */
  document.querySelectorAll('[data-kv-icon]:empty').forEach(function(m){m.appendChild(blockIconEl(m.getAttribute('data-kv-icon')));});}
blockIcons();
/* headers rendered later (date popover, state switches) get their icon too */
if(window.MutationObserver&&document.documentElement){var blockIconsQ=0;new MutationObserver(function(){if(blockIconsQ)return;blockIconsQ=1;
  setTimeout(function(){blockIconsQ=0;blockIcons();},0);}).observe(document.documentElement,{childList:true,subtree:true});}
/* Tree (.tree): the glyph of each node type, from the same map */
[['org','organization'],['site','rewards'],['program','programs']].forEach(function(r){   /* rewards = the graduation cap */
  document.querySelectorAll('.tree__node--'+r[0]).forEach(function(n){var i=blockIconEl(r[1]);i.className='tree__icon';n.insertBefore(i,n.firstChild);});});
/* === Institutional (ops): design mockups only (components.css "Institutional (ops)") ===
   Every variant is its own ?state= screen drawn in the page; nothing here filters, computes or validates.
   Value attributes: pages may not carry style=, so a number written in the markup is copied as-is into a CSS custom property
   (presentational, no arithmetic; components.css does the rest):
     .meter-stack__seg[data-value] → --meter-value (the segment's flex weight)
     .funnel[data-max] → --funnel-max · .funnel__step[data-value] → --funnel-value (bar width = value / max, in components.css) */
(function(){function run(){UI.each(UI.qa('.meter-stack__seg[data-value],.funnel__step[data-value],.funnel[data-max]'),function(el){
    var f=el.classList.contains('funnel');
    el.style.setProperty(f?'--funnel-max':el.classList.contains('funnel__step')?'--funnel-value':'--meter-value',el.getAttribute(f?'data-max':'data-value'));});}
  run();document.addEventListener('DOMContentLoaded',run);})();
/* -- ops: program & groups -- (components.css "Institutional (ops)")
   Tab panels: [data-tabs] holds one .auth-tabs--sm[role=tablist] of .auth-tab[role=tab][data-tab="name"][aria-controls="panel-id"] and the
   panels [role=tabpanel][data-tab-panel="name"]. A click (or ←/→) shows its panel and hides the rest; ?state=<name> opens that tab on load.
   data-tab-states="a b" on a tab = more ?state= names that open it (a state shown inside that tab).
   Records table: .data-table--records counts its header cells into --data-table-cols-n (and --data-table-cols-n-compact, without
   __cell--wide), so the grid always has one hugging column per field after the first (layout only).
   Toast button: [data-toast="…"] shows the shared toast with that fixed text on click. */
(function(){
  UI.each(UI.qa('[data-tabs]'),function(box){
    var tabs=UI.qa('[role=tab][data-tab]',box),panels=UI.qa('[data-tab-panel]',box);if(!tabs.length)return;
    function show(name,focus){var hit=tabs.filter(function(t){return t.getAttribute('data-tab')===name;})[0];if(!hit)return false;
      tabs.forEach(function(t){var o=t===hit;t.classList.toggle('auth-tab--active',o);t.setAttribute('aria-selected',o?'true':'false');t.setAttribute('tabindex',o?'0':'-1');});
      panels.forEach(function(p){p.hidden=p.getAttribute('data-tab-panel')!==name;});if(focus)hit.focus();
      inView();return true;}
    function inView(){var t=tabs.filter(function(t){return t.getAttribute('aria-selected')==='true';})[0],L=t&&t.parentNode;if(!L||L.scrollWidth<=L.clientWidth)return;   /* narrow screens: the open tab is in view */
      var a=t.getBoundingClientRect(),b=L.getBoundingClientRect();L.scrollLeft+=a.left+a.width/2-b.left-b.width/2;}
    window.addEventListener('load',inView);   /* again once the states and the fonts are settled */
    tabs.forEach(function(t,i){t.addEventListener('click',function(){show(t.getAttribute('data-tab'));});
      t.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();
        show(tabs[(i+d+tabs.length)%tabs.length].getAttribute('data-tab'),true);});});
    var tabFor=function(n){return tabs.filter(function(t){return t.getAttribute('data-tab')===n||(t.getAttribute('data-tab-states')||'').split(/\s+/).indexOf(n)>-1;})[0];},
        S=window.ssState,hit=S&&S.list.map(tabFor).filter(Boolean)[0],want=hit&&hit.getAttribute('data-tab'),
        cur=tabs.filter(function(t){return t.getAttribute('aria-selected')==='true';})[0]||tabs[0];
    show(want||cur.getAttribute('data-tab'));
  });
  UI.each(UI.qa('.data-table--records'),function(t){var h=UI.qa('.data-table__head .data-table__cell',t);if(!h.length)return;
    var wide=h.filter(function(c){return c.classList.contains('data-table__cell--wide');}).length;
    t.style.setProperty('--data-table-cols-n',String(h.length-1));t.style.setProperty('--data-table-cols-n-compact',String(h.length-1-wide));});
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-toast]');if(b)UI.toast(b.getAttribute('data-toast'),b.getAttribute('data-toast-kind'));});
})();
/* -- ops: setup & import -- (components.css "Institutional (ops)")
   Wizard (navigation between drawn steps, nothing else): [data-wizard] holds one .booking-stepper of .booking-step[data-step="name"]
   and one panel per step [data-wizard-step="name"] (data-wizard-states="error …" = more ?state= names
   that open that panel). ?state=<name> opens that panel, else the first. Steps before the current one are .done, the current one
   .active[aria-current=step]; a panel that has no step in the stepper (the success screen) marks every step done. [data-wizard-next] /
   [data-wizard-back] / [data-wizard-goto="name"] switch panels in place, move focus to the panel title and keep ?state= in the URL.
   A form panel submits to the next step. Error screens are drawn: data-invalid-on="error" (below) + data-state-value-error (States: tutor). */
(function(){
  var S=window.ssState;
  UI.each(UI.qa('[data-wizard]'),function(w){
    var panels=UI.qa('[data-wizard-step]',w),steps=UI.qa('.booking-step[data-step]',w),cur;if(!panels.length)return;
    var names=function(p){return [p.getAttribute('data-wizard-step')].concat((p.getAttribute('data-wizard-states')||'').split(/\s+/).filter(Boolean));};
    function show(name,user){
      var p=panels.filter(function(x){return names(x).indexOf(name)>-1;})[0]||panels[0],key=p.getAttribute('data-wizard-step'),at=-1;cur=p;
      panels.forEach(function(x){x.hidden=x!==p;});
      steps.forEach(function(s,i){if(s.getAttribute('data-step')===key)at=i;});
      steps.forEach(function(s,i){var done=at<0||i<at;s.classList.toggle('active',i===at);s.classList.toggle('done',done);
        if(i===at)s.setAttribute('aria-current','step');else s.removeAttribute('aria-current');});
      if(!user)return;
      var u=new URL(location.href);u.searchParams.set('state',key);history.replaceState(null,'',u.pathname+u.search+u.hash);
      var h=UI.q('.bx-step__title',p);if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true});}
      w.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    }
    function step(d){var i=panels.indexOf(cur)+d;if(i>=0&&i<panels.length)show(panels[i].getAttribute('data-wizard-step'),true);}
    w.addEventListener('click',function(e){var b=e.target.closest('[data-wizard-next],[data-wizard-back],[data-wizard-goto]');if(!b||!w.contains(b))return;
      if(b.hasAttribute('data-wizard-next')&&b.type==='submit')return;e.preventDefault();
      if(b.hasAttribute('data-wizard-goto'))show(b.getAttribute('data-wizard-goto'),true);else step(b.hasAttribute('data-wizard-back')?-1:1);});
    w.addEventListener('submit',function(e){if(!w.contains(e.target))return;e.preventDefault();step(1);});
    var want=S&&S.list.filter(function(n){return panels.some(function(p){return names(p).indexOf(n)>-1;});})[0];
    show(want||panels[0].getAttribute('data-wizard-step'));
  });
})();
/* -- institutional: invalid in a state -- (components.css "Institutional (ops)")
   [data-invalid-on="error …"] gets aria-invalid="true" while ?state= is one of those names (the field's message is a
   div.error[data-state-show="error"] tied by aria-describedby). State → attribute only: an error screen needs no page script. */
(function(){var S=window.ssState;if(!S)return;
  UI.each(UI.qa('[data-invalid-on]'),function(f){if(f.getAttribute('data-invalid-on').split(/\s+/).some(function(n){return S.is(n);}))f.setAttribute('aria-invalid','true');});
})();
/* Stat icons: a neutral Phosphor Duotone chip before each stat label, picked by label text (or data-stat-icon="points|sessions|credit") */
var STAT_ICONS={
  points:'<g fill="currentColor"><path d="m229.06 108.79l-48.7 42l14.88 62.79a8.4 8.4 0 0 1-12.52 9.17L128 189.09l-54.72 33.65a8.4 8.4 0 0 1-12.52-9.17l14.88-62.79l-48.7-42A8.46 8.46 0 0 1 31.73 94l63.91-5.2l24.62-59.6a8.36 8.36 0 0 1 15.48 0l24.62 59.6l63.91 5.2a8.46 8.46 0 0 1 4.79 14.79" opacity=".2"/><path d="M239.18 97.26A16.38 16.38 0 0 0 224.92 86l-59-4.76l-22.78-55.09a16.36 16.36 0 0 0-30.27 0L90.11 81.23L31.08 86a16.46 16.46 0 0 0-9.37 28.86l45 38.83L53 211.75a16.38 16.38 0 0 0 24.5 17.82l50.5-31.08l50.53 31.08A16.4 16.4 0 0 0 203 211.75l-13.76-58.07l45-38.83a16.43 16.43 0 0 0 4.94-17.59m-15.34 5.47l-48.7 42a8 8 0 0 0-2.56 7.91l14.88 62.8a.37.37 0 0 1-.17.48c-.18.14-.23.11-.38 0l-54.72-33.65a8 8 0 0 0-8.38 0l-54.72 33.67c-.15.09-.19.12-.38 0a.37.37 0 0 1-.17-.48l14.88-62.8a8 8 0 0 0-2.56-7.91l-48.7-42c-.12-.1-.23-.19-.13-.5s.18-.27.33-.29l63.92-5.16a8 8 0 0 0 6.72-4.94l24.62-59.61c.08-.17.11-.25.35-.25s.27.08.35.25L153 91.86a8 8 0 0 0 6.75 4.92l63.92 5.16c.15 0 .24 0 .33.29s0 .4-.16.5"/></g>',
  sessions:'<g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/></g>',
  credit:BLOCK_ICONS.transactions,
  level:BLOCK_ICONS.rewards,      /* tutor "Level: New Tutor" — was patched in later from another scope where STAT_ICONS is undefined, so the chip never rendered */
  days:BLOCK_ICONS.calendar,
  hours:BLOCK_ICONS.hours,absent:BLOCK_ICONS.unavailable,
  cancelled:'<g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M165.66 101.66L139.31 128l26.35 26.34a8 8 0 0 1-11.32 11.32L128 139.31l-26.34 26.35a8 8 0 0 1-11.32-11.32L116.69 128l-26.35-26.34a8 8 0 0 1 11.32-11.32L128 116.69l26.34-26.35a8 8 0 0 1 11.32 11.32M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/></g>'
};
function statIcons(){document.querySelectorAll('.scholar-rewards-stat,.block--stat').forEach(function(s){
  if(s.querySelector(':scope>.stat__icon'))return;var l=s.querySelector('span'),t=(l&&l.textContent||'').toLowerCase();
  var k=s.getAttribute('data-stat-icon')||(/point/.test(t)?'points':/session/.test(t)?'sessions':/credit/.test(t)?'credit':''),d=STAT_ICONS[k]||BLOCK_ICONS[k];if(!d)return;
  var i=document.createElement('span');i.className='stat__icon';
  i.innerHTML='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+d+'</svg>';
  s.insertBefore(i,s.firstChild);});}
statIcons();
/* JS-computed inline styles that the live site sets differently on phones (e.g. swiper slide widths), captured at 390px */
function applyMobile(){var m=window.matchMedia(BP.narrow).matches;
  ['style','class','src','data-scroll','value','width','height','srcset'].forEach(function(k){
    document.querySelectorAll('[data-m-'+k+']').forEach(function(e){
      var dk='data-d-'+k;
      if(!e.hasAttribute(dk+'-saved')){e.setAttribute(dk+'-saved','');if(e.hasAttribute(k))e.setAttribute(dk,e.getAttribute(k));}
      var none=m?e.hasAttribute('data-m-'+k+'-none'):!e.hasAttribute(dk);
      if(none)e.removeAttribute(k);else e.setAttribute(k,m?e.getAttribute('data-m-'+k):e.getAttribute(dk));
      if(k==='value'&&'value' in e&&!none)e.value=e.getAttribute('value');
    });});}
applyMobile();window.addEventListener('resize',applyMobile);
document.querySelectorAll('[data-scroll]').forEach(function(e){var v=e.getAttribute('data-scroll').split(',');e.scrollLeft=+v[0];e.scrollTop=+v[1];});
/* Find-a-tutor modal: every landing CTA / link to find-a-tutor opens the picker in a full-width dialog (16px inset; on phones edge to edge from the top inset).
   The page loads inside with ?embed=1, which hides its own top bar; navigation from inside goes to the parent page. */
var EMBED=/[?&]embed=1\b/.test(location.search);
/* Mockup mode: ?mockup=1 shows a page as a still picture inside a .device-laptop screen (html.is-mockup: no help launcher, toasts, dialogs or motion) */
if(/[?&]mockup=1\b/.test(location.search))document.documentElement.classList.add('is-mockup');
/* Device screens: the view (iframe) inside .device-laptop__screen / .device-phone__screen lays out at its viewport width and is scaled to the slot;
   the .device-pop card in a .device-stage is scaled to a share of the stage.
   CSS does it (--device-scale, --device-phone-scale, --device-pop-scale: 100cqw / width) where typed calc division works; otherwise this one helper writes the number on resize. */
(function(){
  var typed=window.CSS&&CSS.supports&&CSS.supports('transform','scale(calc(1px / 1px))');
  var screens=[].slice.call(document.querySelectorAll('.device-laptop__screen,.device-phone__screen,.device-stage'));
  if(typed||!screens.length)return;
  function fit(sc){
    if(sc.classList.contains('device-stage')){   /* pop card: natural width scaled to --device-pop-share of the stage, times --device-pop-lift */
      var p=sc.querySelector('.device-pop'),cs=p&&getComputedStyle(p);if(!p||!p.offsetWidth)return;
      p.style.setProperty('--device-pop-scale',String(sc.clientWidth*parseFloat(cs.getPropertyValue('--device-pop-share'))*parseFloat(cs.getPropertyValue('--device-pop-lift'))/p.offsetWidth));return;}
    var f=sc.querySelector('iframe'),w=f&&f.offsetWidth;if(!w)return;
    sc.style.setProperty(sc.classList.contains('device-phone__screen')?'--device-phone-scale':'--device-scale',String(sc.clientWidth/w));
  }
  screens.forEach(fit);
  if(window.ResizeObserver){var ro=new ResizeObserver(function(es){es.forEach(function(e){fit(e.target);});});screens.forEach(function(sc){ro.observe(sc);});}
  else window.addEventListener('resize',function(){screens.forEach(fit);});
})();
if(EMBED)document.documentElement.classList.add('is-embed');
var FT_RE=/\/public\/find-a-tutor\.html$/;
function ftTarget(el){var u=el.getAttribute('data-go')||(el.tagName==='A'?el.getAttribute('href'):null);if(!u)return null;var abs=new URL(u,location.href);return FT_RE.test(abs.pathname)?abs:null;}
var ftModal=null,ftOpener=null;
function ftClose(){if(!ftModal||!ftModal.open)return;ftModal.close();}
function ftOpen(abs,opener){
  if(!ftModal){
    ftModal=document.createElement('dialog');ftModal.className='page-modal';ftModal.setAttribute('aria-labelledby','page-modal-title');
    ftModal.innerHTML='<div class="page-modal__head"><div class="page-modal__heading"><h2 class="page-modal__title" id="page-modal-title">Select a subject</h2></div><button type="button" class="page-modal__close" aria-label="Close"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg></button></div><iframe class="page-modal__frame" title="Find a tutor"></iframe>';
    document.body.appendChild(ftModal);
    ftModal.querySelector('.page-modal__close').addEventListener('click',ftClose);
    ftModal.addEventListener('click',function(ev){if(ev.target===ftModal)ftClose();});
    ftModal.addEventListener('cancel',function(ev){ev.preventDefault();ftClose();});
    ftModal.addEventListener('close',function(){document.documentElement.classList.remove('has-page-modal');if(ftOpener&&ftOpener.focus)ftOpener.focus();});
  }
  var fr=ftModal.querySelector('.page-modal__frame'),cat=abs.searchParams.get('cat'),subj=abs.searchParams.get('subject');
  var w=fr.getAttribute('src')&&fr.contentWindow;
  if(w&&w.ssFocus&&fr.getAttribute('data-path')===abs.pathname){if(cat||subj)w.ssFocus(cat,subj);}
  else{var qs=new URLSearchParams({embed:'1'});if(cat)qs.set('cat',cat);if(subj)qs.set('subject',subj);fr.setAttribute('data-path',abs.pathname);fr.setAttribute('src',abs.pathname+'?'+qs.toString());}
  ftOpener=opener;document.documentElement.classList.add('has-page-modal');ftModal.showModal();ftModal.querySelector('.page-modal__close').focus();
}
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-go],a[href]');
  if(t&&!EMBED&&!FT_RE.test(location.pathname)&&typeof HTMLDialogElement!=='undefined'){var ft=ftTarget(t);if(ft){e.preventDefault();ftOpen(ft,t);return;}}
  var g=e.target.closest('[data-go]');
  if(g&&EMBED){e.preventDefault();parent.location.href=new URL(g.getAttribute('data-go'),location.href).href;return;}
  if(g){e.preventDefault();location.href=g.getAttribute('data-go');return;}
  var ea=e.target.closest('a[href]');
  if(ea&&EMBED&&!/^(#|javascript:)/.test(ea.getAttribute('href'))){e.preventDefault();parent.location.href=ea.href;return;}
  var a=e.target.closest('a[href]');
  if(a&&/^(#|javascript:)/.test(a.getAttribute('href')))e.preventDefault();
},true);
document.addEventListener('submit',function(e){e.preventDefault();var f=e.target;var g=f.getAttribute('data-go');if(g)location.href=g;},true);
/* Subject picker (find-a-tutor): select, search, filter by category, summary, match gating */
var CAT_ICONS={
  'English and Writing': '<g fill="currentColor"><path d="M221.66 90.34L192 120l-56-56l29.66-29.66a8 8 0 0 1 11.31 0L221.66 79a8 8 0 0 1 0 11.34" opacity=".2"/><path d="m227.32 73.37l-44.69-44.68a16 16 0 0 0-22.63 0L36.69 152A15.86 15.86 0 0 0 32 163.31V208a16 16 0 0 0 16 16h168a8 8 0 0 0 0-16H115.32l112-112a16 16 0 0 0 0-22.63M79.32 188L164 103.31L180.69 120L96 204.69ZM68 176.69L51.31 160L136 75.31L152.69 92Zm-20 2.62L76.69 208H48Zm144-70.62L147.32 64l24-24L216 84.69Z"/></g>',
  'General (K-8)': '<g fill="currentColor"><path d="M208 32v160H72a24 24 0 0 0-24 24V56a24 24 0 0 1 24-24Z" opacity=".2"/><path d="M208 24H72a32 32 0 0 0-32 32v168a8 8 0 0 0 8 8h144a8 8 0 0 0 0-16H56a16 16 0 0 1 16-16h136a8 8 0 0 0 8-8V32a8 8 0 0 0-8-8m-8 160H72a31.8 31.8 0 0 0-16 4.29V56a16 16 0 0 1 16-16h128Z"/></g>',
  'Languages': '<g fill="currentColor"><path d="M224 184h-80l40-80ZM96 127.56A95.78 95.78 0 0 0 128 56H64a95.78 95.78 0 0 0 32 71.56" opacity=".2"/><path d="m247.15 212.42l-56-112a8 8 0 0 0-14.31 0l-21.71 43.43A88 88 0 0 1 108 126.93A103.65 103.65 0 0 0 135.69 64H160a8 8 0 0 0 0-16h-56V32a8 8 0 0 0-16 0v16H32a8 8 0 0 0 0 16h87.63A87.7 87.7 0 0 1 96 116.35a87.7 87.7 0 0 1-19-31a8 8 0 1 0-15.08 5.34A103.6 103.6 0 0 0 84 127a87.55 87.55 0 0 1-52 17a8 8 0 0 0 0 16a103.46 103.46 0 0 0 64-22.08a104.2 104.2 0 0 0 51.44 21.31l-26.6 53.19a8 8 0 0 0 14.31 7.16L148.94 192h70.11l13.79 27.58A8 8 0 0 0 240 224a8 8 0 0 0 7.15-11.58M156.94 176L184 121.89L211.05 176Z"/></g>',
  'Math': '<g fill="currentColor"><path d="M176 64v48H80V64Z" opacity=".2"/><path d="M80 120h96a8 8 0 0 0 8-8V64a8 8 0 0 0-8-8H80a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8m8-48h80v32H88Zm112-48H56a16 16 0 0 0-16 16v176a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16V40a16 16 0 0 0-16-16m0 192H56V40h144Zm-100-68a12 12 0 1 1-12-12a12 12 0 0 1 12 12m40 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m40 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-80 40a12 12 0 1 1-12-12a12 12 0 0 1 12 12m40 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m40 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></g>',
  'Science': '<g fill="currentColor"><path d="M208 216H48a8 8 0 0 1-6.86-12.12l30.48-50.8c13.23-2.48 32-1.41 56.37 10.92c32.25 16.33 54.75 12.91 67.5 7.65l19.34 32.23A8 8 0 0 1 208 216" opacity=".2"/><path d="M221.69 199.77L160 96.92V40h8a8 8 0 0 0 0-16H88a8 8 0 0 0 0 16h8v56.92L34.31 199.77A16 16 0 0 0 48 224h160a16 16 0 0 0 13.72-24.23Zm-110.83-96.52a7.93 7.93 0 0 0 1.14-4.11V40h32v59.14a7.93 7.93 0 0 0 1.14 4.11L183.36 167c-12 2.37-29.07 1.37-51.75-10.11c-15.91-8.05-31.05-12.32-45.22-12.81ZM48 208l28.54-47.58c14.25-1.73 30.31 1.85 47.82 10.72c19 9.61 35 12.88 48 12.88a69.9 69.9 0 0 0 19.55-2.7L208 208Z"/></g>',
  'Social Studies & History': '<g fill="currentColor"><path d="M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96" opacity=".2"/><path d="M128 24a104 104 0 1 0 104 104A104.12 104.12 0 0 0 128 24m88 104a87.6 87.6 0 0 1-3.33 24h-38.51a157.4 157.4 0 0 0 0-48h38.51a87.6 87.6 0 0 1 3.33 24m-114 40h52a115.1 115.1 0 0 1-26 45a115.3 115.3 0 0 1-26-45m-3.9-16a140.8 140.8 0 0 1 0-48h59.88a140.8 140.8 0 0 1 0 48ZM40 128a87.6 87.6 0 0 1 3.33-24h38.51a157.4 157.4 0 0 0 0 48H43.33A87.6 87.6 0 0 1 40 128m114-40h-52a115.1 115.1 0 0 1 26-45a115.3 115.3 0 0 1 26 45m52.33 0h-35.62a135.3 135.3 0 0 0-22.3-45.6A88.29 88.29 0 0 1 206.37 88Zm-98.74-45.6A135.3 135.3 0 0 0 85.29 88H49.63a88.29 88.29 0 0 1 57.96-45.6M49.63 168h35.66a135.3 135.3 0 0 0 22.3 45.6A88.29 88.29 0 0 1 49.63 168m98.78 45.6a135.3 135.3 0 0 0 22.3-45.6h35.66a88.29 88.29 0 0 1-57.96 45.6"/></g>',
  'Technology & Programming': '<g fill="currentColor"><path d="m240 128l-48 40H64l-48-40l48-40h128Z" opacity=".2"/><path d="M69.12 94.15L28.5 128l40.62 33.85a8 8 0 1 1-10.24 12.29l-48-40a8 8 0 0 1 0-12.29l48-40a8 8 0 0 1 10.24 12.3m176 27.7l-48-40a8 8 0 1 0-10.24 12.3L227.5 128l-40.62 33.85a8 8 0 1 0 10.24 12.29l48-40a8 8 0 0 0 0-12.29m-82.39-89.37a8 8 0 0 0-10.25 4.79l-64 176a8 8 0 0 0 4.79 10.26A8.1 8.1 0 0 0 96 224a8 8 0 0 0 7.52-5.27l64-176a8 8 0 0 0-4.79-10.25"/></g>',
  'Test Prep': '<g fill="currentColor"><path d="M224 56v160l-32-16l-32 16l-32-16l-32 16l-32-16l-32 16V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v160a8 8 0 0 0 11.58 7.16L64 208.94l28.42 14.22a8 8 0 0 0 7.16 0L128 208.94l28.42 14.22a8 8 0 0 0 7.16 0L192 208.94l28.42 14.22A8 8 0 0 0 232 216V56a16 16 0 0 0-16-16m0 163.06l-20.42-10.22a8 8 0 0 0-7.16 0L160 207.06l-28.42-14.22a8 8 0 0 0-7.16 0L96 207.06l-28.42-14.22a8 8 0 0 0-7.16 0L40 203.06V56h176Zm-155.58-35.9a8 8 0 0 0 10.74-3.58L76.94 152h38.12l5.78 11.58a8 8 0 1 0 14.32-7.16l-32-64a8 8 0 0 0-14.32 0l-32 64a8 8 0 0 0 3.58 10.74M96 113.89L107.06 136H84.94ZM136 128a8 8 0 0 1 8-8h16v-16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 0 16h-16v16a8 8 0 0 1-16 0v-16h-16a8 8 0 0 1-8-8"/></g>',
  'All': '<g fill="currentColor"><path d="M112 56v48a8 8 0 0 1-8 8H56a8 8 0 0 1-8-8V56a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8m88-8h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8m-96 96H56a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8m96 0h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8" opacity=".2"/><path d="M200 136h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64h-48v-48h48zM104 40H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64H56V56h48zm96-64h-48a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 64h-48V56h48zm-96 32H56a16 16 0 0 0-16 16v48a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16m0 64H56v-48h48z"/></g>'
};
var catIcon=function(name,cls){var p=CAT_ICONS[name];return p?'<svg class="'+cls+'" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+p+'</svg>':'';};
window.veCatIcon=catIcon;
var SUBJ_ICONS={"pen": "<g fill=\"currentColor\"><path d=\"M221.66 90.34L192 120l-56-56l29.66-29.66a8 8 0 0 1 11.31 0L221.66 79a8 8 0 0 1 0 11.34\" opacity=\".2\"/><path d=\"m227.32 73.37l-44.69-44.68a16 16 0 0 0-22.63 0L36.69 152A15.86 15.86 0 0 0 32 163.31V208a16 16 0 0 0 16 16h168a8 8 0 0 0 0-16H115.32l112-112a16 16 0 0 0 0-22.63M79.32 188L164 103.31L180.69 120L96 204.69ZM68 176.69L51.31 160L136 75.31L152.69 92Zm-20 2.62L76.69 208H48Zm144-70.62L147.32 64l24-24L216 84.69Z\"/></g>", "book": "<g fill=\"currentColor\"><path d=\"M232 56v144h-72a32 32 0 0 0-32 32a32 32 0 0 0-32-32H24V56h72a32 32 0 0 1 32 32a32 32 0 0 1 32-32Z\" opacity=\".2\"/><path d=\"M232 48h-72a40 40 0 0 0-32 16a40 40 0 0 0-32-16H24a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h72a24 24 0 0 1 24 24a8 8 0 0 0 16 0a24 24 0 0 1 24-24h72a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8M96 192H32V64h64a24 24 0 0 1 24 24v112a39.8 39.8 0 0 0-24-8m128 0h-64a39.8 39.8 0 0 0-24 8V88a24 24 0 0 1 24-24h64Z\"/></g>", "doc": "<g fill=\"currentColor\"><path d=\"M208 88h-56V32Z\" opacity=\".2\"/><path d=\"m213.66 82.34l-56-56A8 8 0 0 0 152 24H56a16 16 0 0 0-16 16v176a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16V88a8 8 0 0 0-2.34-5.66M160 51.31L188.69 80H160ZM200 216H56V40h88v48a8 8 0 0 0 8 8h48zm-32-80a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m0 32a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8\"/></g>", "docedit": "<g fill=\"currentColor\"><path d=\"m200 88l-72 72H96v-32l72-72Z\" opacity=\".2\"/><path d=\"m229.66 58.34l-32-32a8 8 0 0 0-11.32 0l-96 96A8 8 0 0 0 88 128v32a8 8 0 0 0 8 8h32a8 8 0 0 0 5.66-2.34l96-96a8 8 0 0 0 0-11.32M124.69 152H104v-20.69l64-64L188.69 88ZM200 76.69L179.31 56L192 43.31L212.69 64ZM224 128v80a16 16 0 0 1-16 16H48a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h80a8 8 0 0 1 0 16H48v160h160v-80a8 8 0 0 1 16 0\"/></g>", "abc": "<g fill=\"currentColor\"><path d=\"M232 164c0 15.46-14.33 28-32 28s-32-12.54-32-28s14.33-28 32-28s32 12.54 32 28M34.82 152h90.36L80 56Z\" opacity=\".2\"/><path d=\"M87.24 52.59a8 8 0 0 0-14.48 0l-64 136a8 8 0 1 0 14.48 6.81L39.9 160h80.2l16.66 35.4a8 8 0 1 0 14.48-6.81ZM47.43 144L80 74.79L112.57 144ZM200 96c-12.76 0-22.73 3.47-29.63 10.32a8 8 0 0 0 11.26 11.36c3.8-3.77 10-5.68 18.37-5.68c13.23 0 24 9 24 20v3.22a42.76 42.76 0 0 0-24-7.22c-22.06 0-40 16.15-40 36s17.94 36 40 36a42.73 42.73 0 0 0 24-7.25a8 8 0 0 0 16-.75v-60c0-19.85-17.94-36-40-36m0 88c-13.23 0-24-9-24-20s10.77-20 24-20s24 9 24 20s-10.77 20-24 20\"/></g>", "feather": "<g fill=\"currentColor\"><path d=\"m215.8 119.6l-69.26 70.06a8 8 0 0 1-5.65 2.34H64.2v-76.69a8 8 0 0 1 2.34-5.65l45.66-45.14V144l24-24Z\" opacity=\".2\"/><path d=\"M221.28 34.75a64 64 0 0 0-90.49 0L60.69 104A15.9 15.9 0 0 0 56 115.31v73.38l-29.66 29.65a8 8 0 0 0 11.32 11.32L67.32 200h73.38a15.92 15.92 0 0 0 11.3-4.68l69.23-70a64 64 0 0 0 .05-90.57m-79.21 11.31A48 48 0 0 1 211.79 112h-56.46l34.35-34.34a8 8 0 0 0-11.32-11.32L120 124.69V67.87ZM72 115.35l32-31.67v57l-32 32ZM140.7 184H83.32l56-56h56.74Z\"/></g>", "sparkle": "<g fill=\"currentColor\"><path d=\"m194.82 151.43l-55.09 20.3l-20.3 55.09a7.92 7.92 0 0 1-14.86 0l-20.3-55.09l-55.09-20.3a7.92 7.92 0 0 1 0-14.86l55.09-20.3l20.3-55.09a7.92 7.92 0 0 1 14.86 0l20.3 55.09l55.09 20.3a7.92 7.92 0 0 1 0 14.86\" opacity=\".2\"/><path d=\"M197.58 129.06L146 110l-19-51.62a15.92 15.92 0 0 0-29.88 0L78 110l-51.62 19a15.92 15.92 0 0 0 0 29.88L78 178l19 51.62a15.92 15.92 0 0 0 29.88 0L146 178l51.62-19a15.92 15.92 0 0 0 0-29.88ZM137 164.22a8 8 0 0 0-4.74 4.74L112 223.85L91.78 169a8 8 0 0 0-4.78-4.78L32.15 144L87 123.78a8 8 0 0 0 4.78-4.78L112 64.15L132.22 119a8 8 0 0 0 4.74 4.74L191.85 144ZM144 40a8 8 0 0 1 8-8h16V16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 0 16h-16v16a8 8 0 0 1-16 0V48h-16a8 8 0 0 1-8-8m104 48a8 8 0 0 1-8 8h-8v8a8 8 0 0 1-16 0v-8h-8a8 8 0 0 1 0-16h8v-8a8 8 0 0 1 16 0v8h8a8 8 0 0 1 8 8\"/></g>", "glasses": "<g fill=\"currentColor\"><path d=\"M104 164a36 36 0 1 1-36-36a36 36 0 0 1 36 36m84-36a36 36 0 1 0 36 36a36 36 0 0 0-36-36\" opacity=\".2\"/><path d=\"M200 40a8 8 0 0 0 0 16a16 16 0 0 1 16 16v58.08A44 44 0 0 0 145.68 152h-35.36A44 44 0 0 0 40 130.08V72a16 16 0 0 1 16-16a8 8 0 0 0 0-16a32 32 0 0 0-32 32v92a44 44 0 0 0 87.81 4h32.38a44 44 0 0 0 87.81-4V72a32 32 0 0 0-32-32M68 192a28 28 0 1 1 28-28a28 28 0 0 1-28 28m120 0a28 28 0 1 1 28-28a28 28 0 0 1-28 28\"/></g>", "cap": "<g fill=\"currentColor\"><path d=\"M216 113.07v53.22a8 8 0 0 1-2 5.31c-11.3 12.59-38.9 36.4-86 36.4s-74.68-23.81-86-36.4a8 8 0 0 1-2-5.31v-53.22L128 160Z\" opacity=\".2\"/><path d=\"m251.76 88.94l-120-64a8 8 0 0 0-7.52 0l-120 64a8 8 0 0 0 0 14.12L32 117.87v48.42a15.9 15.9 0 0 0 4.06 10.65C49.16 191.53 78.51 216 128 216a130 130 0 0 0 48-8.76V240a8 8 0 0 0 16 0v-40.49a115.6 115.6 0 0 0 27.94-22.57a15.9 15.9 0 0 0 4.06-10.65v-48.42l27.76-14.81a8 8 0 0 0 0-14.12M128 200c-43.27 0-68.72-21.14-80-33.71V126.4l76.24 40.66a8 8 0 0 0 7.52 0L176 143.47v46.34c-12.6 5.88-28.48 10.19-48 10.19m80-33.75a97.8 97.8 0 0 1-16 14.25v-45.57l16-8.53Zm-20-47.31l-.22-.13l-56-29.87a8 8 0 0 0-7.52 14.12L171 128l-43 22.93L25 96l103-54.93L231 96Z\"/></g>", "flag": "<g fill=\"currentColor\"><path d=\"M224 56v120c-64 55.43-112-55.43-176 0V56c64-55.43 112 55.43 176 0\" opacity=\".2\"/><path d=\"M42.76 50A8 8 0 0 0 40 56v168a8 8 0 0 0 16 0v-44.23c26.79-21.16 49.87-9.75 76.45 3.41c16.4 8.11 34.06 16.85 53 16.85c13.93 0 28.54-4.75 43.82-18a8 8 0 0 0 2.76-6V56a8 8 0 0 0-13.27-6c-28 24.23-51.72 12.49-79.21-1.12C111.07 34.76 78.78 18.79 42.76 50M216 172.25c-26.79 21.16-49.87 9.74-76.45-3.41c-25-12.35-52.81-26.13-83.55-8.4V59.79c26.79-21.16 49.87-9.75 76.45 3.4c25 12.35 52.82 26.13 83.55 8.4Z\"/></g>", "crown": "<g fill=\"currentColor\"><path d=\"m216.71 99.73l-15.6 93.59a8 8 0 0 1-7.89 6.68H62.78a8 8 0 0 1-7.89-6.68l-15.6-93.59h.08a19.8 19.8 0 0 0 9.22-4.16L88 144l32-73.65a20 20 0 0 0 15.92 0L168 144l39.39-48.48a19.8 19.8 0 0 0 9.22 4.16Z\" opacity=\".2\"/><path d=\"M248 80a28 28 0 1 0-51.12 15.77l-26.79 33L146 73.4a28 28 0 1 0-36.06 0l-24.03 55.34l-26.79-33a28 28 0 1 0-26.6 12L47 194.63A16 16 0 0 0 62.78 208h130.44A16 16 0 0 0 209 194.63l14.47-86.85A28 28 0 0 0 248 80M128 40a12 12 0 1 1-12 12a12 12 0 0 1 12-12M24 80a12 12 0 1 1 12 12a12 12 0 0 1-12-12m169.22 112H62.78l-13.92-83.48L81.79 149a8 8 0 0 0 6.21 3a8 8 0 0 0 1.08-.07a8 8 0 0 0 6.26-4.74l29.3-67.4a27 27 0 0 0 6.72 0l29.3 67.4a8 8 0 0 0 6.26 4.74a8 8 0 0 0 1.08.07a8 8 0 0 0 6.21-3l32.93-40.52ZM220 92a12 12 0 1 1 12-12a12 12 0 0 1-12 12\"/></g>", "library": "<g fill=\"currentColor\"><path d=\"M48 72h64v112H48Zm142.64-33.61a8 8 0 0 0-9.5-6.21l-46.81 10a8.07 8.07 0 0 0-6.15 9.57L139.79 107l62.46-13.42Z\" opacity=\".2\"/><path d=\"m231.65 194.55l-33.19-157.8a16 16 0 0 0-19-12.39l-46.81 10.06a16.08 16.08 0 0 0-12.3 19l33.19 157.8A16 16 0 0 0 169.16 224a16.3 16.3 0 0 0 3.38-.36l46.81-10.06a16.09 16.09 0 0 0 12.3-19.03M136 50.15v-.09l46.8-10l3.33 15.87L139.33 66Zm6.62 31.47l46.82-10.05l3.34 15.9L146 97.53Zm6.64 31.57l46.82-10.06l13.3 63.24l-46.82 10.06ZM216 197.94l-46.8 10l-3.33-15.87l46.8-10.07l3.33 15.85zM104 32H56a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M56 48h48v16H56Zm0 32h48v96H56Zm48 128H56v-16h48z\"/></g>", "wrench": "<g fill=\"currentColor\"><path d=\"M224 96a64 64 0 0 1-94.94 56L73 217a24 24 0 0 1-34-34l65-56.06a64 64 0 0 1 80-90.29L144 80l5.66 26.34L176 112l43.35-40A63.8 63.8 0 0 1 224 96\" opacity=\".2\"/><path d=\"M226.76 69a8 8 0 0 0-12.84-2.88l-40.3 37.19l-17.23-3.7l-3.7-17.23l37.19-40.3A8 8 0 0 0 187 29.24A72 72 0 0 0 88 96a72.3 72.3 0 0 0 6 28.94L33.79 177c-.15.12-.29.26-.43.39a32 32 0 0 0 45.26 45.26c.13-.13.27-.28.39-.42L131.06 162A72 72 0 0 0 232 96a71.6 71.6 0 0 0-5.24-27M160 152a56.14 56.14 0 0 1-27.07-7a8 8 0 0 0-9.92 1.77l-55.9 64.74a16 16 0 0 1-22.62-22.62L109.18 133a8 8 0 0 0 1.77-9.93a56 56 0 0 1 58.36-82.31l-31.2 33.81a8 8 0 0 0-1.94 7.1l5.66 26.33a8 8 0 0 0 6.14 6.14l26.35 5.66a8 8 0 0 0 7.1-1.94l33.81-31.2A56.06 56.06 0 0 1 160 152\"/></g>", "chat": "<g fill=\"currentColor\"><path d=\"M224 64v128a8 8 0 0 1-8 8H80l-34.85 30.11A8 8 0 0 1 32 224V64a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 48H40a16 16 0 0 0-16 16v160a15.85 15.85 0 0 0 9.24 14.5A16.1 16.1 0 0 0 40 240a15.9 15.9 0 0 0 10.25-3.78l.09-.07L83 208h133a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m0 144H80a8 8 0 0 0-5.23 1.95L40 224V64h176ZM88 112a8 8 0 0 1 8-8h64a8 8 0 0 1 0 16H96a8 8 0 0 1-8-8m0 32a8 8 0 0 1 8-8h64a8 8 0 1 1 0 16H96a8 8 0 0 1-8-8\"/></g>", "quote": "<g fill=\"currentColor\"><path d=\"M108 72v72H40a8 8 0 0 1-8-8V72a8 8 0 0 1 8-8h60a8 8 0 0 1 8 8m108-8h-60a8 8 0 0 0-8 8v64a8 8 0 0 0 8 8h68V72a8 8 0 0 0-8-8\" opacity=\".2\"/><path d=\"M100 56H40a16 16 0 0 0-16 16v64a16 16 0 0 0 16 16h60v8a32 32 0 0 1-32 32a8 8 0 0 0 0 16a48.05 48.05 0 0 0 48-48V72a16 16 0 0 0-16-16m0 80H40V72h60Zm116-80h-60a16 16 0 0 0-16 16v64a16 16 0 0 0 16 16h60v8a32 32 0 0 1-32 32a8 8 0 0 0 0 16a48.05 48.05 0 0 0 48-48V72a16 16 0 0 0-16-16m0 80h-60V72h60Z\"/></g>", "ops": "<g fill=\"currentColor\"><path d=\"M216 56v144a16 16 0 0 1-16 16H56a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"m205.66 61.66l-144 144a8 8 0 0 1-11.32-11.32l144-144a8 8 0 0 1 11.32 11.32M64 112a8 8 0 0 0 16 0V80h32a8 8 0 0 0 0-16H80V32a8 8 0 0 0-16 0v32H32a8 8 0 0 0 0 16h32Zm160 64h-80a8 8 0 0 0 0 16h80a8 8 0 0 0 0-16\"/></g>", "var": "<g fill=\"currentColor\"><path d=\"M200 40v160a16 16 0 0 1-16 16H56V56a16 16 0 0 1 16-16Z\" opacity=\".2\"/><path d=\"M208 40a8 8 0 0 1-8 8h-29.29a24 24 0 0 0-23.62 19.71l-9.5 52.29H184a8 8 0 0 1 0 16h-49.32l-10 55.16A40 40 0 0 1 85.29 224H56a8 8 0 0 1 0-16h29.29a24 24 0 0 0 23.62-19.71l9.5-52.29H72a8 8 0 0 1 0-16h49.32l10-55.16A40 40 0 0 1 170.71 32H200a8 8 0 0 1 8 8\"/></g>", "curve": "<g fill=\"currentColor\"><path d=\"M152 80a24 24 0 1 1-24-24a24 24 0 0 1 24 24M40 152a24 24 0 1 0 24 24a24 24 0 0 0-24-24m176 0a24 24 0 1 0 24 24a24 24 0 0 0-24-24\" opacity=\".2\"/><path d=\"M221.07 144.41A96.68 96.68 0 0 0 181 88h59a8 8 0 0 0 0-16h-81a32 32 0 0 0-62 0H16a8 8 0 0 0 0 16h59a96.68 96.68 0 0 0-40.07 56.41A32 32 0 1 0 51.08 146A80.6 80.6 0 0 1 99 93.44a32 32 0 0 0 58.06 0A80.6 80.6 0 0 1 204.92 146a32 32 0 1 0 16.15-1.57ZM56 176a16 16 0 1 1-16-16a16 16 0 0 1 16 16m72-80a16 16 0 1 1 16-16a16 16 0 0 1-16 16m88 96a16 16 0 1 1 16-16a16 16 0 0 1-16 16\"/></g>", "tri": "<g fill=\"currentColor\"><path d=\"M215.46 216H40.54c-12.62 0-20.54-13.21-14.41-23.91l87.46-151.87c6.3-11 22.52-11 28.82 0l87.46 151.87c6.13 10.7-1.79 23.91-14.41 23.91\" opacity=\".2\"/><path d=\"M236.8 188.09L149.35 36.22a24.76 24.76 0 0 0-42.7 0L19.2 188.09a23.51 23.51 0 0 0 0 23.72A24.34 24.34 0 0 0 40.55 224h174.9a24.34 24.34 0 0 0 21.33-12.19a23.51 23.51 0 0 0 .02-23.72m-13.87 15.71a8.5 8.5 0 0 1-7.48 4.2H40.55a8.5 8.5 0 0 1-7.48-4.2a7.59 7.59 0 0 1 0-7.72l87.45-151.87a8.75 8.75 0 0 1 15 0l87.45 151.87a7.59 7.59 0 0 1-.04 7.72\"/></g>", "wave": "<g fill=\"currentColor\"><path d=\"M232 128c-52 110.85-78 55.43-104 0Zm-208 0h104c-26-55.43-52-110.85-104 0\" opacity=\".2\"/><path d=\"M239.24 131.4c-22 46.8-41.4 68.6-61.2 68.6c-25.1 0-40.73-33.32-57.28-68.6C107.7 103.56 92.9 72 78 72c-16.4 0-36.31 37.21-46.72 59.4a8 8 0 0 1-14.48-6.8C38.71 77.8 58.16 56 78 56c25.1 0 40.73 33.32 57.28 68.6C148.3 152.44 163.1 184 178 184c16.4 0 36.31-37.21 46.72-59.4a8 8 0 0 1 14.48 6.8Z\"/></g>", "bars": "<g fill=\"currentColor\"><path d=\"M208 40v168h-56V40Z\" opacity=\".2\"/><path d=\"M224 200h-8V40a8 8 0 0 0-8-8h-56a8 8 0 0 0-8 8v40H96a8 8 0 0 0-8 8v40H48a8 8 0 0 0-8 8v64h-8a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16M160 48h40v152h-40Zm-56 48h40v104h-40Zm-48 48h32v56H56Z\"/></g>", "dice": "<g fill=\"currentColor\"><path d=\"M216 64v128a24 24 0 0 1-24 24H64a24 24 0 0 1-24-24V64a24 24 0 0 1 24-24h128a24 24 0 0 1 24 24\" opacity=\".2\"/><path d=\"M192 32H64a32 32 0 0 0-32 32v128a32 32 0 0 0 32 32h128a32 32 0 0 0 32-32V64a32 32 0 0 0-32-32m16 160a16 16 0 0 1-16 16H64a16 16 0 0 1-16-16V64a16 16 0 0 1 16-16h128a16 16 0 0 1 16 16ZM104 92a12 12 0 1 1-12-12a12 12 0 0 1 12 12m72 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-72 72a12 12 0 1 1-12-12a12 12 0 0 1 12 12m36-36a12 12 0 1 1-12-12a12 12 0 0 1 12 12m36 36a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g>", "trophy": "<g fill=\"currentColor\"><path d=\"M200 48v63.1c0 39.7-31.75 72.6-71.45 72.9A72 72 0 0 1 56 112V48Z\" opacity=\".2\"/><path d=\"M232 64h-24V48a8 8 0 0 0-8-8H56a8 8 0 0 0-8 8v16H24A16 16 0 0 0 8 80v16a40 40 0 0 0 40 40h3.65A80.13 80.13 0 0 0 120 191.61V216H96a8 8 0 0 0 0 16h64a8 8 0 0 0 0-16h-24v-24.42c31.94-3.23 58.44-25.64 68.08-55.58H208a40 40 0 0 0 40-40V80a16 16 0 0 0-16-16M48 120a24 24 0 0 1-24-24V80h24v32q0 4 .39 8Zm144-8.9c0 35.52-29 64.64-64 64.9a64 64 0 0 1-64-64V56h128ZM232 96a24 24 0 0 1-24 24h-.5a82 82 0 0 0 .5-8.9V80h24Z\"/></g>", "sigma": "<g fill=\"currentColor\"><path d=\"M192 48v160H64l64-80l-64-80Z\" opacity=\".2\"/><path d=\"M184 72V56H80.65l53.6 67a8 8 0 0 1 0 10l-53.6 67H184v-16a8 8 0 0 1 16 0v24a8 8 0 0 1-8 8H64a8 8 0 0 1-6.25-13l60-75l-60-75A8 8 0 0 1 64 40h128a8 8 0 0 1 8 8v24a8 8 0 0 1-16 0\"/></g>", "matrix": "<g fill=\"currentColor\"><path d=\"M224 64v128a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 48H40a16 16 0 0 0-16 16v128a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m-112 96v-32h48v32Zm48 16v32h-48v-32ZM40 112h48v32H40Zm64-16V64h48v32Zm64 16h48v32h-48Zm48-16h-48V64h48ZM88 64v32H40V64Zm-48 96h48v32H40Zm176 32h-48v-32h48z\"/></g>", "dydx": "<g fill=\"currentColor\"><path d=\"M224 64v144H32V48h176a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"M232 208a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V48a8 8 0 0 1 16 0v108.69l50.34-50.35a8 8 0 0 1 11.32 0L128 132.69L180.69 80H160a8 8 0 0 1 0-16h40a8 8 0 0 1 8 8v40a8 8 0 0 1-16 0V91.31l-58.34 58.35a8 8 0 0 1-11.32 0L96 123.31l-56 56V200h184a8 8 0 0 1 8 8\"/></g>", "telescope": "<g fill=\"currentColor\"><path d=\"M104 168a40 40 0 1 1-40-40a40 40 0 0 1 40 40m88-40a40 40 0 1 0 40 40a40 40 0 0 0-40-40\" opacity=\".2\"/><path d=\"M237.2 151.87a47 47 0 0 0-2.35-5.45L193.26 51.8a7.8 7.8 0 0 0-1.66-2.44a32 32 0 0 0-45.26 0A8 8 0 0 0 144 55v25h-32V55a8 8 0 0 0-2.34-5.66a32 32 0 0 0-45.26 0a7.8 7.8 0 0 0-1.66 2.44L21.15 146.4a47 47 0 0 0-2.35 5.45A48 48 0 1 0 112 168V96h32v72a48 48 0 1 0 93.2-16.13M76.71 59.75a16 16 0 0 1 19.29-1v73.51a47.9 47.9 0 0 0-46.79-9.92ZM64 200a32 32 0 1 1 32-32a32 32 0 0 1-32 32m96-141.26a16 16 0 0 1 19.29 1l27.5 62.58a47.9 47.9 0 0 0-46.79 9.93ZM192 200a32 32 0 1 1 32-32a32 32 0 0 1-32 32\"/></g>", "orbit": "<g fill=\"currentColor\"><path d=\"M216 128a88 88 0 1 1-88-88a88 88 0 0 1 88 88\" opacity=\".2\"/><path d=\"M245.11 60.68c-7.65-13.19-27.84-16.16-58.5-8.66A95.93 95.93 0 0 0 32 128a98 98 0 0 0 .78 12.31C5.09 169 5.49 186 10.9 195.32C16 204.16 26.64 208 40.64 208a124 124 0 0 0 28.79-4A95.93 95.93 0 0 0 224 128a97 97 0 0 0-.77-12.25c12.5-13 20.82-25.35 23.65-35.92c1.95-7.32 1.36-13.76-1.77-19.15M128 48a80.11 80.11 0 0 1 78 62.2c-17.06 16.06-40.15 32.53-62.07 45.13c-27.55 15.81-51.45 25.67-70.51 31.07A79.94 79.94 0 0 1 128 48M24.74 187.29c-1.46-2.51-.65-7.24 2.22-13a79 79 0 0 1 10.29-15.05a96 96 0 0 0 18 31.32c-17.25 2.9-28.01 1.05-30.51-3.27M128 208a79.45 79.45 0 0 1-38.56-9.94a370 370 0 0 0 62.43-28.86c21.58-12.39 40.68-25.82 56.07-39.08A80.07 80.07 0 0 1 128 208M231.42 75.69c-1.7 6.31-6.19 13.53-12.63 21.13a95.7 95.7 0 0 0-18-31.35c14.21-2.35 27.37-2.17 30.5 3.24c.9 1.57.95 3.92.13 6.98\"/></g>", "dna": "<g fill=\"currentColor\"><path d=\"M103.8 140.1L128 128l24.2 12.1a72 72 0 0 1 39.8 64.4v3.5H64v-3.5a72 72 0 0 1 39.8-64.4M192 51.5V48H64v3.5a72 72 0 0 0 39.8 64.4L128 128l24.2-12.1A72 72 0 0 0 192 51.5\" opacity=\".2\"/><path d=\"M200 204.5V232a8 8 0 0 1-16 0v-27.5a63.67 63.67 0 0 0-35.38-57.25l-48.4-24.19A79.58 79.58 0 0 1 56 51.5V24a8 8 0 0 1 16 0v27.5a63.67 63.67 0 0 0 35.38 57.25l48.4 24.19A79.58 79.58 0 0 1 200 204.5m-40-4.5H72.17a63.6 63.6 0 0 1 3.23-16h72.71a8 8 0 0 0 0-16H83.46a63.7 63.7 0 0 1 14.65-15.08A8 8 0 1 0 88.64 140A80.27 80.27 0 0 0 56 204.5V232a8 8 0 0 0 16 0v-16h88a8 8 0 0 0 0-16m32-184a8 8 0 0 0-8 8v16H96a8 8 0 0 0 0 16h87.83a63.6 63.6 0 0 1-3.23 16h-72.71a8 8 0 1 0 0 16h64.65a63.7 63.7 0 0 1-14.65 15.08a8 8 0 0 0 9.47 12.9A80.27 80.27 0 0 0 200 51.5V24a8 8 0 0 0-8-8\"/></g>", "leaf": "<g fill=\"currentColor\"><path d=\"M63.81 192.19c-47.89-79.81 16-159.62 151.64-151.64c7.98 135.68-71.83 199.53-151.64 151.64\" opacity=\".2\"/><path d=\"M223.45 40.07a8 8 0 0 0-7.52-7.52C139.8 28.08 78.82 51 52.82 94a87.1 87.1 0 0 0-12.76 49c.57 15.92 5.21 32 13.79 47.85l-19.51 19.5a8 8 0 0 0 11.32 11.32l19.5-19.51C81 210.73 97.09 215.37 113 215.94q1.67.06 3.33.06A86.93 86.93 0 0 0 162 203.18c43-26 65.93-86.97 61.45-163.11m-69.7 149.43c-22.75 13.78-49.68 14-76.71.77l88.63-88.62a8 8 0 0 0-11.32-11.32L65.73 179c-13.19-27-13-54 .77-76.71c22.09-36.47 74.6-56.44 141.31-54.06c2.39 66.66-17.59 119.18-54.06 141.27\"/></g>", "flask": "<g fill=\"currentColor\"><path d=\"M208 216H48a8 8 0 0 1-6.86-12.12l30.48-50.8c13.23-2.48 32-1.41 56.37 10.92c32.25 16.33 54.75 12.91 67.5 7.65l19.34 32.23A8 8 0 0 1 208 216\" opacity=\".2\"/><path d=\"M221.69 199.77L160 96.92V40h8a8 8 0 0 0 0-16H88a8 8 0 0 0 0 16h8v56.92L34.31 199.77A16 16 0 0 0 48 224h160a16 16 0 0 0 13.72-24.23Zm-110.83-96.52a7.93 7.93 0 0 0 1.14-4.11V40h32v59.14a7.93 7.93 0 0 0 1.14 4.11L183.36 167c-12 2.37-29.07 1.37-51.75-10.11c-15.91-8.05-31.05-12.32-45.22-12.81ZM48 208l28.54-47.58c14.25-1.73 30.31 1.85 47.82 10.72c19 9.61 35 12.88 48 12.88a69.9 69.9 0 0 0 19.55-2.7L208 208Z\"/></g>", "hex": "<g fill=\"currentColor\"><path d=\"M224 80.18v95.64a8 8 0 0 1-4.16 7l-88 48.18a8 8 0 0 1-7.68 0l-88-48.18a8 8 0 0 1-4.16-7V80.18a8 8 0 0 1 4.16-7l88-48.18a8 8 0 0 1 7.68 0l88 48.18a8 8 0 0 1 4.16 7\" opacity=\".2\"/><path d=\"m223.68 66.15l-88-48.15a15.88 15.88 0 0 0-15.36 0l-88 48.17a16 16 0 0 0-8.32 14v95.64a16 16 0 0 0 8.32 14l88 48.17a15.88 15.88 0 0 0 15.36 0l88-48.17a16 16 0 0 0 8.32-14V80.18a16 16 0 0 0-8.32-14.03M216 175.82L128 224l-88-48.18V80.18L128 32l88 48.17Z\"/></g>", "atom": "<g fill=\"currentColor\"><path d=\"M210.26 210.26c-17.23 17.23-68-5.63-113.46-51.06S28.51 63 45.74 45.74s68 5.63 113.46 51.06s68.29 96.2 51.06 113.46\" opacity=\".2\"/><path d=\"M196.12 128c24.65-34.61 37.22-70.38 19.74-87.86S162.61 35.23 128 59.88C93.39 35.23 57.62 22.66 40.14 40.14S35.23 93.39 59.88 128c-24.65 34.61-37.22 70.38-19.74 87.86c5.63 5.63 13.15 8.14 21.91 8.14c18.48 0 42.48-11.17 66-27.88C151.47 212.83 175.47 224 194 224c8.76 0 16.29-2.52 21.91-8.14c17.43-17.48 4.86-53.25-19.79-87.86m8.43-76.55c7.64 7.64 2.48 32.4-18.52 63.28a300 300 0 0 0-21.19-23.57A300 300 0 0 0 141.27 70c30.88-21 55.64-26.2 63.28-18.55M176.29 128a289 289 0 0 1-22.76 25.53A289 289 0 0 1 128 176.29a289 289 0 0 1-25.53-22.76A289 289 0 0 1 79.71 128A298.6 298.6 0 0 1 128 79.71a289 289 0 0 1 25.53 22.76A289 289 0 0 1 176.29 128M51.45 51.45c2.2-2.21 5.83-3.35 10.62-3.35c11.82 0 30.69 6.9 52.65 21.9a304 304 0 0 0-23.56 21.16A300 300 0 0 0 70 114.73C49 83.85 43.81 59.09 51.45 51.45m0 153.1c-7.64-7.64-2.45-32.4 18.55-63.28a300 300 0 0 0 21.19 23.57A304 304 0 0 0 114.73 186c-30.88 21-55.64 26.2-63.28 18.55m153.1 0c-7.64 7.65-32.4 2.48-63.28-18.52a304 304 0 0 0 23.57-21.19A300 300 0 0 0 186 141.27c21 30.88 26.19 55.64 18.55 63.28M140 128a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g>", "zap": "<g fill=\"currentColor\"><path d=\"m96 240l16-80l-64-24L160 16l-16 80l64 24Z\" opacity=\".2\"/><path d=\"M215.79 118.17a8 8 0 0 0-5-5.66L153.18 90.9l14.66-73.33a8 8 0 0 0-13.69-7l-112 120a8 8 0 0 0 3 13l57.63 21.61l-14.62 73.25a8 8 0 0 0 13.69 7l112-120a8 8 0 0 0 1.94-7.26M109.37 214l10.47-52.38a8 8 0 0 0-5-9.06L62 132.71l84.62-90.66l-10.46 52.38a8 8 0 0 0 5 9.06l52.8 19.8Z\"/></g>", "gauge": "<g fill=\"currentColor\"><path d=\"M232 152v24a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8v-22.87C24 95.65 70.15 48.2 127.63 48A104 104 0 0 1 232 152\" opacity=\".2\"/><path d=\"M207.06 72.67A111.24 111.24 0 0 0 128 40h-.4C66.07 40.21 16 91 16 153.13V176a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16v-24a111.25 111.25 0 0 0-32.94-79.33M224 176H119.71l54.76-75.3a8 8 0 0 0-12.94-9.42L99.92 176H32v-22.87c0-3.08.15-6.12.43-9.13H56a8 8 0 0 0 0-16H35.27c10.32-38.86 44-68.24 84.73-71.66V80a8 8 0 0 0 16 0V56.33A96.14 96.14 0 0 1 221 128h-21a8 8 0 0 0 0 16h23.67c.21 2.65.33 5.31.33 8Z\"/></g>", "magnet": "<g fill=\"currentColor\"><path d=\"m168.36 200.36l-30 29.35a8 8 0 0 1-11.26-.05L98.46 201a8 8 0 0 1 .08-11.4l30-29Zm-142-82.76a8 8 0 0 0 0 11.28L55 157.54a8 8 0 0 0 11.38-.06l29.18-29.92l-39.79-39.79Z\" opacity=\".2\"/><path d=\"M207 50.25A87.46 87.46 0 0 0 144.6 24h-.33A87.48 87.48 0 0 0 82 49.81l-31.89 32.3L20.61 112a16 16 0 0 0 .06 22.56l28.66 28.66a15.92 15.92 0 0 0 11.32 4.69h.09a16 16 0 0 0 11.36-4.82l60.9-62.4a16.08 16.08 0 0 1 22.41-.21a15.6 15.6 0 0 1 4.73 11.19a16.9 16.9 0 0 1-4.85 12L93 183.88a16 16 0 0 0-.17 22.79l28.66 28.66a16.06 16.06 0 0 0 22.52.12l61.8-60.45c34.45-34.5 34.98-90.44 1.19-124.75M60.65 151.89L32 123.24l23.8-24.12l28.52 28.52ZM132.79 224l-28.68-28.65l24.38-23.57L157 200.32Zm61.76-60.44l-26.11 25.54L140 160.68l26.44-25.57l.1-.09a33 33 0 0 0 9.57-23.5A31.44 31.44 0 0 0 166.47 89a32.2 32.2 0 0 0-44.9.5l-26.08 26.68L67 87.74l26.35-26.65A71.5 71.5 0 0 1 144.27 40h.27a71.55 71.55 0 0 1 51.05 21.48c27.66 28.07 27.16 73.9-1.04 102.1Z\"/></g>", "mountain": "<g fill=\"currentColor\"><path d=\"M144 52a20 20 0 1 1 20 20a20 20 0 0 1-20-20m49.44 55.92a8 8 0 0 0-13.77 0l-33 55.75l-21-35.67H50.35L8 200h240Z\" opacity=\".2\"/><path d=\"M164 80a28 28 0 1 0-28-28a28 28 0 0 0 28 28m0-40a12 12 0 1 1-12 12a12 12 0 0 1 12-12m90.88 155.92l-54.56-92.08A15.87 15.87 0 0 0 186.55 96a15.85 15.85 0 0 0-13.76 7.84L146.63 148l-44.84-76.1a16 16 0 0 0-27.58 0L1.11 195.94A8 8 0 0 0 8 208h240a8 8 0 0 0 6.88-12.08M88 80l23.57 40H64.43ZM22 192l33-56h66l33 56Zm150.57 0l-16.66-28.28L186.55 112L234 192Z\"/></g>", "waves": "<g fill=\"currentColor\"><path d=\"M216 70.39v112c-72 59.69-104-56.47-176 3.22v-112c72-59.69 104 56.47 176-3.22\" opacity=\".2\"/><path d=\"M222.16 177.25a8 8 0 0 1-1 11.25c-17.36 14.39-32.86 19.5-47 19.5c-18.58 0-34.82-8.82-49.93-17c-25.35-13.76-47.24-25.64-79.07.74a8 8 0 1 1-10.22-12.31c40.17-33.28 70.32-16.92 96.93-2.48c25.35 13.75 47.24 25.63 79.07-.74a8 8 0 0 1 11.22 1.04m-11.27-57c-31.83 26.38-53.72 14.5-79.07.74c-26.61-14.43-56.76-30.79-96.93 2.49a8 8 0 0 0 10.22 12.31c31.83-26.38 53.72-14.5 79.07-.74c15.11 8.19 31.35 17 49.93 17c14.14 0 29.64-5.11 47-19.5a8 8 0 1 0-10.22-12.31ZM45.11 79.8c31.83-26.37 53.72-14.49 79.07-.74c15.11 8.2 31.35 17 49.93 17c14.14 0 29.64-5.12 47-19.5a8 8 0 1 0-10.22-12.31c-31.83 26.38-53.72 14.5-79.07.74c-26.61-14.41-56.76-30.77-96.93 2.51a8 8 0 1 0 10.22 12.3\"/></g>", "fish": "<g fill=\"currentColor\"><path d=\"M185.81 167.62c-18 13.9-44.17 23.41-81.68 24.31L80.09 248l-16-56.07L8 175.87l56.07-24c.9-37.49 10.41-63.61 24.31-81.65a44 44 0 0 0 47.82 49.58a44 44 0 0 0 49.61 47.82\" opacity=\".2\"/><path d=\"M168 76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m48.72 67.64c-19.37 34.9-55.44 53.76-107.24 56.1l-22 51.41A8 8 0 0 1 80.1 256h-.51a8 8 0 0 1-7.19-5.78l-14.8-51.83l-51.8-14.83a8 8 0 0 1-1-15.05l51.41-22c2.35-51.78 21.21-87.84 56.09-107.22c24.75-13.74 52.74-15.84 71.88-15.18c18.64.64 36 4.27 38.86 6a8 8 0 0 1 2.83 2.83c1.69 2.85 5.33 20.21 6 38.85c.68 19.1-1.41 47.1-15.15 71.85m-55.18 29a52.11 52.11 0 0 1-33.4-44.78a52.09 52.09 0 0 1-44.77-33.39q-10.45 23.79-11.3 57.59a8 8 0 0 1-4.85 7.17l-35.39 15.14l34.45 9.86a8 8 0 0 1 5.49 5.5l9.84 34.44l15.16-35.4a8 8 0 0 1 7.17-4.84q33.77-.81 57.6-11.29m50.88-129.07c-14.15-3-64.1-11-100.3 14.75a81.2 81.2 0 0 0-16 15.07a36 36 0 0 0 39.35 38.44a8 8 0 0 1 8.73 8.73a36 36 0 0 0 38.47 39.34a80.8 80.8 0 0 0 15-16c25.75-36.17 17.75-86.16 14.75-100.33\"/></g>", "finger": "<g fill=\"currentColor\"><path d=\"M224 128a96 96 0 1 1-96-96a96 96 0 0 1 96 96\" opacity=\".2\"/><path d=\"M72 128a134.6 134.6 0 0 1-14.16 60.47a8 8 0 1 1-14.32-7.12A118.8 118.8 0 0 0 56 128a71.73 71.73 0 0 1 27-56.2a8 8 0 1 1 10 12.49A55.76 55.76 0 0 0 72 128m56-8a8 8 0 0 0-8 8a184.1 184.1 0 0 1-23 89.1a8 8 0 0 0 14 7.76A200.2 200.2 0 0 0 136 128a8 8 0 0 0-8-8m0-32a40 40 0 0 0-40 40a8 8 0 0 0 16 0a24 24 0 0 1 48 0a214.1 214.1 0 0 1-20.51 92a8 8 0 1 0 14.51 6.83A230 230 0 0 0 168 128a40 40 0 0 0-40-40m0-64A104.11 104.11 0 0 0 24 128a87.8 87.8 0 0 1-5 29.33a8 8 0 0 0 15.09 5.33A103.9 103.9 0 0 0 40 128a88 88 0 0 1 176 0a282 282 0 0 1-5.29 54.45a8 8 0 0 0 6.3 9.4a8 8 0 0 0 1.55.15a8 8 0 0 0 7.84-6.45A298.4 298.4 0 0 0 232 128A104.12 104.12 0 0 0 128 24M94.4 152.17a8 8 0 0 0-9.4 6.25a151 151 0 0 1-17.21 45.44a8 8 0 0 0 13.86 8a166.7 166.7 0 0 0 19-50.25a8 8 0 0 0-6.25-9.44M128 56a73 73 0 0 0-9 .56a8 8 0 0 0 2 15.87A56.08 56.08 0 0 1 184 128a252 252 0 0 1-1.92 31a8 8 0 0 0 6.92 9a8 8 0 0 0 1 .06a8 8 0 0 0 7.92-7a267 267 0 0 0 2-33A72.08 72.08 0 0 0 128 56m57.93 128.25a8 8 0 0 0-9.75 5.75c-1.46 5.69-3.15 11.4-5 17a8 8 0 0 0 5 10.13a7.9 7.9 0 0 0 2.55.42a8 8 0 0 0 7.58-5.46c2-5.92 3.79-12 5.35-18.05a8 8 0 0 0-5.72-9.78Z\"/></g>", "brain": "<g fill=\"currentColor\"><path d=\"M240 124a48 48 0 0 1-32 45.27V176a40 40 0 0 1-80 0a40 40 0 0 1-80 0v-6.73a48 48 0 0 1 0-90.54V72a40 40 0 0 1 80 0a40 40 0 0 1 80 0v6.73A48 48 0 0 1 240 124\" opacity=\".2\"/><path d=\"M248 124a56.11 56.11 0 0 0-32-50.61V72a48 48 0 0 0-88-26.49A48 48 0 0 0 40 72v1.39a56 56 0 0 0 0 101.2V176a48 48 0 0 0 88 26.49A48 48 0 0 0 216 176v-1.41A56.09 56.09 0 0 0 248 124M88 208a32 32 0 0 1-31.81-28.56A56 56 0 0 0 64 180h8a8 8 0 0 0 0-16h-8a40 40 0 0 1-13.33-77.73A8 8 0 0 0 56 78.73V72a32 32 0 0 1 64 0v68.26A47.8 47.8 0 0 0 88 128a8 8 0 0 0 0 16a32 32 0 0 1 0 64m104-44h-8a8 8 0 0 0 0 16h8a56 56 0 0 0 7.81-.56A32 32 0 1 1 168 144a8 8 0 0 0 0-16a47.8 47.8 0 0 0-32 12.26V72a32 32 0 0 1 64 0v6.73a8 8 0 0 0 5.33 7.54A40 40 0 0 1 192 164m16-52a8 8 0 0 1-8 8h-4a36 36 0 0 1-36-36v-4a8 8 0 0 1 16 0v4a20 20 0 0 0 20 20h4a8 8 0 0 1 8 8m-148 8h-4a8 8 0 0 1 0-16h4a20 20 0 0 0 20-20v-4a8 8 0 0 1 16 0v4a36 36 0 0 1-36 36\"/></g>", "micro": "<g fill=\"currentColor\"><path d=\"M136 32v104a8 8 0 0 1-8 8H80a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M224 208h-20.06A88.05 88.05 0 0 0 144 64.37V32a16 16 0 0 0-16-16H80a16 16 0 0 0-16 16v104a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16V80.46A72 72 0 0 1 181.25 208H32a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16m-96-72H80V32h48zm-56 48a8 8 0 0 1 0-16h64a8 8 0 0 1 0 16Z\"/></g>", "landmark": "<g fill=\"currentColor\"><path d=\"M232 96H24l104-64Z\" opacity=\".2\"/><path d=\"M24 104h24v64H32a8 8 0 0 0 0 16h192a8 8 0 0 0 0-16h-16v-64h24a8 8 0 0 0 4.19-14.81l-104-64a8 8 0 0 0-8.38 0l-104 64A8 8 0 0 0 24 104m40 0h32v64H64Zm80 0v64h-32v-64Zm48 64h-32v-64h32ZM128 41.39L203.74 88H52.26ZM248 208a8 8 0 0 1-8 8H16a8 8 0 0 1 0-16h224a8 8 0 0 1 8 8\"/></g>", "globe": "<g fill=\"currentColor\"><path d=\"M213.09 172.48a96 96 0 0 1-80.41 51.41l3.17-16.44a8 8 0 0 0-2-6.95l-19.74-20.33a8 8 0 0 1-1.44-8.69l13.7-30.74a8 8 0 0 1 8.38-4.67l22.82 3.08a8.1 8.1 0 0 1 3.12 1.11ZM116.71 95L129 88.24a7.5 7.5 0 0 0 1.5-1.07l26.91-24.33A8 8 0 0 0 159 53l-10.5-18.81A96.6 96.6 0 0 0 128 32a95.6 95.6 0 0 0-60.22 21.23L56 81.08a8 8 0 0 0-.12 5.92l11.5 30.67a8 8 0 0 0 5.81 5l2.69.58L89.2 100a8 8 0 0 1 6.94-4h16.71a7.9 7.9 0 0 0 3.86-1\" opacity=\".2\"/><path d=\"M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m88 104a87.6 87.6 0 0 1-6.4 32.94l-44.7-27.49a15.9 15.9 0 0 0-6.24-2.23l-22.82-3.08a16.11 16.11 0 0 0-16 7.86h-8.72l-3.8-7.86a15.91 15.91 0 0 0-11-8.67l-8-1.73L96.14 104h16.71a16.06 16.06 0 0 0 7.73-2l12.25-6.76a16.6 16.6 0 0 0 3-2.14l26.91-24.34A15.93 15.93 0 0 0 166 49.1l-.36-.65A88.11 88.11 0 0 1 216 128m-72.69-86.66L152 56.9l-26.91 24.34L112.85 88H96.14a16 16 0 0 0-13.88 8l-8.73 15.23l-10.15-27.04l10.94-25.87a87.87 87.87 0 0 1 69-17ZM40 128a87.5 87.5 0 0 1 8.54-37.8l11.34 30.27a16 16 0 0 0 11.62 10l21.43 4.61l3.81 7.92a16.09 16.09 0 0 0 14.4 9h1.48l-7.23 16.23a16 16 0 0 0 2.86 17.37l.14.14l19.61 20.2l-1.94 10A88.11 88.11 0 0 1 40 128m102.58 86.78l1.13-5.81a16.09 16.09 0 0 0-4-13.9a2 2 0 0 1-.14-.14L120 174.74L133.7 144l22.82 3.08l45.72 28.12a88.18 88.18 0 0 1-59.66 39.58\"/></g>", "map": "<g fill=\"currentColor\"><path d=\"M160 72v144l-64-32V40Z\" opacity=\".2\"/><path d=\"M228.92 49.69a8 8 0 0 0-6.86-1.45l-61.13 15.28l-61.35-30.68a8 8 0 0 0-5.52-.6l-64 16A8 8 0 0 0 24 56v144a8 8 0 0 0 9.94 7.76l61.13-15.28l61.35 30.68a8.15 8.15 0 0 0 3.58.84a8 8 0 0 0 1.94-.24l64-16A8 8 0 0 0 232 200V56a8 8 0 0 0-3.08-6.31M104 52.94l48 24v126.12l-48-24Zm-64 9.31l48-12v127.5l-48 12Zm176 131.5l-48 12V78.25l48-12Z\"/></g>", "pin": "<g fill=\"currentColor\"><path d=\"M128 24a80 80 0 0 0-80 80c0 72 80 128 80 128s80-56 80-128a80 80 0 0 0-80-80m0 112a32 32 0 1 1 32-32a32 32 0 0 1-32 32\" opacity=\".2\"/><path d=\"M128 64a40 40 0 1 0 40 40a40 40 0 0 0-40-40m0 64a24 24 0 1 1 24-24a24 24 0 0 1-24 24m0-112a88.1 88.1 0 0 0-88 88c0 31.4 14.51 64.68 42 96.25a254.2 254.2 0 0 0 41.45 38.3a8 8 0 0 0 9.18 0a254.2 254.2 0 0 0 41.37-38.3c27.45-31.57 42-64.85 42-96.25a88.1 88.1 0 0 0-88-88m0 206c-16.53-13-72-60.75-72-118a72 72 0 0 1 144 0c0 57.23-55.47 105-72 118\"/></g>", "scroll": "<g fill=\"currentColor\"><path d=\"M200 176h-96s8 6 8 16a24 24 0 0 1-48 0V64a24 24 0 0 0-24-24h136a24 24 0 0 1 24 24Z\" opacity=\".2\"/><path d=\"M96 104a8 8 0 0 1 8-8h64a8 8 0 0 1 0 16h-64a8 8 0 0 1-8-8m8 40h64a8 8 0 0 0 0-16h-64a8 8 0 0 0 0 16m128 48a32 32 0 0 1-32 32H88a32 32 0 0 1-32-32V64a16 16 0 0 0-32 0c0 5.74 4.83 9.62 4.88 9.66A8 8 0 0 1 24 88a7.9 7.9 0 0 1-4.79-1.61C18.05 85.54 8 77.61 8 64a32 32 0 0 1 32-32h136a32 32 0 0 1 32 32v104h8a8 8 0 0 1 4.8 1.6c1.2.86 11.2 8.79 11.2 22.4M96.26 173.48A8.07 8.07 0 0 1 104 168h88V64a16 16 0 0 0-16-16H67.69A31.7 31.7 0 0 1 72 64v128a16 16 0 0 0 32 0c0-5.74-4.83-9.62-4.88-9.66a7.82 7.82 0 0 1-2.86-8.86M216 192a12.58 12.58 0 0 0-3.23-8h-94a27 27 0 0 1 1.21 8a31.8 31.8 0 0 1-4.29 16H200a16 16 0 0 0 16-16\"/></g>", "hourglass": "<g fill=\"currentColor\"><path d=\"M188.82 82L128 128L67.2 82.4A8 8 0 0 1 64 76V40a8 8 0 0 1 8-8h112a8 8 0 0 1 8 8v35.64a8 8 0 0 1-3.18 6.36M64 180v36a8 8 0 0 0 8 8h112a8 8 0 0 0 8-8v-35.64a8 8 0 0 0-3.18-6.38L128 128l-60.8 45.6A8 8 0 0 0 64 180\" opacity=\".2\"/><path d=\"M200 75.64V40a16 16 0 0 0-16-16H72a16 16 0 0 0-16 16v36a16.07 16.07 0 0 0 6.4 12.8l52.27 39.2l-52.27 39.2A16.07 16.07 0 0 0 56 180v36a16 16 0 0 0 16 16h112a16 16 0 0 0 16-16v-35.64a16.09 16.09 0 0 0-6.35-12.77L141.27 128l52.38-39.59A16.09 16.09 0 0 0 200 75.64M184 216H72v-36l56-42l56 42.35Zm0-140.36L128 118L72 76V40h112Z\"/></g>", "users": "<g fill=\"currentColor\"><path d=\"M136 108a52 52 0 1 1-52-52a52 52 0 0 1 52 52\" opacity=\".2\"/><path d=\"M117.25 157.92a60 60 0 1 0-66.5 0a95.83 95.83 0 0 0-47.22 37.71a8 8 0 1 0 13.4 8.74a80 80 0 0 1 134.14 0a8 8 0 0 0 13.4-8.74a95.83 95.83 0 0 0-47.22-37.71M40 108a44 44 0 1 1 44 44a44.05 44.05 0 0 1-44-44m210.14 98.7a8 8 0 0 1-11.07-2.33A79.83 79.83 0 0 0 172 168a8 8 0 0 1 0-16a44 44 0 1 0-16.34-84.87a8 8 0 1 1-5.94-14.85a60 60 0 0 1 55.53 105.64a95.83 95.83 0 0 1 47.22 37.71a8 8 0 0 1-2.33 11.07\"/></g>", "handshake": "<g fill=\"currentColor\"><path d=\"m200 152l-40 40l-64-16l-56-40l32.68-65.37L128 56l55.32 14.63l.28 1.37H144l-45.66 44.29a8 8 0 0 0 1.38 12.42C117.23 139.9 141 139.13 160 120Z\" opacity=\".2\"/><path d=\"m254.3 107.91l-25.52-51.06a16 16 0 0 0-21.47-7.15l-24.87 12.43l-52.39-13.86a8.14 8.14 0 0 0-4.1 0L73.56 62.13L48.69 49.7a16 16 0 0 0-21.47 7.15L1.7 107.9a16 16 0 0 0 7.15 21.47l27 13.51l55.49 39.63a8.1 8.1 0 0 0 2.71 1.25l64 16a8 8 0 0 0 7.6-2.1l55.07-55.08l26.42-13.21a16 16 0 0 0 7.15-21.46Zm-54.89 33.37L165 113.72a8 8 0 0 0-10.68.61C136.51 132.27 116.66 130 104 122l43.24-42h31.81l27.21 54.41ZM41.53 64L62 74.22l-25.57 51.05L16 115.06Zm116 119.13l-58.11-14.52l-49.2-35.14l28-56L128 64.28l9.8 2.59l-45 43.68l-.08.09a16 16 0 0 0 2.72 24.81c20.56 13.13 45.37 11 64.91-5L188 152.66Zm62-57.87l-25.52-51L214.47 64L240 115.06Zm-87.75 92.67a8 8 0 0 1-7.75 6.06a8 8 0 0 1-1.95-.24l-41.67-10.42a7.9 7.9 0 0 1-2.71-1.25l-26.35-18.82a8 8 0 0 1 9.3-13l25.11 17.94L126 208.24a8 8 0 0 1 5.82 9.7Z\"/></g>", "scale": "<g fill=\"currentColor\"><path d=\"m56 88l32 80c0 17.67-20 24-32 24s-32-6.33-32-24Zm144-32l-32 80c0 17.67 20 24 32 24s32-6.33 32-24Z\" opacity=\".2\"/><path d=\"m239.43 133l-32-80a8 8 0 0 0-9.16-4.84L136 62V40a8 8 0 0 0-16 0v25.58L54.26 80.19A8 8 0 0 0 48.57 85v.06l-32 79.94a7.9 7.9 0 0 0-.57 3c0 23.31 24.54 32 40 32s40-8.69 40-32a7.9 7.9 0 0 0-.57-3L66.92 93.77L120 82v126h-16a8 8 0 0 0 0 16h48a8 8 0 0 0 0-16h-16V78.42l51-11.32l-26.43 65.9a7.9 7.9 0 0 0-.57 3c0 23.31 24.54 32 40 32s40-8.69 40-32a7.9 7.9 0 0 0-.57-3M56 184c-7.53 0-22.76-3.61-23.93-14.64L56 109.54l23.93 59.82C78.76 180.39 63.53 184 56 184m144-32c-7.53 0-22.76-3.61-23.93-14.64L200 77.54l23.93 59.82C222.76 148.39 207.53 152 200 152\"/></g>", "vote": "<g fill=\"currentColor\"><path d=\"M216 48v160a8 8 0 0 1-8 8H64l-24-24V48a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M224 48v160a16 16 0 0 1-16 16h-72a8 8 0 0 1 0-16h72V48H48v96a8 8 0 0 1-16 0V48a16 16 0 0 1 16-16h160a16 16 0 0 1 16 16m-98.34 106.34a8 8 0 0 0-11.32 0L64 204.69l-18.34-18.35a8 8 0 0 0-11.32 11.32l24 24a8 8 0 0 0 11.32 0l56-56a8 8 0 0 0 0-11.32\"/></g>", "sun": "<g fill=\"currentColor\"><path d=\"M184 128a56 56 0 1 1-56-56a56 56 0 0 1 56 56\" opacity=\".2\"/><path d=\"M120 40V16a8 8 0 0 1 16 0v24a8 8 0 0 1-16 0m72 88a64 64 0 1 1-64-64a64.07 64.07 0 0 1 64 64m-16 0a48 48 0 1 0-48 48a48.05 48.05 0 0 0 48-48M58.34 69.66a8 8 0 0 0 11.32-11.32l-16-16a8 8 0 0 0-11.32 11.32Zm0 116.68l-16 16a8 8 0 0 0 11.32 11.32l16-16a8 8 0 0 0-11.32-11.32M192 72a8 8 0 0 0 5.66-2.34l16-16a8 8 0 0 0-11.32-11.32l-16 16A8 8 0 0 0 192 72m5.66 114.34a8 8 0 0 0-11.32 11.32l16 16a8 8 0 0 0 11.32-11.32ZM48 128a8 8 0 0 0-8-8H16a8 8 0 0 0 0 16h24a8 8 0 0 0 8-8m80 80a8 8 0 0 0-8 8v24a8 8 0 0 0 16 0v-24a8 8 0 0 0-8-8m112-88h-24a8 8 0 0 0 0 16h24a8 8 0 0 0 0-16\"/></g>", "bulb": "<g fill=\"currentColor\"><path d=\"M208 104a79.86 79.86 0 0 1-30.59 62.92A24.29 24.29 0 0 0 168 186v6a8 8 0 0 1-8 8H96a8 8 0 0 1-8-8v-6a24.11 24.11 0 0 0-9.3-19A79.87 79.87 0 0 1 48 104.45C47.76 61.09 82.72 25 126.07 24A80 80 0 0 1 208 104\" opacity=\".2\"/><path d=\"M176 232a8 8 0 0 1-8 8H88a8 8 0 0 1 0-16h80a8 8 0 0 1 8 8m40-128a87.55 87.55 0 0 1-33.64 69.21A16.24 16.24 0 0 0 176 186v6a16 16 0 0 1-16 16H96a16 16 0 0 1-16-16v-6a16 16 0 0 0-6.23-12.66A87.59 87.59 0 0 1 40 104.49C39.74 56.83 78.26 17.14 125.88 16A88 88 0 0 1 216 104m-16 0a72 72 0 0 0-73.74-72c-39 .92-70.47 33.39-70.26 72.39a71.65 71.65 0 0 0 27.64 56.3A32 32 0 0 1 96 186v6h64v-6a32.15 32.15 0 0 1 12.47-25.35A71.65 71.65 0 0 0 200 104m-16.11-9.34a57.6 57.6 0 0 0-46.56-46.55a8 8 0 0 0-2.66 15.78c16.57 2.79 30.63 16.85 33.44 33.45A8 8 0 0 0 176 104a9 9 0 0 0 1.35-.11a8 8 0 0 0 6.54-9.23\"/></g>", "trend": "<g fill=\"currentColor\"><path d=\"M232 56v64l-64-64Z\" opacity=\".2\"/><path d=\"M232 48h-64a8 8 0 0 0-5.66 13.66L188.69 88L136 140.69l-34.34-34.35a8 8 0 0 0-11.32 0l-72 72a8 8 0 0 0 11.32 11.32L96 123.31l34.34 34.35a8 8 0 0 0 11.32 0L200 99.31l26.34 26.35A8 8 0 0 0 240 120V56a8 8 0 0 0-8-8m-8 52.69L187.31 64H224Z\"/></g>", "coins": "<g fill=\"currentColor\"><path d=\"M240 132c0 19.88-35.82 36-80 36c-19.6 0-37.56-3.17-51.47-8.44C146.76 156.85 176 142 176 124V96.72c36.52 3.34 64 17.86 64 35.28m-64-48c0-19.88-35.82-36-80-36S16 64.12 16 84s35.82 36 80 36s80-16.12 80-36\" opacity=\".2\"/><path d=\"M184 89.57V84c0-25.08-37.83-44-88-44S8 58.92 8 84v40c0 20.89 26.25 37.49 64 42.46V172c0 25.08 37.83 44 88 44s88-18.92 88-44v-40c0-20.7-25.42-37.32-64-42.43M232 132c0 13.22-30.79 28-72 28c-3.73 0-7.43-.13-11.08-.37C170.49 151.77 184 139 184 124v-18.26c29.87 4.45 48 16.53 48 26.26M72 150.25v-23.79A184 184 0 0 0 96 128a184 184 0 0 0 24-1.54v23.79A163 163 0 0 1 96 152a163 163 0 0 1-24-1.75m96-40.32V124c0 8.39-12.41 17.4-32 22.87V123.5c12.91-3.13 23.84-7.79 32-13.57M96 56c41.21 0 72 14.78 72 28s-30.79 28-72 28s-72-14.78-72-28s30.79-28 72-28m-72 68v-14.07c8.16 5.78 19.09 10.44 32 13.57v23.37C36.41 141.4 24 132.39 24 124m64 48v-4.17c2.63.1 5.29.17 8 .17c3.88 0 7.67-.13 11.39-.35a122 122 0 0 0 12.61 3.76v23.46c-19.59-5.47-32-14.48-32-22.87m48 26.25V174.4a179.5 179.5 0 0 0 24 1.6a184 184 0 0 0 24-1.54v23.79a165.5 165.5 0 0 1-48 0m64-3.38V171.5c12.91-3.13 23.84-7.79 32-13.57V172c0 8.39-12.41 17.4-32 22.87\"/></g>", "brief": "<g fill=\"currentColor\"><path d=\"M224 118.31V200a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-81.69A191.14 191.14 0 0 0 128 144a191.1 191.1 0 0 0 96-25.69\" opacity=\".2\"/><path d=\"M104 112a8 8 0 0 1 8-8h32a8 8 0 0 1 0 16h-32a8 8 0 0 1-8-8m128-40v128a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V72a16 16 0 0 1 16-16h40v-8a24 24 0 0 1 24-24h48a24 24 0 0 1 24 24v8h40a16 16 0 0 1 16 16M96 56h64v-8a8 8 0 0 0-8-8h-48a8 8 0 0 0-8 8ZM40 72v41.62A184.1 184.1 0 0 0 128 136a184 184 0 0 0 88-22.39V72Zm176 128v-68.37A200.25 200.25 0 0 1 128 152a200.2 200.2 0 0 1-88-20.36V200z\"/></g>", "code": "<g fill=\"currentColor\"><path d=\"m240 128l-48 40H64l-48-40l48-40h128Z\" opacity=\".2\"/><path d=\"M69.12 94.15L28.5 128l40.62 33.85a8 8 0 1 1-10.24 12.29l-48-40a8 8 0 0 1 0-12.29l48-40a8 8 0 0 1 10.24 12.3m176 27.7l-48-40a8 8 0 1 0-10.24 12.3L227.5 128l-40.62 33.85a8 8 0 1 0 10.24 12.29l48-40a8 8 0 0 0 0-12.29m-82.39-89.37a8 8 0 0 0-10.25 4.79l-64 176a8 8 0 0 0 4.79 10.26A8.1 8.1 0 0 0 96 224a8 8 0 0 0 7.52-5.27l64-176a8 8 0 0 0-4.79-10.25\"/></g>", "term": "<g fill=\"currentColor\"><path d=\"M216 80v112H40V64h160a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"m117.31 134l-72 64a8 8 0 1 1-10.63-12L100 128L34.69 70a8 8 0 1 1 10.63-12l72 64a8 8 0 0 1 0 12ZM216 184h-96a8 8 0 0 0 0 16h96a8 8 0 0 0 0-16\"/></g>", "braces": "<g fill=\"currentColor\"><path d=\"M240 128c-64 0 0 88-64 88H80c-64 0 0-88-64-88c64 0 0-88 64-88h96c64 0 0 88 64 88\" opacity=\".2\"/><path d=\"M43.18 128a29.8 29.8 0 0 1 8 10.26c4.8 9.9 4.8 22 4.8 33.74c0 24.31 1 36 24 36a8 8 0 0 1 0 16c-17.48 0-29.32-6.14-35.2-18.26c-4.8-9.9-4.8-22-4.8-33.74c0-24.31-1-36-24-36a8 8 0 0 1 0-16c23 0 24-11.69 24-36c0-11.72 0-23.84 4.8-33.74C50.68 38.14 62.52 32 80 32a8 8 0 0 1 0 16c-23 0-24 11.69-24 36c0 11.72 0 23.84-4.8 33.74A29.8 29.8 0 0 1 43.18 128M240 120c-23 0-24-11.69-24-36c0-11.72 0-23.84-4.8-33.74C205.32 38.14 193.48 32 176 32a8 8 0 0 0 0 16c23 0 24 11.69 24 36c0 11.72 0 23.84 4.8 33.74a29.8 29.8 0 0 0 8 10.26a29.8 29.8 0 0 0-8 10.26c-4.8 9.9-4.8 22-4.8 33.74c0 24.31-1 36-24 36a8 8 0 0 0 0 16c17.48 0 29.32-6.14 35.2-18.26c4.8-9.9 4.8-22 4.8-33.74c0-24.31 1-36 24-36a8 8 0 0 0 0-16\"/></g>", "coffee": "<g fill=\"currentColor\"><path d=\"M208 88v48a88 88 0 0 1-51.3 80H83.3A88 88 0 0 1 32 136V88Z\" opacity=\".2\"/><path d=\"M80 56V24a8 8 0 0 1 16 0v32a8 8 0 0 1-16 0m40 8a8 8 0 0 0 8-8V24a8 8 0 0 0-16 0v32a8 8 0 0 0 8 8m32 0a8 8 0 0 0 8-8V24a8 8 0 0 0-16 0v32a8 8 0 0 0 8 8m96 56v8a40 40 0 0 1-37.51 39.91a96.6 96.6 0 0 1-27 40.09H208a8 8 0 0 1 0 16H32a8 8 0 0 1 0-16h24.54A96.3 96.3 0 0 1 24 136V88a8 8 0 0 1 8-8h176a40 40 0 0 1 40 40m-48-24H40v40a80.27 80.27 0 0 0 45.12 72h69.76A80.27 80.27 0 0 0 200 136Zm32 24a24 24 0 0 0-16-22.62V136a96 96 0 0 1-1.2 15a24 24 0 0 0 17.2-23Z\"/></g>", "snake": "<g fill=\"currentColor\"><path d=\"M208 88h-56V32Z\" opacity=\".2\"/><path d=\"m213.66 82.34l-56-56A8 8 0 0 0 152 24H56a16 16 0 0 0-16 16v72a8 8 0 0 0 16 0V40h88v48a8 8 0 0 0 8 8h48v120h-32a8 8 0 0 0 0 16h32a16 16 0 0 0 16-16V88a8 8 0 0 0-2.34-5.66M160 51.31L188.69 80H160ZM64 144H48a8 8 0 0 0-8 8v56a8 8 0 0 0 16 0v-8h8a28 28 0 0 0 0-56m0 40h-8v-24h8a12 12 0 0 1 0 24m90.78-27.76l-18.78 30V208a8 8 0 0 1-16 0v-21.71l-18.78-30a8 8 0 1 1 13.56-8.48l13.22 21.1l13.22-21.15a8 8 0 1 1 13.56 8.48\"/></g>", "db": "<g fill=\"currentColor\"><path d=\"M216 80c0 26.51-39.4 48-88 48s-88-21.49-88-48s39.4-48 88-48s88 21.49 88 48\" opacity=\".2\"/><path d=\"M128 24c-53.83 0-96 24.6-96 56v96c0 31.4 42.17 56 96 56s96-24.6 96-56V80c0-31.4-42.17-56-96-56m80 104c0 9.62-7.88 19.43-21.61 26.92C170.93 163.35 150.19 168 128 168s-42.93-4.65-58.39-13.08C55.88 147.43 48 137.62 48 128v-16.64c17.06 15 46.23 24.64 80 24.64s62.94-9.68 80-24.64ZM69.61 53.08C85.07 44.65 105.81 40 128 40s42.93 4.65 58.39 13.08C200.12 60.57 208 70.38 208 80s-7.88 19.43-21.61 26.92C170.93 115.35 150.19 120 128 120s-42.93-4.65-58.39-13.08C55.88 99.43 48 89.62 48 80s7.88-19.43 21.61-26.92m116.78 149.84C170.93 211.35 150.19 216 128 216s-42.93-4.65-58.39-13.08C55.88 195.43 48 185.62 48 176v-16.64c17.06 15 46.23 24.64 80 24.64s62.94-9.68 80-24.64V176c0 9.62-7.88 19.43-21.61 26.92\"/></g>", "cpu": "<g fill=\"currentColor\"><path d=\"M200 48H56a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h144a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8m-48 104h-48v-48h48Z\" opacity=\".2\"/><path d=\"M152 96h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8m-8 48h-32v-32h32Zm88 0h-16v-32h16a8 8 0 0 0 0-16h-16V56a16 16 0 0 0-16-16h-40V24a8 8 0 0 0-16 0v16h-32V24a8 8 0 0 0-16 0v16H56a16 16 0 0 0-16 16v40H24a8 8 0 0 0 0 16h16v32H24a8 8 0 0 0 0 16h16v40a16 16 0 0 0 16 16h40v16a8 8 0 0 0 16 0v-16h32v16a8 8 0 0 0 16 0v-16h40a16 16 0 0 0 16-16v-40h16a8 8 0 0 0 0-16m-32 56H56V56h144z\"/></g>", "bot": "<g fill=\"currentColor\"><path d=\"M200 56H56a24 24 0 0 0-24 24v112a24 24 0 0 0 24 24h144a24 24 0 0 0 24-24V80a24 24 0 0 0-24-24m-36 128H92a20 20 0 0 1 0-40h72a20 20 0 0 1 0 40\" opacity=\".2\"/><path d=\"M200 48h-64V16a8 8 0 0 0-16 0v32H56a32 32 0 0 0-32 32v112a32 32 0 0 0 32 32h144a32 32 0 0 0 32-32V80a32 32 0 0 0-32-32m16 144a16 16 0 0 1-16 16H56a16 16 0 0 1-16-16V80a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16ZM72 108a12 12 0 1 1 12 12a12 12 0 0 1-12-12m88 0a12 12 0 1 1 12 12a12 12 0 0 1-12-12m4 28H92a28 28 0 0 0 0 56h72a28 28 0 0 0 0-56m-24 16v24h-24v-24Zm-60 12a12 12 0 0 1 12-12h8v24h-8a12 12 0 0 1-12-12m84 12h-8v-24h8a12 12 0 0 1 0 24\"/></g>", "chatbot": "<g fill=\"currentColor\"><path d=\"M224 124a92 92 0 0 1-92 92H48a8 8 0 0 1-8-8v-84a92 92 0 0 1 92-92a92 92 0 0 1 92 92\" opacity=\".2\"/><path d=\"M132 24A100.11 100.11 0 0 0 32 124v84a16 16 0 0 0 16 16h84a100 100 0 0 0 0-200m0 184H48v-84a84 84 0 1 1 84 84m12-80a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-44 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12m88 0a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g>", "cog": "<g fill=\"currentColor\"><path d=\"m207.86 123.18l16.78-21a99 99 0 0 0-10.07-24.29l-26.7-3a81 81 0 0 0-6.81-6.81l-3-26.71a99.4 99.4 0 0 0-24.3-10l-21 16.77a82 82 0 0 0-9.64 0l-21-16.78a99 99 0 0 0-24.21 10.07l-3 26.7a81 81 0 0 0-6.81 6.81l-26.71 3a99.4 99.4 0 0 0-10 24.3l16.77 21a82 82 0 0 0 0 9.64l-16.78 21a99 99 0 0 0 10.07 24.29l26.7 3a81 81 0 0 0 6.81 6.81l3 26.71a99.4 99.4 0 0 0 24.3 10l21-16.77a82 82 0 0 0 9.64 0l21 16.78a99 99 0 0 0 24.29-10.07l3-26.7a81 81 0 0 0 6.81-6.81l26.71-3a99.4 99.4 0 0 0 10-24.3l-16.77-21a82 82 0 0 0-.08-9.64M128 168a40 40 0 1 1 40-40a40 40 0 0 1-40 40\" opacity=\".2\"/><path d=\"M128 80a48 48 0 1 0 48 48a48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32a32 32 0 0 1-32 32m88-29.84q.06-2.16 0-4.32l14.92-18.64a8 8 0 0 0 1.48-7.06a107.6 107.6 0 0 0-10.88-26.25a8 8 0 0 0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186 40.54a8 8 0 0 0-3.94-6a107.3 107.3 0 0 0-26.25-10.86a8 8 0 0 0-7.06 1.48L130.16 40h-4.32L107.2 25.11a8 8 0 0 0-7.06-1.48a107.6 107.6 0 0 0-26.25 10.88a8 8 0 0 0-3.93 6l-2.64 23.76q-1.56 1.49-3 3L40.54 70a8 8 0 0 0-6 3.94a107.7 107.7 0 0 0-10.87 26.25a8 8 0 0 0 1.49 7.06L40 125.84v4.32L25.11 148.8a8 8 0 0 0-1.48 7.06a107.6 107.6 0 0 0 10.88 26.25a8 8 0 0 0 6 3.93l23.72 2.64q1.49 1.56 3 3L70 215.46a8 8 0 0 0 3.94 6a107.7 107.7 0 0 0 26.25 10.87a8 8 0 0 0 7.06-1.49L125.84 216q2.16.06 4.32 0l18.64 14.92a8 8 0 0 0 7.06 1.48a107.2 107.2 0 0 0 26.25-10.88a8 8 0 0 0 3.93-6l2.64-23.72q1.56-1.48 3-3l23.78-2.8a8 8 0 0 0 6-3.94a107.7 107.7 0 0 0 10.87-26.25a8 8 0 0 0-1.49-7.06Zm-16.1-6.5a74 74 0 0 1 0 8.68a8 8 0 0 0 1.74 5.48l14.19 17.73a91.6 91.6 0 0 1-6.23 15l-22.6 2.56a8 8 0 0 0-5.1 2.64a74 74 0 0 1-6.14 6.14a8 8 0 0 0-2.64 5.1l-2.51 22.58a91.3 91.3 0 0 1-15 6.23l-17.74-14.19a8 8 0 0 0-5-1.75h-.48a74 74 0 0 1-8.68 0a8.06 8.06 0 0 0-5.48 1.74l-17.78 14.2a91.6 91.6 0 0 1-15-6.23L82.89 187a8 8 0 0 0-2.64-5.1a74 74 0 0 1-6.14-6.14a8 8 0 0 0-5.1-2.64l-22.58-2.52a91.3 91.3 0 0 1-6.23-15l14.19-17.74a8 8 0 0 0 1.74-5.48a74 74 0 0 1 0-8.68a8 8 0 0 0-1.74-5.48L40.2 100.45a91.6 91.6 0 0 1 6.23-15L69 82.89a8 8 0 0 0 5.1-2.64a74 74 0 0 1 6.14-6.14A8 8 0 0 0 82.89 69l2.51-22.57a91.3 91.3 0 0 1 15-6.23l17.74 14.19a8 8 0 0 0 5.48 1.74a74 74 0 0 1 8.68 0a8.06 8.06 0 0 0 5.48-1.74l17.77-14.19a91.6 91.6 0 0 1 15 6.23L173.11 69a8 8 0 0 0 2.64 5.1a74 74 0 0 1 6.14 6.14a8 8 0 0 0 5.1 2.64l22.58 2.51a91.3 91.3 0 0 1 6.23 15l-14.19 17.74a8 8 0 0 0-1.74 5.53Z\"/></g>", "palette": "<g fill=\"currentColor\"><path d=\"M224 127.17a96.5 96.5 0 0 1-2.39 22.18a24 24 0 0 1-23.4 18.65H152a24 24 0 0 0-24 24a24 24 0 0 1-32 22.61c-37.27-13.17-64-44.8-64-86.61a96 96 0 0 1 95-96c52.84-.53 96.55 42.35 97 95.17\" opacity=\".2\"/><path d=\"M200.77 53.89A103.27 103.27 0 0 0 128 24h-1.07A104 104 0 0 0 24 128c0 43 26.58 79.06 69.36 94.17A32 32 0 0 0 136 192a16 16 0 0 1 16-16h46.21a31.81 31.81 0 0 0 31.2-24.88a104.4 104.4 0 0 0 2.59-24a103.28 103.28 0 0 0-31.23-73.23m13 93.71a15.89 15.89 0 0 1-15.56 12.4H152a32 32 0 0 0-32 32a16 16 0 0 1-21.31 15.07C62.49 194.3 40 164 40 128a88 88 0 0 1 87.09-88h.9a88.35 88.35 0 0 1 88 87.25a89 89 0 0 1-2.18 20.35ZM140 76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-44 24a12 12 0 1 1-12-12a12 12 0 0 1 12 12m0 56a12 12 0 1 1-12-12a12 12 0 0 1 12 12m88-56a12 12 0 1 1-12-12a12 12 0 0 1 12 12\"/></g>", "vector": "<g fill=\"currentColor\"><path d=\"M128 48L68.32 70.38a8 8 0 0 0-5.08 6.17L40 216l139.45-23.24a8 8 0 0 0 6.17-5.08L208 128Zm-4 104a20 20 0 1 1 20-20a20 20 0 0 1-20 20\" opacity=\".2\"/><path d=\"M248 92.68a15.86 15.86 0 0 0-4.69-11.31l-68.68-68.69a16 16 0 0 0-22.63 0l-28.43 28.43l-58 21.77a16.06 16.06 0 0 0-10.22 12.35L32.11 214.68A8 8 0 0 0 40 224a8.4 8.4 0 0 0 1.32-.11l139.44-23.24a16 16 0 0 0 12.35-10.17l21.77-58L243.31 104A15.87 15.87 0 0 0 248 92.68m-69.87 92.19L63.32 204l47.37-47.37a28 28 0 1 0-11.32-11.32L52 192.7L71.13 77.86L126 57.29L198.7 130ZM112 132a12 12 0 1 1 12 12a12 12 0 0 1-12-12m96-15.32L139.31 48l24-24L232 92.68Z\"/></g>", "image": "<g fill=\"currentColor\"><path d=\"M224 56v122.06l-39.72-39.72a8 8 0 0 0-11.31 0L147.31 164l-49.65-49.66a8 8 0 0 0-11.32 0L32 168.69V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 16v102.75l-26.07-26.06a16 16 0 0 0-22.63 0l-20 20l-44-44a16 16 0 0 0-22.62 0L40 149.37V56ZM40 172l52-52l80 80H40Zm176 28h-21.37l-36-36l20-20L216 181.38zm-72-100a12 12 0 1 1 12 12a12 12 0 0 1-12-12\"/></g>", "layout": "<g fill=\"currentColor\"><path d=\"M104 104v104H40a8 8 0 0 1-8-8v-96Z\" opacity=\".2\"/><path d=\"M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 16v40H40V56ZM40 112h56v88H40Zm176 88H112v-88h104z\"/></g>", "sheet": "<g fill=\"currentColor\"><path d=\"M88 104v96H32v-96Z\" opacity=\".2\"/><path d=\"M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8M40 112h40v32H40Zm56 0h120v32H96Zm120-48v32H40V64ZM40 160h40v32H40Zm176 32H96v-32h120z\"/></g>", "slides": "<g fill=\"currentColor\"><path d=\"M224 56v120a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 40h-80V24a8 8 0 0 0-16 0v16H40a16 16 0 0 0-16 16v120a16 16 0 0 0 16 16h39.36l-21.61 27a8 8 0 0 0 12.5 10l29.59-37h56.32l29.59 37a8 8 0 1 0 12.5-10l-21.61-27H216a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 136H40V56h176z\"/></g>", "monitor": "<g fill=\"currentColor\"><path d=\"M224 64v112a16 16 0 0 1-16 16H48a16 16 0 0 1-16-16V64a16 16 0 0 1 16-16h160a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"M208 40H48a24 24 0 0 0-24 24v112a24 24 0 0 0 24 24h160a24 24 0 0 0 24-24V64a24 24 0 0 0-24-24m8 136a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8Zm-48 48a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8\"/></g>", "window": "<g fill=\"currentColor\"><path d=\"M224 56v40H32V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8\" opacity=\".2\"/><path d=\"M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 16v32H40V56Zm0 144H40v-96h176z\"/></g>", "type": "<g fill=\"currentColor\"><path d=\"M200 56v128a16 16 0 0 1-16 16H72a16 16 0 0 1-16-16V56Z\" opacity=\".2\"/><path d=\"M208 56v32a8 8 0 0 1-16 0V64h-56v128h24a8 8 0 0 1 0 16H96a8 8 0 0 1 0-16h24V64H64v24a8 8 0 0 1-16 0V56a8 8 0 0 1 8-8h144a8 8 0 0 1 8 8\"/></g>", "game": "<g fill=\"currentColor\"><path d=\"M216.86 207.57a28 28 0 0 1-24.66-7.77L150.09 152H172a51.94 51.94 0 0 0 51.2-61l16.36 84.17a28 28 0 0 1-22.7 32.4\" opacity=\".2\"/><path d=\"M176 112h-24a8 8 0 0 1 0-16h24a8 8 0 0 1 0 16m-72-16h-8v-8a8 8 0 0 0-16 0v8h-8a8 8 0 0 0 0 16h8v8a8 8 0 0 0 16 0v-8h8a8 8 0 0 0 0-16m137.48 104.65a36 36 0 0 1-54.94 4.81c-.12-.12-.24-.24-.35-.37L146.48 160h-37l-39.67 45.09l-.35.37A36.08 36.08 0 0 1 44 216a36 36 0 0 1-35.44-42.25a.7.7 0 0 1 0-.14l16.37-84.09A59.88 59.88 0 0 1 83.89 40H172a60.08 60.08 0 0 1 59 49.25v.18l16.37 84.17a.7.7 0 0 1 0 .14a35.74 35.74 0 0 1-5.89 26.91M172 144a44 44 0 0 0 0-88H83.89a43.9 43.9 0 0 0-43.21 36.37v.13L24.3 176.59A20 20 0 0 0 58 194.3l41.92-47.59a8 8 0 0 1 6-2.71Zm59.7 32.59l-8.74-45A60 60 0 0 1 172 160h-4.2l30.2 34.31a20.09 20.09 0 0 0 17.46 5.39a20 20 0 0 0 16.23-23.11Z\"/></g>", "cube": "<g fill=\"currentColor\"><path d=\"M128 129.09V232a8 8 0 0 1-3.84-1l-88-48.16a8 8 0 0 1-4.16-7V80.2a8 8 0 0 1 .7-3.27Z\" opacity=\".2\"/><path d=\"m223.68 66.15l-88-48.15a15.88 15.88 0 0 0-15.36 0l-88 48.17a16 16 0 0 0-8.32 14v95.64a16 16 0 0 0 8.32 14l88 48.17a15.88 15.88 0 0 0 15.36 0l88-48.17a16 16 0 0 0 8.32-14V80.18a16 16 0 0 0-8.32-14.03M128 32l80.34 44L128 120L47.66 76ZM40 90l80 43.78v85.79l-80-43.75Zm96 129.57v-85.75L216 90v85.78Z\"/></g>", "tree": "<g fill=\"currentColor\"><path d=\"M64 112v32a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8v-32a8 8 0 0 1 8-8h32a8 8 0 0 1 8 8m144-72h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8V48a8 8 0 0 0-8-8m0 112h-48a8 8 0 0 0-8 8v48a8 8 0 0 0 8 8h48a8 8 0 0 0 8-8v-48a8 8 0 0 0-8-8\" opacity=\".2\"/><path d=\"M160 112h48a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16h-16a24 24 0 0 0-24 24v32H72v-8a16 16 0 0 0-16-16H24a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h32a16 16 0 0 0 16-16v-8h32v32a24 24 0 0 0 24 24h16v16a16 16 0 0 0 16 16h48a16 16 0 0 0 16-16v-48a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16h-16a8 8 0 0 1-8-8V88a8 8 0 0 1 8-8h16v16a16 16 0 0 0 16 16M56 144H24v-32h32zm104 16h48v48h-48Zm0-112h48v48h-48Z\"/></g>", "linechart": "<g fill=\"currentColor\"><path d=\"M224 64v144H32V48h176a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"M232 208a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V48a8 8 0 0 1 16 0v94.37L90.73 98a8 8 0 0 1 10.07-.38l58.81 44.11L218.73 90a8 8 0 1 1 10.54 12l-64 56a8 8 0 0 1-10.07.38l-58.81-44.09L40 163.63V200h184a8 8 0 0 1 8 8\"/></g>", "web": "<g fill=\"currentColor\"><path d=\"M152 32v64a16 16 0 0 1-16 16H32a16 16 0 0 1-16-16V32a16 16 0 0 1 16-16h104a16 16 0 0 1 16 16\" opacity=\".2\"/><path d=\"m58.34 101.66l-32-32a8 8 0 0 1 0-11.32l32-32a8 8 0 0 1 11.32 11.32L43.31 64l26.35 26.34a8 8 0 0 1-11.32 11.32m40 0a8 8 0 0 0 11.32 0l32-32a8 8 0 0 0 0-11.32l-32-32a8 8 0 0 0-11.32 11.32L124.69 64L98.34 90.34a8 8 0 0 0 0 11.32M200 40h-24a8 8 0 0 0 0 16h24v144H56v-64a8 8 0 0 0-16 0v64a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16\"/></g>", "music": "<g fill=\"currentColor\"><path d=\"M208 164a28 28 0 1 1-28-28a28 28 0 0 1 28 28m-156 4a28 28 0 1 0 28 28a28 28 0 0 0-28-28\" opacity=\".2\"/><path d=\"M212.92 17.69a8 8 0 0 0-6.86-1.45l-128 32A8 8 0 0 0 72 56v110.08A36 36 0 1 0 88 196v-85.75l112-28v51.83A36 36 0 1 0 216 164V24a8 8 0 0 0-3.08-6.31M52 216a20 20 0 1 1 20-20a20 20 0 0 1-20 20M88 93.75v-31.5l112-28v31.5ZM180 184a20 20 0 1 1 20-20a20 20 0 0 1-20 20\"/></g>", "film": "<g fill=\"currentColor\"><path d=\"M32 176h192v24a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8ZM216 48H40a8 8 0 0 0-8 8v24h192V56a8 8 0 0 0-8-8\" opacity=\".2\"/><path d=\"M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M40 88h80v80H40Zm96-16V56h32v16Zm-16 0H88V56h32Zm0 112v16H88v-16Zm16 0h32v16h-32Zm0-16V88h80v80Zm80-96h-32V56h32ZM72 56v16H40V56ZM40 184h32v16H40Zm176 16h-32v-16h32z\"/></g>", "heart": "<g fill=\"currentColor\"><path d=\"M232 102c0 66-104 122-104 122S24 168 24 102a54 54 0 0 1 54-54c22.59 0 41.94 12.31 50 32c8.06-19.69 27.41-32 50-32a54 54 0 0 1 54 54\" opacity=\".2\"/><path d=\"M72 144H32a8 8 0 0 1 0-16h35.72l13.62-20.44a8 8 0 0 1 13.32 0l25.34 38l9.34-14A8 8 0 0 1 136 128h24a8 8 0 0 1 0 16h-19.72l-13.62 20.44a8 8 0 0 1-13.32 0L88 126.42l-9.34 14A8 8 0 0 1 72 144M178 40c-20.65 0-38.73 8.88-50 23.89C116.73 48.88 98.65 40 78 40a62.07 62.07 0 0 0-62 62v2.25a8 8 0 1 0 16-.5V102a46.06 46.06 0 0 1 46-46c19.45 0 35.78 10.36 42.6 27a8 8 0 0 0 14.8 0c6.82-16.67 23.15-27 42.6-27a46.06 46.06 0 0 1 46 46c0 53.61-77.76 102.15-96 112.8c-10.83-6.31-42.63-26-66.68-52.21a8 8 0 1 0-11.8 10.82c31.17 34 72.93 56.68 74.69 57.63a8 8 0 0 0 7.58 0C136.21 228.66 240 172 240 102a62.07 62.07 0 0 0-62-62\"/></g>", "target": "<g fill=\"currentColor\"><path d=\"M176 128a48 48 0 1 1-48-48a48 48 0 0 1 48 48\" opacity=\".2\"/><path d=\"M221.87 83.16A104.1 104.1 0 1 1 195.67 49l22.67-22.68a8 8 0 0 1 11.32 11.32l-96 96a8 8 0 0 1-11.32-11.32l27.72-27.72a40 40 0 1 0 17.87 31.09a8 8 0 1 1 16-.9a56 56 0 1 1-22.38-41.65l22.75-22.75a87.88 87.88 0 1 0 23.13 29.67a8 8 0 0 1 14.44-6.9\"/></g>", "mask": "<g fill=\"currentColor\"><path d=\"M216 48v55.77C216 174.6 176.6 232 128 232s-88-57.4-88-128.21V48a8 8 0 0 1 10.89-7.47C66 46.41 95.11 55.71 128 55.71s62-9.3 77.11-15.16A8 8 0 0 1 216 48\" opacity=\".2\"/><path d=\"M217 34.8a15.94 15.94 0 0 0-14.82-1.71c-14.03 5.46-42.36 14.62-74.18 14.62s-60.16-9.16-74.21-14.62A16 16 0 0 0 32 48v55.77c0 35.84 9.65 69.65 27.18 95.18c18.16 26.46 42.6 41 68.82 41s50.66-14.57 68.82-41c17.53-25.51 27.18-59.32 27.18-95.16V48a16 16 0 0 0-7-13.2m-9 69c0 32.64-8.66 63.23-24.37 86.13C168.54 211.9 148.79 224 128 224s-40.54-12.1-55.63-34.08C56.66 167 48 136.43 48 103.79V48c15.11 5.87 45.58 15.71 80 15.71s64.9-9.84 80-15.71v55.81Zm-18 18.87a8 8 0 1 1-12 10.66c-2.68-3-8.85-5.33-14-5.33s-11.36 2.34-14 5.33a8 8 0 1 1-12-10.67c5.71-6.38 16.14-10.66 26-10.66s20.25 4.28 26 10.66ZM92 128c-5.19 0-11.36 2.34-14 5.33a8 8 0 1 1-12-10.67C71.75 116.28 82.18 112 92 112s20.25 4.28 26 10.66a8 8 0 1 1-12 10.67c-2.64-2.99-8.81-5.33-14-5.33m76.45 45.19a52.9 52.9 0 0 1-80.9 0a8 8 0 1 1 12.17-10.39a36.89 36.89 0 0 0 56.56 0a8 8 0 0 1 12.17 10.39\"/></g>", "blocks": "<g fill=\"currentColor\"><path d=\"M204 168a28 28 0 0 0 12-2.69V208a8 8 0 0 1-8 8H64a8 8 0 0 1-8-8v-42.69a28 28 0 1 1 0-50.62V72a8 8 0 0 1 8-8h46.69a28 28 0 1 1 50.61 0H208a8 8 0 0 1 8 8v42.69A28 28 0 1 0 204 168\" opacity=\".2\"/><path d=\"M220.27 158.54a8 8 0 0 0-7.7-.46a20 20 0 1 1 0-36.16a8 8 0 0 0 11.43-7.23V72a16 16 0 0 0-16-16h-36.22a35 35 0 0 0 .22-4a36.15 36.15 0 0 0-11.36-26.25a36 36 0 0 0-60.55 23.63a36.6 36.6 0 0 0 .14 6.62H64a16 16 0 0 0-16 16v32.22a35 35 0 0 0-4-.22a36.12 36.12 0 0 0-26.24 11.36a35.7 35.7 0 0 0-9.69 27a36.08 36.08 0 0 0 33.31 33.6a36.6 36.6 0 0 0 6.62-.14V208a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16v-42.69a8 8 0 0 0-3.73-6.77M208 208H64v-42.69a8 8 0 0 0-11.43-7.23a20 20 0 1 1 0-36.16A8 8 0 0 0 64 114.69V72h46.69a8 8 0 0 0 7.23-11.43a20 20 0 1 1 36.16 0A8 8 0 0 0 161.31 72H208v32.23a35.7 35.7 0 0 0-6.62-.14A36 36 0 0 0 204 176a35 35 0 0 0 4-.22Z\"/></g>"};
var SUBJ_RULES=[["^(\\d)\\w\\w Grade", ":G"], ["^Kindergarten", ":T:K"], ["^Elementary (Reading|Math)", ":T:K\u20132"], ["^(ACT|PSAT|SAT|SSAT)$", ":R"], ["^SSAT Math", ":T:SSAT"], ["English as a New Language", ":T:EN"], ["Writing Support for ELL", "chat"], ["^(Arabic|French|Georgian|German|Hebrew|Italian|Japanese|Korean|Latin|Mandarin Chinese|Polish|Russian|Spanish)$", ":L"], ["^(Arabic|French|German|Italian|Spanish): Grammar", "abc"], ["^(Arabic|French|German|Italian|Spanish): Vocabulary", "chat"], ["^(Arabic|French|German|Italian|Spanish): Writing", "pen"], ["^AP (French|German|Italian|Spanish)$", ":L1"], ["^IB (French|Spanish)$", ":L1"], ["Vocabulary", "quote"], ["Art History", "palette"], ["Music", "music"], ["Film", "film"], ["Sports", "heart"], ["Test Strategy", "target"], ["SAT Prep", "target"], ["Psychology", "brain"], ["Philosophy", "bulb"], ["Anthropology", "mask"], ["Religio", "sun"], ["Business", "brief"], ["Macroeconomics", "coins"], ["Microeconomics", "trend"], ["Economics", "trend"], ["Information Technology", "monitor"], ["Computer Science: C", "braces"], ["Computer Science: Java", "coffee"], ["Computer Science Principles", "cube"], ["Computer Science", "cpu"], ["Statistics and Probability", "dice"], ["Probability", "dice"], ["Statistics", "bars"], ["Trigonometry", "wave"], ["Pre-Calculus", "curve"], ["Differential", "dydx"], ["Multivariable", "orbit"], ["Calculus", "curve"], ["Discrete", "sigma"], ["Finite", "sigma"], ["Quantitative Methods", "sigma"], ["Quantitative Reasoning", "bulb"], ["Linear Algebra", "matrix"], ["Matrix", "matrix"], ["Pre-Algebra", "blocks"], ["Algebra", "ops"], ["Geometry in Spanish", "tri"], ["Geometry", "tri"], ["Competition", "trophy"], ["Applied Math", "wrench"], ["Basic Arithmetic", "ops"], ["Basic Math", "ops"], ["Mathematics", "sigma"], ["Astrophysics", "orbit"], ["Earth Space", "orbit"], ["Astronomy", "telescope"], ["Immunobiology", "micro"], ["Marine", "fish"], ["Botany", "leaf"], ["Biology", "dna"], ["Organic Chemistry", "hex"], ["Inorganic", "flask"], ["Chemistry", "flask"], ["Environmental", "leaf"], ["Forensic", "finger"], ["Neuroscience", "brain"], ["Oceonagraphy", "waves"], ["Earth Science", "mountain"], ["Electricity", "zap"], ["Mechanics\\)", "gauge"], ["Dynamics", "gauge"], ["Physics, Algebra", "var"], ["Physics, Calculus", "curve"], ["Physics", "atom"], ["Physical Science", "atom"], ["Middle School Science", "micro"], ["Basic Science", "flask"], ["African History", "map"], ["European History", "crown"], ["History of Americas", "flag"], ["United States History", "flag"], ["US American History", "flag"], ["US History", "flag"], ["World History", "globe"], ["History", "hourglass"], ["Human Geography", "users"], ["World Geography", "globe"], ["Geography", "pin"], ["Global Politics", "handshake"], ["International Relations", "handshake"], ["Civics", "vote"], ["Government and Politics", "landmark"], ["Comparative Government", "scale"], ["Political Science", "landmark"], ["Public Policy", "scale"], ["Ethnic", "users"], ["Gender", "users"], ["Sociology", "users"], ["Social Studies", "landmark"], ["Illustrator", "vector"], ["In Design", "layout"], ["Photoshop", "image"], ["ChatGPT", "chatbot"], ["Artificial Intelligence", "bot"], ["Robotics", "cog"], ["Data Stuctures", "tree"], ["SQL", "db"], ["Microsoft Access", "db"], ["Excel", "sheet"], ["PowerPoint", "slides"], ["Windows", "window"], ["Microsoft Word", "type"], ["Word Processing", "type"], ["Minecraft", "cube"], ["Video Game", "game"], ["Web Design", "layout"], ["Web Development", "web"], ["Graphic Design", "palette"], ["Matlab", "linechart"], ["Programming, C\\+\\+", "braces"], ["Programming, C$", "term"], ["Java", "coffee"], ["Python", "snake"], ["Programming", "code"], ["Using Technology", "monitor"], ["Language A: Language", "book"], ["Literature HL", "library"], ["Literature SL", "book"], ["English Literature", "library"], ["English Composition", "pen"], ["Literature, General", "library"], ["Non-Fiction", "doc"], ["American Literature", "flag"], ["British Literature", "crown"], ["IB Literature", "library"], ["College Application Essay", "docedit"], ["College Admissions", "cap"], ["College-Level Writing", "cap"], ["Reading - College", "cap"], ["High School English", "cap"], ["Composition 2", "docedit"], ["Composition 1", "doc"], ["English - Composition", "doc"], ["Essay Editing", "docedit"], ["Essays", "doc"], ["Fiction", "sparkle"], ["Creative", "sparkle"], ["Poetry", "feather"], ["Short Stories", "book"], ["Technical Writing", "wrench"], ["Grammar Punctuation", "quote"], ["Grammar", "abc"], ["Reading Comprehension", "glasses"], ["Reading", "book"], ["English Language Arts", "library"], ["Writing", "pen"], ["English", "book"]].map(function(r){return [new RegExp(r[0]),r[1]];});
var LANG_CODES={Arabic:'AR',French:'FR',Georgian:'KA',German:'DE',Hebrew:'HE',Italian:'IT',Japanese:'JA',Korean:'KO',Latin:'LA','Mandarin Chinese':'ZH',Polish:'PL',Russian:'RU',Spanish:'ES'};
var tile=function(t){return '<span class="ss-subject-icon ss-subject-icon--txt'+(t.length>2?' ss-subject-icon--long':'')+'" aria-hidden="true">'+t+'</span>';};
var subjIcon=function(name,cat){
  var base=name.replace(/ in Spanish$/,'');
  for(var i=0;i<SUBJ_RULES.length;i++){var m=base.match(SUBJ_RULES[i][0]);if(!m)continue;var k=SUBJ_RULES[i][1];
    if(k===':G')return tile(m[1]);
    if(k===':R')return tile(m[1]);
    if(k===':L')return tile(LANG_CODES[m[1]]||m[1].slice(0,2).toUpperCase());
    if(k===':L1')return tile(LANG_CODES[m[1]]);
    if(k.indexOf(':T:')===0)return tile(k.slice(3));
    return '<span class="ss-subject-icon" aria-hidden="true"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+SUBJ_ICONS[k]+'</svg></span>';}
  return '<span class="ss-subject-icon" aria-hidden="true">'+catIcon(cat,'')+'</span>';
};
window.veSubjIcon=subjIcon;
/* Subject lists (.subject-list__item[data-subject]): plain Phosphor icon from the same SUBJ_RULES / SUBJ_ICONS mapping, no tile */
var subjSvg=function(name){var base=name.replace(/ in Spanish$/,'');
  for(var i=0;i<SUBJ_RULES.length;i++){if(!SUBJ_RULES[i][0].test(base))continue;var k=SUBJ_RULES[i][1];
    /* tile-only keys (languages, grades, test codes) have no glyph; without this "Georgian" sat iconless next to its iconed siblings */
    if(k.charAt(0)===':')k=/^:L/.test(k)?'globe':k===':R'?'target':'cap';
    var p=SUBJ_ICONS[k];
    return p?'<svg class="subject-list__icon" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+p+'</svg>':'';}
  return '';};
/* data-cat (a find-a-tutor category name) adds the shared .ss-cat--N modifier, so the icon takes that category's colour */
var SUBJ_CATS=['English and Writing','General (K-8)','Languages','Math','Science','Social Studies & History','Technology & Programming','Test Prep'];
[].forEach.call(document.querySelectorAll('.subject-list__item[data-subject]'),function(li){var ci=SUBJ_CATS.indexOf(li.getAttribute('data-cat'));if(ci>=0)li.classList.add('ss-cat--'+(ci+1));if(!li.querySelector('.subject-list__icon'))li.insertAdjacentHTML('afterbegin',subjSvg(li.getAttribute('data-subject')));});
var CAT_ILLOS={"English and Writing": "<rect x=\"14\" y=\"20\" width=\"56\" height=\"64\" rx=\"8\" class=\"il-w il-s\"/><rect x=\"14\" y=\"20\" width=\"12\" height=\"64\" rx=\"6\" class=\"il-b il-s\"/><path d=\"M36 38h24M36 50h24M36 62h14\" class=\"il-s\"/><path d=\"M78 22l8 8-30 30-11 3 3-11z\" class=\"il-a il-s\"/><path d=\"M72 28l8 8\" class=\"il-s il-w-s\"/>", "General (K-8)": "<rect x=\"12\" y=\"62\" width=\"58\" height=\"14\" rx=\"4\" class=\"il-a il-s\"/><rect x=\"18\" y=\"48\" width=\"52\" height=\"14\" rx=\"4\" class=\"il-w il-s\"/><rect x=\"14\" y=\"34\" width=\"50\" height=\"14\" rx=\"4\" class=\"il-b il-s\"/><path d=\"M24 69h30M28 55h28\" class=\"il-s il-w-s\"/><path d=\"M80 44c-8-6-18 0-14 14 2 8 7 12 10 12s4-2 6-2 3 2 6 2 9-6 9-14c1-10-9-16-17-12z\" class=\"il-a il-s\"/><path d=\"M80 44c0-6 2-9 6-11\" class=\"il-s\"/>", "Languages": "<path d=\"M10 22h44a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H30l-12 10v-10h-8a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z\" class=\"il-w il-s\"/><path d=\"M22 50l9-20 9 20M25 44h12\" class=\"il-s\"/><path d=\"M44 42h42a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-6v10l-12-10H44a6 6 0 0 1-6-6V48a6 6 0 0 1 6-6z\" class=\"il-a il-s\"/><path d=\"M56 54h22M67 50v4M60 54c2 8 8 12 14 14M74 54c-2 8-8 12-14 14\" class=\"il-s il-w-s\"/>", "Math": "<rect x=\"12\" y=\"12\" width=\"34\" height=\"34\" rx=\"9\" class=\"il-a il-s\"/><rect x=\"50\" y=\"12\" width=\"34\" height=\"34\" rx=\"9\" class=\"il-w il-s\"/><rect x=\"12\" y=\"50\" width=\"34\" height=\"34\" rx=\"9\" class=\"il-w il-s\"/><rect x=\"50\" y=\"50\" width=\"34\" height=\"34\" rx=\"9\" class=\"il-b il-s\"/><path d=\"M29 22v14M22 29h14\" class=\"il-s il-w-s\"/><path d=\"M60 29h14\" class=\"il-s\"/><path d=\"M23 61l12 12M35 61L23 73\" class=\"il-s\"/><path d=\"M60 63h14M60 71h14\" class=\"il-s\"/>", "Science": "<path d=\"M38 12h20M42 12v24L22 72a8 8 0 0 0 7 12h38a8 8 0 0 0 7-12L54 36V12\" class=\"il-w il-s\"/><path d=\"M30 58h36l8 14a8 8 0 0 1-7 12H29a8 8 0 0 1-7-12z\" class=\"il-a il-s\"/><circle cx=\"42\" cy=\"70\" r=\"4\" class=\"il-w\"/><circle cx=\"54\" cy=\"64\" r=\"3\" class=\"il-w\"/><circle cx=\"70\" cy=\"22\" r=\"5\" class=\"il-b il-s\"/><circle cx=\"80\" cy=\"36\" r=\"3\" class=\"il-b il-s\"/>", "Social Studies & History": "<circle cx=\"46\" cy=\"42\" r=\"28\" class=\"il-b il-s\"/><path d=\"M30 26c8 4 6 12 14 14s4 12 10 16M58 18c-4 6 2 10 8 10s8 8 4 12\" class=\"il-a-s il-s\"/><path d=\"M18 42a28 28 0 0 0 56 0\" class=\"il-s\"/><path d=\"M74 20a36 36 0 0 1-48 52\" class=\"il-s\"/><path d=\"M46 76v8M32 86h28\" class=\"il-s\"/><path d=\"M18 42a28 28 0 0 1 28-28c-6 8-8 18-8 28s2 20 8 28a28 28 0 0 1-28-28z\" class=\"il-a il-s\"/>", "Technology & Programming": "<rect x=\"10\" y=\"16\" width=\"76\" height=\"52\" rx=\"8\" class=\"il-w il-s\"/><path d=\"M10 26a10 10 0 0 1 8-10h60a10 10 0 0 1 8 10v4H10z\" class=\"il-a il-s\"/><circle cx=\"20\" cy=\"23\" r=\"2\" class=\"il-w\"/><circle cx=\"27\" cy=\"23\" r=\"2\" class=\"il-w\"/><path d=\"M34 40l-8 8 8 8M62 40l8 8-8 8M52 38l-8 20\" class=\"il-s\"/><path d=\"M30 80h36M40 68v12M56 68v12\" class=\"il-s\"/>", "Test Prep": "<rect x=\"16\" y=\"16\" width=\"52\" height=\"70\" rx=\"8\" class=\"il-w il-s\"/><rect x=\"30\" y=\"10\" width=\"24\" height=\"12\" rx=\"4\" class=\"il-a il-s\"/><path d=\"M26 38l4 4 8-8M26 56l4 4 8-8\" class=\"il-s\"/><path d=\"M46 38h14M46 58h12M28 74h24\" class=\"il-s\"/><circle cx=\"74\" cy=\"66\" r=\"16\" class=\"il-a il-s\"/><path d=\"M67 72l5-12 5 12M68.5 68h7M81 62v8M77 66h8\" class=\"il-s il-w-s\"/>"};
/* Fine grain on every big photo or green banner */
[].forEach.call(document.querySelectorAll('.hero-section,.trust,.cta-band,.photo-band,.photo-scene,.stat-band'),function(h){
  var g=document.createElement('div');g.className='hero-section__grain';g.setAttribute('aria-hidden','true');
  h.insertBefore(g,h.classList.contains('hero-section')?h.firstChild:null);
});
/* Home hero and the dark photo bands: faint subject icons around the text; each one takes the next subject while it is faded out */
[].forEach.call(document.querySelectorAll('.hero-section,.trust,.cta-band,.photo-band,.photo-scene'),function(h){
  var K=['atom','sigma','book','flask','globe','music','dna','code','tri','palette','telescope','abc','cube','landmark','leaf','curve','magnet','flag','brain','cpu','orbit','scroll','map','dice','pen','trophy','hourglass','target','feather','wave','leaf','game'],hero=h.classList.contains('hero-section'),n=hero?20:16,next=n;
  var svg=function(k){return '<svg viewBox="0 0 256 256" fill="currentColor">'+SUBJ_ICONS[k]+'</svg>';};
  var box=document.createElement('div');box.className='hero-section__icons';box.setAttribute('aria-hidden','true');
  box.innerHTML=K.slice(0,n).map(function(k){return '<span class="hero-section__icon">'+svg(k)+'</span>';}).join('');
  box.addEventListener('animationiteration',function(e){if(e.target.classList.contains('hero-section__icon'))e.target.innerHTML=svg(K[next++%K.length]);});
  h.insertBefore(box,hero?h.firstChild:null);
});
var pickCat=function(b){var ci=SUBJ_CATS.indexOf(b.getAttribute('data-cat'));if(ci>=0)b.classList.add('ss-cat--'+(ci+1));};   /* icon in the colour of the subject's category */
[].forEach.call(document.querySelectorAll('.subject-picker__popular>[data-ss-pick]'),function(b){pickCat(b);b.insertAdjacentHTML('afterbegin',subjSvg(b.getAttribute('data-ss-pick')));});
window.subjSvg=subjSvg;   /* used by the popular subjects marquee below, outside this scope */
window.veCatIllo=function(n){var b=CAT_ILLOS[n];return b?'<svg class="cat-illo" viewBox="0 0 96 96" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+b+'</svg>':'';};

var ssRoot=document.querySelector('.ss-root');
if(ssRoot){
  var CHECK='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M232 56v144a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16h176a16 16 0 0 1 16 16" opacity=".2"/><path d="m205.66 85.66l-96 96a8 8 0 0 1-11.32 0l-40-40a8 8 0 0 1 11.32-11.32L104 164.69l90.34-90.35a8 8 0 0 1 11.32 11.32"/></g></svg>';
  var XMARK='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M216 56v144a16 16 0 0 1-16 16H56a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16" opacity=".2"/><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></g></svg>';
  var chips=[].slice.call(ssRoot.querySelectorAll('.ss-subject-chip'));
  var sections=[].slice.call(ssRoot.querySelectorAll('.ss-cat-section'));
  var cats=[].slice.call(ssRoot.querySelectorAll('.ss-cat-chip'));
  var search=ssRoot.querySelector('.subject-picker__all .ss-search-input')||ssRoot.querySelector('.ss-search-input');
  var list=ssRoot.querySelector('.ss-selected-list');
  var empty=list&&list.querySelector('[data-empty-subjects]');
  var date=ssRoot.querySelector('.date-field>input');
  var hint=ssRoot.querySelector('.ss-match-hint');
  var btn=ssRoot.querySelector('.ss-match-btn');
  var clear=ssRoot.querySelector('.js-clear-all');
  var noRes=ssRoot.querySelector('[data-empty-search]');
  var counts=[].slice.call(document.querySelectorAll('.js-pick-count'));
  var mbar=document.querySelector('.js-pick-bar');
  var picked=[];
  var nameOf=function(c){return c.getAttribute('title')||c.textContent.trim();};
  sections.forEach(function(sec){var l=sec.querySelector('.ss-cat-label');if(l)sec.setAttribute('data-cat',l.textContent.trim());if(l&&!l.querySelector('.ss-cat-count')){var n=document.createElement('span');n.className='ss-cat-count';n.textContent=sec.querySelectorAll('.ss-subject-chip').length;l.appendChild(n);}});
  var PLUS='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><g fill="currentColor"><path d="M216 56v144a16 16 0 0 1-16 16H56a16 16 0 0 1-16-16V56a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16" opacity=".2"/><path d="M224 128a8 8 0 0 1-8 8h-80v80a8 8 0 0 1-16 0v-80H40a8 8 0 0 1 0-16h80V40a8 8 0 0 1 16 0v80h80a8 8 0 0 1 8 8"/></g></svg>';
  var setCollapsed=function(sec,col){sec.classList.toggle('is-collapsed',col);var t=sec.querySelector('.ss-cat-toggle'),cat=sec.getAttribute('data-cat');if(t){t.setAttribute('aria-expanded',col?'false':'true');t.setAttribute('aria-label',(col?'Expand ':'Collapse ')+cat);}};
  var expAll=ssRoot.querySelector('.js-expand-all');
  var syncAll=function(){if(!expAll)return;var any=sections.some(function(s){return s.classList.contains('is-collapsed');});expAll.textContent=any?'Expand all':'Collapse all';expAll.setAttribute('aria-expanded',any?'false':'true');};
  if(expAll)expAll.addEventListener('click',function(){var any=sections.some(function(s){return s.classList.contains('is-collapsed');});sections.forEach(function(s){setCollapsed(s,!any);});syncAll();});
  /* Open on a category or subject: ?cat=Math or ?subject=SAT (also called from the landing modal via window.ssFocus) */
  window.ssFocus=function(cat,subj){
    var target=null,chip=null;
    if(subj){chip=[].filter.call(ssRoot.querySelectorAll('.ss-subject-chip'),function(c){return (c.getAttribute('title')||c.textContent.trim())===subj;})[0];if(chip)target=chip.closest('.ss-cat-section');}
    if(!target&&cat)target=sections.filter(function(s){return s.getAttribute('data-cat')===cat;})[0];
    if(!target)return;
    if(typeof ssStepTo==='function'&&ssPhone()){ssStepTo('subj',target);if(chip&&!chip.classList.contains('ss-subject-chip--selected'))chip.click();return;}
    sections.forEach(function(s){setCollapsed(s,s!==target);});syncAll();
    setTimeout(function(){(chip||target).scrollIntoView({block:chip?'center':'start',behavior:'smooth'});
      if(chip&&!chip.classList.contains('ss-subject-chip--selected'))chip.click();
      if(chip){chip.classList.remove('is-spotlit');void chip.offsetWidth;chip.classList.add('is-spotlit');chip.focus({preventScroll:true});}},60);
  };
  var CAT_ORDER=['English and Writing','General (K-8)','Languages','Math','Science','Social Studies & History','Technology & Programming','Test Prep'];
  ssRoot.querySelectorAll('.ss-cat-chip').forEach(function(b){var n=b.textContent.trim();var ci=CAT_ORDER.indexOf(n);if(ci>=0)b.classList.add('ss-cat--'+(ci+1));});
  sections.forEach(function(sec){var cat=sec.getAttribute('data-cat');var lab=sec.querySelector('.ss-cat-label');
    if(lab&&!lab.querySelector('.ss-cat-label__icon'))lab.insertAdjacentHTML('afterbegin','<span class="ss-cat-label__icon">'+(window.veCatIllo(cat)||catIcon(cat,''))+'</span>');
    var ci=CAT_ORDER.indexOf(cat);if(ci>=0)sec.classList.add('ss-cat--'+(ci+1));
    if(lab&&!lab.querySelector('.ss-cat-toggle')){var tg=document.createElement('button');tg.type='button';tg.className='ss-cat-toggle';tg.setAttribute('aria-expanded','true');tg.setAttribute('aria-label','Collapse '+cat);
      sec.classList.add('is-collapsed');tg.setAttribute('aria-expanded','false');tg.setAttribute('aria-label','Expand '+cat);
      tg.innerHTML='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path fill="currentColor" d="m213.66 101.66l-80 80a8 8 0 0 1-11.32 0l-80-80a8 8 0 0 1 11.32-11.32L128 164.69l74.34-74.35a8 8 0 0 1 11.32 11.32"/></svg>';
      lab.addEventListener('click',function(){setCollapsed(sec,!sec.classList.contains('is-collapsed'));syncAll();});
      lab.appendChild(tg);}
    sec.querySelectorAll('.ss-subject-chip').forEach(function(c){
      if(c.querySelector('.ss-subject-name'))return;
      var ind=c.querySelector('.ss-subject-indicator');var name=c.textContent.trim();
      c.textContent='';c.setAttribute('title',name);
      c.insertAdjacentHTML('beforeend',subjIcon(name,cat)+'<span class="ss-subject-name">'+name.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span>');
      if(ind){ind.innerHTML=PLUS;c.appendChild(ind);}
    });});
  chips.forEach(function(c){var ind=c.querySelector('.ss-subject-indicator');if(ind)ind.setAttribute('data-plus',ind.innerHTML);});
  function setChip(c,on){
    c.classList.toggle('ss-subject-chip--selected',on);c.setAttribute('aria-pressed',on?'true':'false');
    var ind=c.querySelector('.ss-subject-indicator');
    if(ind){ind.classList.toggle('ss-subject-indicator--on',on);ind.innerHTML=on?CHECK:ind.getAttribute('data-plus');}
  }
  function render(){
    if(list)list.querySelectorAll('.ss-selected-row').forEach(function(r){r.remove();});
    if(list)picked.forEach(function(n){
      var row=document.createElement('div');row.className='ss-selected-row';
      var src=chips.filter(function(c){return nameOf(c)===n;})[0];var ic=src&&src.querySelector('.ss-subject-icon');var sec=src&&src.closest('.ss-cat-section');var cm=sec&&sec.className.match(/ss-cat--\d/);if(cm)row.classList.add(cm[0]);
      row.innerHTML=(ic?ic.outerHTML:'<span class="ss-selected-dot" aria-hidden="true"></span>')+'<span class="ss-selected-name"></span><button type="button" class="ss-selected-remove">'+XMARK+'</button>';
      row.querySelector('.ss-selected-name').textContent=n;
      row.querySelector('.ss-selected-remove').setAttribute('aria-label','Remove '+n);
      row.querySelector('.ss-selected-remove').addEventListener('click',function(){toggle(n,false);});
      list.appendChild(row);
    });
    if(empty)empty.hidden=picked.length>0;
    if(clear)clear.hidden=picked.length===0;
    counts.forEach(function(e){e.textContent=picked.length;});
    if(mbar)mbar.classList.toggle('is-active',picked.length>0);
    var hasDate=!!(date&&date.value);
    var ready=picked.length>0&&hasDate;
    if(btn){btn.disabled=!ready;}
    if(hint){
      hint.classList.toggle('ss-match-hint--ready',ready);
      hint.textContent=ready?('Ready: we’ll match tutors for '+picked.length+(picked.length===1?' subject.':' subjects.'))
        :picked.length?'Now pick a start date.':hasDate?'Pick at least one subject.':'Choose at least one subject and a start date.';
    }
    ssRoot.dispatchEvent(new CustomEvent('ss-change',{bubbles:true,detail:picked.slice()}));
  }
  function toggle(n,on){
    var i=picked.indexOf(n);if(on===undefined)on=i<0;
    if(on&&i<0)picked.push(n);if(!on&&i>=0)picked.splice(i,1);
    chips.forEach(function(c){if(nameOf(c)===n)setChip(c,on);});
    render();
  }
  chips.forEach(function(c){c.type='button';c.addEventListener('click',function(){toggle(nameOf(c));});});
  if(clear)clear.addEventListener('click',function(){picked.slice().forEach(function(n){toggle(n,false);});});
  if(date)date.addEventListener('input',render);
  var activeCat='All';
  function filter(){
    var q=(search&&search.value||'').trim().toLowerCase(),shown=0;
    sections.forEach(function(sec){
      var label=sec.getAttribute('data-cat')||'';
      var inCat=activeCat==='All'||label.trim()===activeCat;
      var labelHit=q&&label.toLowerCase().indexOf(q)>=0,n=0;
      sec.querySelectorAll('.ss-subject-chip').forEach(function(c){
        var hit=inCat&&(!q||labelHit||nameOf(c).toLowerCase().indexOf(q)>=0);c.hidden=!hit;if(hit)n++;
      });
      sec.hidden=n===0;shown+=n;
    });
    if(noRes){noRes.hidden=shown>0;var qq=noRes.querySelector('[data-empty-q]');if(qq)qq.textContent=search?search.value.trim():'';}
  }
  if(search)search.addEventListener('input',function(){ssRoot.classList.toggle('ss-root--searching',!!search.value.trim());filter();});
  cats.forEach(function(b){b.type='button';b.addEventListener('click',function(){
    activeCat=b.textContent.trim();
    cats.forEach(function(x){var on=x===b;x.classList.toggle('pill--active',on);x.setAttribute('aria-pressed',on?'true':'false');});
    filter();
  });});
  var sn=ssRoot.querySelector('.ss-special-needs-row');
  if(sn){var box=sn.querySelector('.ss-special-needs-box');
    var flip=function(){var on=sn.getAttribute('aria-checked')!=='true';sn.setAttribute('aria-checked',on?'true':'false');if(box)box.innerHTML=on?CHECK:'';};
    sn.addEventListener('click',flip);
    sn.addEventListener('keydown',function(e){if(e.key===' '||e.key==='Enter'){e.preventDefault();flip();}});
  }
  var sum=document.getElementById('ss-summary');
  var mbtn=mbar&&mbar.querySelector('.sticky-cta__btn');
  if(mbtn&&sum)mbtn.addEventListener('click',function(e){e.preventDefault();sum.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
  if(mbar&&sum&&'IntersectionObserver' in window){
    new IntersectionObserver(function(en){mbar.classList.toggle('is-hidden',en[0].isIntersecting);}).observe(sum);
  }
  if(ssRoot.hasAttribute('data-ss-flat')){
    /* booking/create.html (.subject-picker): popular subjects as pills, the whole catalogue opens in a .page-modal (from the search field or Browse all), no steps on phones.
       A picked subject that is not among the popular ones gets its own pill in front, so it can be removed there. */
    var pop=ssRoot.querySelector('.subject-picker__popular'),all=ssRoot.querySelector('.subject-picker__all');
    pop.addEventListener('click',function(e){var b=e.target.closest('[data-ss-pick]');if(b)toggle(b.getAttribute('data-ss-pick'));});
    var from=null,openAll=function(e){from=e.currentTarget;document.documentElement.classList.add('has-page-modal');all.showModal();search.focus();};
    [].forEach.call(document.querySelectorAll('[data-ss-browse]'),function(b){b.addEventListener('click',openAll);
      if(b.tagName==='INPUT')b.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();openAll(e);}});});
    all.addEventListener('click',function(e){if(e.target===all||e.target.closest('.page-modal__close,[data-ss-done]'))all.close();});
    all.addEventListener('close',function(){document.documentElement.classList.remove('has-page-modal');search.value='';ssRoot.classList.remove('ss-root--searching');filter();if(from)from.focus();});
    ssRoot.addEventListener('ss-change',function(){
      pop.querySelectorAll('[data-ss-extra]').forEach(function(p){p.remove();});
      picked.forEach(function(n){if([].some.call(pop.children,function(p){return p.getAttribute('data-ss-pick')===n;}))return;
        var p=document.createElement('button');p.type='button';p.className='pill pill--lg pill--outline pill--interactive';p.setAttribute('data-ss-pick',n);p.setAttribute('data-ss-extra','');p.textContent=n;var c=chips.filter(function(x){return nameOf(x)===n;})[0],s=c&&c.closest('.ss-cat-section');if(s){p.setAttribute('data-cat',s.getAttribute('data-cat'));pickCat(p);}p.insertAdjacentHTML('afterbegin',subjSvg(n));pop.insertBefore(p,pop.firstChild);});
      pop.querySelectorAll('[data-ss-pick]').forEach(function(p){var on=picked.indexOf(p.getAttribute('data-ss-pick'))>=0;p.classList.toggle('pill--active',on);p.setAttribute('aria-pressed',on?'true':'false');});
    });
  }else{
  /* Phones: the picker runs as 3 steps (category -> subjects of that category -> review & match) instead of one long accordion */
  var ssPhone=function(){return matchMedia(BP.phone).matches;};
  var BACK='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path fill="currentColor" d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z"/></svg>';
  var stepsEl=document.createElement('div');stepsEl.className='ss-steps';
  stepsEl.innerHTML='<div class="ss-steps__row"><button type="button" class="ss-steps__back" aria-label="Back">'+BACK+'</button><div class="ss-steps__text"><span class="ss-steps__count"></span><span class="ss-steps__title" aria-live="polite"></span></div></div><div class="ss-steps__bar" aria-hidden="true"><span></span><span></span><span></span></div>';
  ssRoot.insertBefore(stepsEl,ssRoot.firstChild);
  var stepCur=null;
  var STEP_N={cat:1,subj:2,details:3};
  var ssStepTo=function(step,sec){
    if(sec){stepCur=sec;sections.forEach(function(s){s.classList.toggle('is-current',s===sec);});}
    if(step==='subj'&&!stepCur)step='cat';
    ssRoot.setAttribute('data-step',step);
    stepsEl.querySelector('.ss-steps__count').textContent='Step '+STEP_N[step]+' of 3';
    stepsEl.querySelector('.ss-steps__title').textContent=step==='cat'?'Choose a category':step==='subj'?stepCur.getAttribute('data-cat'):'Review & match';
    stepsEl.querySelector('.ss-steps__back').hidden=step==='cat';
    if(ssPhone())window.scrollTo(0,0);
  };
  ssStepTo('cat');
  stepsEl.querySelector('.ss-steps__back').addEventListener('click',function(){var s=ssRoot.getAttribute('data-step');ssStepTo(s==='details'?(stepCur?'subj':'cat'):'cat');});
  ssRoot.addEventListener('click',function(e){
    if(!ssPhone()||ssRoot.getAttribute('data-step')!=='cat'||ssRoot.classList.contains('ss-root--searching'))return;
    var lab=e.target.closest('.ss-cat-label');if(!lab)return;
    e.stopPropagation();e.preventDefault();ssStepTo('subj',lab.closest('.ss-cat-section'));
  },true);
  /* step 3: "Clear all" (or removing the last subject) leaves nothing to review, so go back to the categories */
  if(sum)sum.addEventListener('click',function(e){
    if(!ssPhone()||ssRoot.getAttribute('data-step')!=='details')return;
    var clear=e.target.closest('.js-clear-all');
    setTimeout(function(){if(clear||!ssRoot.querySelector('.ss-subject-chip--selected'))ssStepTo('cat');},0);
  });
  if(mbar)mbar.addEventListener('click',function(e){
    if(!ssPhone()||!e.target.closest('.sticky-cta__btn'))return;
    e.stopPropagation();e.preventDefault();ssStepTo('details');
  },true);
  }
  render();
}
var wh=document.querySelector('.web-header');
if(wh){var stick=function(){wh.classList.toggle('is-stuck',window.scrollY>8);};stick();window.addEventListener('scroll',stick,{passive:true});}
/* Phones and tablets (<992): burger on the left, logo in the centre, sign-in as an icon in a circle on the right.
   The burger opens a full-screen menu: the two header CTAs in the middle, Sign in / Sign Up at the bottom. */
if(wh&&!EMBED&&!wh.querySelector('.web-header__burger')){(function(){
  var cf=wh.querySelector('.container-fluid');if(!cf)return;
  var links=[].slice.call(wh.querySelectorAll('.web-header__links a.nav-link'));
  var auth=[].slice.call(wh.querySelectorAll('.web-header__auth a'));
  if(!links.length&&!auth.length)return;
  var burger=document.createElement('button');burger.type='button';burger.className='web-header__burger';
  burger.setAttribute('aria-label','Open menu');burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-controls','mnav');
  burger.innerHTML='<span></span><span></span><span></span>';
  cf.insertBefore(burger,cf.firstChild);
  var ms=cf.querySelector(':scope > a.btn-ghost.d-lg-none');
  if(ms&&auth[0]){var ic=auth[0].querySelector('svg');ms.classList.add('web-header__signin');ms.setAttribute('aria-label','Sign in');ms.innerHTML=ic?ic.outerHTML:'Sign in';}
  var menu=document.createElement('div');menu.className='mnav';menu.id='mnav';
  menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Menu');menu.setAttribute('aria-hidden','true');menu.inert=true;
  menu.innerHTML='<nav class="mnav__links" aria-label="Main"></nav><div class="mnav__auth"></div>';
  links.forEach(function(a){var n=a.cloneNode(true);n.className='mnav__link';n.removeAttribute('role');n.removeAttribute('tabindex');menu.querySelector('.mnav__links').appendChild(n);});
  auth.forEach(function(a,i){var n=a.cloneNode(true);n.className='mnav__btn'+(i===auth.length-1?' mnav__btn--primary':'');menu.querySelector('.mnav__auth').appendChild(n);});
  document.body.appendChild(menu);
  var setOpen=function(open){
    menu.classList.toggle('is-open',open);menu.setAttribute('aria-hidden',open?'false':'true');menu.inert=!open;
    burger.setAttribute('aria-expanded',open?'true':'false');document.documentElement.classList.toggle('has-mnav',open);
    burger.setAttribute('aria-label',open?'Close menu':'Open menu');burger.focus({preventScroll:true});
  };
  burger.addEventListener('click',function(){setOpen(!menu.classList.contains('is-open'));});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.classList.contains('is-open'))setOpen(false);});
  /* the page behind an open menu never scrolls (iOS ignores overflow:hidden); a menu taller than the screen still scrolls itself */
  ['wheel','touchmove'].forEach(function(t){document.addEventListener(t,function(e){if(menu.classList.contains('is-open')&&e.cancelable&&!(menu.contains(e.target)&&menu.scrollHeight>menu.clientHeight))e.preventDefault();},{passive:false});});
  menu.addEventListener('click',function(e){if(e.target.closest('a'))setOpen(false);});
  document.addEventListener('click',function(e){if(menu.classList.contains('is-open')&&!menu.contains(e.target)&&!wh.contains(e.target))setOpen(false);});
  matchMedia(BP.lgUp).addEventListener('change',function(m){if(m.matches&&menu.classList.contains('is-open'))setOpen(false);});
})();}
})();
(function(){var q=new URLSearchParams(location.search);if(window.ssFocus&&(q.get('cat')||q.get('subject')))setTimeout(function(){window.ssFocus(q.get('cat'),q.get('subject'));},0);})();
/* Landing subject showcase: category icons from the shared set */
document.querySelectorAll('.subject-tile[data-cat]').forEach(function(t){var ic=t.querySelector('.subject-tile__icon');if(ic&&!ic.firstChild)ic.innerHTML=window.veCatIllo(t.getAttribute('data-cat'));});
/* Popular subjects: icon per subject, then a seamless auto-scrolling marquee (track duplicated, copy hidden from AT) */
document.querySelectorAll('.subject-marquee').forEach(function(m){
  var list=m.querySelector('.subject-showcase__pills');if(!list)return;
    if(m.querySelector('.subject-showcase__pills--clone'))return;
  list.querySelectorAll('.subject-pill').forEach(function(b){if(!b.querySelector('svg'))b.insertAdjacentHTML('afterbegin',subjSvg(b.textContent.trim()));});
  var c=list.cloneNode(true);c.classList.add('subject-showcase__pills--clone');c.setAttribute('aria-hidden','true');c.querySelectorAll('button').forEach(function(b){b.tabIndex=-1;});
  list.parentNode.appendChild(c);
});

/* How it works: arrow connector after every step but the last */
document.querySelectorAll('.how-work .row').forEach(function(r){var cols=r.children;for(var i=0;i<cols.length-1;i++){if(!cols[i].querySelector('.card')||cols[i].querySelector('.how-work__arrow'))continue;cols[i].insertAdjacentHTML('beforeend','<span class="how-work__arrow" aria-hidden="true"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path fill="currentColor" d="m221.66 133.66l-72 72a8 8 0 0 1-11.32-11.32L196.69 136H40a8 8 0 0 1 0-16h156.69l-58.35-58.34a8 8 0 0 1 11.32-11.32l72 72a8 8 0 0 1 0 11.32"/></svg></span>');}});
/* How it works: play each step's clip in turn (1 -> 2 -> 3 -> 1), only while the section is on screen */
document.querySelectorAll('.how-work .row').forEach(function(row){
  var cols=[].slice.call(row.children).filter(function(c){return c.querySelector('video.how-work__video');});
  if(!cols.length)return;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches, idx=0, on=false;
  function vid(i){return cols[i].querySelector('video');}
  function play(i){
    cols.forEach(function(c,k){c.classList.toggle('is-active',k===i);if(k!==i){var v=vid(k);v.pause();v.currentTime=0;}});
    row.classList.add('is-playing');idx=i;var v=vid(i);v.currentTime=0;var p=v.play();if(p&&p.catch)p.catch(function(){});
  }
  cols.forEach(function(c,k){var v=vid(k);
    v.addEventListener('ended',function(){if(on)play((k+1)%cols.length);});
    c.addEventListener('mouseenter',function(){if(on&&idx!==k)play(k);});
  });
  if(reduce)return;
  new IntersectionObserver(function(es){es.forEach(function(e){on=e.isIntersecting;if(on)play(idx);else{vid(idx).pause();}});},{threshold:.35}).observe(row);
});
/* Inter for small running text only: tag text-bearing nodes rendered at <=14px (headings excluded) */
(function(){
  var SKIP=/^(H[1-6]|SCRIPT|STYLE|SVG|PATH|VIDEO|IMG|IFRAME|INPUT|TEXTAREA|SELECT|OPTION|I)$/;
  function tag(root){
    var w=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT,null),n,seen=new Set();
    while((n=w.nextNode())){var el=n.parentElement;if(!el||seen.has(el)||!n.nodeValue.trim())continue;seen.add(el);
      if(SKIP.test(el.tagName.toUpperCase())||el.closest('h1,h2,h3,h4,h5,h6,[class*="title-"],.fa,[class^="fa-"],[class*=" fa-"]'))continue;
      el.classList.toggle('is-fine-text',parseFloat(getComputedStyle(el).fontSize)<=14.5);}
  }
  var t;function later(){clearTimeout(t);t=setTimeout(function(){mo.disconnect();tag();mo.observe(document.body,{childList:true,subtree:true,characterData:true});},120);}
  var mo=new MutationObserver(later);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',later);else later();
  addEventListener('resize',later);
})();
/* Scroll reveal: [data-reveal] gets .is-in once it is on screen */
(function(){var els=document.querySelectorAll('[data-reveal]');if(!els.length)return;
  if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('is-in');});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}});},{threshold:.3});
  els.forEach(function(e){io.observe(e);});})();
/* Testimonials auto-scroll: repeat the slide set until one set is wider than the viewport, then append an identical copy so translateX(-50%) loops seamlessly */
document.querySelectorAll('.how-work--plain .swiper').forEach(function(sw){
  var wr=sw.querySelector('.swiper-wrapper');if(!wr||sw.classList.contains('is-marquee'))return;
  var orig=[].slice.call(wr.children);if(!orig.length)return;
  orig.forEach(function(s){s.classList.remove('swiper-slide-active','swiper-slide-next');});
  function append(list){list.forEach(function(s){var c=s.cloneNode(true);c.setAttribute('aria-hidden','true');c.querySelectorAll('a,button').forEach(function(x){x.tabIndex=-1;});wr.appendChild(c);});}
  sw.classList.add('is-marquee');
  /* one set covers the whole screen, so the loop has no hole after a resize; same speed for a longer set */
  var need=Math.max(sw.clientWidth,screen.width)*1.05,sets=1;while(wr.scrollWidth<need&&sets<8){append(orig);sets++;}
  sw.style.setProperty('--marquee-dur','calc(var(--swiper-dur) * '+sets+')');
  append([].slice.call(wr.children));
});
/* CTA faces: rotate a pool of family photos so people keep joining */
document.querySelectorAll('.cta-band__faces[data-pool]').forEach(function(box){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var pool=box.getAttribute('data-pool').split(/\s+/).filter(Boolean),i=0,timer=null,more=box.querySelector('.cta-band__more');
  function tick(){
    var faces=box.querySelectorAll('.cta-band__face:not(.is-leave)');
    var img=document.createElement('img');img.className='cta-band__face is-enter';img.alt='';img.src=pool[i++%pool.length];
    box.insertBefore(img,box.firstChild);
    img.addEventListener('animationend',function(){img.classList.remove('is-enter');},{once:true});
    var last=faces[faces.length-1];
    if(last){last.classList.add('is-leave');last.addEventListener('animationend',function(){last.remove();},{once:true});}
    if(more){more.classList.remove('is-bump');void more.offsetWidth;more.classList.add('is-bump');}
  }
  new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){if(!timer)timer=setInterval(tick,2200);}else{clearInterval(timer);timer=null;}});}).observe(box);
});

/* CTA band video: play only while on screen; still poster under reduced motion */
(function(){
  var v=document.querySelector('.cta-band__video');if(!v)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){v.removeAttribute('autoplay');v.pause();return;}
  if(!('IntersectionObserver' in window))return;
  new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var p=v.play();if(p&&p.catch)p.catch(function(){});}else v.pause();});}).observe(v);
})();

/* Topic menu and question links: the menu marks the topic on screen; a link to a question (#id) opens it */
(function(){
  function openTarget(){var el=document.getElementById(location.hash.slice(1));if(el&&el.matches('.qa-list__item')){el.open=true;el.scrollIntoView();}}
  openTarget();window.addEventListener('hashchange',openTarget);
  var links=document.querySelectorAll('.topic-nav>.nav-item');if(!links.length||!('IntersectionObserver' in window))return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)links.forEach(function(a){
    if(a.hash==='#'+e.target.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});});},{rootMargin:'-30% 0px -60% 0px'});
  links.forEach(function(a){var t=document.getElementById(a.hash.slice(1));if(t)io.observe(t);});
})();

/* Site-wide scroll reveal for sections below the fold. Blocks already on screen at load are left alone;
   classes are removed after the entrance so components keep their own transitions. */
(function(){
  if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var SKIP='.ds-main,.legal-text,[data-reveal],.swiper,[class*="hero"],.web-header,.modal';
  var GROUPS='section .row,.blob-row,.subject-showcase__grid,.stat-strip,.site-footer__inner';
  var SINGLES='section h2,section .headers p,.subject-showcase__text,section .learn-btn';
  var vh=window.innerHeight,tagged=[];
  function ok(el){return !el.closest(SKIP)&&!el.classList.contains('sr')&&el.getBoundingClientRect().top>vh*.9;}
  document.querySelectorAll(GROUPS).forEach(function(g){
    if(g.closest(SKIP))return;var i=0;
    [].forEach.call(g.children,function(c){if(c.querySelector(GROUPS)||!ok(c))return;c.classList.add('sr');c.style.setProperty('--sr-i',Math.min(i++,6));tagged.push(c);});
  });
  document.querySelectorAll(SINGLES).forEach(function(el){
    if(!ok(el)||el.closest('.sr'))return;el.classList.add('sr');if(el.tagName==='H2')el.classList.add('sr--title');tagged.push(el);
  });
  if(!tagged.length)return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;io.unobserve(e.target);(e.target.__sr||[e.target]).forEach(function(el){
    el.classList.add('is-in');
    setTimeout(function(){el.classList.remove('sr','sr--title','is-in');el.style.removeProperty('--sr-i');},1800);});
  });},{threshold:.15,rootMargin:'0px 0px -8% 0px'});
  tagged.forEach(function(el){var p=el.parentElement;if(el.classList.contains('sr--title')&&p){if(!p.__sr){p.__sr=[];io.observe(p);}p.__sr.push(el);}else io.observe(el);});
})();

/* Design system: one page per token group and one page per component.
   design-system.html?p=<id>: a token section id (colors, spacing …) or a component slug
   (its h3 without the "(variant)" part, so variants share the page: text-input, checkbox …).
   The sidebar and the prev/next pager are built from the markup, so a new specimen gets its page
   automatically. Inside the prototype shell (app.html) the left nav already lists every page, so
   the in-page sidebar is hidden there. */
(function(){
  var main=document.querySelector('.ds-main');if(!main)return;
  var secs=[].slice.call(main.querySelectorAll(':scope>.ds-section'));if(!secs.length)return;
  function slug(t){return t.replace(/\(.*?\)/g,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
  var pages=[],groups=[];
  secs.forEach(function(s){
    var h=s.querySelector('h2'),title=h?h.textContent.trim():s.id,arts=[].slice.call(s.querySelectorAll('article.ds-comp'));
    if(!arts.length){pages.push({id:s.id,name:title,sec:s,arts:null});(groups[0]=groups[0]||{name:'Tokens',items:[]}).items.push(pages[pages.length-1]);return;}
    var g={name:title,items:[]};groups.push(g);var by={};
    arts.forEach(function(a){var t=a.querySelector('h3'),id=slug(t?t.textContent:'');a.setAttribute('data-ds-page',id);
      if(!by[id]){by[id]={id:id,name:t.textContent.replace(/\(.*?\)/g,'').trim(),sec:s,arts:[]};pages.push(by[id]);g.items.push(by[id]);}
      by[id].arts.push(a);});
  });
  var q=new URLSearchParams(location.search),only=q.get('only'),want=only||q.get('p');
  var cur=pages.filter(function(p){return p.id===want;})[0]||pages[0];
  /* ?only=<slug>: just that page's specimens on a bare background (the Responsive previews load this in an iframe) */
  if(only)document.body.classList.add('ds-only');
  secs.forEach(function(s){s.hidden=s!==cur.sec;});
  if(cur.arts)[].forEach.call(cur.sec.querySelectorAll('article.ds-comp'),function(a){a.hidden=cur.arts.indexOf(a)<0;});
  function href(p){return p===pages[0]?'design-system.html':'design-system.html?p='+p.id;}
  document.title=cur.name+' · VeritEd design system';
  /* sidebar */
  var toc=document.querySelector('.ds-toc');
  if(toc){toc.innerHTML='';groups.forEach(function(g){if(!g)return;
      var t=document.createElement('p');t.className='ds-toc__title';t.textContent=g.name;toc.appendChild(t);
      var ul=document.createElement('ul');ul.className='ds-toc__list';
      g.items.forEach(function(p){var li=document.createElement('li'),a=document.createElement('a');a.className='ds-toc__link';a.href=href(p);a.textContent=p.name;
        if(p===cur)a.setAttribute('aria-current','page');li.appendChild(a);ul.appendChild(li);});
      toc.appendChild(ul);});
    if(window.self!==window.top)toc.hidden=true;}
  /* previous / next pager */
  var i=pages.indexOf(cur),nav=document.createElement('nav');nav.className='ds-pager';nav.setAttribute('aria-label','Design system pages');
  function link(p,dir){var a=document.createElement('a');a.className='ds-pager__link ds-pager__link--'+dir;a.href=href(p);
    a.innerHTML='<span class="ds-pager__dir">'+(dir==='prev'?'Previous':'Next')+'</span><span class="ds-pager__name"></span>';
    a.lastChild.textContent=p.name;nav.appendChild(a);}
  if(i>0)link(pages[i-1],'prev');if(i<pages.length-1)link(pages[i+1],'next');
  if(!only)cur.sec.appendChild(nav);
  if(!only)dsResponsive(pages,cur);
})();

/* Design system: responsive behaviour per component (.ds-resp) and the Breakpoints foundation page ([data-ds-bp]).
   Data: assets/ds-responsive.json, generated by build-ds-responsive.py from the real @media / @container rules in
   components.css + tokens.css and the matchMedia() calls in this file; curated sentences from assets/ds-responsive-notes.json.
   Each component page gets a panel after its last specimen: a Breakpoint | Layout | Size or spacing | Hides table (a note
   wins, otherwise the raw property changes are listed) and a Phone 390 / Tablet 768 / Desktop 1280 switch that loads
   design-system.html?only=<slug> into one iframe at that exact width, scaled to fit by the .ds-resp__stage--* modifiers.
   The iframe is loaded lazily: on the first switch click or when the panel scrolls into view. */
function dsResponsive(pages,cur){
  var VIEW=[['phone','Phone',390],['tablet','Tablet',768],['desktop','Desktop',1280]];
  var CATS=[['layout','Layout'],['size','Size or spacing'],['hides','What hides or collapses']];
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function table(heads){var t=el('table','ds-table ds-resp__table'),tr=el('tr');heads.forEach(function(h){var th=el('th',null,h);th.scope='col';tr.appendChild(th);});
    t.appendChild(el('thead')).appendChild(tr);t.appendChild(el('tbody'));return t;}
  function row(t,cells){var tr=el('tr');cells.forEach(function(c){var td=el('td');if(c&&c.nodeType)td.appendChild(c);else td.textContent=c==null?'':c;tr.appendChild(td);});t.tBodies[0].appendChild(tr);return tr;}
  function code(t){return el('code','ds-code ds-code--small',t);}
  var panels=[];
  pages.forEach(function(p){
    if(!p.arts)return;
    var box=el('section','ds-resp'),id='ds-resp-'+p.id;box.setAttribute('aria-labelledby',id);box.setAttribute('data-ds-resp',p.id);
    if(p!==cur)box.hidden=true;
    var h=el('h4','ds-resp__title','Responsive');h.id=id;box.appendChild(h);
    var body=el('div','ds-resp__body');body.appendChild(el('p','ds-p ds-resp__meta','Loading the breakpoint rules…'));box.appendChild(body);
    var sw=el('div','ds-resp__switch');sw.setAttribute('role','group');sw.setAttribute('aria-label','Preview width');
    var stage=el('div','ds-resp__stage ds-resp__stage--phone'),frame=el('iframe','ds-resp__frame');
    frame.title=p.name+' at the chosen viewport width';frame.setAttribute('loading','lazy');frame.setAttribute('data-src','design-system.html?only='+encodeURIComponent(p.id));
    function load(){if(!frame.getAttribute('src'))frame.setAttribute('src',frame.getAttribute('data-src'));}
    VIEW.forEach(function(v,k){var b=el('button','ds-resp__btn',v[1]+' '+v[2]);b.type='button';b.setAttribute('aria-pressed',k?'false':'true');b.setAttribute('data-ds-vp',v[0]);
      b.addEventListener('click',function(){VIEW.forEach(function(w){stage.classList.toggle('ds-resp__stage--'+w[0],w===v);});
        [].forEach.call(sw.children,function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});load();});
      sw.appendChild(b);});
    box.appendChild(sw);stage.appendChild(frame);box.appendChild(stage);
    var last=p.arts[p.arts.length-1];last.parentNode.insertBefore(box,last.nextSibling);
    panels.push({page:p,body:body,box:box,load:load});
  });
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;
      panels.forEach(function(x){if(x.box===e.target)x.load();});io.unobserve(e.target);});},{rootMargin:'200px'});
    panels.forEach(function(x){if(!x.box.hidden)io.observe(x.box);});}
  var bpHost=document.querySelector('[data-ds-bp]');
  if(typeof fetch!=='function'){panels.forEach(function(x){x.body.firstChild.textContent='Open the design system over http to see the breakpoint rules.';});return;}
  function json(u){return fetch(u,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return r.json();});}
  Promise.all([json('assets/ds-responsive.json'),json('assets/ds-responsive-notes.json').catch(function(){return {components:{}};})]).then(function(d){
    var data=d[0],notes=(d[1]&&d[1].components)||{},order={};
    (data.breakpoints||[]).forEach(function(b,k){order[b.label]=k;});
    function changes(roots,label){var out=[],seen={};roots.forEach(function(r){(data.roots[r]||[]).forEach(function(rw){if(rw.bp!==label)return;
      rw.changes.forEach(function(c){var t=c.js?'components.js: '+c.to:(c.summary?c.sel+' '+c.summary:c.sel+' '+c.prop+(c.from?' '+c.from+' → ':': ')+c.to);
        if(!seen[t]){seen[t]=1;out.push({cat:c.cat==='other'?'size':c.cat,text:t});}});});});return out;}
    function cell(list,note){if(note)return el('span','ds-resp__note',note);if(!list.length)return el('span','ds-resp__none','–');
      var ul=el('ul','ds-resp__changes');list.slice(0,6).forEach(function(c){ul.appendChild(el('li','ds-resp__change')).appendChild(code(c.text));});
      if(list.length>6)ul.appendChild(el('li','ds-resp__more','+'+(list.length-6)+' more'));return ul;}
    panels.forEach(function(x){
      var c=data.components[x.page.id]||{roots:[],rows:[]},n=notes[x.page.id]||{},nb=n.bps||{},body=x.body;body.innerHTML='';
      var labels=(c.rows||[]).slice();Object.keys(nb).forEach(function(l){if(labels.indexOf(l)<0)labels.push(l);});
      labels.sort(function(a,b){return (order[a]==null?999:order[a])-(order[b]==null?999:order[b]);});
      var meta=el('p','ds-p ds-resp__meta');
      if(c.roots&&c.roots.length){meta.appendChild(document.createTextNode('Rules matched on '));c.roots.forEach(function(r,k){if(k)meta.appendChild(document.createTextNode(' '));meta.appendChild(code('.'+r));});meta.appendChild(document.createTextNode('.'));}
      else meta.textContent='No root class found in the specimen.';
      body.appendChild(meta);
      if(!labels.length){body.appendChild(el('p','ds-resp__empty','No responsive rules: the same layout and sizes at every width. Check the Phone 390 preview for overflow.'));return;}
      var t=table(['Breakpoint','Layout','Size or spacing','What hides or collapses']);
      labels.forEach(function(l){var ch=changes(c.roots||[],l),note=nb[l]||{};
        row(t,[code(l)].concat(CATS.map(function(k){return cell(ch.filter(function(z){return z.cat===k[0];}).map(function(z){return z;}),note[k[0]]);})));});
      body.appendChild(t);});
    if(!bpHost)return;
    bpHost.innerHTML='';
    bpHost.appendChild(el('h3','ds-h3','Breakpoints the CSS uses'));
    var tb=table(['Breakpoint','Kind','Queries (rules)','Rules','Components']);
    (data.breakpoints||[]).forEach(function(b){var qs=el('ul','ds-resp__changes');Object.keys(b.queries).forEach(function(k){qs.appendChild(el('li','ds-resp__change')).appendChild(code(k+' ×'+b.queries[k]));});
      row(tb,[code(b.label),b.kind+(b.container?' · '+b.container:''),qs,String(b.rules),b.roots.length+' root'+(b.roots.length===1?'':'s')]);});
    bpHost.appendChild(tb);
    bpHost.appendChild(el('h3','ds-h3','Set by components.js (matchMedia)'));
    var tj=table(['Breakpoint','Query','What it switches']);(data.js||[]).forEach(function(j){row(tj,[code(j.label),code(j.query),j.context]);});bpHost.appendChild(tj);
    bpHost.appendChild(el('h3','ds-h3','Breakpoint tokens'));
    var tt=table(['Token','Value']);(data.tokens||[]).forEach(function(k){row(tt,[code(k.name),k.value]);});bpHost.appendChild(tt);
    bpHost.appendChild(el('h3','ds-h3','Inconsistencies (reported, not refactored)'));
    var ul=el('ul','ds-resp__issues');(data.inconsistencies||[]).forEach(function(k){k.issues.forEach(function(s){ul.appendChild(el('li','ds-resp__issue',(k.boundary?k.boundary+'px: ':'')+s));});});
    bpHost.appendChild(ul);
    var un=data.uncovered||[];bpHost.appendChild(el('h3','ds-h3','Components with no responsive rules ('+un.length+')'));
    bpHost.appendChild(el('p','ds-p','Same layout at every width; candidates to check on phones: '+un.join(', ')+'.'));
  }).catch(function(e){panels.forEach(function(x){x.body.firstChild&&(x.body.firstChild.textContent='Could not load the breakpoint rules ('+e.message+').');});});
}

/* OTP cells: one character each, auto-advance, backspace goes back, paste fills all, filled cells marked */
(function(){
  document.querySelectorAll('div:has(>.otp-input)').forEach(function(row){
    var cells=[].slice.call(row.querySelectorAll('.otp-input'));
    function mark(c){c.classList.toggle('is-filled',!!c.value);}
    cells.forEach(function(c,i){
      c.maxLength=1;c.setAttribute('inputmode','numeric');
      c.addEventListener('input',function(){c.value=c.value.slice(-1);mark(c);if(c.value&&cells[i+1])cells[i+1].focus();});
      c.addEventListener('keydown',function(e){
        if(e.key==='Backspace'&&!c.value&&cells[i-1]){cells[i-1].value='';mark(cells[i-1]);cells[i-1].focus();e.preventDefault();}
        if(e.key==='ArrowLeft'&&cells[i-1])cells[i-1].focus();
        if(e.key==='ArrowRight'&&cells[i+1])cells[i+1].focus();
      });
      c.addEventListener('paste',function(e){var t=(e.clipboardData||window.clipboardData).getData('text').replace(/\s/g,'');if(!t)return;e.preventDefault();
        cells.forEach(function(x,j){if(j>=i&&t[j-i]!=null){x.value=t[j-i];mark(x);}});(cells[Math.min(i+t.length,cells.length-1)]).focus();});
      mark(c);
    });
  });
})();

/* Public page heads: a link back Home (crumbsNav, the .crumbs component) prepended above the h1 of every inner public page head */
(function(){
  function run(){
    document.querySelectorAll('.price-hero-section h1, .value-code > h1').forEach(function(h1){
      var box=h1.parentElement;if(box.querySelector(':scope > .crumbs'))return;
      box.insertBefore(window.crumbsNav([['Home','home.html']]),h1);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

/* Floating header: .is-scrolled once the window or an inner page scroller has moved past 8px */
(function(){
  var wh=document.querySelector('.web-header');if(!wh)return;
  function y(t){var el=t&&t.nodeType===1?t:document.scrollingElement;return Math.max(window.scrollY||0,el?el.scrollTop:0);}
  function on(e){wh.classList.toggle('is-scrolled',y(e&&e.target)>8);}
  document.addEventListener('scroll',on,{passive:true,capture:true});on();
})();

/* === Booking extras: parent booking steps, booking-management modals, toast (components.css "Booking extras") ===
   window.bxToast(msg,kind)   one shared white status toast (role=status), hides after 3.2s; kind success | info | warning | danger colours the icon.
   [data-bx-open="id"]        opens <dialog class="bx-modal" id="id"> with showModal(); Esc / backdrop / [data-bx-close] close it,
                              focus goes back to the opener. Forms inside are handled by data-bx-form:
     add-child                validates "Add child's name", appends a .bx-child row to [data-bx-children] lists, toast.
     cancel                   cancels the opener's booking card (pill → Cancelled), toast.
   [data-bk-list]             My Bookings: rows li[data-bk] (data-bk-status/-date/-time/-length/-subject/-person/-for/-price/-materials/
                              -rating/-review/-note/-opens-in/-state …) render their footer and open dialog#booking-detail (row click, or
                              Enter on [data-bk-open]); Cancel / Rate dialogs are injected here for families; ?state=<data-bk-state> opens one.
   [data-bx-rate]             star rating + feedback form (modal or the rate.html page); errors per the live copy, toast.
   [data-bx-filter]           My Bookings tabs: show the matching [data-bx-panel].
   [data-bx-resched]          Reschedule: pick a date (data-slots), pick a slot, Reschedule → toast. Static prototype, no requests. */
(function(){
  var STAR='<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M234.29 114.85l-45 38.83L203 211.75a16.4 16.4 0 0 1-24.5 17.82L128 198.49l-50.53 31.08A16.4 16.4 0 0 1 53 211.75l13.76-58.07l-45-38.83A16.46 16.46 0 0 1 31.08 86l59-4.76l22.76-55.08a16.36 16.36 0 0 1 30.27 0l22.75 55.08l59 4.76a16.46 16.46 0 0 1 9.37 28.86Z"/></svg>';
  var CHECK='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/></svg>';
  var toastEl=null,toastT=0;
  var TOAST_ICON={success:CHECK,danger:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M165.66 101.66 139.31 128l26.35 26.34a8 8 0 0 1-11.32 11.32L128 139.31l-26.34 26.35a8 8 0 0 1-11.32-11.32L116.69 128l-26.35-26.34a8 8 0 0 1 11.32-11.32L128 116.69l26.34-26.35a8 8 0 0 1 11.32 11.32M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/></svg>',
    warning:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m-8-80V80a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0m20 36a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></svg>',
    info:'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m16-40a8 8 0 0 1-8 8a16 16 0 0 1-16-16v-40a8 8 0 0 1 0-16a16 16 0 0 1 16 16v40a8 8 0 0 1 8 8m-32-92a12 12 0 1 1 12 12a12 12 0 0 1-12-12"/></svg>'};
  /* the status colours the icon: given as kind / data-toast-kind, otherwise read from the wording */
  function toastKind(m){return /\b(deleted|revoked|declined|cancelled|removed)\b/i.test(m)?'danger':/\b(ended|withdrawn|failed|expired)\b/i.test(m)?'warning':/\b(started|downloading|cleared|off)\b/i.test(m)?'info':'success';}
  function toast(msg,kind){
    kind=TOAST_ICON[kind]?kind:toastKind(msg);
    if(!toastEl){toastEl=document.createElement('div');toastEl.className='bx-toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');}
    var host=document.querySelector('dialog.bx-modal--drawer[open],dialog.bx-modal--popover[open]')||document.body;if(toastEl.parentNode!==host)host.appendChild(toastEl);   /* an open drawer or popover sits in the top layer */
    toastEl.setAttribute('data-kind',kind);toastEl.innerHTML=TOAST_ICON[kind]+'<span></span>';toastEl.lastChild.textContent=msg;
    toastEl.offsetWidth;toastEl.classList.add('is-shown');
    clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-shown');},3200);
  }
  window.bxToast=toast;
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
  function err(form,key,on){return UI.err('bx',form,key,on);}

  /* booking detail (components.css "Booking detail"): My Bookings rows li[data-bk] carry the booking (data-bk-*), the list
     container [data-bk-list="parent|learner|tutor"]. One dialog#booking-detail renders the clicked row; the row footer
     (status hint + actions) renders from the same data, so the row and the modal never disagree. */
  var BKP={
    clock:'M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m64-88a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8V72a8 8 0 0 1 16 0v48h48a8 8 0 0 1 8 8',
    video:'M251.77 73a8 8 0 0 0-8.21.39L208 97.05V72a16 16 0 0 0-16-16H32a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-25l35.56 23.71A8 8 0 0 0 256 176V80a8 8 0 0 0-4.23-7M192 184H32V72h160Zm48-22.95l-32-21.33v-23.44L240 95Z',
    ended:'M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160zm-50.34-85.66L139.31 140.69l18.35 18.35a8 8 0 0 1-11.32 11.32L128 152l-18.34 18.34a8 8 0 0 1-11.32-11.32L116.69 140.69L98.34 122.34a8 8 0 0 1 11.32-11.32L128 129.37l18.34-18.35a8 8 0 0 1 11.32 11.32',
    x:'M165.66 101.66L139.31 128l26.35 26.34a8 8 0 0 1-11.32 11.32L128 139.31l-26.34 26.35a8 8 0 0 1-11.32-11.32L116.69 128l-26.35-26.34a8 8 0 0 1 11.32-11.32L128 116.69l26.34-26.35a8 8 0 0 1 11.32 11.32M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88',
    check:'M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88',
    file:'M213.66 82.34l-56-56A8 8 0 0 0 152 24H56a16 16 0 0 0-16 16v176a16 16 0 0 0 16 16h144a16 16 0 0 0 16-16V88a8 8 0 0 0-2.34-5.66M160 51.31L188.69 80H160ZM200 216H56V40h88v48a8 8 0 0 0 8 8h48zm-32-80a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m0 32a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8',
    copy:'M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z',
    close:'M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z',
    star:STAR.match(/d="([^"]+)"/)[1],
    'star-regular':'M239.18 97.26A16.38 16.38 0 0 0 224.92 86l-59-4.76l-22.78-55.09a16.36 16.36 0 0 0-30.27 0L90.11 81.23L31.08 86a16.46 16.46 0 0 0-9.37 28.86l45 38.83L53 211.75a16.38 16.38 0 0 0 24.5 17.82l50.5-31.08l50.53 31.08A16.4 16.4 0 0 0 203 211.75l-13.76-58.07l45-38.83a16.43 16.43 0 0 0 4.94-17.59m-15.34 5.47l-48.7 42a8 8 0 0 0-2.56 7.91l14.88 62.8a.37.37 0 0 1-.17.48c-.18.14-.23.11-.38 0l-54.72-33.65a8 8 0 0 0-8.38 0l-54.72 33.67c-.15.09-.19.12-.38 0a.37.37 0 0 1-.17-.48l14.88-62.8a8 8 0 0 0-2.56-7.91l-48.7-42c-.12-.1-.23-.19-.13-.5s.18-.27.33-.29l63.92-5.16a8 8 0 0 0 6.72-4.94l24.62-59.61c.08-.17.11-.25.35-.25s.27.08.35.25L153 91.86a8 8 0 0 0 6.75 4.92l63.92 5.16c.15 0 .24 0 .33.29s0 .4-.16.5',
    /* Phosphor Regular (viewBox 0 0 256 256): modal footer buttons, booking facts, files, quote */
    'chat-circle':'M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z',
    'calendar-plus':'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Zm-48-56a8,8,0,0,1-8,8H136v16a8,8,0,0,1-16,0V160H104a8,8,0,0,1,0-16h16V128a8,8,0,0,1,16,0v16h16A8,8,0,0,1,160,152Z',
    'video-camera':'M251.77,73a8,8,0,0,0-8.21.39L208,97.05V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72V184a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V159l35.56,23.71A8,8,0,0,0,248,184a8,8,0,0,0,8-8V80A8,8,0,0,0,251.77,73ZM192,184H32V72H192V184Zm48-22.95-32-21.33V116.28L240,95Z',
    'clock-clockwise':'M136,80v43.47l36.12,21.67a8,8,0,0,1-8.24,13.72l-40-24A8,8,0,0,1,120,128V80a8,8,0,0,1,16,0Zm88-24a8,8,0,0,0-8,8V82c-6.35-7.36-12.83-14.45-20.12-21.83a96,96,0,1,0-2,137.7,8,8,0,0,0-11-11.64A80,80,0,1,1,184.54,71.4C192.68,79.64,199.81,87.58,207,96H184a8,8,0,0,0,0,16h40a8,8,0,0,0,8-8V64A8,8,0,0,0,224,56Z',
    'x-circle':'M165.66,101.66,139.31,128l26.35,26.34a8,8,0,0,1-11.32,11.32L128,139.31l-26.34,26.35a8,8,0,0,1-11.32-11.32L116.69,128,90.34,101.66a8,8,0,0,1,11.32-11.32L128,116.69l26.34-26.35a8,8,0,0,1,11.32,11.32ZM232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z',
    'paper-plane-tilt':'M227.32,28.68a16,16,0,0,0-15.66-4.08l-.15,0L19.57,82.84a16,16,0,0,0-2.49,29.8L102,154l41.3,84.87A15.86,15.86,0,0,0,157.74,248q.69,0,1.38-.06a15.88,15.88,0,0,0,14-11.51l58.2-191.94c0-.05,0-.1,0-.15A16,16,0,0,0,227.32,28.68ZM157.83,231.85l-.05.14,0-.07-40.06-82.3,48-48a8,8,0,0,0-11.31-11.31l-48,48L24.08,98.25l-.07,0,.14,0L216,40Z',
    'check':'M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z',
    'arrow-left':'M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z',
    'plus':'M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z',
    'floppy-disk':'M219.31,72,184,36.69A15.86,15.86,0,0,0,172.69,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V83.31A15.86,15.86,0,0,0,219.31,72ZM168,208H88V152h80Zm40,0H184V152a16,16,0,0,0-16-16H88a16,16,0,0,0-16,16v56H48V48H172.69L208,83.31ZM160,72a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h56A8,8,0,0,1,160,72Z',
    'trash':'M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z',
    'headset':'M201.89,54.66A103.43,103.43,0,0,0,128.79,24H128A104,104,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88.12,88.12,0,0,1,190.54,65.93,87.39,87.39,0,0,1,215.65,120H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h24a24,24,0,0,1-24,24H136a8,8,0,0,0,0,16h56a40,40,0,0,0,40-40V128A103.41,103.41,0,0,0,201.89,54.66ZM64,136a8,8,0,0,1,8,8v40a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V136Zm128,56a8,8,0,0,1-8-8V144a8,8,0,0,1,8-8h24v56Z',
    'shield-check':'M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z',
    'play':'M232.4,114.49,88.32,26.35a16,16,0,0,0-16.2-.3A15.86,15.86,0,0,0,64,39.87V216.13A15.94,15.94,0,0,0,80,232a16.07,16.07,0,0,0,8.36-2.35L232.4,141.51a15.81,15.81,0,0,0,0-27ZM80,215.94V40l143.83,88Z',
    'calendar-blank':'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z',
    'chalkboard-teacher':'M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H53.39a8,8,0,0,0,7.23-4.57,48,48,0,0,1,86.76,0,8,8,0,0,0,7.23,4.57H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM80,144a24,24,0,1,1,24,24A24,24,0,0,1,80,144Zm136,56H159.43a64.39,64.39,0,0,0-28.83-26.16,40,40,0,1,0-53.2,0A64.39,64.39,0,0,0,48.57,200H40V56H216ZM56,96V80a8,8,0,0,1,8-8H192a8,8,0,0,1,8,8v96a8,8,0,0,1-8,8H176a8,8,0,0,1,0-16h8V88H72v8a8,8,0,0,1-16,0Z',
    'user':'M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z',
    'book-open':'M232,48H160a40,40,0,0,0-32,16A40,40,0,0,0,96,48H24a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8H96a24,24,0,0,1,24,24,8,8,0,0,0,16,0,24,24,0,0,1,24-24h72a8,8,0,0,0,8-8V56A8,8,0,0,0,232,48ZM96,192H32V64H96a24,24,0,0,1,24,24V200A39.81,39.81,0,0,0,96,192Zm128,0H160a39.81,39.81,0,0,0-24,8V88a24,24,0,0,1,24-24h64Z',
    'student':'M226.53,56.41l-96-32a8,8,0,0,0-5.06,0l-96,32A8,8,0,0,0,24,64v80a8,8,0,0,0,16,0V75.1L73.59,86.29a64,64,0,0,0,20.65,88.05c-18,7.06-33.56,19.83-44.94,37.29a8,8,0,1,0,13.4,8.74C77.77,197.25,101.57,184,128,184s50.23,13.25,65.3,36.37a8,8,0,0,0,13.4-8.74c-11.38-17.46-27-30.23-44.94-37.29a64,64,0,0,0,20.65-88l44.12-14.7a8,8,0,0,0,0-15.18ZM176,120A48,48,0,1,1,89.35,91.55l36.12,12a8,8,0,0,0,5.06,0l36.12-12A47.89,47.89,0,0,1,176,120ZM128,87.57,57.3,64,128,40.43,198.7,64Z',
    'wallet':'M216,64H56a8,8,0,0,1,0-16H192a8,8,0,0,0,0-16H56A24,24,0,0,0,32,56V184a24,24,0,0,0,24,24H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,128H56a8,8,0,0,1-8-8V78.63A23.84,23.84,0,0,0,56,80H216Zm-48-60a12,12,0,1,1,12,12A12,12,0,0,1,168,132Z',
    'hash':'M224,88H175.4l8.47-46.57a8,8,0,0,0-15.74-2.86l-9,49.43H111.4l8.47-46.57a8,8,0,0,0-15.74-2.86L95.14,88H48a8,8,0,0,0,0,16H92.23L83.5,152H32a8,8,0,0,0,0,16H80.6l-8.47,46.57a8,8,0,0,0,6.44,9.3A7.79,7.79,0,0,0,80,224a8,8,0,0,0,7.86-6.57l9-49.43H144.6l-8.47,46.57a8,8,0,0,0,6.44,9.3A7.79,7.79,0,0,0,144,224a8,8,0,0,0,7.86-6.57l9-49.43H208a8,8,0,0,0,0-16H163.77l8.73-48H224a8,8,0,0,0,0-16Zm-76.5,64H99.77l8.73-48h47.73Z',
    'receipt':'M72,104a8,8,0,0,1,8-8h96a8,8,0,0,1,0,16H80A8,8,0,0,1,72,104Zm8,40h96a8,8,0,0,0,0-16H80a8,8,0,0,0,0,16ZM232,56V208a8,8,0,0,1-11.58,7.15L192,200.94l-28.42,14.21a8,8,0,0,1-7.16,0L128,200.94,99.58,215.15a8,8,0,0,1-7.16,0L64,200.94,35.58,215.15A8,8,0,0,1,24,208V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Zm-16,0H40V195.06l20.42-10.22a8,8,0,0,1,7.16,0L96,199.06l28.42-14.22a8,8,0,0,1,7.16,0L160,199.06l28.42-14.22a8,8,0,0,1,7.16,0L216,195.06Z',
    'currency-dollar':'M152,120H136V56h8a32,32,0,0,1,32,32,8,8,0,0,0,16,0,48.05,48.05,0,0,0-48-48h-8V24a8,8,0,0,0-16,0V40h-8a48,48,0,0,0,0,96h8v64H104a32,32,0,0,1-32-32,8,8,0,0,0-16,0,48.05,48.05,0,0,0,48,48h16v16a8,8,0,0,0,16,0V216h16a48,48,0,0,0,0-96Zm-40,0a32,32,0,0,1,0-64h8v64Zm40,80H136V136h16a32,32,0,0,1,0,64Z',
    'file-pdf':'M224,152a8,8,0,0,1-8,8H192v16h16a8,8,0,0,1,0,16H192v16a8,8,0,0,1-16,0V152a8,8,0,0,1,8-8h32A8,8,0,0,1,224,152ZM92,172a28,28,0,0,1-28,28H56v8a8,8,0,0,1-16,0V152a8,8,0,0,1,8-8H64A28,28,0,0,1,92,172Zm-16,0a12,12,0,0,0-12-12H56v24h8A12,12,0,0,0,76,172Zm88,8a36,36,0,0,1-36,36H112a8,8,0,0,1-8-8V152a8,8,0,0,1,8-8h16A36,36,0,0,1,164,180Zm-16,0a20,20,0,0,0-20-20h-8v40h8A20,20,0,0,0,148,180ZM40,112V40A16,16,0,0,1,56,24h96a8,8,0,0,1,5.66,2.34l56,56A8,8,0,0,1,216,88v24a8,8,0,0,1-16,0V96H152a8,8,0,0,1-8-8V40H56v72a8,8,0,0,1-16,0ZM160,80h28.69L160,51.31Z',
    'file-text':'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z',
    'download-simple':'M224,144v64a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V144a8,8,0,0,1,16,0v56H208V144a8,8,0,0,1,16,0Zm-101.66,5.66a8,8,0,0,0,11.32,0l40-40a8,8,0,0,0-11.32-11.32L136,124.69V32a8,8,0,0,0-16,0v92.69L93.66,98.34a8,8,0,0,0-11.32,11.32Z',
    'quotes':'M100,56H40A16,16,0,0,0,24,72v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,100,56Zm0,80H40V72h60ZM216,56H156a16,16,0,0,0-16,16v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,216,56Zm0,80H156V72h60Z'
  };
  /* Modal footer buttons are text only: no icons. The way out is "Cancel" ("Close" when there is nothing to confirm). */
  /* on air: a dot with two pairs of waves that light up in turn (components.css "Live") */
  var LIVE_ICON='<svg class="live-icon" viewBox="0 0 256 256" aria-hidden="true"><circle class="live-icon__dot" cx="128" cy="128" r="26"/><path class="live-icon__wave" d="M84 84a62 62 0 0 0 0 88M172 84a62 62 0 0 1 0 88"/><path class="live-icon__wave live-icon__wave--far" d="M54 54a104 104 0 0 0 0 148M202 54a104 104 0 0 1 0 148"/></svg>';
  [].forEach.call(document.querySelectorAll('[data-live]'),function(e){e.insertAdjacentHTML('afterbegin',LIVE_ICON);});
  function bkSvg(k){return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="'+BKP[k]+'"/></svg>';}
  var BK_CLOSE='<button type="button" class="bx-modal__close" data-bx-close aria-label="Close">'+bkSvg('close')+'</button>';
  /* status -> [label, pill tone]: one map for list rows (normalised on load) and the modal head. Confirmed and Completed = success (green),
     Live = brand, so it never looks like the other two; Cancelled danger, Absent/pending warning, Ended neutral. */
  var BK_PILL={live:['Live','brand'],upcoming:['Confirmed','success'],pending:['Awaiting confirmation','warning'],ended:['Ended','neutral'],completed:['Completed','success'],cancelled:['Cancelled','danger'],absent:['Absent','warning']};
  /* the Calendar card ([data-mcal], part "mcal") opens the same detail modal for its sessions; its role comes from [data-mcal-role] */
  var bkList=document.querySelector('[data-bk-list]'),bkCal=document.querySelector('[data-mcal][data-mcal-role]');
  var bkRole=bkList?bkList.getAttribute('data-bk-list'):bkCal?bkCal.getAttribute('data-mcal-role'):'',bkTutor=bkRole==='tutor',bkModal=null,bkCur=null;
  if(bkList||bkCal){
    /* shared markup: the detail dialog, plus Cancel / Rate for families (one copy for every My Bookings page) */
    var bkHost=document.querySelector('dialog.bx-modal');
    var bkPut=function(h){if(bkHost)bkHost.insertAdjacentHTML('beforebegin',h);else document.body.insertAdjacentHTML('beforeend',h);};
    bkPut('<dialog class="bx-modal bx-modal--booking" id="booking-detail" aria-labelledby="bk-title"><div class="bx-modal__form" data-bk-body></div></dialog>');
    if(!bkTutor&&!document.getElementById('cancel-session'))bkPut('<dialog class="bx-modal" id="cancel-session" aria-labelledby="cancel-title" aria-describedby="cancel-desc"><form class="bx-modal__form" data-bx-form="cancel" novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="cancel-title">Cancel session?</h2><p class="bx-modal__desc" data-bx-session></p></div>'+BK_CLOSE+'</div><p class="bx-modal__desc" id="cancel-desc">Cancellation is possible if initiated 12 or more hours before the session starts. Within 12 hours of the start time the session can no longer be cancelled.</p><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Keep session</button><button type="submit" class="vbtn vbtn--primary vbtn--md bx-danger">Cancel session</button></div></form></dialog>');
    if(!bkTutor&&!document.getElementById('rate-tutor')){
      var bkStarsIn='';for(var bi=1;bi<=5;bi++)bkStarsIn+='<input class="bx-stars__input" type="radio" name="rating" id="rm-'+bi+'" value="'+bi+'"><label class="bx-stars__star" for="rm-'+bi+'"><span class="visually-hidden">'+bi+' star'+(bi>1?'s':'')+'</span></label>';
      bkPut('<dialog class="bx-modal" id="rate-tutor" aria-labelledby="rate-title" aria-describedby="rate-desc"><form class="bx-modal__form bx-rate" data-bx-rate novalidate><div class="bx-modal__head"><div><h2 class="bx-modal__title" id="rate-title">Rate your tutor</h2><p class="bx-modal__desc" id="rate-desc">Enjoyed your session? Rate your tutor from 1-5 stars and share feedback</p></div>'+BK_CLOSE+'</div><fieldset class="bx-field"><legend class="bx-field__label">Select Rating</legend><div class="bx-stars" data-bx-field="rating" aria-describedby="rm-rating-err">'+bkStarsIn+'</div><div class="error" id="rm-rating-err" data-bx-error="rating" hidden>Please give rating to your tutor</div></fieldset><div class="bx-field"><label class="bx-field__label" for="rm-fb">Additional Feedback</label><textarea class="profile-input" id="rm-fb" rows="4" placeholder="Write your feedback" data-bx-field="feedback" aria-describedby="rm-fb-err"></textarea><div class="error" id="rm-fb-err" data-bx-error="feedback" hidden>Please give your feedback</div></div><div class="bx-modal__foot"><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-close>Cancel</button><button type="submit" class="vbtn vbtn--primary vbtn--md">Submit Feedback</button></div></form></dialog>');
    }
    bkModal=document.getElementById('booking-detail');
  }
  function bkDur(m){m=Math.ceil(m);return m>=60?Math.floor(m/60)+' h'+(m%60?' '+(m%60)+' min':''):m+' min';}
  /* the one status line: [modifier, icon, text]; the same muted meta style everywhere, only Live is brand */
  function bkHint(d){
    var s=d.bkStatus,m=parseFloat(d.bkOpensIn);
    if(s==='live')return ['live','video','Class is live'];
    if(s==='upcoming')return ['','clock',isNaN(m)?'Join opens 30 min before the start':m>0?'Join opens in '+bkDur(m):'Join is open'];
    if(s==='pending')return ['','clock',bkTutor?'Confirm at least 2 hours before the start':'Waiting for the tutor to confirm'];
    if(s==='ended')return ['','ended','Class has ended'];
    if(s==='completed')return ['','star',(bkTutor?'Rated ':'You rated ')+d.bkRating+' of 5'];   /* unrated: see bkRowHint */
    return ['','x',d.bkNote||(s==='absent'?'Marked absent':'Cancelled')];
  }
  /* modal: the same status as a compact status banner at the top of the body, toned by status */
  var BK_TONE={live:'success',upcoming:'brand',pending:'warning',absent:'warning'};
  function bkBannerHtml(d){var h=bkHint(d),tone=BK_TONE[d.bkStatus];
    return '<div class="status-banner status-banner--compact'+(tone?' status-banner--'+tone:'')+'" role="status"><span class="status-banner__icon" aria-hidden="true">'+bkSvg(h[1])+'</span><div class="status-banner__text"><p class="status-banner__title">'+esc(h[2])+'</p></div>'+(d.bkStatus==='live'?'<div class="status-banner__actions">'+bkJoin('Join class')+'</div>':'')+'</div>';}
  function bkHintHtml(d,tag){var h=bkHint(d);return '<'+tag+' class="bx-join'+(h[0]?' bx-join--'+h[0]:'')+'">'+bkSvg(h[1])+'<span>'+esc(h[2])+'</span></'+tag+'>';}
  function bkJoin(t){return '<a class="vbtn vbtn--primary vbtn--sm vbtn--live" href="classroom.html?state=live">'+LIVE_ICON+t+'</a>';}
  var bkSchoolLine=bkRole==='learner'?'Your school manages this schedule':'The school manages this schedule';   /* rows with data-bk-school */
  function bkRowActions(d){
    var s=d.bkStatus;
    if(s==='live')return bkJoin('Join').replace('vbtn--primary','vbtn--on-dark');   /* white button on the mesh card */
    if(d.bkSchool)return '';
    if(s==='upcoming'&&bkTutor)return '';   /* tutor: Chat / attendance live in the detail modal; Cancel / Reschedule are family actions */
    if(s==='upcoming')return '<button type="button" class="vbtn vbtn--ghost vbtn--sm bk-danger" data-bx-open="cancel-session">'+bkSvg('x-circle')+'Cancel</button><a class="vbtn vbtn--secondary vbtn--sm" href="../booking/reschedule.html">'+bkSvg('clock-clockwise')+'Reschedule</a>';
    if(s==='completed'&&!d.bkRating)return '<button type="button" class="vbtn vbtn--secondary vbtn--sm" data-bx-open="rate-tutor">'+bkSvg('star')+'Rate tutor</button>';
    return '';
  }
  function bkPill(r,s){var p=BK_PILL[s],el=r.querySelector('.pill');if(!p||!el)return;el.textContent=p[0];if(s==='live')el.insertAdjacentHTML('afterbegin',LIVE_ICON);el.className=el.className.replace(/\bpill--(neutral|brand|success|warning|danger|outline)\b/g,'').replace(/\s+/g,' ').trim()+' pill--'+p[1];}
  /* the row shows the status as a pill, so its hint only adds what the pill does not say (the modal banner keeps the full line) */
  function bkRowHint(d){var s=d.bkStatus,m=parseFloat(d.bkEndsIn);
    if(s==='live'&&m>0)return '<p class="bx-join bx-join--live">'+bkSvg('clock')+'<span>Ends in '+bkDur(m)+'</span></p>';
    if(s==='live'||s==='ended'||(s==='completed'&&!d.bkRating&&bkTutor)||((s==='absent'||s==='cancelled')&&!d.bkNote))return '';
    if(d.bkSchool&&(s==='upcoming'||s==='completed'))return '<p class="bx-join">'+bkSvg(s==='completed'?'check':'calendar-blank')+'<span>'+(s==='completed'?'Attended':bkSchoolLine)+'</span></p>';
    if(s==='completed'&&!d.bkRating)return '<p class="bx-join">'+bkSvg('star')+'<span>Not rated yet</span></p>';
    return bkHintHtml(d,'p');}
  function bkRenderRow(r){var f=r.querySelector('[data-bk-foot]'),tu=r.querySelector('.appt__tutor');if(!f)return;if(r.dataset.bkSchool&&tu&&!tu.querySelector('.pill'))tu.insertAdjacentHTML('beforeend',UI.schoolPill);r.classList.toggle('appt--next',r.dataset.bkStatus==='live');var a=bkRowActions(r.dataset)||'<button type="button" class="vbtn vbtn--secondary vbtn--sm" data-bk-open aria-haspopup="dialog">'+bkSvg('file-text')+'Details</button>';   /* every card has a footer with a button: equal heights */
    f.innerHTML=bkRowHint(r.dataset)+(a?'<div class="bx-actions">'+a+'</div>':'');}
  /* shared .kv-list row (components.css "Key / value list"): icon = BKP key (16px muted glyph before the label); note = muted tail on
     the same line ("Mon, Nov 23 · 4:00 PM · 60 min"); copy = value gets a .kv-list__copy button (.kv-list__row--copy);
     html = the value is a widget (rating stars): used as is, row centred (.kv-list__row--center). */
  function kvRow(icon,k,v,note,copy,html){return '<div class="kv-list__row'+(copy?' kv-list__row--copy':'')+(html?' kv-list__row--center':'')+'"><dt class="kv-list__label">'+bkSvg(icon).replace('<svg','<svg class="kv-list__icon"')+'<span>'+k+'</span></dt><dd class="kv-list__value">'+(html||'<span>'+esc(v)+(note?'<span class="kv-list__note"> · '+esc(note)+'</span>':'')+'</span>')+
    (copy?'<button type="button" class="kv-list__copy" data-copy="'+esc(v)+'" aria-label="Copy '+esc(copy)+'" title="Copy '+esc(copy)+'">'+bkSvg('copy')+'</button>':'')+'</dd></div>';}
  function bkFile(f){var pdf=/\.pdf$/i.test(f),ext=(f.match(/\.([a-z0-9]+)$/i)||['',''])[1].toUpperCase();
    return '<li><button type="button" class="file-row" data-file-download="'+esc(f)+'"><span class="file-row__tile" aria-hidden="true">'+bkSvg(pdf?'file-pdf':'file-text')+'</span><span class="file-row__text"><span class="file-row__name">'+esc(f)+'</span>'+(ext?'<span class="file-row__meta">'+ext+' file</span>':'')+'</span><span class="file-row__action" aria-hidden="true">'+bkSvg('download-simple')+'</span><span class="visually-hidden">Download</span></button></li>';}
  function bkRenderModal(r){
    var d=r.dataset,s=d.bkStatus,av=r.querySelector('.avatar'),pill=r.querySelector('.pill'),h='';
    var avH=av?av.outerHTML.replace(/\bavatar--(xs|sm|md|lg)\b/,'avatar--xl'):'';
    var sub=bkTutor?d.bkSubject+(d.bkGrade?' · '+d.bkGrade:''):d.bkSubject+' · '+(d.bkFor?'For '+d.bkFor:'For you');
    h+='<div class="bx-modal__head"><div class="session-detail__head">'+avH+'<div class="session-detail__who"><h2 class="session-detail__name" id="bk-title" tabindex="-1"><span>Session with '+esc(d.bkPerson)+'</span></h2><p class="session-detail__sub">'+(pill?pill.outerHTML:'')+(d.bkSchool?UI.schoolPill:'')+'<span>'+esc(sub)+'</span></p></div></div>'+BK_CLOSE+'</div>';
    /* status notes first, as a compact banner; completed + rated: the rating section already says it, so no banner */
    if(s!=='completed'&&d.bkAttend!=='declined')h+=bkBannerHtml(d);   /* completed: the pill and the rating section say it */
    if(bkTutor&&d.bkAttend){
      h+='<section class="attendance'+(d.bkAttend!=='pending'?' attendance--'+d.bkAttend:'')+'" aria-labelledby="bk-attend"><h3 class="attendance__title" id="bk-attend">Will you be attending this session?</h3><p class="attendance__text">Please confirm at least 2 hours before the start time so the family knows you are ready.</p>'+
        '<div class="attendance__actions"><button type="button" class="vbtn vbtn--primary vbtn--md" data-attend="confirm">'+bkSvg('check')+'Confirm attendance</button><button type="button" class="vbtn vbtn--secondary vbtn--md" data-bx-open="unable-modal">'+bkSvg('x-circle')+'Unable to attend</button></div>'+
        '<p class="attendance__done attendance__done--confirmed" tabindex="-1" role="status">'+bkSvg('check')+'You have confirmed your attendance for this session.</p>'+
        '<p class="attendance__done attendance__done--declined" tabindex="-1" role="status">'+bkSvg('x')+'You marked yourself unable to attend. The session is cancelled and the family has been refunded.</p></section>';
    }
    /* chat sits right of the date; when it is the only action of the booking it stays in the footer */
    var rate=s==='completed'&&!d.bkRating&&!bkTutor,side=!d.bkSchool&&(s==='live'||(!bkTutor&&s!=='pending')),
      chat=function(c){return '<a class="vbtn vbtn--secondary '+c+'" href="'+(bkTutor?'messages.html':'messages.html?state=thread')+'">'+bkSvg('chat-circle')+'Chat with '+(bkTutor?'family':'tutor')+'</a>';},f=chat('vbtn--md');
    /* when: the date chip of the row, date and time; person and subject are in the head already */
    var w=String(d.bkDate||'').match(/^(\w+),\s*(\w+)\s+(\d+)/)||['','','',''];
    h+='<div class="bk-when">'+(w[3]?'<div class="date-chip" aria-hidden="true"><span class="date-chip__dow">'+w[1].slice(0,3)+'</span><span class="date-chip__day">'+w[3]+'</span></div>':'')+'<div class="bk-when__text"><p class="bk-when__date">'+esc(d.bkDate)+'</p><p class="bk-when__time">'+esc(d.bkTime+' · '+d.bkLength)+'</p></div>'+(side?chat('vbtn--sm'):'')+'</div>';
    h+='<dl class="kv-list">';
    if(d.bkSchool)h+=kvRow('student','School',d.bkSchool)+kvRow('calendar-blank','Schedule',bkRole==='learner'?'Managed by your school':'Managed by the school')+(s==='completed'?kvRow('check','Attendance','Attended'):'');
    if(bkTutor&&d.bkFor)h+=kvRow('user','Booked for',d.bkFor);
    if(d.bkPrice)h+=kvRow(bkTutor?'wallet':'receipt',bkTutor?'Your earnings':'Price',d.bkPrice,bkTutor?d.bkPriceNote:'');
    if(d.bk)h+=kvRow('hash','Session ID',d.bk,'','session ID');
    h+='</dl>';h=h.replace('<dl class="kv-list"></dl>','');
    var files=(d.bkMaterials||'').split('|').filter(Boolean);
    if(!d.bkSchool)h+='<section class="bx-modal__section" aria-labelledby="bk-mat"><h3 class="section-label" id="bk-mat">Study materials</h3>'+(files.length?'<ul class="file-list">'+files.map(bkFile).join('')+'</ul>':'<p class="bx-modal__empty">'+bkSvg('file')+'<span>'+esc(d.bkMaterialsEmpty||'No study materials shared yet')+'</span></p>')+'</section>';
    if(s==='completed'&&!d.bkSchool){
      var n=+d.bkRating||0,stars='';for(var i=1;i<=5;i++)stars+='<span class="rating-display__star'+(i<=n?' is-on':'')+'">'+bkSvg('star')+'</span>';
      var rl=bkTutor?'Student rating':'Your rating';
      /* one .kv-list row (label left, stars or "Not rated yet" right, like the facts above) + the quote under its 1px line */
      h+=n?'<div class="rating-display"><dl class="kv-list">'+kvRow('star-regular',rl,'','','','<span class="rating-display__row"><span class="rating-display__stars" role="img" aria-label="'+n+' of 5 stars">'+stars+'</span><span class="rating-display__text">'+n+' of 5</span></span>')+'</dl>'+(d.bkReview?'<blockquote class="rating-display__quote">'+bkSvg('quotes')+'<p>'+esc(d.bkReview)+'</p></blockquote>':'')+'</div>'
          :'<div class="rating-display"><dl class="kv-list">'+kvRow('star-regular',rl,'Not rated yet')+'</dl></div>';
    }
    if(d.bkSchool)f='';
    if(side)f=s==='live'?''   /* Join is in the banner */
      :s==='upcoming'?'<button type="button" class="vbtn vbtn--ghost vbtn--md bk-danger" data-bx-open="cancel-session">Cancel booking</button><a class="vbtn vbtn--primary vbtn--md" href="../booking/reschedule.html">Reschedule</a>'
      :rate?'<button type="button" class="vbtn vbtn--primary vbtn--md" data-bx-open="rate-tutor">Rate session</button>'
      :'<a class="vbtn vbtn--primary vbtn--md" href="../booking/create.html">Book again</a>';
    h+='<div class="bx-modal__foot bx-modal__foot--fill"'+(f?'':' hidden')+'>'+f+'</div>';
    var bkF=bkModal.querySelector('[data-bk-body]');bkF.innerHTML=h;bxWrapBody(bkF);var bkB=bkF.querySelector(':scope>.bx-modal__body');if(bkB)bkB.classList.add('bx-modal__body--divided');
  }
  function bkRender(r){bkRenderRow(r);if(bkModal&&bkModal.open&&bkCur===r)bkRenderModal(r);}
  function bkRowOf(o){if(!o||!o.closest)return null;return o.closest('[data-bk-list] [data-bk]')||(o.closest('#booking-detail')?bkCur:null);}
  function bkFocusTitle(){var t=bkModal&&bkModal.querySelector('#bk-title');if(t)t.focus();return t;}
  function bkOpen(r,opener){
    if(!bkModal)return;bkCur=r;bkRenderModal(r);
    if(!bkModal.open)openModal(bkModal,opener||r.querySelector('[data-bk-open]'));
    bkFocusTitle();
  }
  window.bxBooking={open:bkOpen,render:bkRender};
  /* Calendar: a session (month chip .cal-event, phone agenda row .cal-event--row, week / day block .mcal-time__ev) opens #booking-detail
     in place; its href stays as the no-JS / new-tab target. The chip's data-* become one detached My Bookings row (data-bk-*),
     kept per session (date + start + who) so Cancel / Rate change it like a list row:
       status   .cal-event--done / .mcal-time__ev--done → completed, --live → live, else upcoming (today's opens-in from data-now)
       When     data-date ("Thu, Nov 26") · data-start ("4:00 PM") · data-end − data-start ("60 min")
       Tutor / Student = data-who (photo avatar), Subject = data-subject, Booked for = data-for, Price = data-price, Session ID = data-id */
  if(bkCal){
    var bkCalRows={},BK_WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],BK_MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var bkMins=function(t){var p=String(t||'').split(':');return (+p[0]||0)*60+(+p[1]||0);};
    var bkCalRow=function(c){
      var d=c.dataset,k=d.date+'|'+d.start+'|'+d.who;if(bkCalRows[k])return bkCalRows[k];
      var cl=c.classList,s=cl.contains('cal-event--live')||cl.contains('mcal-time__ev--live')?'live':cl.contains('cal-event--done')||cl.contains('mcal-time__ev--done')?'completed':'upcoming';
      var p=(d.date||'').split('-'),dt=new Date(+p[0],+p[1]-1,+p[2]),a=bkMins(d.start),b=d.end?bkMins(d.end):a+60,hh=Math.floor(a/60),mm=a%60;
      var r=document.createElement('li'),x=r.dataset;
      x.bkStatus=s;x.bkDate=BK_WD[dt.getDay()]+', '+BK_MO[dt.getMonth()]+' '+dt.getDate();x.bkTime=(hh%12||12)+':'+(mm<10?'0':'')+mm+' '+(hh>=12?'PM':'AM');
      x.bkLength=Math.max(b-a,15)+' min';x.bkPerson=d.who||'';x.bkSubject=d.subject||'';
      if(d.for)x.bkFor=d.for;if(d.price)x.bkPrice=d.price;if(d.id)x.bk=d.id;if(d.school)x.bkSchool=d.school;
      if(s==='upcoming'&&d.date===bkCal.getAttribute('data-today'))x.bkOpensIn=String(a-30-bkMins(bkCal.getAttribute('data-now')||'16:20'));
      r.innerHTML=UI.avatar(d.who,'avatar--sm')+'<span class="pill pill--sm pill--brand"></span>';
      bkPill(r,s);
      return bkCalRows[k]=r;};
    document.addEventListener('click',function(e){
      var c=e.target.closest('[data-mcal] .cal-event[data-date],[data-mcal] .mcal-time__ev[data-date]');if(!c||e.ctrlKey||e.metaKey||e.shiftKey)return;
      e.preventDefault();bkOpen(bkCalRow(c),c);
    });
  }
  if(bkList){
    [].forEach.call(document.querySelectorAll('[data-bk-list] [data-bk]'),function(r){bkPill(r,r.dataset.bkStatus);bkRenderRow(r);});
    /* the whole row opens the detail; its own links / buttons (Join, Reschedule, Cancel, Rate) keep their job */
    document.addEventListener('click',function(e){
      var r=e.target.closest('[data-bk-list] [data-bk]');if(!r)return;
      var c=e.target.closest('a,button,input,label,select,textarea');if(c&&!c.hasAttribute('data-bk-open'))return;
      e.preventDefault();bkOpen(r,r.querySelector('[data-bk-open]'));
    });
  }

  /* modals */
  /* grey shell + white body card: wrap everything between __head (first child) and __foot (last child) in .bx-modal__body.
     Idempotent; a footer is optional (a view-only modal closes with the X alone), forms without a __head are left as they are. */
  function bxWrapBody(form){
    if(!form||form.querySelector(':scope>.bx-modal__body'))return;
    var h=form.firstElementChild,f=form.lastElementChild;
    if(!h||!f||h===f||!h.classList.contains('bx-modal__head'))return;if(!f.classList.contains('bx-modal__foot'))f=null;
    if(h.nextElementSibling===f)return; /* title and buttons only: no empty body card */
    var b=document.createElement('div');b.className='bx-modal__body';
    while(h.nextSibling&&h.nextSibling!==f)b.appendChild(h.nextSibling);
    form.insertBefore(b,f);
  }
  function openModal(d,opener){
    if(!d||typeof d.showModal!=='function'||d.open)return;
    [].forEach.call(d.querySelectorAll('.bx-modal__form'),bxWrapBody);
    d._bxOpener=opener||document.activeElement;
    [].forEach.call(d.querySelectorAll('[data-bx-error]'),function(x){x.hidden=true;});
    [].forEach.call(d.querySelectorAll('[aria-invalid]'),function(x){x.setAttribute('aria-invalid','false');});
    document.documentElement.classList.add('has-bx-modal');
    d.showModal();
    if(d._bxPlace)d._bxPlace();
    var f=d.querySelector('[autofocus],input:not([type=hidden]):not(.bx-stars__input):not([type=file]),textarea,.bx-stars__input');if(f)f.focus({preventScroll:true});d.scrollTop=0; /* a tall modal opens at its title */
  }
  function closeModal(d){if(d&&d.open)d.close();}
  [].forEach.call(document.querySelectorAll('.bx-modal__form'),bxWrapBody);
  /* study material rows: the whole row downloads (prototype: a toast) */
  document.addEventListener('click',function(e){var b=e.target.closest('[data-file-download]');if(b)toast('Downloading '+b.getAttribute('data-file-download'));});
  [].forEach.call(document.querySelectorAll('dialog.bx-modal'),function(d){
    d.addEventListener('close',function(){
      if(!document.querySelector('dialog.bx-modal[open]'))document.documentElement.classList.remove('has-bx-modal');
      var o=d._bxOpener;d._bxOpener=null;if(o&&document.contains(o)&&typeof o.focus==='function')o.focus();
    });
    d.addEventListener('click',function(e){if(e.target===d)closeModal(d);});
  });
  document.addEventListener('click',function(e){
    var o=e.target.closest('[data-bx-open]');
    if(o){e.preventDefault();var d=document.getElementById(o.getAttribute('data-bx-open'));if(d){if(d._bxPrep)d._bxPrep(o);openModal(d,o);}return;}
    var c=e.target.closest('[data-bx-close]');
    if(c){e.preventDefault();closeModal(c.closest('dialog'));}
  });

  /* star rating + feedback */
  [].forEach.call(document.querySelectorAll('[data-bx-rate]'),function(form){
    var inputs=[].slice.call(form.querySelectorAll('.bx-stars__input'));
    var paint=function(){var v=0;inputs.forEach(function(i){if(i.checked)v=+i.value;});inputs.forEach(function(i){var l=form.querySelector('label[for="'+i.id+'"]');if(l)l.classList.toggle('is-on',+i.value<=v);});};
    inputs.forEach(function(i){var l=form.querySelector('label[for="'+i.id+'"]');if(l&&!l.querySelector('svg'))l.insertAdjacentHTML('beforeend',STAR);i.addEventListener('change',function(){paint();err(form,'rating',false);});});
    var ta=form.querySelector('textarea');if(ta)ta.addEventListener('input',function(){if(ta.value.trim())err(form,'feedback',false);});
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var rated=inputs.some(function(i){return i.checked;}),fb=ta&&ta.value.trim();
      err(form,'rating',!rated);err(form,'feedback',rated&&!fb);
      if(!rated){if(inputs[0])inputs[0].focus();return;}
      if(!fb){ta.focus();return;}
      var d=form.closest('dialog');
      var bkR=d&&bkRowOf(d._bxOpener);
      if(bkR){var val=0;inputs.forEach(function(i){if(i.checked)val=+i.value;});bkR.setAttribute('data-bk-rating',val);bkR.setAttribute('data-bk-review',fb);bkRender(bkR);
        d._bxOpener=bkModal.open&&bkCur===bkR?bkModal.querySelector('#bk-title'):bkR.querySelector('[data-bk-open]');closeModal(d);}
      else if(d){var o=d._bxOpener;if(o&&o.closest('.appt')){var tag=document.createElement('span');tag.className='pill pill--sm pill--success';tag.tabIndex=-1;tag.textContent='Rated';o.replaceWith(tag);d._bxOpener=tag;}closeModal(d);}
      else{var done=form.parentNode.querySelector('.bx-done');if(done){form.hidden=true;done.hidden=false;var h=done.querySelector('[tabindex="-1"]');if(h)h.focus();}}
      form.reset();paint();if(d)toast('Thanks for your feedback');   /* the page form has its own done state */
    });
  });

  /* add child */
  [].forEach.call(document.querySelectorAll('[data-bx-form="add-child"]'),function(form){
    var name=form.querySelector('[data-bx-field="name"]'),file=form.querySelector('input[type=file]'),pick=form.querySelector('.bx-upload'),img=form.querySelector('.bx-upload img');
    if(pick&&file)pick.addEventListener('click',function(){file.click();});
    if(file&&img)file.addEventListener('change',function(){if(file.files&&file.files[0]){img.src=URL.createObjectURL(file.files[0]);img.hidden=false;var ph=pick.querySelector('svg');if(ph)ph.hidden=true;}});
    if(name)name.addEventListener('input',function(){if(name.value.trim())err(form,'name',false);});
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var v=name?name.value.trim():'';err(form,'name',!v);if(!v){name.focus();return;}
      var src=img&&!img.hidden?img.src:'';
      [].forEach.call(document.querySelectorAll('[data-bx-children]'),function(list){
        var n=list.querySelectorAll('.bx-child').length+1,id=(list.id||'bx-child')+'-'+n+'-'+Date.now();
        var lab=document.createElement('label');lab.className='bx-choice__item bx-child';lab.setAttribute('for',id);
        lab.innerHTML='<input class="bx-radio" type="radio" name="'+esc(list.getAttribute('data-bx-children')||'child')+'" id="'+id+'" value="'+esc(v)+'">'+
          ''+UI.avatar(v,'avatar--lg',src)+'<span class="bx-child__name"></span>';
        
        lab.querySelector('.bx-child__name').textContent=v;list.appendChild(lab);list.hidden=false;
        var empty=list.parentNode.querySelector('[data-bx-empty]');if(empty)empty.hidden=true;
        lab.querySelector('input').checked=true;lab.querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));
      });
      form.reset();if(img){img.hidden=true;img.removeAttribute('src');var ph=pick&&pick.querySelector('svg');if(ph)ph.hidden=false;}
      closeModal(form.closest('dialog'));toast('Child added successfully');
    });
  });

  /* cancel session */
  [].forEach.call(document.querySelectorAll('[data-bx-form="cancel"]'),function(form){
    var d=form.closest('dialog');
    if(d)d._bxPrep=function(o){var r=bkRowOf(o),out=form.querySelector('[data-bx-session]');if(r){if(out)out.textContent=r.dataset.bkSubject+' · '+r.dataset.bkDate+' · '+r.dataset.bkTime;return;}var c=o.closest('.appt'),s=c&&c.querySelector('.appt__subject'),t=c&&c.querySelector('.appt__time'),out=form.querySelector('[data-bx-session]');if(out&&s)out.textContent=s.textContent.trim()+(t?' · '+t.textContent.trim():'');};
    form.addEventListener('submit',function(e){
      e.preventDefault();var o=d&&d._bxOpener,r=bkRowOf(o),card=!r&&o&&o.closest('.appt');
      if(r){r.setAttribute('data-bk-status','cancelled');r.setAttribute('data-bk-note','Cancelled by you'+(r.dataset.bkPrice?' · refund of '+r.dataset.bkPrice+' on its way':''));bkPill(r,'cancelled');bkRender(r);
        d._bxOpener=bkModal.open&&bkCur===r?bkModal.querySelector('#bk-title'):r.querySelector('[data-bk-open]');}
      if(card){var p=card.querySelector('.appt__head .pill');if(p){p.textContent='Cancelled';p.className='pill pill--sm pill--neutral';}var a=card.querySelector('.appt__footer');if(a)a.hidden=true;card.tabIndex=-1;d._bxOpener=card;}
      closeModal(d);toast('Session cancelled successfully');
    });
  });

  /* My Bookings tabs */
  var tabs=[].slice.call(document.querySelectorAll('[data-bx-filter]'));
  /* the number after each tab label = the rows of that status shown now (no number while loading or on error) */
  var bkBox=document.querySelector('[data-bk-list]');
  var bkCount=function(){tabs.forEach(function(b){var p=bkBox.querySelector('[data-bx-panel="'+b.getAttribute('data-bx-filter')+'"]');if(!p)return;
    var n=b.querySelector('.auth-tab__count');if(!n){n=document.createElement('span');n.className='auth-tab__count';b.appendChild(n);}
    var v=String([].filter.call(p.querySelectorAll('[data-bk]'),function(r){return !r.hidden&&!r.parentNode.hidden;}).length),off=!!p.querySelector(':scope>[data-state-gen]');
    if(n.textContent!==v)n.textContent=v;if(n.hidden!==off)n.hidden=off;});};
  if(bkBox){bkCount();new MutationObserver(bkCount).observe(bkBox,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});}
  tabs.forEach(function(b){b.addEventListener('click',function(){
    var k=b.getAttribute('data-bx-filter');
    tabs.forEach(function(x){var on=x===b;x.classList.toggle('auth-tab--active',on);x.setAttribute('aria-pressed',on?'true':'false');});
    [].forEach.call(document.querySelectorAll('[data-bx-panel]'),function(p){p.hidden=p.getAttribute('data-bx-panel')!==k;});
  });});

  /* reschedule */
  [].forEach.call(document.querySelectorAll('[data-bx-resched]'),function(root){
    var cur=root.getAttribute('data-bx-current')||'',grid=root.querySelector('.slot-grid'),none=root.querySelector('[data-slots-empty]'),day=root.querySelector('[data-bx-day]'),count=root.querySelector('[data-bx-count]');
    var val=root.querySelector('[data-bx-new]'),hint=root.querySelector('[data-bf-hint]'),btn=root.querySelector('[data-bx-submit]'),pickedDay='';
    var setSummary=function(t){if(!val)return;val.textContent=t||'No slot selected yet';val.classList.toggle('is-empty',!t);if(btn)btn.disabled=!t;if(hint)hint.textContent=t?'':'Pick a new time';};
    /* the date picker (.mcal--picker, "Calendar: date picker") fires mcal-pick with the day's label and slots */
    var render=function(d){
      pickedDay=d.label||'';if(day)day.textContent=pickedDay;
      var slots=d.slots||[];
      if(count)count.textContent=slots.length?slots.length+' slot'+(slots.length>1?'s':'')+' available':'';
      grid.innerHTML=slots.map(function(s){var isCur=cur===pickedDay+'|'+s;
        return UI.slotCard(esc(s),isCur?'current':'');}).join('');
      grid.hidden=!slots.length;if(none){none.hidden=!!slots.length;UI.emptyText(none,'No slots on this date','Try another highlighted date.');}
      setSummary('');
    };
    root.addEventListener('mcal-pick',function(e){render(e.detail);});
    grid.addEventListener('click',function(e){
      var s=e.target.closest('.slot-card[data-slot]');if(!s||s.disabled)return;
      [].forEach.call(grid.querySelectorAll('.slot-card.is-selected'),function(x){x.classList.remove('is-selected');x.setAttribute('aria-pressed','false');});
      s.classList.add('is-selected');s.setAttribute('aria-pressed','true');
      setSummary(pickedDay.replace(/^(\w{3})\w*, (\w{3})\w* (\d+),.*$/,'$1, $2 $3')+' · '+s.getAttribute('data-slot'));
    });
    if(btn)btn.addEventListener('click',function(){
      var lab=btn.querySelector('span'),orig=lab?lab.textContent:'';btn.disabled=true;if(lab)lab.textContent='Rescheduling…';
      setTimeout(function(){if(lab)lab.textContent=orig;toast('Your Booking has been rescheduled successfully');
        var s=grid.querySelector('.slot-card.is-selected');if(s){cur=pickedDay+'|'+s.getAttribute('data-slot');s.classList.remove('is-selected','pointer');s.classList.add('is-current');s.disabled=true;s.querySelector('.slot-status-label').textContent='Already selected';}
        setSummary('');},700);
    });
    setSummary('');
  });
  /* booking detail: tutor attendance (Confirm / Unable to attend via the shared #unable-modal) */
  if(bkTutor){
    document.addEventListener('click',function(e){
      var a=e.target.closest('#booking-detail [data-attend="confirm"]');if(!a||!bkCur)return;
      bkCur.setAttribute('data-bk-attend','confirmed');bkCur.setAttribute('data-bk-status','upcoming');bkPill(bkCur,'upcoming');bkRender(bkCur);
      var m=bkModal.querySelector('.attendance__done--confirmed');if(m)m.focus();
    });
    var unable=document.getElementById('unable-modal');
    if(unable)unable.addEventListener('click',function(e){
      if(!e.target.closest('[data-attend-decline]')||!bkCur)return;var r=bkCur;
      r.setAttribute('data-bk-attend','declined');r.setAttribute('data-bk-status','cancelled');r.setAttribute('data-status','cancelled');
      r.setAttribute('data-bk-note','You were unable to attend · the family has been refunded');bkPill(r,'cancelled');bkRender(r);
      unable._bxOpener=bkModal.open?bkModal.querySelector('.attendance__done--declined'):null;closeModal(unable);
      /* the row now belongs on the Cancelled tab: move it there and refresh both panels' empty states */
      var to=r.closest('[data-bk-list]');to=to&&to.querySelector('[data-bx-panel="cancelled"] .bk-list');
      if(to&&!to.contains(r)){var from=r.parentNode;to.insertBefore(r,to.firstChild);
        [from,to].forEach(function(u){var e=u.parentNode.querySelector(':scope>.empty-state');if(e)e.hidden=u.children.length>0;});}
    });
  }
  /* booking detail: ?state=<name> opens the row marked data-bk-state="<name>" on its tab (attend-declined also runs the decline) */
  var bkS=window.ssState;
  if(bkList&&bkS)[].forEach.call(document.querySelectorAll('[data-bk-state]'),function(r){
    r.getAttribute('data-bk-state').split(/\s+/).forEach(function(n){if(n)bkS.on(n,function(){
      var p=r.closest('[data-bx-panel]'),tab=p?document.querySelector('[data-bx-filter="'+p.getAttribute('data-bx-panel')+'"]'):document.querySelector('[data-filter="'+r.getAttribute('data-status')+'"]');
      if(tab)tab.click();bkOpen(r);
      if(n==='attend-declined'){var b=bkModal.querySelector('[data-bx-open="unable-modal"]');if(b){b.click();var y=document.querySelector('#unable-modal [data-attend-decline]');if(y)y.click();}}
    });});
  });
})();

/* === Settings: account settings pages + notifications (components.css "Settings") ===
   Modals reuse <dialog class="bx-modal"> + [data-bx-open]/[data-bx-close] and toasts reuse window.bxToast (Booking extras).
   .set-menu                  scrolls the current tab into view (phone/tablet tab scroller).
   [data-set-pick="id"]       button that opens file input #id; input[data-set-preview="id"] previews into <img id> (placeholder svg hidden).
   [data-set-children]        "List of children": rows .child-row (data-first/-last/-grade); [data-set-child-edit] / [data-set-child-del]
                              open #child-modal / #child-del-modal; Add Child opens #child-modal empty. Empty state [data-set-children-empty].
   form[data-set-form]        child · child-del · email (Send OTP → OTP step → Verify) · password (rules) · save (toast data-set-toast)
                              · support (adds a ticket row to [data-set-tickets]).
   [data-notif]               notifications: per-item menu (Mark as Read/unread, Delete), Mark all read, Delete all, count, empty state.
   [data-copy="id"]           copies the value of #id → "Link copied".
   input[data-set-attach]     shows the chosen file names in [data-set-attach-out]. Static prototype, no requests. */
(function(){
  var toast=UI.toast;
  var $$=UI.qa;
  function err(form,key,on){return UI.err('set',form,key,on);}
  function clearErr(form){$$('[data-set-error]',form).forEach(function(e){e.hidden=true;});$$('[aria-invalid]',form).forEach(function(f){f.setAttribute('aria-invalid','false');});}
  function closeDlg(d,focusTo){if(!d)return;if(focusTo)d._bxOpener=focusTo;if(d.open)d.close();}

  /* tab scroller: current tab in view */
  $$('.set-menu').forEach(function(m){var c=m.querySelector('[aria-current=page]');if(c&&m.scrollWidth>m.clientWidth)m.scrollLeft=Math.max(0,c.offsetLeft-m.offsetLeft-16);});

  /* photo pickers */
  document.addEventListener('click',function(e){var b=e.target.closest('[data-set-pick]');if(!b)return;var i=document.getElementById(b.getAttribute('data-set-pick'));if(i)i.click();});
  function preview(img,src){UI.photo(img,src,true);}
  $$('input[data-set-preview]').forEach(function(i){i.addEventListener('change',function(){
    if(!i.files||!i.files[0])return;preview(document.getElementById(i.getAttribute('data-set-preview')),URL.createObjectURL(i.files[0]));
    if(i.hasAttribute('data-set-photo-toast'))toast(i.getAttribute('data-set-photo-toast'));
  });});

  /* children */
  var list=document.querySelector('[data-set-children]'),empty=document.querySelector('[data-set-children-empty]'),addBtn=document.querySelector('[data-set-child-add]');
  var EDIT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  var DEL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
  function syncEmpty(){if(!list)return;var n=list.children.length;list.hidden=!n;if(empty)empty.hidden=!!n;}
  function paintRow(li,d){
    var name=d.first+' '+d.last;li.setAttribute('data-first',d.first);li.setAttribute('data-last',d.last);li.setAttribute('data-grade',d.grade);
    li.innerHTML=UI.avatar(name,'avatar--md',d.src)+'<span class="child-row__text"><span class="child-row__name"></span><span class="child-row__grade"></span></span>'+
      '<span class="child-row__actions"><button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm" data-bx-open="child-modal" data-set-child-edit>'+EDIT+'</button>'+
      '<button type="button" class="vbtn vbtn--ghost vbtn--icon vbtn--sm set-del" data-bx-open="child-del-modal" data-set-child-del>'+DEL+'</button></span>';
    li.querySelector('.child-row__name').textContent=name;li.querySelector('.child-row__grade').textContent=d.grade;
    li.querySelector('[data-set-child-edit]').setAttribute('aria-label','Edit '+name);li.querySelector('[data-set-child-del]').setAttribute('aria-label','Delete '+name);
  }
  if(list)syncEmpty();
  var cm=document.getElementById('child-modal');
  if(cm){
    var cf=cm.querySelector('form'),editing=null,img=cm.querySelector('[data-set-child-img]'),file=cm.querySelector('input[type=file]');
    var f=function(k){return cf.querySelector('[data-set-field="'+k+'"]');};
    cm._bxPrep=function(o){
      editing=o&&o.hasAttribute('data-set-child-edit')?o.closest('.child-row'):null;cf.reset();clearErr(cf);
      var t=cm.querySelector('.bx-modal__title'),u=cm.querySelector('.bx-upload__label');
      if(t)t.textContent=editing?'Edit Child':'Add Child';if(u)u.textContent=editing?"Edit child's image":"Upload child's image";
      var src='';if(editing){f('first').value=editing.getAttribute('data-first');f('last').value=editing.getAttribute('data-last');f('grade').value=editing.getAttribute('data-grade');var ri=editing.querySelector('.avatar img');if(ri)src=ri.src;}
      preview(img,src);
    };
    $$('[data-set-field]',cf).forEach(function(x){x.addEventListener('input',function(){if(x.value.trim())err(cf,x.getAttribute('data-set-field'),false);});x.addEventListener('change',function(){if(x.value.trim())err(cf,x.getAttribute('data-set-field'),false);});});
    cf.addEventListener('submit',function(e){
      e.preventDefault();
      var d={first:f('first').value.trim(),last:f('last').value.trim(),grade:f('grade').value,src:img&&!img.hidden?img.src:''};
      var bad=['first','last','grade'].filter(function(k){return err(cf,k,!d[k]);});
      if(bad.length){f(bad[0]).focus();return;}
      var li=editing;if(!li){li=document.createElement('li');li.className='child-row';list.appendChild(li);}
      paintRow(li,d);syncEmpty();
      var wasEdit=!!editing;closeDlg(cm,wasEdit?li.querySelector('[data-set-child-edit]'):addBtn);
      toast(wasEdit?'Child updated successfully':'Child added successfully');
    });
  }
  var dm=document.getElementById('child-del-modal');
  if(dm){
    var target=null,df=dm.querySelector('form');
    dm._bxPrep=function(o){target=o.closest('.child-row');var n=dm.querySelector('[data-set-child-name]');if(n&&target)n.textContent=target.querySelector('.child-row__name').textContent;};
    df.addEventListener('submit',function(e){e.preventDefault();if(target)target.remove();target=null;syncEmpty();closeDlg(dm,addBtn);toast('Child deleted successfully');});
  }

  /* email, password, profile save, preference switches, support, copy link: see "States: settings" at the end of this file */

  /* attachments */
  $$('input[data-set-attach]').forEach(function(i){i.addEventListener('change',function(){
    var o=document.getElementById(i.getAttribute('data-set-attach'));if(!o)return;
    var names=[].map.call(i.files||[],function(x){return x.name;});o.textContent=names.length?names.join(', '):'No file chosen';
  });});

  /* notifications */
  $$('[data-notif]').forEach(function(root){
    var list=root.querySelector('.notif-list'),empty=root.querySelector('[data-notif-empty]'),count=root.querySelector('[data-notif-count]'),openMenu=null;
    var items=function(){return $$('.notif-item',list);};
    var sync=function(){
      var all=items(),unread=all.filter(function(i){return i.classList.contains('notif-item--unread');}).length;
      var total=all.length+(+list.getAttribute('data-notif-more')||0);   /* rows not rendered still count */
      UI.notifCount(count,total);
      list.hidden=!total;if(empty)empty.hidden=!!total;
      $$('.notif-day',list).forEach(function(d){var n=d.nextElementSibling;if(!n||!n.classList.contains('notif-item'))d.remove();});
      $$('[data-notif-all]',root).forEach(function(b){b.disabled=!total||(b.getAttribute('data-notif-all')==='read'&&!unread);});
      $$('.sb-bell').forEach(function(b){b.setAttribute('aria-label',unread?'Notifications, '+unread+' unread':'Notifications');});
      $$('.sb-bell__dot').forEach(function(d){d.hidden=!unread;});
      all.forEach(function(i){var u=i.classList.contains('notif-item--unread'),m=i.querySelector('[data-notif-act="toggle"]'),dot=i.querySelector('.notif-item__dot');
        if(m)m.textContent=u?'Mark as Read':'Mark as unread';if(dot)dot.setAttribute('aria-label',u?'Unread':'Read');});
    };
    var close=function(focus){if(!openMenu)return;var m=openMenu;openMenu=null;m.menu.hidden=true;m.btn.setAttribute('aria-expanded','false');if(focus)m.btn.focus();};
    root.addEventListener('click',function(e){
      var t=e.target.closest('[data-notif-menu]');
      if(t){var menu=document.getElementById(t.getAttribute('aria-controls')),was=openMenu&&openMenu.menu===menu;close(false);
        if(!was&&menu){menu.hidden=false;t.setAttribute('aria-expanded','true');openMenu={menu:menu,btn:t};var first=menu.querySelector('[role=menuitem]');if(first)first.focus();menu.scrollIntoView({block:'nearest'});}return;}
      var a=e.target.closest('[data-notif-act]');
      if(a){var it=a.closest('.notif-item'),act=a.getAttribute('data-notif-act');close(false);
        if(act==='toggle')it.classList.toggle('notif-item--unread');
        if(act==='delete'){var rows=items(),at=rows.indexOf(it),nx=rows[at+1]||rows[at-1];it.remove();var fb=nx&&nx.querySelector('[data-notif-menu]');if(fb)fb.focus();toast('Notification deleted');}
        else{var bb=it.querySelector('[data-notif-menu]');if(bb)bb.focus();}
        sync();return;}
      var all=e.target.closest('[data-notif-all]');
      if(all){if(all.getAttribute('data-notif-all')==='read'){items().forEach(function(i){i.classList.remove('notif-item--unread');});toast('All notifications marked as read');}
        else{list.innerHTML='';list.removeAttribute('data-notif-more');toast('All notifications deleted');}sync();
        if(all.disabled){var x=root.querySelector('[data-bx-close]');if(x)x.focus();}}
    });
    root.addEventListener('keydown',function(e){
      if(!openMenu)return;var its=$$('[role=menuitem]',openMenu.menu),i=its.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();close(true);}
      else if(e.key==='ArrowDown'){e.preventDefault();its[(i+1)%its.length].focus();}
      else if(e.key==='ArrowUp'){e.preventDefault();its[(i-1+its.length)%its.length].focus();}
      else if(e.key==='Tab')close(false);
    });
    document.addEventListener('click',function(e){if(openMenu&&!e.target.closest('.act-menu-wrap'))close(false);});
    root._notifSync=sync;sync();
  });
  if(document.getElementById('notif-drawer')&&(document.querySelector('main[data-notif-open]')||window.ssState.is('notifications'))){
    var bell=$$('[data-bx-open="notif-drawer"]').filter(function(b){return b.getClientRects().length;})[0]||document.querySelector('[data-bx-open="notif-drawer"]');
    if(bell)bell.click();
  }
})();

/* === Tutor: verification status, rewards variant, bookings ===
   Modals are the shared .bx-modal (Booking extras): [data-bx-open="<id>"] opens, Esc / backdrop / [data-bx-close] close, focus returns.
   Verification: [data-verify-state] (banner + modal) carries Not started / Under Review / Verified / Failed / Expired; ?verify=<state> previews one,
     [data-verify-start] simulates a submitted check (→ Under Review).
   Rewards: ?rewards=active shows the Tutor Rewards panel without the paused notice. Stat chip "level" for the Level stat.
   Bookings: the shared My Bookings list (Booking extras: [data-bk-list="tutor"], [data-bx-filter] tabs, booking detail modal with
     attendance); [data-copy] copies. */
(function(){
  var root=document.documentElement,q=new URLSearchParams(location.search);
  function tone(el,text,t){if(!el)return;el.textContent=text;el.className=el.className.replace(/\bpill--(neutral|brand|success|warning|danger|outline)\b/g,'').replace(/\s+/g,' ').trim()+' pill--'+t;}
  /* verification */
  var VERIFY={
    'not-started':{pill:'Not started',tone:'neutral',banner:'',title:'Verification required',body:'Identity verification is required for all tutors before accessing the platform.',cta:'Start Verification',action:'Start Verification'},
    'review':{pill:'Under Review',tone:'warning',banner:'warning',title:'Verification under review',body:'Your verification is being reviewed. This usually takes 1-2 business days.',cta:'',action:'View details'},
    'verified':{pill:'Verified',tone:'success',banner:'success',title:'You’re Verified!',body:'Your identity is confirmed. Families now see you as a verified tutor.',cta:'',action:''},
    'failed':{pill:'Failed',tone:'danger',banner:'danger',title:'Verification failed',body:'We could not verify your identity. Resume verification and make sure your ID photo is clear and matches your details.',cta:'Resume Verification',action:'Resume Verification'},
    'expired':{pill:'Expired',tone:'danger',banner:'danger',title:'Verification expired',body:'Your verification session expired before it was finished. Resume verification to continue.',cta:'Resume Verification',action:'Resume Verification'}
  };
  function setVerify(st){var v=VERIFY[st];if(!v)return;
    document.querySelectorAll('[data-verify-state]').forEach(function(box){box.setAttribute('data-verify-state',st);
      if(box.classList.contains('status-banner')){box.classList.remove('status-banner--brand','status-banner--warning','status-banner--success','status-banner--danger');if(v.banner)box.classList.add('status-banner--'+v.banner);}
      box.querySelectorAll('[data-verify-pill]').forEach(function(p){tone(p,v.pill,v.tone);});
      box.querySelectorAll('[data-verify-title]').forEach(function(t){t.textContent=v.title;});
      box.querySelectorAll('[data-verify-body]').forEach(function(t){t.textContent=v.body;});
      box.querySelectorAll('[data-verify-cta]').forEach(function(b){b.hidden=!v.cta;if(v.cta)b.textContent=v.cta;});
      box.querySelectorAll('[data-verify-action]').forEach(function(b){b.hidden=!v.action;if(v.action)b.textContent=v.action;});
    });}
  window.bxSetVerify=setVerify;
  if(document.querySelector('[data-verify-state]')){var vs=q.get('verify');if(VERIFY[vs])setVerify(vs);}
  document.addEventListener('click',function(e){var b=e.target.closest('[data-verify-start]');if(!b)return;setVerify('review');var d=b.closest('dialog'),c=d&&d.querySelector('.bx-modal__close');if(c)c.focus();});
  /* rewards */
  if(q.get('rewards')==='active')document.querySelectorAll('.scholar-rewards-panel--paused').forEach(function(p){p.classList.remove('scholar-rewards-panel--paused');});
  if(typeof STAT_ICONS==='object'&&typeof BLOCK_ICONS==='object'&&typeof statIcons==='function'&&!STAT_ICONS.level){STAT_ICONS.level=BLOCK_ICONS.rewards;statIcons();}
  /* copy session id */
  document.addEventListener('click',function(e){var b=e.target.closest('[data-copy]');if(!b)return;var v=b.getAttribute('data-copy'),lb=b.getAttribute('aria-label')||'Copy';
    function done(){b.setAttribute('aria-label','Copied');b.title='Copied';setTimeout(function(){b.setAttribute('aria-label',lb);b.title=lb;},1500);}
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done,done);else done();});
})();

/* === Tutor availability/earnings: demo state switch, weekly hours, copy-times popover, exceptions, summary ===
   [data-demo-for="g"] .auth-tab[data-demo-set="v"]  picks state v of group g: [data-demo-group="g"][data-demo-show="v w"] are shown
                                                        only for listed states; [data-demo-disable="g:v"] is disabled in state v.
   .weekly-hours[data-ta-week]  .weekly-hours__day rows: the .switch__input toggles __body / __off; [data-ta-add] adds a range, [data-ta-remove] removes one
                           (the last one switches the day off); end must be after start and ranges of a day must not overlap (inline error).
   [data-ta-copy]          opens one shared .pop-panel (role=dialog) under the button: "Copy times to…" weekday checkboxes + Apply.
                           Esc / outside click / Cancel close it; focus returns to the button.
   [data-ta-exc]           exceptions: date field + [data-ta-exc-add], chips with remove buttons, [data-ta-exc-clear] (Clear All).
   [data-ta-sum="slots|days|potential"]  live summary from duration, buffer, price and the weekly ranges.
   [data-ta-save]          checks the ranges, then a toast (bxToast). */
(function(){
  var X='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M205.66 194.34a8 8 0 0 1-11.32 11.32L128 139.31l-66.34 66.35a8 8 0 0 1-11.32-11.32L116.69 128L50.34 61.66a8 8 0 0 1 11.32-11.32L128 116.69l66.34-66.35a8 8 0 0 1 11.32 11.32L139.31 128Z"/></svg>';
  var each=UI.each;
  var toast=UI.toast;

  /* demo state switch */
  each(document.querySelectorAll('[data-demo-for]'),function(seg){
    var g=seg.getAttribute('data-demo-for'),btns=seg.querySelectorAll('[data-demo-set]');
    var set=function(v){
      each(btns,function(b){var on=b.getAttribute('data-demo-set')===v;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('auth-tab--active',on);});
      each(document.querySelectorAll('[data-demo-group="'+g+'"]'),function(el){el.hidden=(' '+el.getAttribute('data-demo-show')+' ').indexOf(' '+v+' ')<0;});
      each(document.querySelectorAll('[data-demo-disable]'),function(el){var ps=el.getAttribute('data-demo-disable').split(/\s+/).map(function(x){return x.split(':');}).filter(function(p){return p[0]===g;});if(ps.length)el.disabled=ps.some(function(p){return p[1]===v;});});
    };
    each(btns,function(b){b.addEventListener('click',function(){set(b.getAttribute('data-demo-set'));});});
    var cur=seg.querySelector('[aria-pressed=true]')||btns[0];if(cur)set(cur.getAttribute('data-demo-set'));
  });

  if(typeof STAT_ICONS!=='undefined'&&typeof BLOCK_ICONS!=='undefined'&&typeof statIcons==='function'){STAT_ICONS.days=BLOCK_ICONS.calendar;statIcons();}

  var week=document.querySelector('[data-ta-week]');
  var mins=function(v){var p=(v||'').split(':');return p.length<2?NaN:(+p[0])*60+(+p[1]);};
  var num=function(sel,def){var el=document.querySelector(sel);var n=el?parseFloat(el.value):NaN;return isNaN(n)?def:n;};
  var dayName=function(day){var l=day.querySelector('.switch__label');return l?l.textContent.trim():'';};
  var rangeHtml=function(day,a,b){
    var n=dayName(day);
    return '<div class="time-range"><label class="visually-hidden">'+n+' start time</label><input class="profile-input" type="time" step="900" value="'+a+'" data-ta-start>'+
      '<span class="time-range__sep" aria-hidden="true">–</span><label class="visually-hidden">'+n+' end time</label><input class="profile-input" type="time" step="900" value="'+b+'" data-ta-end>'+
      '<button class="vbtn vbtn--ghost vbtn--sm vbtn--icon" type="button" data-ta-remove aria-label="Remove this time slot">'+X+'</button>'+
      '<p class="time-range__error" role="alert" hidden>End time must be after start time.</p></div>';
  };
  var labelRange=function(r){var s=r.querySelector('[data-ta-start]'),e=r.querySelector('[data-ta-end]'),ls=r.querySelectorAll('label.visually-hidden');
    var id='ta-t-'+Math.random().toString(36).slice(2,8);if(ls[0]&&s){s.id=id+'s';ls[0].htmlFor=s.id;}if(ls[1]&&e){e.id=id+'e';ls[1].htmlFor=e.id;}};
  var check=function(r){
    var s=r.querySelector('[data-ta-start]'),e=r.querySelector('[data-ta-end]'),err=r.querySelector('.time-range__error');
    var bad=s&&e&&s.value&&e.value&&mins(e.value)<=mins(s.value),ov=false;
    if(!bad&&s&&e&&r.parentNode){var a=mins(s.value),b=mins(e.value);each(r.parentNode.querySelectorAll('.time-range'),function(o){if(o===r)return;
      var oa=mins(o.querySelector('[data-ta-start]').value),ob=mins(o.querySelector('[data-ta-end]').value);if(ob>oa&&a<ob&&oa<b)ov=true;});}
    if(e)e.setAttribute('aria-invalid',bad||ov?'true':'false');if(s)s.setAttribute('aria-invalid',ov?'true':'false');
    if(err){err.hidden=!(bad||ov);err.textContent=ov?'Time ranges overlap. Adjust one of them.':'End time must be after start time.';}return !(bad||ov);
  };
  var sync=function(day){
    var on=day.querySelector('.switch__input').checked,body=day.querySelector('.weekly-hours__body'),off=day.querySelector('.weekly-hours__off'),copy=day.querySelector('[data-ta-copy]');
    if(body)body.hidden=!on;if(off)off.hidden=on;if(copy)copy.disabled=!on;
  };
  var summary=function(){
    if(!week)return;
    var dur=num('input[name="ta-duration"]:checked',60),buf=num('[data-ta-buffer]',0),price=num('[data-ta-price]',0),slots=0,days=0;
    each(week.querySelectorAll('.weekly-hours__day'),function(day){
      if(!day.querySelector('.switch__input').checked)return;var n=0;
      each(day.querySelectorAll('.time-range'),function(r){var a=mins(r.querySelector('[data-ta-start]').value),b=mins(r.querySelector('[data-ta-end]').value);if(b>a)n+=Math.floor((b-a+buf)/(dur+buf));});
      slots+=n;if(n)days++;
    });
    var put=function(k,v){each(document.querySelectorAll('[data-ta-sum="'+k+'"]'),function(el){el.textContent=v;});};
    put('slots',slots);put('days',days);put('potential','$'+(slots*price).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));
  };
  if(week){
    each(week.querySelectorAll('.time-range'),labelRange);
    each(week.querySelectorAll('.weekly-hours__day'),sync);
    week.addEventListener('change',function(e){
      var day=e.target.closest('.weekly-hours__day');if(!day)return;
      if(e.target.classList.contains('switch__input')){
        if(e.target.checked&&!day.querySelector('.time-range')){day.querySelector('[data-ta-add]').insertAdjacentHTML('beforebegin',rangeHtml(day,'09:00','17:00'));labelRange(day.querySelector('.time-range'));}
        sync(day);
      }
      if(e.target.closest('.time-range'))each(day.querySelectorAll('.time-range'),check);
      summary();
    });
    week.addEventListener('click',function(e){
      var add=e.target.closest('[data-ta-add]'),rm=e.target.closest('[data-ta-remove]');
      if(add){var day=add.closest('.weekly-hours__day'),last=day.querySelectorAll('.time-range'),prev=last.length?last[last.length-1].querySelector('[data-ta-end]').value:'09:00';
        var a=mins(prev),b=Math.min(a+60,23*60+45),hh=function(m){return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+m%60).slice(-2);};
        add.insertAdjacentHTML('beforebegin',rangeHtml(day,hh(a),hh(b)));var nr=add.previousElementSibling;labelRange(nr);nr.querySelector('[data-ta-start]').focus();summary();}
      if(rm){var d=rm.closest('.weekly-hours__day');rm.closest('.time-range').remove();
        if(!d.querySelector('.time-range')){var sw=d.querySelector('.switch__input');sw.checked=false;sync(d);sw.focus();}else{var f=d.querySelector('[data-ta-add]');if(f)f.focus();}
        summary();}
    });
    each(document.querySelectorAll('input[name="ta-duration"],[data-ta-buffer],[data-ta-price]'),function(i){i.addEventListener('input',summary);i.addEventListener('change',summary);});
    summary();

    /* copy times popover */
    var pop=null,opener=null;
    var close=function(back){if(!pop||pop.hidden)return;pop.hidden=true;if(opener){opener.setAttribute('aria-expanded','false');if(back)opener.focus();}opener=null;};
    var open=function(btn){
      var src=btn.closest('.weekly-hours__day');
      if(!pop){pop=document.createElement('div');pop.className='pop-panel';pop.id='ta-copy-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-labelledby','ta-copy-title');pop.hidden=true;
        pop.addEventListener('keydown',function(e){if(e.key==='Escape'){e.stopPropagation();close(true);}});}
      var rows='';
      each(week.querySelectorAll('.weekly-hours__day'),function(d,i){var n=dayName(d),self=d===src;
        rows+='<div class="check-row"><input class="consent-check consent-check--brand" type="checkbox" id="ta-copy-'+i+'" value="'+i+'"'+(self?' checked disabled':'')+'><label for="ta-copy-'+i+'">'+n+'</label></div>';});
      pop.innerHTML='<p class="pop-panel__title" id="ta-copy-title">Copy times to…</p><fieldset class="pop-panel__list"><legend class="visually-hidden">Days</legend>'+rows+'</fieldset>'+
        '<div class="pop-panel__foot"><button class="vbtn vbtn--ghost vbtn--sm" type="button" data-ta-pop-cancel>Cancel</button><button class="vbtn vbtn--primary vbtn--sm" type="button" data-ta-pop-apply>Apply</button></div>';
      btn.parentNode.appendChild(pop);opener=btn;btn.setAttribute('aria-controls',pop.id);btn.setAttribute('aria-expanded','true');pop.hidden=false;
      var first=pop.querySelector('input:not(:disabled)');if(first)first.focus();
      pop.querySelector('[data-ta-pop-cancel]').onclick=function(){close(true);};
      pop.querySelector('[data-ta-pop-apply]').onclick=function(){
        var ranges=[].map.call(src.querySelectorAll('.time-range'),function(r){return [r.querySelector('[data-ta-start]').value,r.querySelector('[data-ta-end]').value];});
        var days=week.querySelectorAll('.weekly-hours__day'),n=0;
        each(pop.querySelectorAll('input:checked:not(:disabled)'),function(c){var d=days[+c.value];if(!d)return;
          each(d.querySelectorAll('.time-range'),function(r){r.remove();});
          var add=d.querySelector('[data-ta-add]');ranges.forEach(function(p){add.insertAdjacentHTML('beforebegin',rangeHtml(d,p[0],p[1]));labelRange(add.previousElementSibling);});
          d.querySelector('.switch__input').checked=true;sync(d);n++;});
        close(true);summary();if(n)toast('Times copied to '+n+(n===1?' day':' days'));
      };
    };
    week.addEventListener('click',function(e){var b=e.target.closest('[data-ta-copy]');if(!b)return;if(opener===b){close(true);return;}close(false);open(b);});
    UI.dismiss({isOpen:function(){return pop&&!pop.hidden;},inside:function(t){return pop.contains(t)||t.closest('[data-ta-copy]');},close:close});
  }

  /* exceptions */
  each(document.querySelectorAll('[data-ta-exc]'),function(root){
    var list=root.querySelector('.chip-list'),none=root.querySelector('.date-set__none'),label=root.querySelector('.section-label'),clear=(root.closest('.block')||root).querySelector('[data-ta-exc-clear]');
    var inp=root.querySelector('input[type=date]'),add=root.querySelector('[data-ta-exc-add]');
    var fmt=function(v){var d=new Date(v+'T00:00:00');return isNaN(d)?v:d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});};
    var state=function(){var has=!!list.querySelector('.chip');list.hidden=!has;if(label)label.hidden=!has;if(none)none.hidden=has;if(clear)clear.disabled=!has;};
    var chip=function(v){var t=fmt(v),li=document.createElement('li');li.className='chip';li.setAttribute('data-date',v);
      li.innerHTML='<span></span><button class="chip__remove" type="button">'+X+'</button>';li.firstChild.textContent=t;li.lastChild.setAttribute('aria-label','Remove '+t);return li;};
    each(list.querySelectorAll('.chip[data-date]'),function(li){var b=li.querySelector('.chip__remove');if(!b){li.appendChild(chip(li.getAttribute('data-date')).lastChild);}});
    if(add)add.addEventListener('click',function(){
      var v=inp&&inp.value;if(!v){if(inp)inp.focus();return;}
      if(!list.querySelector('[data-date="'+v+'"]')){
        var li=chip(v),after=null;each(list.querySelectorAll('.chip'),function(c){if(!after&&c.getAttribute('data-date')>v)after=c;});list.insertBefore(li,after);toast('Exception added');}
      inp.value='';state();
    });
    list.addEventListener('click',function(e){var b=e.target.closest('.chip__remove');if(!b)return;var li=b.closest('.chip'),nx=li.nextElementSibling||li.previousElementSibling;li.remove();state();
      var f=nx&&nx.querySelector('.chip__remove');(f||inp).focus();});
    if(clear)clear.addEventListener('click',function(){list.innerHTML='';state();if(inp)inp.focus();});
    state();
  });

  /* save */
  each(document.querySelectorAll('[data-ta-save]'),function(btn){btn.addEventListener('click',function(){
    var ok=true,first=null;
    if(week)each(week.querySelectorAll('.time-range'),function(r){if(r.closest('[hidden]'))return;if(!check(r)){ok=false;first=first||r.querySelector('[data-ta-end]');}});
    if(!ok){first.focus();return;}
    toast('Availability saved');
  });});
})();
/* === States: tutor — named UI states on tutor pages, also used by the ops/ pages (built on window.ssState; open e.g. tutor/earnings.html?state=zero) ===
   Pages opt in with attributes only:
   [data-state-region="noun"]      loading → skeleton rows (aria-busy), error → "Couldn't load noun" + Retry (shows loading, then the content),
                                   data-state-modes="error …" limits it to those modes (where another block already owns loading/empty),
                                   empty → only the [data-state-empty] children are shown. data-state-rows="n" sets skeleton rows;
                                   data-state-empty-in="zero …" lists more states that count as empty.
   [data-state-list]               one → first item only, many → items repeated up to data-state-many (default 12).
   [data-state-click="a b"]        clicked in state a or b, in document order, after everything else (drives the page's own handlers).
   [data-state-class="a:cls b:-cls"]  adds the class in state a (a leading "-" removes it).
   [data-state-text-NAME="…"]      text replaced in state NAME (e.g. long, zero).
   [data-state-disable="a b"]      disabled in state a or b.
   [data-state-invalid]            aria-invalid="true" in state invalid (pair the error with data-state-show="invalid").
   [data-state-value-NAME="…"]     input value set in state NAME (fires change).
   States with fixed meaning: submitting (submit buttons busy, "Saving…"), saved (toast from data-set-toast / data-state-toast),
   blank (editable fields cleared), verify-<not-started|review|verified|failed|expired>, verify-modal, and "<group>-<value>" for
   a segmented preview switch [data-demo-for="group"] (e.g. stripe-connect, req-empty, avail-missing). */
(function(){
  var S=window.ssState;if(!S||!S.list.length||!/\/(tutor|ops|institution)\/|\/(parent|learner)\/(dashboard|dashboard-filled|menu|calendar|messages|notifications|my-bookings|transactions|classroom)\.html$/.test(location.pathname))return;
  var each=UI.each,all=function(sel){return document.querySelectorAll(sel);};
  var has=function(el,a,n){return (el.getAttribute(a)||'').split(/\s+/).indexOf(n)>-1;};
  function kids(el){return [].filter.call(el.children,function(c){return !c.hasAttribute('data-state-gen');});}
  function restore(el){each(el.querySelectorAll(':scope>[data-state-gen]'),function(g){g.remove();});
    kids(el).forEach(function(c){if('_stH' in c){c.hidden=c._stH;delete c._stH;}});el.removeAttribute('aria-busy');el.classList.remove('is-loading');}
  function cover(el){kids(el).forEach(function(c){if(!('_stH' in c))c._stH=c.hidden;c.hidden=true;});}
  function region(el,mode){
    var ms=el.getAttribute('data-state-modes');if(ms&&ms.split(/\s+/).indexOf(mode)<0&&!el._stRetry)return;
    restore(el);var noun=el.getAttribute('data-state-region')||'data';
    if(mode==='empty'){if(!el.querySelector(':scope>[data-state-empty]'))return;kids(el).forEach(function(c){c._stH=c.hidden;c.hidden=!c.hasAttribute('data-state-empty');});return;}
    cover(el);var box=document.createElement('div');box.setAttribute('data-state-gen','');
    if(mode==='loading'){el.setAttribute('aria-busy','true');el.classList.add('is-loading');box.className='state-skel';box.setAttribute('aria-hidden','true');
      var n=parseInt(el.getAttribute('data-state-rows'),10)||3,h='';
      for(var i=0;i<n;i++)h+='<div class="state-skel__row"><span class="skel state-skel__dot"></span><span class="state-skel__lines"><span class="skel state-skel__bar"></span><span class="skel state-skel__bar state-skel__bar--short"></span></span></div>';
      box.innerHTML=h;el.appendChild(box);
      var sr=document.createElement('p');sr.className='visually-hidden';sr.setAttribute('data-state-gen','');sr.setAttribute('role','status');sr.textContent='Loading '+noun+'…';el.appendChild(sr);return;}
    box.className='state-error';box.setAttribute('role','alert');
    box.innerHTML='<p class="state-error__title"></p><p class="state-error__text">Check your connection and try again.</p><button class="vbtn vbtn--secondary vbtn--sm" type="button">Retry</button>';
    box.firstChild.textContent='Couldn’t load '+noun;el.appendChild(box);
    box.querySelector('button').addEventListener('click',function(){el._stRetry=1;region(el,'loading');el._stRetry=0;setTimeout(function(){restore(el);},900);});
  }
  function sync(el){var r=el.closest('[data-notif]');if(r&&r._notifSync)r._notifSync();}
  function list(el,mode){
    var items=kids(el);if(!items.length)return;
    if(mode==='one'){items.slice(1).forEach(function(c){c.remove();});sync(el);return;}
    if(el.classList.contains('notif-list')){UI.notifMany(el);sync(el);return;}   /* its own "very many": 128, grouped by day */
    var max=parseInt(el.getAttribute('data-state-many'),10)||12,k=0;
    while(el.children.length<max){var src=items[k%items.length],c=src.cloneNode(true),map={};k++;
      [c].concat([].slice.call(c.querySelectorAll('[id]'))).forEach(function(x){if(x.id){map[x.id]=x.id+'-m'+k;x.id=map[x.id];}});
      [c].concat([].slice.call(c.querySelectorAll('*'))).forEach(function(x){
        ['for','aria-controls','aria-labelledby','aria-describedby','popovertarget','data-bx-open'].forEach(function(a){var v=x.getAttribute(a);if(v&&map[v])x.setAttribute(a,map[v]);});
        if(x.getAttribute('aria-current')==='true')x.setAttribute('aria-current','false');});
      el.appendChild(c);}
    sync(el);
  }
  function busy(b){b.disabled=true;b.setAttribute('aria-busy','true');b.classList.add('is-busy');var t=b.querySelector('span')||b;t.textContent='Saving…';}
  function apply(n){
    each(all('[data-demo-for]'),function(seg){var g=seg.getAttribute('data-demo-for');if(n.indexOf(g+'-')!==0)return;
      var b=seg.querySelector('[data-demo-set="'+n.slice(g.length+1)+'"]');if(b)b.click();});
    if(n.indexOf('verify-')===0&&window.bxSetVerify)window.bxSetVerify(n.slice(7));
    each(all('[data-state-class]'),function(el){el.getAttribute('data-state-class').split(/\s+/).forEach(function(p){var i=p.indexOf(':');if(i<0||p.slice(0,i)!==n)return;
      var c=p.slice(i+1);if(c.charAt(0)==='-')el.classList.remove(c.slice(1));else el.classList.add(c);});});
    each(all('[data-state-text-'+n+']'),function(el){el.textContent=el.getAttribute('data-state-text-'+n);});
    each(all('[data-state-value-'+n+']'),function(el){el.value=el.getAttribute('data-state-value-'+n);el.dispatchEvent(new Event('change',{bubbles:true}));});
    each(all('[data-state-disable]'),function(el){if(has(el,'data-state-disable',n)){el.disabled=true;el.setAttribute('aria-disabled','true');}});
    if(n==='invalid')each(all('[data-state-invalid]'),function(el){el.setAttribute('aria-invalid','true');});
    if(n==='blank')each(all('form input:not([readonly]):not([type=checkbox]):not([type=radio]):not([type=hidden]),form textarea:not([readonly])'),function(el){el.value='';});
    if(n==='submitting')each(all('form:not([data-set-form]) button[type=submit],[data-state-busy]'),busy);
    if(n==='saved'&&!document.querySelector('form[data-set-form]')){var t=document.querySelector('[data-state-toast],[data-set-toast]');if(t&&window.bxToast)window.bxToast(t.getAttribute('data-state-toast')||t.getAttribute('data-set-toast'));}
    if(n==='loading'||n==='error'||n==='empty')each(all('[data-state-region]'),function(el){region(el,n);});
    each(all('[data-state-empty-in]'),function(el){if(has(el,'data-state-empty-in',n))region(el,'empty');});
    if(n==='one'||n==='many')each(all('[data-state-list]'),function(el){list(el,n);});
    each(all('[data-state-click]'),function(el){if(has(el,'data-state-click',n))el.click();});
    if(n==='verify-modal'){var o=document.querySelector('[data-bx-open="verify-modal"]');if(o)o.click();}
  }
  S.list.forEach(function(n){S.on(n,function(){apply(n);});});
})();
/* === States: settings (account settings + notifications page, parent and learner; components.css "States: settings") ===
   Every state below is live behaviour and can also be opened directly with ?state=<name> (ssState, top of this file).
   Busy buttons get [aria-busy=true] + a short label ("Saving…"); a state that should stay busy for review freezes the timer.
   Profile        form[data-set-form="save"][data-set-dirty]: Save is disabled until a field changes; [data-set-status] reads
                  Unsaved changes / Saving… / All changes saved. [data-set-field][required] and [data-set-rule="phone"] validate inline.
                  input[data-set-preview][data-set-max-mb]: a bigger or non-image file shows the nearest [data-set-error="photo"].
                  states: dirty · invalid · saving · saved · photo-none · photo-error ·
                          children-empty · children-one · children-many · children-long · child-add · child-invalid · child-edit ·
                          child-photo-error · child-delete
   Security       Change Email: Send OTP (busy) → OTP step with a 30 s Resend countdown → Verify. Demo rules: code 000000 is wrong,
                  a code expires after 5 min. Change Password: rules, mismatch, then the server check (an old password that starts
                  with "wrong" is incorrect). Success shows [data-set-success] above the form plus a toast.
                  states: email-invalid · email-sending · email-otp · email-otp-wrong · email-otp-expired · email-resend ·
                          email-success · password-mismatch · password-weak · password-wrong-current · password-saving ·
                          password-success · account-delete · recovery-confirm (institution, ops)
   Preferences    .switch__input[data-set-toast-on]: locked while saving, then only a toast.
                  states: all-on · all-off · saving
   Referrals      [data-ref-withdraw] is disabled at $0 credit ([data-ref-hint] explains); otherwise busy, then the error modal.
                  [data-copy="id"] copies, the button reads "Copied" for a moment.
                  states: zero · credit · withdrawing · withdraw-error · copied
   Support        validation, Sending…, then a new Open ticket on top of [data-set-tickets] and [data-set-success].
                  states: invalid · submitting · submitted · tickets-empty · tickets
   Notifications  [data-notif] (list wiring in "Settings" above). states: unread · read · mixed · empty · many · menu-open · loading */
(function(){
  var S=window.ssState||{on:function(){},is:function(){return false;}};
  var toast=UI.toast;
  var $=UI.q,$$=UI.qa;
  var CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  /* timers: `hold` freezes busy states for review, `instant` skips the wait when a state replays a flow */
  var hold=false,instant=false;
  function later(fn,ms){if(hold)return;if(instant)fn();else setTimeout(fn,ms||900);}
  function replay(fn){instant=true;try{fn();}finally{instant=false;}}
  function err(form,key,on,field){return UI.err('set',form,key,on,field);}
  function busy(btn,on,label){
    if(!btn)return;
    if(on){if(btn._idle==null)btn._idle=btn.innerHTML;btn.setAttribute('aria-busy','true');btn.textContent=label||'Saving…';}
    else{btn.removeAttribute('aria-busy');if(btn._idle!=null){btn.innerHTML=btn._idle;btn._idle=null;}}
  }
  function set(el,v){if(!el)return;if(el.type==='checkbox')el.checked=!!v;else el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  function submit(form){UI.submit(form);}
  function success(form,key,text){var n=$('[data-set-success="'+key+'"]',form);if(!n)return;if(text!=null)$('[data-set-success-text]',n).textContent=text;n.hidden=false;}
  function unsuccess(form){$$('[data-set-success]',form).forEach(function(n){n.hidden=true;});}

  /* ---------- photo pickers: size + type check (runs before the preview handler) ---------- */
  function photoErr(input){var box=input.closest('.set-photo,form,.bx-modal')||document;return $('[data-set-error="photo"]',box);}
  document.addEventListener('change',function(e){
    var i=e.target;if(!i.matches||!i.matches('input[data-set-preview][data-set-max-mb]'))return;
    var f=i.files&&i.files[0],max=parseFloat(i.getAttribute('data-set-max-mb'))*1048576,er=photoErr(i);
    var bad=f&&(f.size>max||!/^image\//.test(f.type));
    if(er)er.hidden=!bad;
    if(bad){e.stopPropagation();i.value='';}
  },true);
  function showPhoto(img,src){UI.photo(img,src);}

  /* ---------- profile: dirty tracking, inline validation, saving, saved ---------- */
  var RULES={phone:function(v){return v.replace(/\D/g,'').length>=7;},name:function(v){return v.trim().length>=2;}};
  $$('form[data-set-form="save"]').forEach(function(form){
    var btn=$('[type=submit]',form),status=$('[data-set-status]',form),track=form.hasAttribute('data-set-dirty');
    var inputs=$$('input:not([readonly]):not([type=file]),select,textarea',form);
    var snap=function(){return inputs.map(function(x){return x.type==='checkbox'?String(x.checked):x.value;}).join('\u0001');};
    var base=snap();
    var say=function(t,cls){if(!status)return;status.textContent=t||'';status.className='set-form__status'+(cls?' '+cls:'');};
    var check=function(x){var k=x.getAttribute('data-set-field'),r=RULES[x.getAttribute('data-set-rule')||k],v=x.value;return !err(form,k,!(v.trim()&&(!r||r(v))));};
    var sync=function(){if(!track||form._busy)return;var d=snap()!==base;btn.disabled=!d;if(d)say('Unsaved changes','is-dirty');else if(status&&!status.classList.contains('is-saved'))say('');};
    inputs.forEach(function(x){['input','change'].forEach(function(ev){x.addEventListener(ev,function(){if(x.getAttribute('aria-invalid')==='true')check(x);sync();});});});
    form.addEventListener('submit',function(e){
      e.preventDefault();if(form._busy)return;
      var bad=$$('[data-set-field]',form).filter(function(x){return !check(x);});
      if(bad.length){bad[0].focus();say('Check the highlighted fields','is-error');return;}
      form._busy=true;busy(btn,true,'Saving…');say('Saving…');
      later(function(){
        form._busy=false;busy(btn,false);base=snap();
        var nm=$('[data-set-field="name"]',form),out=$('.set-profile__name');if(nm&&out)out.textContent=nm.value.trim();
        say('');sync();toast(form.getAttribute('data-set-toast')||'Changes saved');
      });
    });
    sync();
    var name=$('[data-set-field="name"]',form),phone=$('[data-set-field="phone"]',form);
    S.on('dirty',function(){set(phone,'+1 (202) 555-0199');});
    S.on('invalid',function(){set(name,'');set(phone,'555');submit(form);});
    S.on('saving',function(){set(phone,'+1 (202) 555-0199');hold=true;submit(form);});
    S.on('saved',function(){set(phone,'+1 (202) 555-0199');replay(function(){submit(form);});});
  });
  S.on('photo-none',function(){showPhoto(document.getElementById('set-photo-img'),'');});
  S.on('photo-error',function(){var e=$('.set-photo [data-set-error="photo"]');if(e)e.hidden=false;});

  /* ---------- children (list + modals are wired in "Settings"; these only stage the states) ---------- */
  var kids=$('[data-set-children]');
  if(kids&&kids.firstElementChild){
    var tpl=kids.firstElementChild.cloneNode(true),empty=$('[data-set-children-empty]');
    var sync=function(){var n=kids.children.length;kids.hidden=!n;if(empty)empty.hidden=!!n;};
    var row=function(first,last,grade){
      var li=tpl.cloneNode(true),name=first+' '+last;
      li.setAttribute('data-first',first);li.setAttribute('data-last',last);li.setAttribute('data-grade',grade);
      $('.avatar',li).outerHTML=UI.avatar(name,'avatar--md');
      var n=$('.child-row__name',li);n.textContent=name;n.title=name;$('.child-row__grade',li).textContent=grade;
      $('[data-set-child-edit]',li).setAttribute('aria-label','Edit '+name);$('[data-set-child-del]',li).setAttribute('aria-label','Delete '+name);
      kids.appendChild(li);
    };
    var keep=function(n){while(kids.children.length>n)kids.lastElementChild.remove();sync();};
    S.on('children-empty',function(){keep(0);});
    S.on('children-one',function(){keep(1);});
    S.on('children-many',function(){keep(2);row('Olivia','Parker','High (9-12)');row('Noah','Parker','Undergraduate');row('Ava','Parker','Elementary (K-5)');sync();});
    S.on('children-long',function(){keep(1);row('Maximilian-Alexander','Featherstonehaugh-Worthington','Postgraduate');sync();});
    var modal=document.getElementById('child-modal');
    S.on('child-add',function(){var b=$('[data-set-child-add]');if(b)b.click();});
    S.on('child-invalid',function(){var b=$('[data-set-child-add]');if(b)b.click();if(modal)submit($('form',modal));});
    S.on('child-photo-error',function(){var b=$('[data-set-child-add]');if(b)b.click();var e=modal&&$('[data-set-error="photo"]',modal);if(e)e.hidden=false;});
    S.on('child-edit',function(){var b=$('[data-set-child-edit]',kids);if(b)b.click();});
    S.on('child-delete',function(){var b=$('[data-set-child-del]',kids);if(b)b.click();});
  }

  /* ---------- security: change email ---------- */
  var EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  $$('form[data-set-form="email"]').forEach(function(form){
    var s1=$('[data-step="1"]',form),s2=$('[data-step="2"]',form),inp=$('[data-set-field="email"]',form),cur=$('[data-set-email-current]',form)||$('[data-set-email-current]');
    var out=$('[data-set-email-out]',form),cells=$$('.otp-input',form),send=$('[type=submit]',s1),verify=$('[type=submit]',s2),resend=$('[data-set-resend]',form),back=$('[data-set-back]',form);
    var tick=0,left=0,expired=false,expT=0;
    var step=function(n){s1.hidden=n!==1;s2.hidden=n!==2;};
    var otpErr=function(k){['otp','otp-wrong','otp-expired'].forEach(function(x){var e=$('[data-set-error="'+x+'"]',form);if(e)e.hidden=x!==k;});cells.forEach(function(c){c.setAttribute('aria-invalid',k?'true':'false');});};
    var paint=function(){if(!resend)return;if(left>0){resend.disabled=true;resend.textContent='Resend OTP in 0:'+(left<10?'0':'')+left;}else{resend.disabled=false;resend.textContent='Resend OTP';clearInterval(tick);}};
    var countdown=function(n){clearInterval(tick);left=n;paint();if(n>0)tick=setInterval(function(){left--;paint();},1000);};
    var fill=function(code){cells.forEach(function(c,i){c.value=code.charAt(i)||'';c.classList.toggle('is-filled',!!c.value);});};
    var issue=function(){fill('');otpErr('');expired=false;clearTimeout(expT);expT=setTimeout(function(){expired=true;},300000);countdown(30);};
    cells.forEach(function(c){c.addEventListener('input',function(){if(c.getAttribute('aria-invalid')==='true')otpErr('');});});
    inp.addEventListener('input',function(){err(form,'email',false);});
    form.addEventListener('submit',function(e){
      e.preventDefault();if(form._busy)return;unsuccess(form);
      var v=inp.value.trim();
      if(s2.hidden){
        if(err(form,'email',!EMAIL.test(v))){inp.focus();return;}
        form._busy=true;busy(send,true,'Sending…');
        later(function(){form._busy=false;busy(send,false);if(out)out.textContent=v;issue();step(2);if(cells[0])cells[0].focus();toast('OTP sent to '+v);});
        return;
      }
      var code=cells.map(function(c){return c.value;}).join('');
      if(code.length<cells.length){otpErr('otp');var f=cells.filter(function(c){return !c.value;})[0];if(f)f.focus();return;}
      if(expired){otpErr('otp-expired');if(resend&&!resend.disabled)resend.focus();return;}
      form._busy=true;busy(verify,true,'Verifying…');
      later(function(){
        form._busy=false;busy(verify,false);
        if(code==='000000'){otpErr('otp-wrong');cells[0].focus();return;}
        if(cur){cur.value=v;cur.defaultValue=v;}$$('[data-set-email-text]').forEach(function(x){x.textContent=v;});
        clearInterval(tick);clearTimeout(expT);form.reset();fill('');otpErr('');step(1);
        success(form,'email','Your login email is now '+v);inp.focus();toast('Your login email is now '+v);
      });
    });
    if(resend)resend.addEventListener('click',function(){if(resend.disabled)return;issue();toast('A new OTP was sent to '+inp.value.trim());if(cells[0])cells[0].focus();});
    if(back)back.addEventListener('click',function(){clearInterval(tick);clearTimeout(expT);otpErr('');step(1);inp.focus();});
    var toOtp=function(){set(inp,'new.address@example.com');replay(function(){submit(form);});};
    S.on('email-invalid',function(){set(inp,'new.address@example');submit(form);});
    S.on('email-sending',function(){set(inp,'new.address@example.com');hold=true;submit(form);});
    S.on('email-otp',toOtp);
    S.on('email-otp-wrong',function(){toOtp();fill('000000');replay(function(){submit(form);});});
    S.on('email-otp-expired',function(){toOtp();countdown(0);expired=true;fill('482913');submit(form);});
    S.on('email-resend',function(){toOtp();countdown(0);});
    S.on('email-success',function(){toOtp();fill('482913');replay(function(){submit(form);});});
  });

  /* ---------- security: change password ---------- */
  $$('form[data-set-form="password"]').forEach(function(form){
    var f=function(k){return $('[data-set-field="'+k+'"]',form);},btn=$('[type=submit]',form);
    $$('[data-set-field]',form).forEach(function(x){x.addEventListener('input',function(){var k=x.getAttribute('data-set-field');err(form,k,false);if(k==='old')err(form,'old-wrong',false,'old');});});
    form.addEventListener('submit',function(e){
      e.preventDefault();if(form._busy)return;unsuccess(form);
      var o=f('old').value,n=f('new').value,c=f('confirm').value;err(form,'old-wrong',false,'old');
      var bad=[err(form,'old',!o)&&'old',err(form,'new',!(n.length>=8&&/[A-Z]/.test(n)&&/\d/.test(n)))&&'new',err(form,'confirm',!c||c!==n)&&'confirm'].filter(Boolean);
      if(bad.length){f(bad[0]).focus();return;}
      form._busy=true;busy(btn,true,'Updating…');
      later(function(){
        form._busy=false;busy(btn,false);
        if(/^wrong/i.test(o)){err(form,'old-wrong',true,'old');f('old').focus();return;}
        form.reset();success(form,'password');toast('Password updated successfully');
      });
    });
    var fillPw=function(o,n,c){set(f('old'),o);set(f('new'),n);set(f('confirm'),c);};
    S.on('password-mismatch',function(){fillPw('Current2026','NewPass2027','NewPass2028');submit(form);});
    S.on('password-weak',function(){fillPw('Current2026','password','password');submit(form);});
    S.on('password-wrong-current',function(){fillPw('wrongpass','NewPass2027','NewPass2027');replay(function(){submit(form);});});
    S.on('password-saving',function(){fillPw('Current2026','NewPass2027','NewPass2027');hold=true;submit(form);});
    S.on('password-success',function(){fillPw('Current2026','NewPass2027','NewPass2027');replay(function(){submit(form);});});
  });
  S.on('account-delete',function(){var b=$('[data-bx-open="account-del-modal"]');if(b)b.click();});
  S.on('recovery-confirm',function(){var b=$('[data-bx-open="codes-modal"]');if(b)b.click();});

  /* ---------- notification preferences: saving per switch ---------- */
  var switches=$$('.switch__input[data-set-toast-on]');
  switches.forEach(function(sw){
        sw.addEventListener('change',function(){
      if(sw._quiet)return;var on=sw.checked,had=document.activeElement===sw;
      sw.disabled=true;sw.setAttribute('aria-busy','true');
      later(function(){
        sw.disabled=false;sw.removeAttribute('aria-busy');if(had)sw.focus();
        toast(sw.getAttribute(on?'data-set-toast-on':'data-set-toast-off'));
      },700);
    });
  });
  var quiet=function(on){switches.forEach(function(sw){sw._quiet=true;set(sw,on);sw._quiet=false;});};
  if(switches.length){
    S.on('all-on',function(){quiet(true);});
    S.on('all-off',function(){quiet(false);});
    S.on('saving',function(){if(!switches[1])return;hold=true;switches[1].checked=!switches[1].checked;switches[1].dispatchEvent(new Event('change',{bubbles:true}));});
  }

  /* ---------- referrals: zero credit, withdraw, copy link ---------- */
  var wd=$('[data-ref-withdraw]');
  if(wd){
    var amt=$('.ref-balance__amount'),hint=$('[data-ref-hint]'),go=false;
    var credit=function(){return parseFloat((amt&&amt.textContent||'0').replace(/[^\d.]/g,''))||0;};
    var gate=function(){var none=credit()<=0;wd.disabled=none;if(hint)hint.hidden=!none;};
    /* capture: show the busy state first, then let the shared [data-bx-open] handler open the error modal */
    document.addEventListener('click',function(e){
      if(!e.target.closest||e.target.closest('[data-ref-withdraw]')!==wd||go)return;
      e.stopPropagation();e.preventDefault();if(wd.getAttribute('aria-busy'))return;
      busy(wd,true,'Processing…');
      later(function(){busy(wd,false);go=true;wd.click();go=false;},1100);
    },true);
    gate();
    S.on('zero',function(){
      amt.textContent='$0.00';var fr=$('[data-ref-friends]'),ea=$('[data-ref-earned]');if(fr)fr.textContent='0';if(ea)ea.textContent='$0.00';
      var bar=$('.scholar-rewards-progress-track');if(bar){bar.setAttribute('aria-valuenow','0');bar.setAttribute('aria-valuetext','$0 of $5');var fl=$('.scholar-rewards-progress-fill',bar);if(fl)fl.className='scholar-rewards-progress-fill progress-fill--empty';}
      gate();
    });
    S.on('withdrawing',function(){hold=true;wd.click();});
    S.on('withdraw-error',function(){go=true;wd.click();go=false;});
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-copy]');if(!b)return;var i=document.getElementById(b.getAttribute('data-copy'));if(!i)return;
    var done=function(){
      if(b._idle==null)b._idle=b.innerHTML;b.innerHTML=CHECK+'<span>Copied</span>';b.classList.add('is-done');toast('Link copied');
      clearTimeout(b._t);if(!hold)b._t=setTimeout(function(){b.innerHTML=b._idle;b._idle=null;b.classList.remove('is-done');},2400);
    };
    var fallback=function(){try{i.select();document.execCommand('copy');}catch(x){}done();};
    if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(i.value).then(done,fallback);else fallback();
  });
  S.on('copied',function(){var b=$('[data-copy]');if(!b)return;hold=true;b.click();});

  /* ---------- support: validation, sending, sent, tickets ---------- */
  $$('form[data-set-form="support"]').forEach(function(form){
    var f=function(k){return $('[data-set-field="'+k+'"]',form);},btn=$('[type=submit]',form),body=$('[data-set-tickets]');
    var table=body&&body.closest('table'),none=$('[data-set-tickets-empty]'),tpl=body&&body.firstElementChild&&body.firstElementChild.cloneNode(true),next=1046;
    var showList=function(){var n=body?body.children.length:0;if(table)table.hidden=!n;if(none)none.hidden=!!n;};
    $$('[data-set-field]',form).forEach(function(x){['input','change'].forEach(function(ev){x.addEventListener(ev,function(){if(x.value.trim())err(form,x.getAttribute('data-set-field'),false);});});});
    form.addEventListener('submit',function(e){
      e.preventDefault();if(form._busy)return;unsuccess(form);
      var bad=['topic','subject','message'].filter(function(k){return f(k)&&err(form,k,!f(k).value.trim());});
      if(bad.length){f(bad[0]).focus();return;}
      form._busy=true;busy(btn,true,'Sending…');
      later(function(){
        form._busy=false;busy(btn,false);var no='#'+(next++);
        if(body&&tpl){
          var r=tpl.cloneNode(true);$('[data-t="no"]',r).textContent=no;$('[data-t="subject"]',r).textContent=f('subject').value.trim();$('[data-t="topic"]',r).textContent=f('topic').value;
          var p=$('.pill',r);p.className='pill pill--sm pill--warning';p.textContent='Open';
          $('[data-t="date"]',r).textContent=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
          body.insertBefore(r,body.firstElementChild);showList();
        }
        form.reset();var a=$('[data-set-attach-out]',form);if(a)a.textContent='No file chosen';
        success(form,'support','Request '+no+' sent. We will reply by email within 24 hours.');toast('Your request has been sent');
      });
    });
    var fillTicket=function(){set(f('topic'),'Session issue');set(f('subject'),'Whiteboard froze during the session');set(f('message'),'The whiteboard stopped responding about 20 minutes into my Algebra II session on Dec 1.');};
    S.on('invalid',function(){submit(form);});
    S.on('submitting',function(){fillTicket();hold=true;submit(form);});
    S.on('submitted',function(){fillTicket();replay(function(){submit(form);});});
    S.on('tickets-empty',function(){if(body)body.innerHTML='';showList();});
  });

  /* ---------- contact: public form (.form-panel). Validation, Sending…, then the sent banner. states: invalid · submitting · submitted ---------- */
  $$('form[data-set-form="contact"]').forEach(function(form){
    if(form.closest('.ds-frame'))return;
    var btn=$('[type=submit]',form),fields=$$('[data-set-field]',form);
    var ok=function(x){return x.type==='email'?/^\S+@\S+\.\S+$/.test(x.value.trim()):!!x.value.trim();};
    fields.forEach(function(x){['input','change'].forEach(function(ev){x.addEventListener(ev,function(){if(ok(x))err(form,x.getAttribute('data-set-field'),false);});});});
    form.addEventListener('submit',function(e){
      e.preventDefault();if(form._busy)return;unsuccess(form);
      var bad=fields.filter(function(x){return err(form,x.getAttribute('data-set-field'),!ok(x));});
      if(bad.length){bad[0].focus();return;}
      form._busy=true;busy(btn,true,'Sending…');
      later(function(){form._busy=false;busy(btn,false);form.reset();success(form,'contact');$('[data-set-success]',form).scrollIntoView({block:'center'});});
    });
    var fill=function(){var v={first:'Maria',last:'Gonzalez',email:'maria@example.com',category:'parent',message:'I am looking for a math tutor for my son.'};fields.forEach(function(x){set(x,v[x.getAttribute('data-set-field')]);});};
    S.on('invalid',function(){submit(form);});
    S.on('submitting',function(){fill();hold=true;submit(form);});
    S.on('submitted',function(){fill();replay(function(){submit(form);});});
  });

  /* ---------- notifications popover on notifications.html ---------- */
  if($('main[data-notif-open]'))$$('#notif-drawer [data-notif]').forEach(function(root){
    var list=$('.notif-list',root),sync=function(){if(root._notifSync)root._notifSync();};
    var items=function(){return $$('.notif-item',list);};
    S.on('unread',function(){items().forEach(function(i){i.classList.add('notif-item--unread');});sync();});
    S.on('read',function(){items().forEach(function(i){i.classList.remove('notif-item--unread');});sync();});
    S.on('mixed',function(){items().forEach(function(i,n){i.classList.toggle('notif-item--unread',n%2===0);});sync();});
    S.on('empty',function(){list.innerHTML='';sync();});
    S.on('menu-open',function(){var b=$('[data-notif-menu]',root);if(b)b.click();});
    S.on('loading',function(){
      root.setAttribute('aria-busy','true');list.hidden=true;$$('[data-notif-all]',root).forEach(function(b){b.disabled=true;});
      var c=$('[data-notif-count]',root);if(c)c.textContent='';
      var sk=document.createElement('ul');sk.className='notif-list notif-list--loading';sk.setAttribute('aria-hidden','true');
      sk.innerHTML=new Array(5).join('<li class="notif-item"><span class="skel skel--tile"></span><span class="notif-item__body"><span class="skel skel--title"></span><span class="skel skel--line"></span><span class="skel skel--short"></span></span></li>');
      var live=document.createElement('p');live.className='visually-hidden';live.setAttribute('role','status');live.textContent='Loading notifications';
      list.parentNode.insertBefore(sk,list);list.parentNode.insertBefore(live,list);
    });
  });
})();

/* === States: dashboard core ===
   Parent/learner dashboard, calendar, messages, my-bookings, transactions, classroom reuse the "States: tutor" handler above
   (data-state-class / -click / -region / -text-*; its path gate lists these pages) plus ssState data-state-show/-hide.
   ?state=notifications opens the notifications popover ("Settings" wiring). */

/* === States: booking (components.css "States: booking"; tokens.css "States: booking") ===
   ?state=<name> previews for booking/*.html, registered on ssState (top of this file). Every handler first finds its own
   component and does nothing when the page lacks it, so one name (selected, submitting, error…) can serve several pages.
   Live behaviour added here, for the three booking steps (.booking-flow[data-bf="request|tutor|review"]): a choice fills in
   "Your booking", the primary waits for what is missing and the line next to it says what that is.
     [data-bx-retry] reloads the page without ?state.  .is-busy buttons ignore clicks.
   Static prototype: nothing is sent, no payment is ever made. */
(function(){
  var S=window.ssState;if(!S)return;
  var q=UI.q,qa=UI.qa;
  var WARN='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m0 192a88 88 0 1 1 88-88a88.1 88.1 0 0 1-88 88m-8-80V80a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0m20 36a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></svg>';
  var CARD='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224 48H32a16 16 0 0 0-16 16v128a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m0 16v24H32V64Zm0 128H32v-88h192zm-16-24a8 8 0 0 1-8 8h-32a8 8 0 0 1 0-16h32a8 8 0 0 1 8 8m-64 0a8 8 0 0 1-8 8h-16a8 8 0 0 1 0-16h16a8 8 0 0 1 8 8"/></svg>';
  var OK='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/></svg>';
  function el(h){var d=document.createElement('div');d.innerHTML=h;return d.firstElementChild;}
  function txt(n,s,t){var x=n.querySelector(s);if(x)x.textContent=t;}
  function fire(i,type){i.dispatchEvent(new Event(type||'change',{bubbles:true}));}
  function check(i){if(i){i.checked=true;fire(i);}return i;}
  function submit(f){UI.submit(f,true);}
  function before(ref,node){if(ref&&ref.parentNode)ref.parentNode.insertBefore(node,ref);return node;}
  function after(ref,node){if(ref&&ref.parentNode)ref.parentNode.insertBefore(node,ref.nextSibling);return node;}
  /* action: 'Label' = retry (reload without ?state), or {label, go} */
  function actionBtn(a,primary){var b=document.createElement('button');b.type='button';b.className='vbtn '+(primary?'vbtn--primary':'vbtn--secondary')+' vbtn--sm';
    if(typeof a==='string'){b.textContent=a;b.setAttribute('data-bx-retry','');}else{b.textContent=a.label;b.setAttribute('data-go',a.go);}return b;}
  function banner(tone,icon,title,body,action){
    var b=el('<div class="status-banner status-banner--'+tone+' status-banner--outline status-banner--flow" role="'+(tone==='danger'?'alert':'status')+'"><span class="status-banner__icon" aria-hidden="true">'+icon+'</span><div class="status-banner__text"><p class="status-banner__title"></p><p class="status-banner__body"></p></div></div>');
    txt(b,'.status-banner__title',title);txt(b,'.status-banner__body',body);
    if(action){var a=document.createElement('div');a.className='status-banner__actions';a.appendChild(actionBtn(action));b.appendChild(a);}
    return b;
  }
  function stateBox(kind,title,text,actions,art){   /* art: a scene of EMPTY_ART instead of the round icon */
    var b=el('<div class="bx-state bx-state--'+kind+'" role="'+(kind==='error'?'alert':'status')+'">'+(art?UI.emptyArt(art):'<span class="bx-state__icon" aria-hidden="true">'+(kind==='error'?WARN:OK)+'</span>')+'<h2 class="bx-state__title" tabindex="-1"></h2><p class="bx-state__text"></p><div class="bx-state__actions"></div></div>');
    txt(b,'.bx-state__title',title);txt(b,'.bx-state__text',text);
    var box=b.querySelector('.bx-state__actions');(actions||[]).forEach(function(a,i){var x=actionBtn(a,i===actions.length-1);x.classList.remove('vbtn--sm');x.classList.add('vbtn--md');box.appendChild(x);});
    return b;
  }
  function busy(btn,label){
    if(!btn)return;btn.disabled=false;btn.classList.add('is-busy');btn.setAttribute('aria-busy','true');btn.setAttribute('aria-disabled','true');
    var t=qa('span',btn).filter(function(s){return !s.closest('iconify-icon');})[0];
    if(t)t.textContent=label;
    else{[].slice.call(btn.childNodes).forEach(function(n){if(n.nodeType===3)n.nodeValue='';});btn.insertBefore(document.createTextNode(label),btn.firstChild);}
  }
  function skelRows(n){var h='';for(var i=0;i<n;i++)h+='<div class="bx-skel-row"><span class="skel bx-skel__avatar"></span><span class="bx-skel__lines"><span class="skel bx-skel__line bx-skel__line--mid"></span><span class="skel bx-skel__line bx-skel__line--short"></span><span class="skel bx-skel__line bx-skel__line--short"></span></span></div>';
    return el('<div class="bx-skel" role="status"><span class="visually-hidden">Loading tutors…</span>'+h+'</div>');}
  function skelProfile(){return el('<div class="bx-skel bx-skel--profile" role="status"><span class="visually-hidden">Loading tutor profile…</span><span class="skel bx-skel__avatar bx-skel__avatar--lg"></span><span class="skel bx-skel__line bx-skel__line--mid"></span><span class="skel bx-skel__line bx-skel__line--short"></span><span class="skel bx-skel__line"></span><span class="skel bx-skel__line"></span><span class="skel bx-skel__line bx-skel__line--mid"></span></div>');}
  function skelSlots(n){var h='';for(var i=0;i<n;i++)h+='<span class="skel bx-skel__block"></span>';return el('<div class="bx-skel bx-skel--slots" role="status"><span class="visually-hidden">Loading slots…</span>'+h+'</div>');}

  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.is-busy');if(b){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('click',function(e){var r=e.target.closest&&e.target.closest('[data-bx-retry]');if(r){e.preventDefault();location.href=location.pathname;}});

  /* ── the three steps ── */
  var flow=q('.booking-flow[data-bf]'),step=flow&&flow.getAttribute('data-bf');
  if(flow){
    var body=q('.booking-flow__body',flow),foot=q('.booking-flow__foot',flow),next=q('[data-bf-next]',flow),hint=q('[data-bf-hint]',flow);
    var gate=function(missing,note){if(!next.classList.contains('is-busy'))next.disabled=!!missing;hint.textContent=missing||note||'';};
    var sum=function(k,v){var d=q('[data-sum="'+k+'"]',flow);if(d){d.textContent=v||'Not chosen yet';d.classList.toggle('is-empty',!v);}};
    /* a whole-step state instead of the step: searching, search-error, no-match, success */
    var swap=function(node){body.hidden=true;next.hidden=true;hint.textContent='';after(body,node);return node;};
    var alertBar=function(b){before(body,b);};
  }

  /* 1 Request: self, selected, invalid, no-results, no-children, add-child, add-child-error, submitting */
  if(step==='request'){
    var date=q('.date-field>input',flow),subjects=[],one=function(n){return q('input[name='+n+']:checked',flow);};
    var syncReq=function(){
      var w=one('who'),l=one('level');
      sum('who',w&&w.value);if(w){var wi=q('img',w.closest('.bx-child')||flow.ownerDocument.createElement('i'));q('[data-sum="who"]',flow).insertAdjacentHTML('afterbegin',UI.avatar(w.value,'avatar--sm',wi?wi.getAttribute('src'):''));}sum('subject',subjects.join(', '));sum('level',l&&l.value);sum('start',UI.dateText(date.value));
      gate(!w?'Choose who the sessions are for':!subjects.length?'Choose a subject':!l?'Choose a level':!date.value?'Choose a start date':'');
    };
    flow.addEventListener('change',function(e){
      /* the level comes from the child when it is known */
      if(e.target.name==='who')qa('input[name=level]',flow).forEach(function(r){r.checked=r.value===e.target.getAttribute('data-level');});
      syncReq();});
    flow.addEventListener('input',syncReq);
    flow.addEventListener('ss-change',function(e){subjects=e.detail;syncReq();});
    setTimeout(syncReq,0);
    var pickSubject=function(){if(!subjects.length)q('[data-ss-pick="Georgian"]',flow).click();if(!one('level'))check(q('input[name=level]',flow));};
    var openAdd=function(){q('[data-bx-open="add-child"]').click();return document.getElementById('add-child');};
    S.on('self',function(){check(q('#who-self',flow));});
    S.on('no-children',function(){qa('.bx-child',flow).forEach(function(c){if(!q('#who-self',c))c.remove();});q('[data-bx-empty]',flow).hidden=false;check(q('#who-self',flow));});
    S.on('selected',pickSubject);
    S.on('submitting',function(){pickSubject();busy(next,'Finding tutors…');});
    S.on('no-results',function(){var i=q('.ss-search-input',flow);i.value='Quantum gardening';fire(i,'input');});
    S.on('invalid',function(){
      date.value='';syncReq();
      var e1=after(q('.subject-picker',flow),el('<div class="error" role="alert">Please select a subject to continue</div>'));
      var i1=q('.ss-search-input',flow);i1.setAttribute('aria-invalid','true');
      var e2=after(date.closest('.date-field'),el('<div class="error" role="alert" id="ss-date-err">Please select a preferred start date to continue</div>'));
      date.setAttribute('aria-invalid','true');date.setAttribute('aria-describedby','ss-date-err');
      date.addEventListener('input',function(){if(date.value){date.setAttribute('aria-invalid','false');e2.remove();}});
      flow.addEventListener('ss-change',function(){i1.removeAttribute('aria-invalid');e1.remove();});
    });
    S.on('add-child',openAdd);
    S.on('add-child-error',function(){submit(openAdd().querySelector('form'));});
  }

  /* 2 Tutor and time: searching, search-error, no-match, loading, error, no-ratings, no-availability, no-date, no-slots,
     slots-loading, slots-error, selected, submitting */
  if(step==='tutor'){
    var BF=UI.booking,tutor=BF.tutors[0],added=[],cal=q('[data-mcal-picker]',flow),grid=q('.slot-grid',flow),none=q('[data-slots-empty]',flow),dayEl=q('[data-bx-day]',flow),cntEl=q('[data-bx-count]',flow);
    var map=JSON.parse(cal.getAttribute('data-slots')),detail=q('.booking-flow__step',flow),list=q('.tutor-list',flow),sheet=q('#tutor-sheet');
    var keyOf=function(t){return dayEl.textContent+'|'+t;};
    var paint=function(){
      qa('.slot-card',grid).forEach(function(c){var on=added.indexOf(keyOf(c.getAttribute('data-slot')))>=0;c.classList.toggle('is-selected',on);c.setAttribute('aria-pressed',on?'true':'false');});
      var n=added.length,total=BF.money(n*tutor.price);
      q('[data-sum-list]',flow).innerHTML=n?'<p class="section-label">Sessions ('+n+')</p>'+added.map(function(k){var p=k.split('|');return UI.bookedSlot(p[0],p[1],k);}).join(''):'<p class="section-label">Sessions</p><p class="booking-summary__none">No time picked yet</p>';
      q('[data-sum-total] .kv-list__value',flow).textContent=total;
      q('span',next).textContent=n?'Continue · '+total:'Continue';
      gate(n?'':'Pick a time',n+(n===1?' session':' sessions')+' added');
    };
    var show=function(day,slots,msg){
      dayEl.textContent=day||'Select a date';cntEl.textContent=slots.length?slots.length+' slot'+(slots.length===1?'':'s')+' available':'';
      grid.innerHTML=slots.map(function(x){return UI.slotCard(x,'');}).join('');grid.hidden=!slots.length;none.hidden=!!slots.length;if(msg)UI.emptyText(none,msg[0],msg[1]);paint();
    };
    cal.addEventListener('mcal-pick',function(e){show(e.detail.label,e.detail.slots||[],['No slots on this date','Try another highlighted date.']);});
    var first=cal.getAttribute('data-selected');
    show(new Date(first+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}),map[first]||[]);
    /* a time adds or removes a session; so does the bin in "Your booking" */
    var flip=function(k){var i=added.indexOf(k);if(i<0)added.push(k);else added.splice(i,1);paint();};
    grid.addEventListener('click',function(e){var c=e.target.closest('.slot-card');if(c)flip(keyOf(c.getAttribute('data-slot')));});
    flow.addEventListener('click',function(e){var b=e.target.closest('[data-bf-remove]');if(b)flip(b.getAttribute('data-bf-remove'));});
    list.addEventListener('click',function(e){
      var b=e.target.closest('[data-bf-tutor]');if(!b||b.classList.contains('is-active'))return;
      qa('[data-bf-tutor]',list).forEach(function(x){x.classList.toggle('is-active',x===b);x.setAttribute('aria-pressed',x===b?'true':'false');});
      tutor=BF.tutors[+b.getAttribute('data-bf-tutor')];setTutor();
      if(added.length){added=[];UI.toast('Times cleared. Pick a time with '+tutor.name);}paint();});
    var setTutor=function(){q('.tutor-intro',flow).innerHTML=UI.tutorIntro(tutor);q('[data-sum-tutor]',flow).innerHTML=UI.tutorRow(tutor);q('.bx-modal__title',sheet).textContent=tutor.name;q('.bx-modal__body',sheet).innerHTML=UI.tutorSheet(tutor);};
    var kids=function(n,node){[].slice.call(n.children).forEach(function(c){c.hidden=true;});n.appendChild(node);};
    var pickFirst=function(){if(!added.length)q('.slot-card',grid).click();};
    var without=function(k){var t={};for(var x in tutor)t[x]=tutor[x];delete t[k];tutor=t;};
    S.on('searching',function(){swap(el('<div class="bx-state" role="status" aria-live="polite"><span class="bx-loader" aria-hidden="true"></span><h2 class="bx-state__title">We are searching for the right tutors for you</h2><p class="bx-state__text">Processing…</p></div>'));});
    S.on('search-error',function(){swap(stateBox('error','We couldn’t finish the search','Something went wrong while we were matching tutors. Check your connection and try again.',['Try again'])).querySelector('.bx-state__title').focus();});
    S.on('no-match',function(){swap(el(UI.empty('tutors',{size:'fill',title:'We are onboarding tutors',text:'We will contact you when a tutor matches your search criteria.',cta:'Search again=match.html?state=searching'})));});
    S.on('loading',function(){kids(list,skelRows(3));kids(detail,skelProfile());gate('Loading tutors…');});
    S.on('error',function(){kids(detail,stateBox('error','We couldn’t load this tutor','Check your connection and try again.',['Try again']));gate('Choose a tutor');});
    S.on('no-ratings',function(){without('rating');without('review');tutor.reviews='No reviews yet';setTutor();q('[data-bx-open="tutor-sheet"]',flow).click();});
    S.on('no-availability',function(){without('hours');setTutor();var p=q('.slot-picker',flow);p.hidden=true;after(p,el(UI.empty('hours')));gate('Choose a tutor with open times');});
    S.on('no-date',function(){cal.mcal.clear();show('',[],['Pick a highlighted date','Its open times will show here.']);});
    S.on('no-slots',function(){q('.mcal__day[data-date="2026-11-28"] .mcal__date',cal).click();});
    S.on('selected',pickFirst);
    S.on('submitting',function(){pickFirst();busy(next,'Saving…');});
    S.on('slots-loading',function(){grid.hidden=true;cntEl.textContent='Loading slots…';after(grid,skelSlots(4));});
    S.on('slots-error',function(){grid.hidden=true;cntEl.textContent='';var b=banner('danger',WARN,'We couldn’t load time slots','Check your connection and try again.','Try again');b.classList.add('status-banner--stack');after(grid,b);});
  }

  /* 3 Review and pay: selected, submitting / processing, card-error, declined, error, success (static: nothing is charged) */
  if(step==='review'){
    var mat=function(){return q('input[name=materials]:checked',flow);},syncRv=function(){gate(mat()?'':'Choose who prepares the materials');};
    flow.addEventListener('change',syncRv);syncRv();
    var fillRv=function(){check(mat()||q('input[name=materials]',flow));check(q('#checkoutSmsConsentCheckbox'));};
    var paying=function(){fillRv();busy(next,'Processing payment…');};
    var failed=function(ic,t,x){return function(){fillRv();alertBar(banner('danger',ic,t,x+' You have not been charged.','Try again'));};};
    var paid=function(){
      UI.flowSteps(q('.flow-steps',flow),3);foot.hidden=true;
      swap(stateBox('success','Payment successful','Your session with Akeem R. is booked for Thursday, November 26 at 07:00 PM. We emailed you the receipt.',[{label:'Open the chat',go:'../parent/messages.html'},{label:'Go to My Bookings',go:'../parent/my-bookings.html'}],'paid')).querySelector('.bx-state__title').focus();
    };
    next.addEventListener('click',function(){busy(next,'Processing payment…');setTimeout(paid,900);});
    S.on('selected',fillRv);S.on('submitting',paying);S.on('processing',paying);
    S.on('card-error',failed(CARD,'Your card number is incorrect','Check the card number, expiry date and CVC, then try again.'));
    S.on('declined',failed(CARD,'Your card was declined','Use a different card or contact your bank.'));
    S.on('error',failed(WARN,'We couldn’t reach the payment service','Check your connection and try again.'));
    S.on('success',paid);
  }

  /* rate (page form, not the modal): invalid, invalid-feedback, submitting, submitted */
  var rf=qa('form[data-bx-rate]').filter(function(f){return !f.closest('dialog');})[0];
  if(rf){
    var star=function(n){check(rf.querySelectorAll('.bx-stars__input')[n-1]);},ta=rf.querySelector('textarea'),rsb=rf.querySelector('[type=submit]');
    var say=function(){if(ta)ta.value='Clear explanations and useful practice. Maya felt ready for her essay.';};
    S.on('invalid',function(){submit(rf);});
    S.on('invalid-feedback',function(){star(4);submit(rf);});
    S.on('submitting',function(){star(5);say();busy(rsb,'Submitting…');});
    S.on('submitted',function(){star(5);say();submit(rf);});
  }

  /* reschedule: loading, no-slots, selected, same-slot, submitting, error, success */
  var rs=q('[data-bx-resched]');
  if(rs){
    var rGrid=rs.querySelector('.slot-grid'),rBtn=rs.querySelector('[data-bx-submit]'),rSum=rs.querySelector('.booking-flow__body'),rCnt=rs.querySelector('[data-bx-count]');
    var go=function(n){var b=q('[data-mcal-picker] .mcal__day[data-date="2026-12-'+(n<10?'0':'')+n+'"] .mcal__date',rs);if(b)b.click();};
    var rPick=function(){go(4);var s=rGrid.querySelector('.slot-card[data-slot]:not([disabled])');if(s)s.click();};
    S.on('loading',function(){go(4);rGrid.hidden=true;if(rCnt)rCnt.textContent='Loading slots…';after(rGrid,skelSlots(3));});
    S.on('no-slots',function(){go(5);});
    S.on('selected',rPick);
    S.on('same-slot',function(){go(3);});
    S.on('submitting',function(){rPick();busy(rBtn,'Rescheduling…');});
    S.on('error',function(){rPick();before(rSum,banner('danger',WARN,'We couldn’t reschedule this session','Your current time is kept. Check your connection and try again.','Try again'));});
    S.on('success',function(){rPick();var v=q('[data-bx-new]',rs),when=v?v.textContent:'';if(rBtn)rBtn.click();
      setTimeout(function(){before(rSum,banner('success',OK,'Your Booking has been rescheduled successfully','New time: '+when.replace(' · ',' at ')+'.',{label:'Back to My Bookings',go:'../parent/my-bookings.html'}));},750);});
  }
})();
/* === States: tutor — modal fill: a .bx-modal with [data-bx-fill="key"] fields takes their text from the opener's data-fill-key
   (calendar event chip → "Session with …", date, time, subject; classroom Recording → class title). === */
(function(){
  [].forEach.call(document.querySelectorAll('dialog.bx-modal'),function(d){
    if(d._bxPrep||!d.querySelector('[data-bx-fill]'))return;
    d._bxPrep=function(o){[].forEach.call(d.querySelectorAll('[data-bx-fill]'),function(f){var v=o.getAttribute('data-fill-'+f.getAttribute('data-bx-fill'));if(v!=null)f.textContent=v;});};
  });
})();
/* === Chat: phone back button ===
   Every .chat-thread__head gets a [data-chat-back] icon button first (components.css hides it at ≥768). On phone an open thread
   replaces the history list; tapping it closes the thread so the list shows again (rows link to ?state=thread and reopen it). */
(function(){
  var CARET='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z"/></svg>';
  [].forEach.call(document.querySelectorAll('.chat-thread__head'),function(h){
    if(h.querySelector('[data-chat-back]'))return;
    var b=document.createElement('button');b.type='button';b.className='vbtn vbtn--secondary vbtn--icon vbtn--md chat-thread__back';
    b.setAttribute('data-chat-back','');b.setAttribute('aria-label','Back to conversations');b.innerHTML=CARET;h.insertBefore(b,h.firstChild);
  });
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-chat-back]');if(!b)return;
    var t=b.closest('.chat-thread'),box=t&&t.parentElement;if(!t)return;
    e.preventDefault();t.hidden=true;
    [].forEach.call(box.querySelectorAll(':scope>[data-state-show~="list"]'),function(p){p.hidden=false;});
    var row=document.querySelector('.chat-list .chat-item.is-active'),list=document.querySelector('.chat-list');
    if(list)list.hidden=false;
    [].forEach.call(document.querySelectorAll('.chat-list .chat-item.is-active'),function(a){a.classList.remove('is-active');});
    var f=row||(list&&list.querySelector('.chat-item'));if(f)f.focus();
  });
})();
/* === Calendar: date picker (.mcal--picker: booking/slot, added, reschedule, and the popover of the date fields and the
   date-range filter; components.css "Month calendar" > "Date picker") ===
   The month view's grid (.mcal__dow + .mcal__weeks > .mcal__week > .mcal__day[data-date] > button.mcal__date), built here from the
   card's data so the month can turn:
     data-today / data-min / data-max  "YYYY-MM-DD": today ring; days before min / after max are disabled; ‹ › stop at those months
     data-selected   the picked day (filled circle)            data-month "YYYY-MM": first month shown (default: selected, else today)
     data-mode="range" two ends instead of one day (data-from / data-to preselect): the first click sets the start, the second the end;
                     days between carry .is-range, hover / focus previews the band; "mcal-pick" detail {from, to}
     data-week-start "0" Sunday (default, as the month view) | "1" Monday: the weekday row (rebuilt here) and the blanks follow it
     data-slots      JSON {"YYYY-MM-DD":["07:00 PM",…]}: a day with slots = .mcal__day--open + green mark; others have no slots
     data-leave      "YYYY-MM-DD,…": tutor on leave = disabled + orange mark
   Cells carry data-label ("Thursday, November 26, 2026") and data-slots ("07:00 PM,08:30 PM"); blanks pad the first / last week.
   Pick: click / Enter / Space on an enabled day → .is-selected (aria-selected) + a bubbling "mcal-pick" event,
         detail {date, label, slots[], has, cell}. Disabled days do nothing.
   Keys: arrows move focus a day / a week (skipping disabled days, turning the month at its edges), PageUp / PageDown a month,
         Home / End the first / last enabled day of the week.
   API:  card.mcal = {pick(key), clear(), show('YYYY-MM'), shown(), selected(), focus(key)}; the ?state= handlers ("States: booking") use it.
   Popover (.mcal--popover): the same card floating at a field, built here for two fields (no legend):
   Date field (.date-field, .mcal--field): every input.profile-input[type=date]. The input is wrapped with a calendar icon and shows
   "Oct 6, 2026"; input.value still reads and writes "YYYY-MM-DD" (own value property), input + change fire on a pick.
   min / max / disabled are respected, no min = past days allowed. Monday first, six weeks with the days of the months around
   (data-outside). Under the grid: .mcal__foot with Clear (not on required fields: [required] or a .bx-field__req in the label) and Today;
   data-quick on the input = the pills Today / Tomorrow / Next Monday (.mcal__quick, [data-mcal-quick]) instead of Today.
   Placement: pinned to the viewport via --mcal-pop-top / -left / -width / -maxh; .mcal--popover-up when it opens above. It never
   covers the input: below, else above; when neither fits, opening scrolls the field up to make room below, and a calendar that
   still does not fit takes the roomier side and scrolls inside. Phone tab bar and sticky footers stay clear.
   Date-range filter (.input-range): read-only text "Dec 1 – 12", data-from / data-to on the field, range mode, Sunday first,
   right-aligned, a clear ×, pills This week / This month / Last 30 days; it closes on the second day. Placement: below;
   .mcal--popover-up when only the space above fits; .mcal--popover-fixed when neither side fits.
   Open: click, or Enter / Space / ArrowDown on the field. Close: pick, Escape (focus back to the field), outside click (UI.dismiss).
   card.mcalClose(back) closes it from a state handler. */
(function(){
  var WDL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var iso=UI.iso,add=UI.addDays;
  var parse=function(k){var m=/^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(k||'');return m?new Date(+m[1],m[2]-1,+(m[3]||1)):null;};
  var full=function(d){return WDL[d.getDay()]+', '+MONL[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear();};
  var esc=function(t){return String(t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');};
  var CAL='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z"/></svg>';
  var CHEV_L='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z"/></svg>';
  var CHEV_R='<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="m181.66 133.66l-80 80a8 8 0 0 1-11.32-11.32L164.69 128L90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32"/></svg>';
  function init(root){
    var weeks=root.querySelector('.mcal__weeks');if(root.mcal||!weeks)return;
    var title=root.querySelector('.block__title'),prev=root.querySelector('[data-mcal-prev]'),next=root.querySelector('[data-mcal-next]');
    var A=function(n){return root.getAttribute('data-'+n)||'';};
    var today=A('today')||iso(new Date()),min=A('min'),max=A('max'),range=A('mode')==='range',from=range?A('from')||null:null,to=range?A('to')||null:null,hover=null,sel=range?from:A('selected')||null,slots={},ws=A('week-start')==='1'?1:0,outside=root.hasAttribute('data-outside');
    try{slots=JSON.parse(A('slots')||'{}')||{};}catch(e){slots={};}
    var leave=A('leave').split(/[\s,]+/).filter(Boolean);
    var shown=parse(A('month'))||parse((sel||today).slice(0,7));
    var list=function(k){var v=slots[k];return Array.isArray(v)?v:(v?String(v).split(','):[]);};
    var isLeave=function(k){return leave.indexOf(k)>-1;};
    var off=function(k){return !!((min&&k<min)||(max&&k>max)||isLeave(k));};
    var mk=function(d){return iso(d).slice(0,7);};
    var col=function(d){return (d.getDay()-ws+7)%7;};
    var dow=root.querySelector('.mcal__dow');
    if(dow){var hd='';for(var j=0;j<7;j++){var w=WDL[(j+ws)%7];hd+='<span class="mcal__dow-cell" role="columnheader"><abbr title="'+w+'">'+w.slice(0,3)+'</abbr></span>';}dow.innerHTML=hd;}
    /* range: the band runs from the start to the end, or to the day under the pointer while only the start is set */
    function picked(k){return range?k===from||k===to:k===sel;}
    function band(k){var b=to||(hover&&from&&hover>from?hover:null);if(!range||!from||!b||b===from||k<from||k>b)return '';return ' is-range'+(k===from?' is-range-start':'')+(k===b?' is-range-end':'');}
    function day(d,out){
      var k=iso(d),n=list(k),lv=isLeave(k),dis=off(k),now=k===today,on=picked(k);
      var cls='mcal__day'+(out?' mcal__day--out':'')+(n.length&&!dis?' mcal__day--open':'')+(lv?' mcal__day--leave':'')+(dis?' is-disabled':'')+(now?' is-today':'')+(on?' is-selected':'')+band(k);
      var note=range?(k===from?'start date':k===to?'end date':dis?'unavailable':'available'):lv?'tutor on leave':dis?'unavailable':n.length?n.length+' slot'+(n.length>1?'s':'')+' available':outside?'':'no slots';
      var mark=lv?'<span class="mcal__mark mcal__mark--leave" aria-hidden="true"></span>':(n.length&&!dis?'<span class="mcal__mark" aria-hidden="true"></span>':'');
      return '<div class="'+cls+'" role="gridcell" data-date="'+k+'" data-label="'+esc(full(d))+'" data-slots="'+esc(n.join(','))+'" aria-selected="'+(on?'true':'false')+'"'+(now?' aria-current="date"':'')+'>'
        +'<button class="mcal__date" type="button" aria-label="'+esc(full(d)+(now?', today':'')+(note?', '+note:''))+'"'+(dis?' disabled':'')+'>'+d.getDate()+mark+'</button></div>';
    }
    function render(focusKey){
      var y=shown.getFullYear(),m=shown.getMonth(),last=new Date(y,m+1,0).getDate(),cells=[],h='',i;
      /* data-outside: six full weeks, so the card keeps its height from month to month */
      if(outside){var s0=add(new Date(y,m,1),-col(new Date(y,m,1)));for(i=0;i<42;i++){var dd=add(s0,i);cells.push(day(dd,dd.getMonth()!==m));}}
      else{for(i=0;i<col(new Date(y,m,1));i++)cells.push('<div class="mcal__day mcal__day--blank" role="gridcell"></div>');
      for(i=1;i<=last;i++)cells.push(day(new Date(y,m,i)));
      while(cells.length%7)cells.push('<div class="mcal__day mcal__day--blank" role="gridcell"></div>');}
      for(i=0;i<cells.length;i+=7)h+='<div class="mcal__week" role="row">'+cells.slice(i,i+7).join('')+'</div>';
      weeks.innerHTML=h;
      if(title){[].slice.call(title.childNodes).forEach(function(n){if(n.nodeType===3)title.removeChild(n);});title.appendChild(document.createTextNode(MONL[m]+' '+y));}
      var cur=mk(shown);
      if(prev)prev.disabled=!!(min&&cur<=min.slice(0,7));
      if(next)next.disabled=!!(max&&cur>=max.slice(0,7));
      if(focusKey){var b=weeks.querySelector('[data-date="'+focusKey+'"] .mcal__date');if(b)b.focus();}
    }
    function mark(){[].forEach.call(weeks.querySelectorAll('.mcal__day[data-date]'),function(c){var k=c.getAttribute('data-date'),on=picked(k),b=band(k);
      ['is-range','is-range-start','is-range-end'].forEach(function(n){c.classList.toggle(n,(b+' ').indexOf(' '+n+' ')>-1);});
      c.classList.toggle('is-selected',on);c.setAttribute('aria-selected',on?'true':'false');});}
    function pick(k){
      if(!k||off(k))return false;
      if(range){if(!from||to||k<from){from=k;to=null;}else to=k;hover=null;}
      sel=k;var d=parse(k);if(mk(d)!==mk(shown)){shown=parse(k.slice(0,7));render();}else mark();
      if(range){root.dispatchEvent(new CustomEvent('mcal-pick',{bubbles:true,detail:{date:k,from:from,to:to}}));return true;}
      var n=list(k);
      root.dispatchEvent(new CustomEvent('mcal-pick',{bubbles:true,detail:{date:k,label:full(d),slots:n.slice(),has:n.length>0,cell:weeks.querySelector('[data-date="'+k+'"]')}}));
      return true;
    }
    function turn(dir,focusKey){shown=new Date(shown.getFullYear(),shown.getMonth()+dir,1);render(focusKey);}
    /* nearest enabled day from k in steps of `by` days, inside min / max; null when there is none */
    function seek(k,by){var d=parse(k);for(var i=0;i<62;i++){d=add(d,by);var x=iso(d);if((min&&x<min)||(max&&x>max))return null;if(!off(x))return x;}return null;}
    function go(k){if(!k)return;var d=parse(k);if(mk(d)!==mk(shown)){shown=parse(k.slice(0,7));render(k);}else{var b=weeks.querySelector('[data-date="'+k+'"] .mcal__date');if(b)b.focus();}}
    weeks.addEventListener('click',function(e){var b=e.target.closest('.mcal__date');if(!b||b.disabled)return;pick(b.parentNode.getAttribute('data-date'));});
    if(range){['mouseover','focusin'].forEach(function(ev){weeks.addEventListener(ev,function(e){var c=e.target.closest('.mcal__day[data-date]'),k=c&&c.getAttribute('data-date');if(from&&!to&&k!==hover){hover=k;mark();}});});
      weeks.addEventListener('mouseleave',function(){if(hover){hover=null;mark();}});}
    weeks.addEventListener('keydown',function(e){
      var b=e.target.closest&&e.target.closest('.mcal__date');if(!b)return;var k=b.parentNode.getAttribute('data-date');
      var step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
      if(step){e.preventDefault();go(seek(k,step));return;}
      if(e.key==='Home'||e.key==='End'){e.preventDefault();var d0=parse(k),c=col(d0),edge=iso(add(d0,e.key==='Home'?-c:6-c)),dir=e.key==='Home'?1:-1;
        var t2=!off(edge)?edge:seek(edge,dir);if(t2&&Math.abs(parse(t2)-d0)<7*864e5)go(t2);return;}
      if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();var d=parse(k),t=new Date(d.getFullYear(),d.getMonth()+(e.key==='PageUp'?-1:1),1),x=iso(t);
        var to=!off(x)?x:seek(x,1);if(to&&to.slice(0,7)===x.slice(0,7))go(to);}
    });
    if(prev)prev.addEventListener('click',function(){if(!prev.disabled)turn(-1);});
    if(next)next.addEventListener('click',function(){if(!next.disabled)turn(1);});
    root.mcal={pick:pick,clear:function(){sel=from=to=hover=null;mark();},set:function(k){sel=k||null;mark();},
      range:function(a,b){from=a;to=b;sel=b;hover=null;shown=parse(b.slice(0,7));render();},show:function(m){var d=parse(m);if(d){shown=d;render();}},
      shown:function(){return mk(shown);},selected:function(){return sel;},
      /* focus a day (or the nearest enabled one after it), turning to its month */
      focus:function(k){var to=k&&!off(k)?k:seek(k||today,1);if(to)go(to);},off:off};
    render();
  }
  [].forEach.call(document.querySelectorAll('[data-mcal-picker]'),init);

  /* Popover on the date fields and on the range filter .input-range */
  var QUICK={day:[['0','Today'],['1','Tomorrow'],['mon','Next Monday']],range:[['week','This week'],['month','This month'],['30','Last 30 days']]};
  var MD=function(d){return MONL[d.getMonth()].slice(0,3)+' '+d.getDate();};
  var span=function(a,b){a=parse(a);b=parse(b);if(+a===+b)return MD(a);return MD(a)+' – '+(a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear()?b.getDate():MD(b));};
  /* date field: text input in .date-field + icon; input.value keeps the ISO contract of type=date */
  var DV=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  function field(inp){
    var own=inp.parentNode.classList.contains('date-field'),w=own?inp.parentNode:document.createElement('div'),ic=document.createElement('span'),v=inp.value,key='';
    w.classList.add('date-field');ic.className='date-field__icon';ic.setAttribute('aria-hidden','true');ic.innerHTML=CAL;
    if(!own){inp.parentNode.insertBefore(w,inp);w.appendChild(inp);}w.appendChild(ic);
    inp.type='text';inp.autocomplete='off';inp.inputMode='none';inp.placeholder='Select a date';inp.setAttribute('role','combobox');
    Object.defineProperty(inp,'value',{configurable:true,enumerable:true,get:function(){return key;},
      set:function(x){x=String(x==null?'':x);var d=x.length===10?parse(x):null;key=d&&iso(d)===x?x:'';DV.set.call(inp,UI.dateText(key));}});
    inp.value=v;
    /* not readonly (form scripts skip readonly fields): typing, paste and drop are ignored instead */
    inp.addEventListener('beforeinput',function(e){e.preventDefault();});
    if(inp.form)inp.form.addEventListener('reset',function(){setTimeout(function(){inp.value=inp.defaultValue;});});
    return w;
  }
  [].forEach.call(document.querySelectorAll('.range-input>.input-range,input.profile-input[type=date]'),function(inp,n){
    if(inp.mcalPop)return;var rng=inp.classList.contains('input-range'),fld=!rng,quick=rng?'range':inp.hasAttribute('data-quick')?'day':'';
    var lab=fld&&inp.id?document.querySelector('label[for="'+inp.id+'"]'):null,need=fld&&(inp.required||!!(lab&&lab.querySelector('.bx-field__req')));
    var wrap=fld?field(inp):inp.parentNode,today=iso(new Date());
    var min=parse(inp.getAttribute('min'))?inp.getAttribute('min'):'',sel=fld?inp.value:'',from=rng&&inp.getAttribute('data-from')||'',to=rng&&inp.getAttribute('data-to')||'';
    if(rng){inp.type='text';inp.readOnly=true;inp.placeholder='Select dates';inp.value=from&&to?span(from,to):'';}
    var pid='mcal-pop-'+n;
    inp.setAttribute('aria-haspopup','dialog');inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-controls',pid);
    var pop=document.createElement('section');
    pop.className='block mcal mcal--picker mcal--popover'+(rng?' mcal--popover-end':' mcal--popover-fixed mcal--field');pop.id=pid;pop.hidden=true;
    pop.setAttribute('role','dialog');if(rng){pop.setAttribute('aria-label','Choose dates');pop.setAttribute('data-mode','range');if(from&&to){pop.setAttribute('data-from',from);pop.setAttribute('data-to',to);}}
    pop.setAttribute('data-mcal-picker','');pop.setAttribute('data-today',today);pop.setAttribute('data-min',min);
    if(fld){pop.setAttribute('data-week-start','1');pop.setAttribute('data-outside','');
      if(parse(inp.getAttribute('max')))pop.setAttribute('data-max',inp.getAttribute('max'));
      pop.setAttribute('aria-label',lab&&!/\?/.test(lab.textContent)?'Choose '+lab.textContent.replace(/\*/g,'').trim().toLowerCase():'Choose a date');}
    if(sel)pop.setAttribute('data-selected',sel);
    pop.innerHTML='<div class="block__header"><h2 class="block__title" id="'+pid+'-title" data-block-icon="calendar" aria-live="polite"></h2><div class="block__actions mcal__nav">'
      +'<button class="vbtn vbtn--ghost vbtn--icon vbtn--sm" type="button" data-mcal-prev aria-label="Previous month">'+CHEV_L+'</button>'
      +'<button class="vbtn vbtn--ghost vbtn--icon vbtn--sm" type="button" data-mcal-next aria-label="Next month">'+CHEV_R+'</button></div></div>'
      +'<div class="block__body mcal__body"><div class="mcal__month"><div class="mcal__grid" role="grid" aria-labelledby="'+pid+'-title"><div class="mcal__dow" role="row"></div><div class="mcal__weeks" role="rowgroup"></div></div></div>'
      +(quick?'<div class="mcal__quick">'+QUICK[quick].map(function(q){return '<button type="button" class="pill pill--md pill--outline pill--interactive" data-mcal-quick="'+q[0]+'">'+q[1]+'</button>';}).join(''):'<div class="mcal__foot">')
      +(rng||need?'':'<button type="button" class="vbtn vbtn--ghost vbtn--sm" data-mcal-clear>Clear</button>')
      +(quick?'':'<button type="button" class="vbtn vbtn--ghost vbtn--sm" data-mcal-today>Today</button>')+'</div></div>';
    wrap.appendChild(pop);init(pop);inp.mcalPop=pop;
    var cal=pop.mcal;
    function place(fit){
      var GAP=UI.tokPx(pop,'--mcal-popover-clear',8),EDGE=UI.tokPx(pop,'--mcal-popover-edge',12),r=inp.getBoundingClientRect(),vh=window.innerHeight,vw=document.documentElement.clientWidth;
      /* keep clear of sticky/fixed page headers */
      var topEdge=EDGE;[].forEach.call(document.querySelectorAll('.focus-page__bar,.web-header,.fixed-top'),function(hd){var cs=getComputedStyle(hd),b=hd.getBoundingClientRect();if((cs.position==='fixed'||cs.position==='sticky')&&b.top<=0&&b.bottom>0)topEdge=Math.max(topEdge,b.bottom+GAP);});
      if(fld){
        pop.style.setProperty('--mcal-pop-width','var(--mcal-field-w)');pop.style.setProperty('--mcal-pop-maxh','none');
        var fh=pop.offsetHeight,bot=vh-EDGE;
        /* phone tab bar, sticky CTA / step footer: the calendar ends above them */
        if(!inp.closest('dialog'))[].forEach.call(document.querySelectorAll('.dashboard-sidebar,.sticky-cta,.booking-flow__foot'),function(x){var p=getComputedStyle(x).position,b=x.getBoundingClientRect();if((p==='fixed'||p==='sticky')&&b.height&&b.top>vh/2&&!x.contains(inp))bot=Math.min(bot,b.top-GAP);});
        var dn=bot-r.bottom-GAP,above=r.top-GAP-topEdge;
        /* on open only (never on scroll): neither side fits, so scroll the field up just enough, keeping it in view */
        if(fit===true&&fh>dn&&fh>above){
          var sc=inp.parentNode;while(sc&&sc!==document.body&&!(sc.scrollHeight>sc.clientHeight&&/auto|scroll/.test(getComputedStyle(sc).overflowY)))sc=sc.parentNode;
          if(sc===document.body)sc=inp.closest('dialog')?null:document.scrollingElement;
          var by=sc?Math.ceil(Math.min(fh-dn,r.top-Math.max(topEdge,sc.getBoundingClientRect().top))):0;
          if(by>0){sc.scrollBy({top:by,behavior:'instant'});return place();}
        }
        var up=fh>dn&&above>dn,h=Math.max(0,Math.min(fh,up?above:dn));
        var ft=up?r.top-GAP-h:Math.max(topEdge,r.bottom+GAP),fl=Math.max(EDGE,Math.min(r.left,vw-pop.offsetWidth-EDGE));
        /* a transformed ancestor (opening dialog) is the box a fixed element is placed in */
        var cb=pop.offsetParent,ox=0,oy=0;if(cb&&cb!==document.body&&cb!==document.documentElement){var c=cb.getBoundingClientRect();ox=c.left+cb.clientLeft-cb.scrollLeft;oy=c.top+cb.clientTop-cb.scrollTop;}
        pop.classList.toggle('mcal--popover-up',up);
        pop.style.setProperty('--mcal-pop-top',(ft-oy)+'px');pop.style.setProperty('--mcal-pop-left',(fl-ox)+'px');pop.style.setProperty('--mcal-pop-maxh',h<fh?h+'px':'none');
        return;
      }
      pop.classList.remove('mcal--popover-up','mcal--popover-fixed');
      var h=pop.offsetHeight,below=vh-r.bottom-GAP-EDGE,above=r.top-GAP-topEdge;
      if(h<=below)return;
      if(h<=above){pop.classList.add('mcal--popover-up');return;}
      /* neither side fits: pin to the viewport, as close to the field as possible */
      pop.classList.add('mcal--popover-fixed');
      var top=Math.max(topEdge,Math.min(r.bottom+GAP,vh-h-EDGE)),left=Math.max(EDGE,Math.min(r.right-pop.offsetWidth,vw-pop.offsetWidth-EDGE));
      pop.style.setProperty('--mcal-pop-top',top+'px');pop.style.setProperty('--mcal-pop-maxh',(vh-top-EDGE)+'px');pop.style.setProperty('--mcal-pop-left',left+'px');pop.style.setProperty('--mcal-pop-width',Math.max(r.width,0)+'px');
    }
    function reflow(){if(!pop.hidden)place();}
    function open(kb){if(!pop.hidden||inp.disabled)return;pop.hidden=false;inp.setAttribute('aria-expanded','true');
      if(rng&&inp.dataset.from)cal.range(inp.dataset.from,inp.dataset.to);else if(rng)cal.clear();else cal.set(inp.value);var k=cal.selected()||(min>today?min:today);cal.show(k.slice(0,7));if(kb)cal.focus(k);
      place(true);window.addEventListener('resize',reflow);window.addEventListener('scroll',reflow,true);}
    function close(back){if(pop.hidden)return;pop.hidden=true;window.removeEventListener('resize',reflow);window.removeEventListener('scroll',reflow,true);inp.setAttribute('aria-expanded','false');if(back)inp.focus();}
    pop.mcalClose=close;
    UI.dismiss({isOpen:function(){return !pop.hidden;},inside:function(t){return wrap.contains(t)||!!(lab&&lab.contains(t));},close:close,prevent:true});
    var changed=function(){['input','change'].forEach(function(n){inp.dispatchEvent(new Event(n,{bubbles:true}));});};
    if(rng){
      var x=document.createElement('button');x.type='button';x.className='range-input__clear';x.setAttribute('aria-label','Clear dates');x.hidden=!inp.value;
      x.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      wrap.insertBefore(x,pop);
      var set=function(a,b){inp.dataset.from=a;inp.dataset.to=b;inp.value=span(a,b);x.hidden=false;changed();close(true);};
      x.addEventListener('click',function(){delete inp.dataset.from;delete inp.dataset.to;inp.value='';x.hidden=true;cal.clear();changed();close(false);inp.focus();});
      pop.addEventListener('mcal-pick',function(e){e.stopPropagation();if(e.detail.to)set(e.detail.from,e.detail.to);});
    }else{
      var put=function(k){if(k!==inp.value){inp.value=k;changed();}close(true);};
      pop.addEventListener('mcal-pick',function(e){e.stopPropagation();put(e.detail.date);});
      var clr=pop.querySelector('[data-mcal-clear]'),now=pop.querySelector('[data-mcal-today]');
      if(clr)clr.addEventListener('click',function(){put('');});
      if(now){now.disabled=cal.off(today);now.addEventListener('click',function(){cal.pick(today);});}
      wrap.addEventListener('focusout',function(e){if(e.relatedTarget&&!wrap.contains(e.relatedTarget))close(false);});
    }
    inp.addEventListener('click',function(){pop.hidden?open():close(false);});
    inp.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '||e.key==='ArrowDown'){e.preventDefault();if(pop.hidden)open(true);else cal.focus(cal.selected()||(min>today?min:today));}});
    [].forEach.call(pop.querySelectorAll('[data-mcal-prev],[data-mcal-next]'),function(b){b.addEventListener('click',function(){place();});});
    if(quick)pop.querySelector('.mcal__quick').addEventListener('click',function(e){var b=e.target.closest('[data-mcal-quick]');if(!b)return;
      var q=b.getAttribute('data-mcal-quick'),t=parse(today);
      if(rng){var a=q==='week'?add(t,-t.getDay()):q==='month'?new Date(t.getFullYear(),t.getMonth(),1):add(t,-29),z=q==='week'?add(a,6):q==='month'?new Date(t.getFullYear(),t.getMonth()+1,0):t;set(iso(a),iso(z));return;}
      var d=q==='mon'?add(t,((8-t.getDay())%7)||7):add(t,+q),k=iso(d);
      cal.pick(k<min?min:k);});
  });
})();
/* === Select: one listbox component for every form <select> (.vsel; components.css "Select") ===
   Progressive enhancement: each <select> (not [multiple], [size]>1 or [data-native]) is wrapped in .vsel; the native element stays
   in the DOM, visually hidden (.vsel__native, tabindex -1), and keeps the value: picking an option sets it and fires input + change on it,
   so form logic, validation, reset and dirty tracking keep reading the <select>. Setting select.value / selectedIndex from script,
   form.reset(), and option / attribute changes (disabled, aria-invalid, aria-describedby, required) repaint the trigger.
   Trigger   button.vsel__trigger[role=combobox] with the select's own classes (so it is the same field: height, border, error, disabled),
             labelled by the <label for>; focusing the native select (label click, validation .focus()) moves focus to it.
   Panel     .vsel__panel > ul.vsel__list[role=listbox] > li.vsel__option[role=option] (+ .vsel__group optgroup labels, .vsel__empty).
             option[data-sub="…"]: a second, smaller line under the option text, in the list and in the closed field (.vsel__sub).
             option[data-short="…"]: a shorter text for the closed trigger; the list always shows the full option text.
             option[data-flag="us"]: a round flag before the text; select[data-flag-only]: the closed trigger shows just the flag.
             The empty-valued first option is the placeholder: shown muted in the trigger, not listed. Built on first open.
             More than 10 options (or [data-select-search]): .vsel__search filter at the top, "No results" when nothing matches.
             Placement: fixed under the field, as wide as it (min --vsel-panel-min-w), --up above it when only that side fits;
             follows scroll / resize. Phones (<=767px): the panel moves into a bottom sheet built on the shared .sb-sheet markup.
   Keys      closed: ArrowDown / ArrowUp / Enter / Space / Alt+ArrowDown open; a letter opens and jumps there (type-ahead).
             open: ArrowUp / ArrowDown / Home / End / PageUp / PageDown move (skipping disabled), Enter / Space pick, Escape closes
             (focus back to the field, a surrounding <dialog> stays open), Tab picks the active row and moves on, letters type ahead
             (into the filter when there is one). Outside click closes (UI.dismiss). Disabled selects never open.
   Specimens select[data-select-demo="open"] renders the panel open in the flow (.vsel__panel--static);
             data-select-demo-query="…" prefills the filter. API: select.vsel = {open(), close(back), sync(), trigger, panel}. */
(function(){
  var CHEV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var LENS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var XM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var SEARCH_MIN=10,GAP=UI.tokPx(null,'--vsel-panel-gap',6),EDGE=UI.tokPx(null,'--vsel-panel-edge',12),seq=0;
  var P=window.HTMLSelectElement&&HTMLSelectElement.prototype;if(!P)return;
  var DV=Object.getOwnPropertyDescriptor(P,'value'),DI=Object.getOwnPropertyDescriptor(P,'selectedIndex');
  /* select.value = … / selectedIndex = … from page scripts repaint the upgraded trigger */
  if(!P._vselPatched){P._vselPatched=true;try{
    Object.defineProperty(P,'value',{configurable:true,enumerable:DV.enumerable,get:DV.get,set:function(v){DV.set.call(this,v);if(this._vselPaint)this._vselPaint();}});
    Object.defineProperty(P,'selectedIndex',{configurable:true,enumerable:DI.enumerable,get:DI.get,set:function(v){DI.set.call(this,v);if(this._vselPaint)this._vselPaint();}});
  }catch(x){}}
  var phone=function(){return !!(window.matchMedia&&window.matchMedia(BP.phone).matches);};
  var px=function(v){return Math.round(v)+'px';};
  function upgrade(sel){
    if(sel.vsel||sel.multiple||sel.size>1||sel.hasAttribute('data-native')||!sel.parentNode)return;
    var id='vsel-'+(++seq),demo=sel.getAttribute('data-select-demo')==='open';
    var wrap=document.createElement('div');wrap.className='vsel';
    sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);
    var trig=document.createElement('button');trig.type='button';trig.id=id+'-trigger';
    trig.className=(sel.className+' vsel__trigger').trim();
    trig.setAttribute('role','combobox');trig.setAttribute('aria-haspopup','listbox');trig.setAttribute('aria-expanded','false');trig.setAttribute('aria-controls',id+'-list');
    trig.innerHTML='<span class="vsel__value"></span><span class="vsel__chevron" aria-hidden="true">'+CHEV+'</span>';
    wrap.insertBefore(trig,sel);
    sel.classList.add('vsel__native');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
    var val=trig.querySelector('.vsel__value');
    var lab=sel.id?document.querySelector('label[for="'+sel.id+'"]'):null;if(!lab)lab=sel.closest('label');
    if(lab){if(!lab.id)lab.id=id+'-label';trig.setAttribute('aria-labelledby',lab.id);}
    else if(sel.getAttribute('aria-label'))trig.setAttribute('aria-label',sel.getAttribute('aria-label'));
    var panel=null,list=null,search=null,empty=null,sheet=null,rows=[],active=-1,isOpen=false,mode='',buf='',bufT=0,sheetT=0;
    var opts=function(){return [].slice.call(sel.options);};
    function addSub(el,o){var t=o&&o.getAttribute('data-sub');if(!t)return;var n=document.createElement('span');n.className='vsel__sub';n.textContent=t;el.appendChild(n);}
    var isPh=function(o){return o.index===0&&o.value==='';};
    var items=function(){return opts().filter(function(o){return !isPh(o)&&!o.hidden;});};
    function attrs(){
      trig.disabled=sel.disabled;
      ['aria-invalid','aria-describedby','aria-required'].forEach(function(a){var v=sel.getAttribute(a);if(v===null)trig.removeAttribute(a);else trig.setAttribute(a,v);});
      if(sel.required)trig.setAttribute('aria-required','true');
      if(sel.disabled&&isOpen)close(false);
    }
    function paint(){
      var o=sel.options[DI.get.call(sel)];
      var fl=o&&o.getAttribute('data-flag');
      val.textContent=o&&!(fl&&sel.hasAttribute('data-flag-only'))?o.getAttribute('data-short')||o.text:'';addSub(val,o);
      if(fl){val.insertAdjacentHTML('afterbegin',UI.flag(fl));if(sel.hasAttribute('data-flag-only'))trig.setAttribute('aria-label',sel.getAttribute('aria-label')+': '+o.text);}
      val.classList.toggle('is-placeholder',!o||isPh(o));
      rows.forEach(function(r){var on=r.opt===o;r.el.setAttribute('aria-selected',on?'true':'false');});
    }
    function build(){
      if(!panel){
        panel=document.createElement('div');panel.className='vsel__panel';panel.hidden=true;
        list=document.createElement('ul');list.className='vsel__list';list.id=id+'-list';list.tabIndex=-1;
        list.setAttribute('role','listbox');if(lab)list.setAttribute('aria-labelledby',lab.id);else if(trig.getAttribute('aria-label'))list.setAttribute('aria-label',trig.getAttribute('aria-label'));
        panel.appendChild(list);wrap.appendChild(panel);
        panel.addEventListener('mousedown',function(e){if(e.target!==search)e.preventDefault();});
        list.addEventListener('click',function(e){var li=e.target.closest('.vsel__option');if(!li)return;var i=rows.findIndex(function(r){return r.el===li;});if(i>-1&&!rows[i].opt.disabled)pick(i,true);});
        list.addEventListener('mousemove',function(e){var li=e.target.closest('.vsel__option');if(!li)return;var i=rows.findIndex(function(r){return r.el===li;});if(i>-1&&i!==active&&!rows[i].opt.disabled)setActive(i,false);});
      }
      var want=items().length>SEARCH_MIN||sel.hasAttribute('data-select-search');
      if(want&&!search){
        var sw=document.createElement('div');sw.className='vsel__search';
        sw.innerHTML='<span class="vsel__search-icon" aria-hidden="true">'+LENS+'</span><input class="vsel__search-input" type="text" autocomplete="off" spellcheck="false" placeholder="Search">';
        search=sw.querySelector('input');search.id=id+'-search';search.setAttribute('form',id+'-noform');
        search.setAttribute('role','combobox');search.setAttribute('aria-autocomplete','list');search.setAttribute('aria-expanded','true');search.setAttribute('aria-controls',id+'-list');
        search.setAttribute('aria-label','Search '+(lab?lab.textContent.replace(/\*/g,'').trim():'options'));
        ['input','change'].forEach(function(ev){search.addEventListener(ev,function(e){e.stopPropagation();if(ev==='input')filter();});});
        panel.insertBefore(sw,list);
      }else if(!want&&search){search.parentNode.remove();search=null;}
      rows=[];list.innerHTML='';
      var grp=null;
      opts().forEach(function(o){
        if(isPh(o)||o.hidden)return;
        var g=o.parentNode.tagName==='OPTGROUP'?o.parentNode:null;
        if(g&&g!==grp){var gl=document.createElement('li');gl.className='vsel__group';gl.setAttribute('role','presentation');gl.textContent=g.label;list.appendChild(gl);}
        grp=g;
        var li=document.createElement('li');li.className='vsel__option';li.id=id+'-o'+o.index;li.setAttribute('role','option');
        if(o.disabled||(g&&g.disabled))li.setAttribute('aria-disabled','true');
        li.innerHTML='<span class="vsel__option-text"></span><span class="vsel__check" aria-hidden="true">'+CHECK+'</span>';
        li.firstChild.textContent=o.text;addSub(li.firstChild,o);if(o.getAttribute('data-flag'))li.insertAdjacentHTML('afterbegin',UI.flag(o.getAttribute('data-flag')));list.appendChild(li);rows.push({el:li,opt:o,dis:o.disabled||!!(g&&g.disabled)});
      });
      empty=document.createElement('li');empty.className='vsel__empty';empty.setAttribute('role','presentation');empty.textContent='No results';empty.hidden=true;list.appendChild(empty);
      paint();
    }
    function filter(){
      var q=search?search.value.trim().toLowerCase():'',any=false;
      rows.forEach(function(r){var hit=!q||r.opt.text.toLowerCase().indexOf(q)>-1;r.el.hidden=!hit;if(hit)any=true;});
      [].forEach.call(list.querySelectorAll('.vsel__group'),function(g){var n=g.nextElementSibling,vis=false;while(n&&n.classList.contains('vsel__option')){if(!n.hidden)vis=true;n=n.nextElementSibling;}g.hidden=!vis;});
      empty.hidden=any;
      setActive(q?step(-1,1):cur(),true);
    }
    var usable=function(i){return i>-1&&i<rows.length&&!rows[i].dis&&!rows[i].el.hidden;};
    function step(from,dir,n){var i=from,last=-1;n=n||1;while(n>0){i+=dir;if(i<0||i>=rows.length)break;if(usable(i)){last=i;n--;}}return last>-1?last:(usable(from)?from:-1);}
    function cur(){var s=DI.get.call(sel);for(var i=0;i<rows.length;i++)if(rows[i].opt.index===s&&usable(i))return i;return step(-1,1);}
    function owner(){return search||(mode==='sheet'?list:trig);}
    function setActive(i,scroll){
      if(active>-1&&rows[active])rows[active].el.classList.remove('is-active');
      active=i;var o=owner();
      [trig,list,search].forEach(function(x){if(x&&x!==o)x.removeAttribute('aria-activedescendant');});
      if(i>-1){var el=rows[i].el;el.classList.add('is-active');o.setAttribute('aria-activedescendant',el.id);
        if(scroll&&el.scrollIntoView&&list.scrollHeight>list.clientHeight){var lt=list.scrollTop,t=el.offsetTop-list.offsetTop;
          if(t<lt)list.scrollTop=t;else if(t+el.offsetHeight>lt+list.clientHeight)list.scrollTop=t+el.offsetHeight-list.clientHeight;}}
      else o.removeAttribute('aria-activedescendant');
    }
    function pick(i,closeAfter){
      var r=rows[i];if(!r||r.dis)return;
      var prev=DI.get.call(sel);DI.set.call(sel,r.opt.index);paint();
      if(prev!==r.opt.index){sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));}
      if(closeAfter)close(true);
    }
    function place(){
      if(!isOpen||mode!=='pop')return;
      var r=trig.getBoundingClientRect(),vh=window.innerHeight||document.documentElement.clientHeight,vw=document.documentElement.clientWidth||window.innerWidth;
      var cap=parseFloat(getComputedStyle(panel).getPropertyValue('--vsel-panel-maxh'))||320;
      panel.style.setProperty('--vsel-maxh','none');
      var h=Math.min(panel.scrollHeight||panel.offsetHeight,cap),below=vh-r.bottom-GAP-EDGE,above=r.top-GAP-EDGE;
      var up=h>below&&above>below,room=Math.max(up?above:below,120),hh=Math.min(h,room);
      var w=Math.max(r.width,0),left=Math.max(EDGE,Math.min(r.left,vw-Math.max(w,panel.offsetWidth)-EDGE));
      panel.classList.toggle('vsel__panel--up',up);
      panel.style.setProperty('--vsel-width',px(w));panel.style.setProperty('--vsel-maxh',px(Math.min(cap,room)));
      panel.style.setProperty('--vsel-left',px(left));panel.style.setProperty('--vsel-top',px(up?r.top-GAP-hh:r.bottom+GAP));
      /* a transformed ancestor (opening dialog) shifts fixed boxes: correct by the measured offset. The panel itself is still
         scaling in from its edge, so compare points the scale leaves in place (centre line, edge at the field) */
      var b=panel.getBoundingClientRect(),dx=b.left+b.width/2-left-panel.offsetWidth/2,dy=up?b.bottom-(r.top-GAP):b.top-(r.bottom+GAP);
      if(Math.abs(dx)>1)panel.style.setProperty('--vsel-left',px(left-dx));
      if(Math.abs(dy)>1)panel.style.setProperty('--vsel-top',px((up?r.top-GAP-hh:r.bottom+GAP)-dy));
    }
    function makeSheet(){
      if(sheet)return sheet;
      sheet=document.createElement('div');sheet.className='sb-sheet vsel-sheet';sheet.hidden=true;
      sheet.innerHTML='<div class="sb-sheet__backdrop"></div><div class="sb-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="'+id+'-sheet-title"><div class="sb-sheet__grip" aria-hidden="true"></div>'
        +'<div class="sb-sheet__head"><h2 class="sb-sheet__title" id="'+id+'-sheet-title"></h2><button type="button" class="sb-sheet__close" aria-label="Close">'+XM+'</button></div></div>';
      sheet.querySelector('.sb-sheet__title').textContent=lab?lab.textContent.replace(/\*/g,'').trim():(sel.getAttribute('aria-label')||'Choose an option');
      sheet.querySelector('.sb-sheet__backdrop').addEventListener('click',function(){close(true);});
      sheet.querySelector('.sb-sheet__close').addEventListener('click',function(){close(true);});
      wrap.appendChild(sheet);return sheet;
    }
    function reflow(){place();}
    function open(how){
      if(isOpen||sel.disabled)return;
      UI.qa('.vsel.is-open > .vsel__native:not([data-select-demo])').forEach(function(o){if(o!==sel&&o.vsel)o.vsel.close(false);});
      build();isOpen=true;panel.classList.remove('vsel__panel--static');wrap.classList.add('is-open');trig.setAttribute('aria-expanded','true');
      if(search){search.value=sel.getAttribute('data-select-demo-query')||'';}
      if(how!=='static'&&wrap.closest('.ds-frame'))how='static';/* specimen frames clip fixed boxes */
      if(how==='static'){mode='static';panel.classList.add('vsel__panel--static');panel.hidden=false;}
      else if(phone()){mode='sheet';var s=makeSheet();clearTimeout(sheetT);s.querySelector('.sb-sheet__panel').appendChild(panel);panel.hidden=false;s.hidden=false;void s.offsetWidth;s.classList.add('is-open');document.documentElement.classList.add('has-sb-sheet');}
      else{mode='pop';clearTimeout(sheetT);if(sheet&&sheet.contains(panel)){wrap.insertBefore(panel,sheet);sheet.hidden=true;}panel.hidden=false;place();window.addEventListener('resize',reflow);window.addEventListener('scroll',reflow,true);}
      if(search)filter();
      setActive(search&&search.value?step(-1,1):cur(),true);
      if(how==='first')setActive(step(-1,1),true);else if(how==='last')setActive(step(rows.length,-1),true);
      if(!demo){if(search)search.focus();else if(mode==='sheet')list.focus();}
    }
    function close(back){
      if(!isOpen)return;isOpen=false;
      wrap.classList.remove('is-open');trig.setAttribute('aria-expanded','false');trig.removeAttribute('aria-activedescendant');
      if(active>-1&&rows[active])rows[active].el.classList.remove('is-active');active=-1;
      if(mode!=='sheet')panel.hidden=true;/* it leaves from where it stands: --up and --static are reset on the next open */
      window.removeEventListener('resize',reflow);window.removeEventListener('scroll',reflow,true);
      if(mode==='sheet'&&sheet){sheet.classList.remove('is-open');document.documentElement.classList.remove('has-sb-sheet');
        var p=sheet.querySelector('.sb-sheet__panel'),dur=parseFloat(getComputedStyle(p).transitionDuration)||0;sheetT=setTimeout(function(){sheet.hidden=true;panel.hidden=true;wrap.insertBefore(panel,sheet);},dur*1000);}
      if(search&&search.value){search.value='';filter();}
      mode='';if(back)trig.focus();
    }
    function typeahead(ch){
      clearTimeout(bufT);buf+=ch.toLowerCase();bufT=setTimeout(function(){buf='';},500);
      var n=rows.length,same=buf.split('').every(function(c){return c===buf[0];}),q=same?buf[0]:buf,off=same||active<0?1:0;
      for(var k=0;k<n;k++){var i=((active+off+k)%n+n)%n;if(usable(i)&&rows[i].opt.text.trim().toLowerCase().indexOf(q)===0)return i;}
      return -1;
    }
    trig.addEventListener('click',function(){if(isOpen)close(false);else open();});
    sel.addEventListener('focus',function(){if(!sel.disabled)trig.focus();});
    wrap.addEventListener('keydown',function(e){
      if(e.target!==trig&&e.target!==search&&e.target!==list)return;
      var k=e.key,printable=k.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
      if(!isOpen){
        if(sel.disabled)return;
        if(k==='ArrowDown'||k==='ArrowUp'||k==='Enter'||k===' '){e.preventDefault();open();return;}
        if(k==='Home'||k==='End'){e.preventDefault();open(k==='Home'?'first':'last');return;}
        if(printable){e.preventDefault();open();if(search){search.value=k;filter();}else{var t=typeahead(k);if(t>-1)setActive(t,true);}}
        return;
      }
      if(k==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(k==='Tab'){if(demo)return;if(usable(active))pick(active,false);close(false);return;}
      if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();if(e.altKey&&k==='ArrowUp'){if(usable(active))pick(active,true);else close(true);return;}var n=step(active,k==='ArrowDown'?1:-1);if(n>-1)setActive(n,true);return;}
      if(k==='PageDown'||k==='PageUp'){e.preventDefault();var m=step(active,k==='PageDown'?1:-1,10);if(m>-1)setActive(m,true);return;}
      if((k==='Home'||k==='End')&&e.target!==search){e.preventDefault();setActive(k==='Home'?step(-1,1):step(rows.length,-1),true);return;}
      if(k==='Enter'){e.preventDefault();if(usable(active))pick(active,true);return;}
      if(k===' '&&e.target!==search){e.preventDefault();if(usable(active))pick(active,true);return;}
      if(printable&&e.target!==search){e.preventDefault();var t2=typeahead(k);if(t2>-1)setActive(t2,true);}
    });
    UI.dismiss({isOpen:function(){return isOpen&&!demo;},inside:function(t){return wrap.contains(t)&&!(t.closest&&t.closest('.sb-sheet__backdrop'));},close:close,prevent:true});
    /* programmatic changes repaint the trigger */
    var redo=function(){if(panel)build();else paint();attrs();};
    sel._vselPaint=paint;
    sel.addEventListener('change',paint);
    if(sel.form)sel.form.addEventListener('reset',function(){setTimeout(paint,0);});
    if(window.MutationObserver)new MutationObserver(function(ms){
      var opt=ms.some(function(m){return m.type==='childList'||m.target!==sel;});
      if(opt&&panel)build();else paint();attrs();
    }).observe(sel,{attributes:true,attributeFilter:['disabled','aria-invalid','aria-describedby','required','aria-required','label','selected','hidden'],childList:true,subtree:true});
    sel.vsel={open:open,close:close,sync:redo,trigger:trig,get panel(){return panel;}};
    attrs();paint();
    if(demo)open('static');
  }
  /* Phone field: every empty .tel-country gets the country select (round flag, searchable list); a pick swaps the dial code in the field */
  var COUNTRIES="af,Afghanistan,93|al,Albania,355|dz,Algeria,213|ad,Andorra,376|ao,Angola,244|ag,Antigua and Barbuda,1268|ar,Argentina,54|am,Armenia,374|aw,Aruba,297|au,Australia,61|at,Austria,43|az,Azerbaijan,994|bs,Bahamas,1242|bh,Bahrain,973|bd,Bangladesh,880|bb,Barbados,1246|by,Belarus,375|be,Belgium,32|bz,Belize,501|bj,Benin,229|bt,Bhutan,975|bo,Bolivia,591|ba,Bosnia and Herzegovina,387|bw,Botswana,267|br,Brazil,55|io,British Indian Ocean Territory,246|bn,Brunei,673|bg,Bulgaria,359|bf,Burkina Faso,226|bi,Burundi,257|kh,Cambodia,855|cm,Cameroon,237|ca,Canada,1|cv,Cape Verde,238|bq,Caribbean Netherlands,599|ky,Cayman Islands,1|cf,Central African Republic,236|td,Chad,235|cl,Chile,56|cn,China,86|co,Colombia,57|km,Comoros,269|cd,Congo,243|cg,Congo,242|cr,Costa Rica,506|ci,Côte d'Ivoire,225|hr,Croatia,385|cu,Cuba,53|cw,Curaçao,599|cy,Cyprus,357|cz,Czech Republic,420|dk,Denmark,45|dj,Djibouti,253|dm,Dominica,1767|do,Dominican Republic,1|ec,Ecuador,593|eg,Egypt,20|sv,El Salvador,503|gq,Equatorial Guinea,240|er,Eritrea,291|ee,Estonia,372|et,Ethiopia,251|fo,Faroe Islands,298|fj,Fiji,679|fi,Finland,358|fr,France,33|gf,French Guiana,594|pf,French Polynesia,689|ga,Gabon,241|gm,Gambia,220|ge,Georgia,995|de,Germany,49|gh,Ghana,233|gi,Gibraltar,350|gr,Greece,30|gl,Greenland,299|gd,Grenada,1473|gp,Guadeloupe,590|gu,Guam,1671|gt,Guatemala,502|gn,Guinea,224|gw,Guinea-Bissau,245|gy,Guyana,592|ht,Haiti,509|hn,Honduras,504|hk,Hong Kong,852|hu,Hungary,36|is,Iceland,354|in,India,91|id,Indonesia,62|ir,Iran,98|iq,Iraq,964|ie,Ireland,353|il,Israel,972|it,Italy,39|jm,Jamaica,1876|jp,Japan,81|jo,Jordan,962|kz,Kazakhstan,7|ke,Kenya,254|ki,Kiribati,686|xk,Kosovo,383|kw,Kuwait,965|kg,Kyrgyzstan,996|la,Laos,856|lv,Latvia,371|lb,Lebanon,961|ls,Lesotho,266|lr,Liberia,231|ly,Libya,218|li,Liechtenstein,423|lt,Lithuania,370|lu,Luxembourg,352|mo,Macau,853|mk,Macedonia,389|mg,Madagascar,261|mw,Malawi,265|my,Malaysia,60|mv,Maldives,960|ml,Mali,223|mt,Malta,356|mh,Marshall Islands,692|mq,Martinique,596|mr,Mauritania,222|mu,Mauritius,230|yt,Mayotte,262|mx,Mexico,52|fm,Micronesia,691|md,Moldova,373|mc,Monaco,377|mn,Mongolia,976|me,Montenegro,382|ma,Morocco,212|mz,Mozambique,258|mm,Myanmar,95|na,Namibia,264|nr,Nauru,674|np,Nepal,977|nl,Netherlands,31|nc,New Caledonia,687|nz,New Zealand,64|ni,Nicaragua,505|ne,Niger,227|ng,Nigeria,234|kp,North Korea,850|no,Norway,47|om,Oman,968|pk,Pakistan,92|pw,Palau,680|ps,Palestine,970|pa,Panama,507|pg,Papua New Guinea,675|py,Paraguay,595|pe,Peru,51|ph,Philippines,63|pl,Poland,48|pt,Portugal,351|pr,Puerto Rico,1|qa,Qatar,974|re,Réunion,262|ro,Romania,40|ru,Russia,7|rw,Rwanda,250|kn,Saint Kitts and Nevis,1869|lc,Saint Lucia,1758|pm,Saint Pierre & Miquelon,508|vc,Saint Vincent and the Grenadines,1784|ws,Samoa,685|sm,San Marino,378|st,São Tomé and Príncipe,239|sa,Saudi Arabia,966|sn,Senegal,221|rs,Serbia,381|sc,Seychelles,248|sl,Sierra Leone,232|sg,Singapore,65|sk,Slovakia,421|si,Slovenia,386|sb,Solomon Islands,677|so,Somalia,252|za,South Africa,27|kr,South Korea,82|ss,South Sudan,211|es,Spain,34|lk,Sri Lanka,94|sd,Sudan,249|sr,Suriname,597|sz,Swaziland,268|se,Sweden,46|ch,Switzerland,41|sy,Syria,963|tw,Taiwan,886|tj,Tajikistan,992|tz,Tanzania,255|th,Thailand,66|tl,Timor-Leste,670|tg,Togo,228|to,Tonga,676|tt,Trinidad and Tobago,1868|tn,Tunisia,216|tr,Turkey,90|tm,Turkmenistan,993|tv,Tuvalu,688|ug,Uganda,256|ua,Ukraine,380|ae,United Arab Emirates,971|gb,United Kingdom,44|us,United States,1|uy,Uruguay,598|uz,Uzbekistan,998|vu,Vanuatu,678|va,Vatican City,39|ve,Venezuela,58|vn,Vietnam,84|wf,Wallis & Futuna,681|ye,Yemen,967|zm,Zambia,260|zw,Zimbabwe,263";
  UI.qa('.tel-country').forEach(function(host){
    var input=host.parentNode.querySelector('input[type=tel]'),s=document.createElement('select'),was='1';
    s.setAttribute('aria-label','Country code');s.setAttribute('data-flag-only','');
    COUNTRIES.split('|').forEach(function(x){var p=x.split(','),o=new Option(p[1]+' +'+p[2],p[2],p[0]==='us',p[0]==='us');o.setAttribute('data-flag',p[0]);s.add(o);});
    s.disabled=!!(input&&input.disabled);host.appendChild(s);
    s.addEventListener('change',function(){
      var v=input.value;input.value='+'+s.value+(v.indexOf('+'+was)===0?v.slice(was.length+1):' '+v.replace(/^\+/,''));was=s.value;
    });
  });
  UI.qa('select').forEach(upgrade);
  /* every filter row gets "Clear": hidden until a filter differs from its first state, then resets them all (.list-filter__clear) */
  UI.qa('.list-filter').forEach(function(f){
    var sels=UI.qa('select',f),q=f.querySelector('.input-search');
    if(!sels.length&&!q)return;
    var b=document.createElement('button');b.type='button';b.className='vbtn vbtn--ghost vbtn--sm list-filter__clear';b.textContent='Clear';b.setAttribute('aria-label','Clear filters');
    function first(s){var i=[].findIndex.call(s.options,function(o){return o.defaultSelected;});return i<0?0:i;}
    function paint(){b.hidden=!sels.some(function(s){return s.selectedIndex!==first(s);})&&!(q&&q.value);}
    var last=[].filter.call(f.children,function(c){return c.matches('.vsel,.page-search');}).pop();
    if(last)last.after(b);else f.appendChild(b);
    b.addEventListener('click',function(){
      sels.forEach(function(s){var i=first(s);if(s.selectedIndex===i)return;s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));});
      if(q&&q.value){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));}
      paint();var t=sels[0]&&sels[0].vsel?sels[0].vsel.trigger:q;if(t)t.focus();
    });
    f.addEventListener('change',paint);f.addEventListener('input',paint);paint();
  });
  window.vselUpgrade=upgrade;
})();
/* === Calendar: month, week and day views (.mcal on parent/learner/tutor calendar.html; components.css "Month calendar") ===
   Runs once the ?state= switch has shown or hidden the session chips. The month chips are the only session data:
   .cal-event[data-subject][data-cat][data-who][data-start][data-end] inside .mcal__day[data-date]; week, day and agenda read them,
   so the three views never disagree.
   Subject      every chip gets its category modifier (.ss-cat--N, the find-a-tutor colours) and the category icon (.cal-event__icon).
   Views        segmented control (.auth-tab, .auth-tab--active follows aria-pressed) [data-mcal-view] Month / Week / Day (also ?state=week, ?state=day). Week/Day add .mcal--week/.mcal--day,
                hide .mcal__month and build .mcal-time; prev/next move by a week or a day and the title follows
                (Month "Thursday, November 26, 2026" when today is in the shown month, else "November 2026"; Week "November 22 – 28, 2026";
                Day "Thursday, November 26, 2026"; phones abbreviate weekday and month). Blocks copy the chip's link and data-* (not data-state-*).
   Day select   a .mcal__date click marks its cell .is-selected (aria-selected) and narrows the agenda to that day;
                a second click (or "Show month") shows the whole month again. "Today" selects today's cell / jumps to today.
   Agenda       .mcal__agenda (shown on phones): the visible chips grouped by day, cloned as .cal-event--row (month, and the 7 days of Week).
   Empty        no visible chip → the .mcal__empty card (month) or its copy .mcal-time__empty (week / day).
   Today/now    ONE source for the whole calendar: [data-today="YYYY-MM-DD"] + [data-now="HH:MM"] on the card (defaults: the .is-today cell,
                16:20). It sets .is-today on that cell (teal circle + 1px teal frame), the today column in Week/Day, the now line, and every
                chip's status: before now = .cal-event--done, today and spanning now = .cal-event--live, later = upcoming (markup classes are
                overwritten). Month: a .mcal__now marker (dot + 1px line + "4:20p") sits among today's chips in time order. Week/Day containing
                today scroll the now line into view.
   Compact      on phones the grid chips are dots: they leave the tab order (the agenda rows carry the links).
   Detail       a click on a chip, agenda row or block opens the shared #booking-detail modal (Booking extras, "Calendar: a session …").
   Markup       built by the "mcal" part (top of this file) from <template data-part="mcal">; chips carry data-date. */
(function(){
  var cal=document.querySelector('[data-mcal]');if(!cal)return;
  var S=window.ssState||{is:function(){return false;}};
  var CATS=['English and Writing','General (K-8)','Languages','Math','Science','Social Studies & History','Technology & Programming','Test Prep'];
  var agenda=cal.querySelector('[data-mcal-agenda]'),empty=cal.querySelector('.mcal__empty'),todayBtn=cal.querySelector('.mcal__today');
  var title=cal.querySelector('.block__title'),monthTitle=((title&&title.textContent)||'').trim(),month=monthTitle.split(/\s+/)[0]||'this month';
  var monthBox=cal.querySelector('.mcal__month'),nav=cal.querySelector('.mcal__nav');
  var prevBtn=nav&&nav.querySelector('[aria-label^="Previous"]'),nextBtn=nav&&nav.querySelector('[aria-label^="Next"]');
  var views=[].slice.call(cal.querySelectorAll('[data-mcal-view]'));
  var WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WDL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var H0=8,H1=22,phone=window.matchMedia(BP.phone);
  var view='month',anchor=null,selDay=null;
  var pad=function(n){return (n<10?'0':'')+n;};
  var keyOf=UI.iso;
  var parse=function(k){var p=k.split('-');return new Date(+p[0],+p[1]-1,+p[2]);};
  var add=UI.addDays;
  var mins=function(t){var p=String(t||'').split(':');return (+p[0]||0)*60+(+p[1]||0);};
  var hm=function(m){var h=Math.floor(m/60),mm=m%60;return {t:(h%12||12)+(mm?':'+pad(mm):''),ap:h>=12?'PM':'AM'};};
  var range=function(a,b){var x=hm(a),y=hm(b);return x.t+(x.ap===y.ap?'':' '+x.ap)+' – '+y.t+' '+y.ap;};
  var icon=function(cat,cls){return window.veCatIcon?window.veCatIcon(cat,cls):'';};
  /* subject colour + icon on every chip; the label text gets its own span so it ellipsizes */
  [].forEach.call(cal.querySelectorAll('.cal-event'),function(c){
    var cat=c.getAttribute('data-cat'),ci=CATS.indexOf(cat);if(ci>=0)c.classList.add('ss-cat--'+(ci+1));
    [].slice.call(c.childNodes).forEach(function(n){if(n.nodeType===3&&n.textContent.trim()){var sp=document.createElement('span');sp.className='cal-event__text';sp.textContent=n.textContent;c.replaceChild(sp,n);}});
    if(cat&&!c.querySelector('.cal-event__icon'))c.insertAdjacentHTML('afterbegin',icon(cat,'cal-event__icon'));});
  var days=function(){return [].slice.call(cal.querySelectorAll('.mcal__day'));};
  var chips=function(d){return [].filter.call(d.querySelectorAll('.mcal__events .cal-event'),function(c){return !c.hidden;});};
  var dateOf=function(d){return parse(d.getAttribute('data-date'));};
  var cellOf=function(k){return cal.querySelector('.mcal__day[data-date="'+k+'"]');};
  /* the single "today" + "now" of the calendar */
  var TODAY=cal.getAttribute('data-today')||(function(){var t=cal.querySelector('.mcal__day.is-today');return t?t.getAttribute('data-date'):keyOf(new Date());})();
  var NOW=mins(cal.getAttribute('data-now')||'16:20');
  var todayKey=function(){return TODAY;};
  function markToday(){days().forEach(function(d){var on=d.getAttribute('data-date')===TODAY;d.classList.toggle('is-today',on);
    if(on)d.setAttribute('aria-current','date');else d.removeAttribute('aria-current');});}
  markToday();
  function span(c){var s=mins(c.getAttribute('data-start')),e=c.getAttribute('data-end')?mins(c.getAttribute('data-end')):s+60;return {s:s,e:Math.max(e,s+15)};}
  /* done / live / upcoming follow today + now, whatever the markup says */
  function setStatus(){[].forEach.call(cal.querySelectorAll('.mcal__day .cal-event[data-start]'),function(c){
    var k=c.closest('.mcal__day').getAttribute('data-date'),x=span(c);
    c.classList.toggle('cal-event--done',k<TODAY||(k===TODAY&&x.e<=NOW));c.classList.toggle('cal-event--live',k===TODAY&&x.s<=NOW&&NOW<x.e);});}
  /* month: the now marker among today's chips, in time order */
  function nowMark(){var d=cellOf(TODAY);if(!d||d.querySelector('.mcal__now'))return;
    var box=d.querySelector('.mcal__events');if(!box){box=document.createElement('div');box.className='mcal__events';d.appendChild(box);}
    var m=document.createElement('span'),f=hm(NOW);m.className='mcal__now';m.setAttribute('aria-hidden','true');
    m.innerHTML='<span class="mcal__now-time"></span>';m.firstChild.textContent=f.t+(f.ap==='PM'?'p':'a');
    var after=[].filter.call(box.querySelectorAll('.cal-event[data-start]'),function(c){return span(c).s>NOW;})[0]||box.querySelector('.cal-more');
    box.insertBefore(m,after||null);}
  function sessionsOn(k){var d=cellOf(k);if(!d)return [];
    return chips(d).map(function(c){var x=span(c);x.el=c;return x;})
      .sort(function(a,b){return a.s-b.s;});}
  function weekKeys(d){var a=add(d,-d.getDay()),out=[];for(var i=0;i<7;i++)out.push(keyOf(add(a,i)));return out;}
  /* title + prev/next labels */
  function fullDate(d){var sh=phone.matches;return (sh?WD:WDL)[d.getDay()]+', '+(sh?MON:MONL)[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear();}
  function shownMonth(){var d=days().filter(function(x){return !x.classList.contains('mcal__day--out');})[0];return d?d.getAttribute('data-date').slice(0,7):null;}
  function setTitle(){if(!title)return;var txt=monthTitle,M=phone.matches?MON:MONL;
    if(view==='month'){if(TODAY.slice(0,7)===shownMonth())txt=fullDate(parse(TODAY));}
    else if(view==='week'){var a=add(anchor,-anchor.getDay()),b=add(a,6);
      txt=M[a.getMonth()]+' '+a.getDate()+' – '+(a.getMonth()===b.getMonth()?'':M[b.getMonth()]+' ')+b.getDate()+', '+b.getFullYear();
      if(a.getFullYear()!==b.getFullYear())txt=M[a.getMonth()]+' '+a.getDate()+', '+a.getFullYear()+' – '+M[b.getMonth()]+' '+b.getDate()+', '+b.getFullYear();}
    else if(view==='day')txt=fullDate(anchor);
    [].slice.call(title.childNodes).forEach(function(n){if(n.nodeType===3)title.removeChild(n);});
    title.appendChild(document.createTextNode(txt));
    var u=view==='month'?'month':view;
    if(prevBtn)prevBtn.setAttribute('aria-label','Previous '+u);if(nextBtn)nextBtn.setAttribute('aria-label','Next '+u);}
  /* agenda (phones) */
  function agendaFor(keys,heading,withAll,keepEmpty){
    agenda.textContent='';agenda.hidden=false;var tk=todayKey();
    var head=document.createElement('div');head.className='mcal__agenda-head';
    var h=document.createElement('h2');h.className='mcal__agenda-title';h.textContent=heading;head.appendChild(h);
    if(withAll){var all=document.createElement('button');all.type='button';all.className='vbtn vbtn--ghost vbtn--sm';all.textContent='Show month';
      all.addEventListener('click',function(){pick(null);});head.appendChild(all);}
    agenda.appendChild(head);
    var ul=document.createElement('ul');ul.className='mcal__agenda-list';
    keys.forEach(function(k){
      var dt=parse(k),li=document.createElement('li');li.className='mcal__agenda-day'+(k===tk?' is-today':'');
      li.innerHTML='<span class="mcal__agenda-date"><span class="mcal__agenda-wd"></span><span class="mcal__agenda-num"></span></span><div class="mcal__agenda-events"></div>';
      li.querySelector('.mcal__agenda-wd').textContent=WD[dt.getDay()];li.querySelector('.mcal__agenda-num').textContent=dt.getDate();
      var box=li.querySelector('.mcal__agenda-events'),ss=sessionsOn(k);
      if(!ss.length){if(!keepEmpty&&keys.length>1)return;var p=document.createElement('p');p.className='mcal__agenda-none';p.textContent='No sessions on this day.';box.appendChild(p);}
      ss.forEach(function(x){var k2=x.el.cloneNode(true);
        ['hidden','id','tabindex','data-state-click','data-state-show','data-state-hide','data-state-class'].forEach(function(a){k2.removeAttribute(a);});
        k2.classList.add('cal-event--row');box.appendChild(k2);});
      ul.appendChild(li);});
    agenda.appendChild(ul);}
  /* week / day time grid */
  var time=document.createElement('div');time.className='mcal-time';time.hidden=true;
  time.innerHTML='<div class="mcal-time__head"><span class="mcal-time__corner" aria-hidden="true"></span></div><div class="mcal-time__scroll"><div class="mcal-time__grid"></div></div>';
  var tHead=time.querySelector('.mcal-time__head'),tGrid=time.querySelector('.mcal-time__grid');
  var tEmpty=null,tEmptyTitle=null;
  if(empty){tEmpty=empty.cloneNode(true);tEmpty.removeAttribute('data-state-show');tEmpty.classList.add('mcal-time__empty');tEmpty.hidden=true;
    tEmptyTitle=tEmpty.querySelector('.mcal__empty-title');time.appendChild(tEmpty);}
  /* X on the floating "No sessions" banner: gone in every view until reload; focus goes to Today (phones hide it: to the view tabs) */
  cal.addEventListener('click',function(e){if(!e.target.closest('[data-mcal-empty-close]'))return;
    cal.classList.add('mcal--empty-closed');var to=[todayBtn].concat([].slice.call(cal.querySelectorAll('[data-mcal-view]'))).filter(function(b){return b&&b.offsetParent;})[0];if(to)to.focus();});
  if(monthBox)monthBox.parentNode.insertBefore(time,monthBox.nextSibling);
  function lanes(list){var cl=[],ends=[],cEnd=-1;
    function flush(){cl.forEach(function(x){x.n=ends.length;});cl=[];ends=[];cEnd=-1;}
    list.forEach(function(x){if(cl.length&&x.s>=cEnd)flush();var i=0;while(i<ends.length&&ends[i]>x.s)i++;ends[i]=x.e;x.lane=i;cl.push(x);cEnd=Math.max(cEnd,x.e);});
    flush();return list;}
  function block(x){
    var c=x.el,isA=c.tagName==='A',b=document.createElement(isA?'a':'button');
    if(isA)b.setAttribute('href',c.getAttribute('href'));else b.type='button';
    [].forEach.call(c.attributes,function(a){if(/^data-(?!state-)/.test(a.name))b.setAttribute(a.name,a.value);});
    var live=c.classList.contains('cal-event--live'),done=c.classList.contains('cal-event--done');
    b.className='mcal-time__ev'+(live?' mcal-time__ev--live':'')+(done?' mcal-time__ev--done':'')+(x.e-x.s<=30?' mcal-time__ev--short':'');
    [].forEach.call(c.classList,function(n){if(/^ss-cat--/.test(n))b.classList.add(n);});
    var s=Math.max(x.s,H0*60),e=Math.max(Math.min(x.e,H1*60),s+15);
    b.style.setProperty('--start',String(s-H0*60));b.style.setProperty('--dur',String(e-s));
    b.style.setProperty('--lane',String(x.lane));b.style.setProperty('--lanes',String(x.n));
    var subj=c.getAttribute('data-subject')||'',who=c.getAttribute('data-who')||'',rg=range(x.s,x.e);
    var ic=icon(c.getAttribute('data-cat'),'mcal-time__icon'),sj='<span class="mcal-time__subj"></span>',day=view==='day',sc=c.hasAttribute('data-school')?UI.schoolPill:'';
    b.innerHTML=day?'<span class="mcal-time__tile">'+ic+'</span><span class="mcal-time__body"><span class="mcal-time__title">'+sj+(live?'<span class="pill pill--sm pill--success">Live now</span>':'')+sc+'</span><span class="mcal-time__meta"></span></span>'
      :ic+'<span class="mcal-time__body">'+sj+sc+'<span class="mcal-time__meta"></span><span class="mcal-time__who"></span></span>';
    b.querySelector('.mcal-time__subj').textContent=subj||who;
    b.querySelector('.mcal-time__meta').textContent=day?rg+(who?' · with '+who:''):rg;
    if(!day)b.querySelector('.mcal-time__who').textContent=subj?who:'';
    b.setAttribute('aria-label',[subj,sc?'school session':'',who,rg].filter(Boolean).join(', ')+(live?', live now':done?', completed':''));
    if(view==='day'){var act=document.createElement('span');act.className='mcal-time__act vbtn vbtn--sm '+(live?'vbtn--primary':'vbtn--secondary');
      act.setAttribute('aria-hidden','true');act.textContent=live?'Join':'View details';b.appendChild(act);}
    return b;}
  function buildTime(keys){
    var tk=todayKey(),now=NOW,total=0;
    [].slice.call(tHead.querySelectorAll('.mcal-time__dh')).forEach(function(n){tHead.removeChild(n);});
    tGrid.textContent='';
    var g=document.createElement('div');g.className='mcal-time__gutter';g.setAttribute('aria-hidden','true');
    for(var h=H0;h<H1;h++){var l=document.createElement('span');l.className='mcal-time__hour';var f=hm(h*60);l.textContent=f.t+' '+f.ap;g.appendChild(l);}
    tGrid.appendChild(g);
    keys.forEach(function(k){
      var d=parse(k),we=d.getDay()===0||d.getDay()===6,isT=k===tk;
      var dh=document.createElement('div');dh.className='mcal-time__dh'+(isT?' is-today':'')+(we?' is-weekend':'');
      dh.innerHTML='<span class="mcal-time__wd"></span><span class="mcal-time__num"></span>';
      dh.firstChild.textContent=(view==='day'?WDL:WD)[d.getDay()];dh.lastChild.textContent=d.getDate();
      if(isT)dh.setAttribute('aria-current','date');tHead.appendChild(dh);
      var col=document.createElement('div');col.className='mcal-time__col'+(isT?' is-today':'');
      col.setAttribute('role','group');col.setAttribute('aria-label',d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}));
      var list=lanes(sessionsOn(k));total+=list.length;
      list.forEach(function(x){col.appendChild(block(x));});
      if(isT&&now>=H0*60&&now<=H1*60){var nl=document.createElement('span');nl.className='mcal-time__now';nl.setAttribute('aria-hidden','true');
        nl.style.setProperty('--start',String(now-H0*60));col.appendChild(nl);}
      tGrid.appendChild(col);});
    if(tEmpty){tEmpty.hidden=total>0;if(tEmptyTitle)tEmptyTitle.textContent=view==='week'?'No sessions this week':'No sessions on this day';}
    return total;}
  function render(){
    cal.classList.toggle('mcal--week',view==='week');cal.classList.toggle('mcal--day',view==='day');
    views.forEach(function(b){var on=b.getAttribute('data-mcal-view')===view;b.classList.toggle('auth-tab--active',on);b.setAttribute('aria-pressed',on?'true':'false');});
    if(monthBox)monthBox.hidden=view!=='month';time.hidden=view==='month';
    setTitle();
    if(view==='month'){
      var sel=selDay,any=days().some(function(d){return chips(d).length;});
      if(empty&&!any)empty.hidden=false;
      if(!agenda)return;
      if(!any&&!sel){agenda.textContent='';agenda.hidden=true;return;}
      agendaFor(sel?[sel.getAttribute('data-date')]:days().filter(function(d){return chips(d).length;}).map(function(d){return d.getAttribute('data-date');}),
        sel?dateOf(sel).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}):'Sessions in '+month,!!sel,true);
      return;}
    var keys=view==='week'?weekKeys(anchor):[keyOf(anchor)],total=buildTime(keys);
    if(!agenda)return;
    if(view==='week'&&total)agendaFor(keys,'This week',false,true);else{agenda.textContent='';agenda.hidden=true;}}
  function pick(day){selDay=day||null;if(day)anchor=dateOf(day);
    days().forEach(function(d){var on=d===day;d.classList.toggle('is-selected',on);d.setAttribute('aria-selected',on?'true':'false');});render();}
  function tabs(){[].forEach.call(cal.querySelectorAll('.mcal__events .cal-event'),function(c){if(phone.matches)c.setAttribute('tabindex','-1');else c.removeAttribute('tabindex');});}
  function startDay(){var t=todayKey();if(t)return parse(t);var d=days().filter(function(x){return !x.classList.contains('mcal__day--out');})[0];return d?dateOf(d):new Date();}
  cal.addEventListener('click',function(e){
    var v=e.target.closest('[data-mcal-view]');
    if(v){view=v.getAttribute('data-mcal-view');if(selDay)anchor=dateOf(selDay);render();return;}
    var b=e.target.closest('.mcal__date');if(!b)return;var d=b.closest('.mcal__day');pick(d===selDay?null:d);});
  function step(dir){if(view==='month'||!anchor)return;anchor=add(anchor,dir*(view==='week'?7:1));render();}
  if(prevBtn)prevBtn.addEventListener('click',function(){step(-1);});
  if(nextBtn)nextBtn.addEventListener('click',function(){step(1);});
  if(todayBtn)todayBtn.addEventListener('click',function(){
    if(view!=='month'){anchor=startDay();render();return;}
    var t=cellOf(TODAY);if(t){pick(t);var b=t.querySelector('.mcal__date');if(b)b.focus();}});
  function onPhone(){tabs();setTitle();}
  if(phone.addEventListener)phone.addEventListener('change',onPhone);else if(phone.addListener)phone.addListener(onPhone);
  function init(){
    days().forEach(function(d){d.setAttribute('aria-selected','false');});markToday();setStatus();nowMark();
    anchor=startDay();view=S.is('day')?'day':S.is('week')?'week':'month';tabs();render();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(init,0);});else setTimeout(init,0);
})();
/* === Motion (components.css "Motion: micro-interactions") ===
   Tabs: when the active .auth-tab changes, the white thumb glides from the old tab to the new one. Its leading edge runs ahead and
   the trailing edge springs after it, so the thumb stretches on the way. Decoration only: the tab has already switched.
   html.has-motion: set after the first paint, so nothing pops in while a page loads. */
(function(){
  var trackOf=function(t){return t.closest&&t.closest('.auth-tab')&&t.closest('.auth-tab').parentNode;};
  function glide(e){
    var track=trackOf(e.target);if(!track)return;
    var was=UI.q('.auth-tab--active',track),dur=UI.motion('--motion-indicator');if(!was||!dur||!was.animate)return;
    var from=was.getBoundingClientRect();
    requestAnimationFrame(function(){
      var now=UI.q('.auth-tab--active',track);if(!now||now===was)return;
      var to=now.getBoundingClientRect(),right=to.left>from.left,lead=UI.motion('--motion-ease'),trail=UI.motion('--motion-spring');
      var run=function(side,d,ease){var a={},b={};a[side]=d+'px';b[side]='0px';now.animate([a,b],{duration:dur,easing:ease,pseudoElement:'::before'});};
      run('left',from.left-to.left,right?trail:lead);run('right',to.right-from.right,right?lead:trail);});
  }
  document.addEventListener('click',glide,true);
  document.addEventListener('keydown',function(e){if(/^(Arrow|Home|End)/.test(e.key))glide(e);},true);

  var ready=function(){requestAnimationFrame(function(){requestAnimationFrame(function(){document.documentElement.classList.add('has-motion');});});};
  if(document.readyState==='complete')ready();else window.addEventListener('load',ready);
})();
