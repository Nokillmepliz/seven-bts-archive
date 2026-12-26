const test=require('node:test');
const assert=require('node:assert/strict');
const c=require('./public-notifications-core.js');
const event=(id,kind='news')=>({id,key:'update-'+id,kind,title:'Заголовок '+id,text:'Проверенное изменение',publishedAt:'2026-12-26T05:00:00Z',href:kind==='news'?'#news':'#tours'});
const manifest=events=>({schema:1,events});
test('strict append-only public manifest, correct public routes, no arbitrary URLs or duplicate keys',()=>{
 const e=[event(1),event(2,'tours')];
 assert.deepEqual(c.parseManifest(manifest(e)),e);
 for(const bad of [[event(2),event(1)],[event(1),event(1)],[event(1),{...event(2),key:event(1).key}],[{...event(1),href:'#tours'}],[{...event(1),href:'https://example.test/'}],[{...event(1),kind:'technical'}],[{...event(1),publishedAt:'invalid'}]])assert.equal(c.parseManifest(manifest(bad)),null);
});
test('fresh device does not notify history, new read states survive serialized reload',()=>{
 const old=[event(1),event(2,'tours')];
 let state=c.accept(c.fresh(),old);
 assert.ok(state.initialized);assert.deepEqual(state.enabled,{news:true,tours:true});
 assert.equal(old.filter(x=>c.unread(state,x)).length,0);
 const next=[...old,event(3),event(4,'tours')];
 state=c.accept(c.decode(JSON.stringify(state)),next);
 assert.deepEqual(next.filter(x=>c.unread(state,x)).map(x=>x.id),[3,4]);
 state=c.mark(state,3,next);state=c.decode(JSON.stringify(state));
 assert.deepEqual(next.filter(x=>c.unread(state,x)).map(x=>x.id),[4]);
 state=c.markAll(state,next);assert.equal(next.filter(x=>c.unread(state,x)).length,0);
 const newer=[...next,event(5)];assert.equal(c.unread(c.accept(state,newer),newer[4]),true);
});
test('disabled categories do not count, re-enable begins prospectively, stale manifests cannot reset',()=>{
 let events=[event(1),event(2,'tours')],s=c.accept(c.fresh(),events);
 s=c.setEnabled(s,'news',false,events);
 events=[...events,event(3),event(4,'tours')];s=c.accept(s,events);
 assert.equal(c.unread(s,events[2]),false);assert.equal(c.unread(s,events[3]),true);
 s=c.setEnabled(s,'news',true,events);assert.equal(c.unread(s,events[2]),false);
 const newer=[...events,event(5)];s=c.accept(s,newer);assert.ok(c.unread(s,newer[4]));
 assert.deepEqual(c.accept(s,events),s);assert.ok(c.list(s,newer).some(e=>e.id===5));
 assert.equal(c.decode('{broken').initialized,false);
});
