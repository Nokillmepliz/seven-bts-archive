// Device-local public archive updates. No feedback session, token, or API data.
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEVEN_PUBLIC_CORE=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const STORAGE='seven-archive-public-notifications-v1';
 const KINDS=['news','tours'],MAX_ID=Number.MAX_SAFE_INTEGER;
 const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_ID;
 const allowedRoute={news:'#news',tours:'#tours'};
 function fresh(){return {version:1,initialized:false,enabled:{news:true,tours:true},through:{news:0,tours:0},read:[],latest:0}}
 function normalize(value){
  const state=fresh();
  if(!value||value.version!==1)return state;
  state.initialized=value.initialized===true;
  for(const kind of KINDS){
   if(typeof value.enabled?.[kind]==='boolean')state.enabled[kind]=value.enabled[kind];
   if(integer(value.through?.[kind]))state.through[kind]=value.through[kind];
  }
  state.latest=integer(value.latest)?value.latest:0;
  state.read=Array.isArray(value.read)?[...new Set(value.read.filter(n=>integer(n)&&n>0))]:[];
  return state
 }
 function decode(raw){try{return normalize(JSON.parse(raw||'null'))}catch{return fresh()}}
 function parseManifest(raw){
  if(!raw||raw.schema!==1||!Array.isArray(raw.events))return null;
  let previous=0;const keys=new Set(),events=[];
  for(const item of raw.events){
   if(!item||!integer(item.id)||item.id<=previous||!KINDS.includes(item.kind)||
      typeof item.key!=='string'||!/^[a-z0-9][a-z0-9-]{0,119}$/.test(item.key)||keys.has(item.key)||
      typeof item.title!=='string'||!item.title.trim()||item.title.length>160||
      typeof item.text!=='string'||!item.text.trim()||item.text.length>500||
      typeof item.publishedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(item.publishedAt)||
      !Number.isFinite(Date.parse(item.publishedAt))||item.href!==allowedRoute[item.kind])return null;
   keys.add(item.key);previous=item.id;
   events.push({id:item.id,key:item.key,kind:item.kind,title:item.title,text:item.text,publishedAt:item.publishedAt,href:item.href});
  }
  return events
 }
 const maximum=(events,kind)=>events.reduce((max,e)=>e.kind===kind?Math.max(max,e.id):max,0);
 function accept(state,events){
  state=normalize(state);
  const latest=events.at(-1)?.id||0;
  // A stale deployment/cache must not move any local read marker backward.
  if(latest<state.latest)return state;
  if(!state.initialized){
   for(const kind of KINDS)state.through[kind]=maximum(events,kind);
   state.initialized=true
  }
  for(const kind of KINDS)if(!state.enabled[kind])state.through[kind]=Math.max(state.through[kind],maximum(events,kind));
  state.latest=Math.max(state.latest,latest);
  const known=new Map(events.map(e=>[e.id,e]));
  state.read=state.read.filter(id=>known.has(id)&&id>state.through[known.get(id).kind]);
  return state
 }
 const unread=(state,event)=>!!state.initialized&&state.enabled[event.kind]&&event.id>state.through[event.kind]&&!state.read.includes(event.id);
 function setEnabled(state,kind,on,events){
  state=normalize(state);if(!KINDS.includes(kind))return state;
  // Re-enabling is prospective: nothing received while switched off becomes unread.
  if(state.enabled[kind]!==!!on){state.enabled[kind]=!!on;state.through[kind]=Math.max(state.through[kind],state.latest,maximum(events,kind))}
  return state
 }
 function mark(state,id,events){
  state=normalize(state);const event=events.find(e=>e.id===id);
  if(event&&unread(state,event))state.read.push(id);return state
 }
 function markAll(state,events){
  state=normalize(state);
  for(const kind of KINDS)if(state.enabled[kind])state.through[kind]=Math.max(state.through[kind],maximum(events,kind));
  return accept(state,events)
 }
 function list(state,events){
  // Never hide any unread item behind a recent-history limit.
  const enabled=events.filter(e=>state.enabled[e.kind]).reverse();
  return [...enabled.filter(e=>unread(state,e)),...enabled.filter(e=>!unread(state,e)).slice(0,12)]
 }
 return {STORAGE,KINDS,fresh,decode,normalize,parseManifest,accept,unread,setEnabled,mark,markAll,list};
});
