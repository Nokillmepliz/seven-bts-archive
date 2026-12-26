(() => {
  'use strict';
  const FEEDBACK='https://seven-archive-feedback.snowyginger512.chatgpt.site/';
  const STORAGE='seven-archive-notifications-v1';
  const validToken=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
  const validRoute=t=>/^#[a-zA-Z0-9_/-]{1,120}$/.test(t)?t:'#home';
  const get=()=>{try{return localStorage.getItem(STORAGE)||''}catch{return ''}};
  const set=t=>{try{if(t)localStorage.setItem(STORAGE,t);else localStorage.removeItem(STORAGE)}catch{}};
  let key=get(), items=[], count=0, state=validToken(key)?'loading':'unknown', timer, pending=false, generation=0;
  if(location.hash.startsWith('#notify=')){
    const params=new URLSearchParams(location.hash.slice(1)), received=params.get('notify');
    if(validToken(received)){key=received;set(key);state='loading'}
    history.replaceState(null,'',location.pathname+location.search+validRoute(params.get('route')||''));
  }
  const header=document.querySelector('.top-inner'), search=document.querySelector('.search-btn');if(!header||!search)return;
  const bell=document.createElement('button');bell.className='feedback-bell';bell.type='button';bell.setAttribute('aria-label','Уведомления');bell.setAttribute('aria-expanded','false');bell.setAttribute('aria-controls','feedback-notifications');
  bell.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="url(#seven-bell-gradient)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><linearGradient id="seven-bell-gradient" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f0c5f9"/><stop offset="1" stop-color="#a1cafa"/></linearGradient></defs><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M9.8 20a2.4 2.4 0 0 0 4.4 0"/></svg><span class="bell-count" hidden></span>';
  search.before(bell);
  const pop=document.createElement('section');pop.id='feedback-notifications';pop.className='bell-popover';pop.hidden=true;pop.setAttribute('aria-label','Уведомления архива и обратной связи');header.append(pop);
  const $=(tag,cls,txt)=>{const s=document.createElement(tag);if(cls)s.className=cls;if(txt!==undefined)s.textContent=txt;return s};
  const link=(txt,href,cls)=>{const a=$('a',cls,txt);a.href=href;return a};
  const connect=()=>{const u=new URL(FEEDBACK);u.searchParams.set('connect_notifications','1');u.searchParams.set('route',validRoute(location.hash));return u.href};
  const statusLabels={new:'Новое',in_progress:'В работе',needs_info:'Нужно уточнение',done:'Выполнено',declined:'Не получится'};
  // Public archive updates and read/settings state are deliberately separate
  // from the private feedback token, API, response items and polling.
  const core=window.SEVEN_PUBLIC_CORE, publicLabels={news:'Новости BTS',tours:'Концерты'};
  const getPublic=()=>{try{return core?.decode(localStorage.getItem(core.STORAGE))}catch{return core?.fresh()}};
  let publicState=getPublic(), publicEvents=[], publicReady=false, publicPending=null;
  const writePublic=()=>{try{if(core&&publicState)localStorage.setItem(core.STORAGE,JSON.stringify(publicState))}catch{}};
  const publicCount=()=>core&&publicState?publicEvents.filter(e=>core.unread(publicState,e)).length:0;
  const embedded=core?.parseManifest(window.SEVEN_DATA?.notificationEvents);
  function acceptPublic(events){
    if(!core||!events)return;
    const max=events.at(-1)?.id||0;
    if(max<publicState.latest)return; // A cached older release must not undo newer read marks.
    publicEvents=events;publicState=core.accept(publicState,events);publicReady=true;writePublic();
  }
  if(embedded&&(publicState?.initialized||location.protocol==='file:'))acceptPublic(embedded);
  function refreshPublic(){
    if(!core||location.protocol==='file:')return Promise.resolve();
    if(publicPending)return publicPending;
    publicPending=(async()=>{
      try{
        const endpoint=new URL('data/public-notifications.json',document.baseURI);
        if(endpoint.origin!==location.origin)return;
        const response=await fetch(endpoint.href,{cache:'no-cache',credentials:'omit',referrerPolicy:'same-origin'});
        if(!response.ok)throw Error('public feed unavailable');
        const events=core.parseManifest(await response.json());
        if(!events)throw Error('invalid public feed');
        acceptPublic(events);
      }catch{if(!publicReady&&embedded)acceptPublic(embedded)}
      finally{publicPending=null;render()}
    })();
    return publicPending;
  }
  function changePublic(fn){
    if(!core||!publicState)return;
    // Read the latest device state before modifying it so tabs do not routinely
    // overwrite each other's read marks or settings.
    const stored=getPublic();if(stored?.initialized)publicState=core.accept(stored,publicEvents);
    publicState=fn(publicState);writePublic();render()
  }

  function date(raw){const d=new Date(raw);if(!Number.isFinite(d.getTime()))return '';if(Date.now()-d.getTime()<60000)return 'Только что';return d.toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
  function renderPublic(){
    const section=$('section','bp-public');section.setAttribute('aria-label','Публичные обновления архива');
    const head=$('div','bp-section-title','Обновления архива'),unread=publicCount();
    if(unread)head.append($('span','bp-pill',unread+' новых'));
    section.append(head);
    if(!core||!publicState){section.append($('p','bp-sub','Обновления пока недоступны.'));return section}
    const settings=$('div','bp-settings');settings.setAttribute('role','group');settings.setAttribute('aria-label','Настройки публичных уведомлений');
    for(const kind of core.KINDS){
      const label=$('label','bp-setting'),input=$('input','bp-switch');
      input.type='checkbox';input.checked=publicState.enabled[kind];input.dataset.focusKey='public-'+kind;
      input.addEventListener('change',async()=>{
        const on=input.checked;
        // A category being re-enabled should start from the newly checked feed,
        // not from an old cached counter representing time spent disabled.
        if(on){input.disabled=true;await refreshPublic()}
        changePublic(s=>core.setEnabled(s,kind,on,publicEvents))
      });
      label.append(input,$('span','',publicLabels[kind]));settings.append(label)
    }
    section.append(settings);
    const entries=core.list(publicState,publicEvents);
    if(!publicReady) section.append($('p','bp-sub',publicPending?'Проверяем обновления…':'Обновления пока недоступны.'));
    else if(!publicState.enabled.news&&!publicState.enabled.tours)section.append($('p','bp-sub','Публичные уведомления отключены.'));
    else if(!entries.length)section.append($('p','bp-sub','Новых обновлений пока нет.'));
    else{
      if(unread){const mark=$('button','bp-mark-all','Отметить прочитанными');mark.type='button';mark.dataset.focusKey='public-mark-all';mark.addEventListener('click',()=>changePublic(s=>core.markAll(s,publicEvents)));section.append(mark)}
      const list=$('div','bp-list bp-public-list');
      for(const item of entries){
        const isNew=core.unread(publicState,item),card=$('article','bp-item bp-public-item'+(isNew?'':' is-read'));
        const dot=$('span','bp-dot');dot.setAttribute('aria-hidden','true');card.append(dot);
        const body=$('div','bp-body');body.append($('div','bp-time',publicLabels[item.kind]+' · '+date(item.publishedAt)+(isNew?' · Новое':'')),$('strong','',item.title),$('div','bp-sub',item.text));
        const target=link(item.kind==='news'?'Открыть новости →':'Открыть концерты →',item.href,'bp-action');
        target.dataset.publicEvent=String(item.id);target.dataset.focusKey='event-'+item.id;
        target.addEventListener('click',()=>{changePublic(s=>core.mark(s,item.id,publicEvents));close()});body.append(target);
        card.append(body);list.append(card)
      }
      section.append(list)
    }
    return section
  }
  function render(){
    const newPublic=publicCount(),newPrivate=state==='ready'?count:0,total=newPublic+newPrivate;
    const badge=bell.querySelector('.bell-count');badge.hidden=total===0;badge.textContent=total>99?'99+':String(total);
    bell.setAttribute('aria-label',total?'Уведомления: '+newPublic+' обновлений архива, '+newPrivate+' личных ответов':'Уведомления');
    if(pop.hidden)return;
    const focused=document.activeElement?.dataset.focusKey;
    pop.replaceChildren();
    const title=$('div','bp-title','Уведомления');if(total)title.append($('span','bp-pill',total+' новых'));pop.append(title);
    const publicSection=renderPublic();
    const personal=$('section','bp-personal');personal.setAttribute('aria-label','Личные ответы обратной связи');
    const personalTitle=$('div','bp-section-title','Личные ответы');if(newPrivate)personalTitle.append($('span','bp-pill',newPrivate+' новых'));personal.append(personalTitle);
    if(state==='unknown'){personal.append($('p','bp-sub','Подключи личную обратную связь, чтобы видеть новые ответы на этом устройстве.'),link('Включить уведомления',connect(),'bp-connect'));}
    else if(state==='loading'){personal.append($('p','bp-sub','Проверяем новые ответы…'));}
    else if(state==='error'){personal.append($('p','bp-sub','Не удалось проверить ответы. Попробуй позже.'));const retry=$('button','bp-retry','Обновить');retry.addEventListener('click',refresh);personal.append(retry)}
    else if(!count){personal.append($('p','bp-sub','Новых ответов пока нет.'))}
    else{const list=$('div','bp-list');for(const item of items){const card=$('div','bp-item');card.append($('span','bp-dot'));const body=$('div','bp-body');body.append($('strong','',item.count>1?'Новые ответы на обращение ('+item.count+')':'Пупсик ответила на обращение'),$('div','bp-sub','«'+item.subject+'»'),$('div','bp-time',[date(item.created_at),statusLabels[item.status]||''].filter(Boolean).join(' · ')));const url=new URL(FEEDBACK);url.searchParams.set('ticket',item.ticket_id);body.append(link('Открыть обращение →',url.href,'bp-action'));card.append(body);list.append(card)}personal.append(list)}
    personal.append(link('Все обращения',FEEDBACK,'bp-footer'));
    if(newPrivate){publicSection.classList.add('bp-separated');pop.append(personal,publicSection)}
    else{personal.classList.add('bp-separated');pop.append(publicSection,personal)}
    if(focused)Array.from(pop.querySelectorAll('[data-focus-key]')).find(el=>el.dataset.focusKey===focused)?.focus({preventScroll:true})
  }
  async function refresh(){
    if(!validToken(key)||pending)return;pending=true;const g=generation,token=key;
    try{const response=await fetch(FEEDBACK+'api/archive-notifications',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(g!==generation)return;if(response.status===401){state='unknown';items=[];count=0;key='';set('');return}if(!response.ok)throw Error('unavailable');const data=await response.json();if(g!==generation)return;items=(Array.isArray(data.notifications)?data.notifications:[]).filter(x=>x&&typeof x.subject==='string'&&/^[a-f0-9-]{36}$/.test(x.ticket_id));count=Number.isSafeInteger(data.count)&&data.count>=0?data.count:0;state='ready'}
    catch{if(g===generation){state='error';items=[];count=0}}
    finally{pending=false;render()}
  }
  function close(){pop.hidden=true;bell.setAttribute('aria-expanded','false')}
  bell.addEventListener('click',()=>{pop.hidden=!pop.hidden;bell.setAttribute('aria-expanded',String(!pop.hidden));render();if(!pop.hidden){refresh();refreshPublic()}});
  document.addEventListener('click',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!bell.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){close();bell.focus()}});
  window.addEventListener('hashchange',close);
  window.addEventListener('focus',()=>{refresh();refreshPublic()});document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();refreshPublic()}});
  window.addEventListener('storage',e=>{if(e.key===STORAGE){generation++;key=get();state=validToken(key)?'loading':'unknown';items=[];count=0;render();refresh()}});
  window.addEventListener('storage',e=>{if(core&&e.key===core.STORAGE){publicState=getPublic();if(publicReady)publicState=core.accept(publicState,publicEvents);render()}});
  window.addEventListener('pageshow',()=>{refresh();refreshPublic()});
  timer=setInterval(()=>{if(!document.hidden)refresh()},30000);
  setInterval(()=>{if(!document.hidden)refreshPublic()},5*60*1000);
  render();refresh();refreshPublic();
})();
