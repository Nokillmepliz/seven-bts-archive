// Public archive release notes, independent of user feedback, notification state and account data.
(() => {
  'use strict';
  const button = document.getElementById('archive-release-button');
  const dialog = document.getElementById('archive-release-dialog');
  const list = document.getElementById('archive-release-list');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.getElementById('mainnav');
  if (!button || !dialog || !list) return;
  const make = (tag, cls, text) => {const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const date = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long'});
  const year = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',year:'numeric'});
  const time = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let focusTarget=button, request=0;
  function valid(e){return e && typeof e.id==='string' && e.id.length<=100 && typeof e.title==='string' && e.title.length>0 && e.title.length<=160 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(e.publishedAt) && Number.isFinite(Date.parse(e.publishedAt)) && Array.isArray(e.changes) && e.changes.length>0 && e.changes.length<=10 && e.changes.every(t=>typeof t==='string'&&t.length>0&&t.length<=500);}
  async function load(){
    const id=++request;
    list.replaceChildren(make('p','archive-release-state','Загружаю историю…'));
    try{
      const res=await fetch('data/release-history.json',{credentials:'omit',cache:'no-store'});
      if(!res.ok)throw Error('fetch');
      const data=await res.json();
      if(data.schema!==1||!Array.isArray(data.entries)||data.entries.length>300||!data.entries.every(valid)||new Set(data.entries.map(e=>e.id)).size!==data.entries.length)throw Error('schema');
      if(id!==request||!dialog.open)return;
      if(!data.entries.length){list.replaceChildren(make('p','archive-release-state','Пока нет обновлений.'));return;}
      const fragment=document.createDocumentFragment();
      [...data.entries].sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).forEach((entry,index)=>{
        const row=make('article','archive-release-entry'),when=make('div','archive-release-date'),content=make('div','archive-release-content'),instant=new Date(entry.publishedAt);
        const stamp=make('time','archive-release-time',time.format(instant)+' МСК');stamp.dateTime=instant.toISOString();stamp.title=entry.timeKind==='build'?'Время подготовки релиза':'Время коммита релиза в GitHub';
        when.append(make('strong','',date.format(instant)),make('span','',year.format(instant)),stamp);
        if(index===0)content.append(make('span','archive-release-latest','Последнее обновление'));
        content.append(make('h3','',entry.title));const ul=make('ul');for(const line of entry.changes)ul.append(make('li','',line));content.append(ul);row.append(when,content);fragment.append(row);
      });
      list.replaceChildren(fragment);list.scrollTop=0;
    }catch(error){if(id!==request||!dialog.open)return;const retry=make('button','archive-release-retry','Повторить');retry.type='button';retry.addEventListener('click',load);list.replaceChildren(make('p','archive-release-state','Не удалось загрузить историю.'),retry);}
  }
  button.addEventListener('click',()=>{
    focusTarget=nav?.classList.contains('open')?menu:button;
    if(nav?.classList.contains('open'))menu?.click();
    if(dialog.open)return;
    dialog.showModal();button.setAttribute('aria-expanded','true');dialog.querySelector('[data-release-close]').focus();load();
  });
  for(const close of dialog.querySelectorAll('[data-release-close]'))close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{request++;button.setAttribute('aria-expanded','false');list.replaceChildren();if(focusTarget?.isConnected)focusTarget.focus({preventScroll:true});});
})();
