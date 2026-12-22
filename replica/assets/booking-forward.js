/* Old booking pages (ten steps) forward to the three-step flow: data-to = new page, data-state = its default ?state=,
   data-map = {"old state":"new state"}. The rest of the incoming query is kept. */
(function(){
  var s=document.currentScript,q=new URLSearchParams(location.search),old=q.get('state'),map=JSON.parse(s.getAttribute('data-map')||'{}');
  var state=old?(old in map?map[old]:old):s.getAttribute('data-state');
  if(state)q.set('state',state);else q.delete('state');
  location.replace(s.getAttribute('data-to')+(String(q)?'?'+q:'')+location.hash);
})();
