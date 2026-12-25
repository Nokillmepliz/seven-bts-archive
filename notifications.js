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
  const pop=document.createElement('section');pop.id='feedback-notifications';pop.className='bell-popover';pop.hidden=true;pop.setAttribute('aria-label','Уведомления обратной связи');header.append(pop);
  const $=(tag,cls,txt)=>{const s=document.createElement(tag);if(cls)s.className=cls;if(txt!==undefined)s.textContent=txt;return s};
  const link=(txt,href,cls)=>{const a=$('a',cls,txt);a.href=href;return a};
  const connect=()=>{const u=new URL(FEEDBACK);u.searchParams.set('connect_notifications','1');u.searchParams.set('route',validRoute(location.hash));return u.href};
  const statusLabels={new:'Новое',in_progress:'В работе',needs_info:'Нужно уточнение',done:'Выполнено',declined:'Не получится'};
  function date(raw){const d=new Date(raw);if(!Number.isFinite(d.getTime()))return '';if(Date.now()-d.getTime()<60000)return 'Только что';return d.toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
  function render(){
    const badge=bell.querySelector('.bell-count');badge.hidden=state!=='ready'||count===0;badge.textContent=count>99?'99+':String(count);bell.setAttribute('aria-label',state==='ready'&&count?'Уведомления: '+count+' новых ответов':'Уведомления');
    if(pop.hidden)return;pop.replaceChildren();
    const title=$('div','bp-title','Уведомления');if(state==='ready'&&count)title.append($('span','bp-pill',count+' новых'));pop.append(title);
    if(state==='unknown'){pop.append($('p','bp-sub','Подключи личную обратную связь, чтобы видеть новые ответы на этом устройстве.'),link('Включить уведомления',connect(),'bp-connect'));}
    else if(state==='loading'){pop.append($('p','bp-sub','Проверяем новые ответы…'));}
    else if(state==='error'){pop.append($('p','bp-sub','Не удалось проверить ответы. Попробуй позже.'));const retry=$('button','bp-retry','Обновить');retry.addEventListener('click',refresh);pop.append(retry)}
    else if(!count){pop.append($('p','bp-sub','Новых ответов пока нет.'))}
    else{const list=$('div','bp-list');for(const item of items){const card=$('div','bp-item');card.append($('span','bp-dot'));const body=$('div','bp-body');body.append($('strong','',item.count>1?'Новые ответы на обращение ('+item.count+')':'Пупсик ответила на обращение'),$('div','bp-sub','«'+item.subject+'»'),$('div','bp-time',[date(item.created_at),statusLabels[item.status]||''].filter(Boolean).join(' · ')));const url=new URL(FEEDBACK);url.searchParams.set('ticket',item.ticket_id);body.append(link('Открыть обращение →',url.href,'bp-action'));card.append(body);list.append(card)}pop.append(list)}
    pop.append(link('Все обращения',FEEDBACK,'bp-footer'));
  }
  async function refresh(){
    if(!validToken(key)||pending)return;pending=true;const g=generation,token=key;
    try{const response=await fetch(FEEDBACK+'api/archive-notifications',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(g!==generation)return;if(response.status===401){state='unknown';items=[];count=0;key='';set('');return}if(!response.ok)throw Error('unavailable');const data=await response.json();if(g!==generation)return;items=(Array.isArray(data.notifications)?data.notifications:[]).filter(x=>x&&typeof x.subject==='string'&&/^[a-f0-9-]{36}$/.test(x.ticket_id));count=Number.isSafeInteger(data.count)&&data.count>=0?data.count:0;state='ready'}
    catch{if(g===generation){state='error';items=[];count=0}}
    finally{pending=false;render()}
  }
  function close(){pop.hidden=true;bell.setAttribute('aria-expanded','false')}
  bell.addEventListener('click',()=>{pop.hidden=!pop.hidden;bell.setAttribute('aria-expanded',String(!pop.hidden));render();if(!pop.hidden)refresh()});
  document.addEventListener('click',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!bell.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){close();bell.focus()}});
  window.addEventListener('hashchange',close);
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  window.addEventListener('storage',e=>{if(e.key===STORAGE){generation++;key=get();state=validToken(key)?'loading':'unknown';items=[];count=0;render();refresh()}});
  window.addEventListener('pageshow',refresh);
  timer=setInterval(()=>{if(!document.hidden)refresh()},30000);
  render();refresh();
})();
