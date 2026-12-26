"""Public update lifecycle and existing private reply bell, synthetic data only."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
import functools,threading,os,json,re
root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
site=f'http://127.0.0.1:{server.server_port}/'
public_key='seven-archive-public-notifications-v1';private_key='seven-archive-notifications-v1'
TOKEN='0'*64;TICKET='12345678-1234-1234-1234-123456789abc'
def event(id,kind):
 return dict(id=id,key=f'test-update-{id}',kind=kind,title=f'Тест обновления {id}',text='Синтетическое содержательное изменение',publishedAt='2026-12-26T05:00:00Z',href='#news' if kind=='news' else '#tours')
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  ctx=browser.new_context(viewport={'width':1440,'height':1000},service_workers='block')
  events=[event(1,'news'),event(2,'tours')];private_calls=[];public_calls=[];reply={'status':200}
  def feed(route):
   req=route.request;public_calls.append(req.headers)
   assert 'authorization' not in req.headers and 'cookie' not in req.headers
   route.fulfill(json={'schema':1,'events':events})
  def remote(route):
   req=route.request
   if 'api/archive-notifications' in req.url:
    private_calls.append(req.headers)
    assert req.headers.get('authorization')=='Bearer '+TOKEN
    if reply['status']==401:route.fulfill(status=401,json={})
    else:route.fulfill(json={'count':2,'notifications':[dict(subject='Синтетический ответ',ticket_id=TICKET,count=2,created_at='2026-12-26T05:00:00Z',status='done')]})
   else:route.abort()
  ctx.route('**/data/public-notifications.json',feed);ctx.route(re.compile(r'^https://'),remote)
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(site+'#home');expect(page.locator('.hero')).to_be_visible()
  bell=page.locator('.feedback-bell');badge=bell.locator('.bell-count');pop=page.locator('.bell-popover')
  def opened():bell.click();expect(pop).to_be_visible()
  def refresh(n):
   page.evaluate("window.dispatchEvent(new Event('focus'))")
   if n:expect(badge).to_have_text(str(n));expect(badge).to_be_visible()
   else:expect(badge).to_be_hidden()
  def check_count(n):
   if n:expect(badge).to_have_text(str(n));expect(badge).to_be_visible()
   else:expect(badge).to_be_hidden()
  page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'{}').initialized===true",arg=public_key)
  check_count(0);assert not private_calls
  opened();expect(pop.get_by_label('Новости BTS')).to_be_checked();expect(pop.get_by_label('Концерты')).to_be_checked()
  expect(pop.locator('.bp-public-item.is-read')).to_have_count(2);expect(pop.locator('.bp-personal')).to_contain_text('Подключи личную')
  page.keyboard.press('Escape');expect(pop).to_be_hidden()
  events.extend([event(3,'news'),event(4,'tours')]);refresh(2);opened()
  expect(pop.locator('.bp-public-item:not(.is-read)')).to_have_count(2)
  pop.locator('[data-public-event="3"]').click();expect(page).to_have_url(re.compile('#news$'));check_count(1)
  page.reload();check_count(1);opened();pop.locator('[data-public-event="4"]').click();expect(page).to_have_url(re.compile('#tours$'));check_count(0)
  opened();pop.get_by_label('Новости BTS').uncheck();page.keyboard.press('Escape')
  events.extend([event(5,'news'),event(6,'tours')]);refresh(1);opened()
  expect(pop.locator('.bp-public-item:not(.is-read)')).to_have_count(1)
  expect(pop.locator('[data-public-event="5"]')).to_have_count(0)
  pop.get_by_label('Новости BTS').check();check_count(1)
  page.keyboard.press('Escape');events.append(event(7,'news'));refresh(2);opened()
  pop.get_by_role('button',name='Отметить прочитанными').click();check_count(0)
  page.reload();check_count(0);opened()
  expect(pop.get_by_label('Новости BTS')).to_be_checked();expect(pop.get_by_label('Концерты')).to_be_checked()
  page.keyboard.press('Escape');assert not private_calls
  # The existing token hash (synthetic only) remains private and route is restored.
  page.goto(site+'?connect=mock#notify='+TOKEN+'&route=home')
  expect(page).to_have_url(re.compile('#home$'));check_count(2)
  opened();expect(pop.locator('.bp-personal')).to_contain_text('Синтетический ответ')
  private_link=pop.get_by_role('link',name='Открыть обращение →')
  assert private_link.get_attribute('href').endswith('?ticket='+TICKET) and TOKEN not in private_link.get_attribute('href')
  assert page.evaluate("(k)=>localStorage.getItem(k)",private_key)==TOKEN
  assert TOKEN not in page.evaluate("(k)=>localStorage.getItem(k)",public_key)
  # Disable both public categories: private badge and content remain untouched.
  pop.get_by_label('Новости BTS').uncheck();pop.get_by_label('Концерты').uncheck();check_count(2)
  events.extend([event(8,'news'),event(9,'tours')]);refresh(2)
  expect(pop.locator('.bp-public')).to_contain_text('отключены');expect(pop.locator('.bp-personal')).to_contain_text('Синтетический ответ')
  page.keyboard.press('Escape');page.reload();check_count(2)
  opened();expect(pop.get_by_label('Новости BTS')).not_to_be_checked();expect(pop.get_by_label('Концерты')).not_to_be_checked()
  # A separate tab reads same public prefs; API/session token unchanged.
  other=ctx.new_page();other.goto(site+'#home');expect(other.locator('.feedback-bell .bell-count')).to_have_text('2')
  other.locator('.feedback-bell').click();other.locator('.bell-popover').get_by_label('Новости BTS').check()
  expect(pop.get_by_label('Новости BTS')).to_be_checked()
  # Private 401 clears only its token, never public prefs or badge.
  reply['status']=401;page.keyboard.press('Escape');events.append(event(10,'news'));refresh(1)
  page.wait_for_function("(k)=>!localStorage.getItem(k)",arg=private_key)
  assert page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).enabled",public_key)=={'news':True,'tours':False}
  opened();expect(pop.locator('.bp-personal')).to_contain_text('Подключи личную')
  # Popup width/height and controls fit on narrow and wide layouts.
  for w,h in [(320,640),(390,844),(1440,900),(3072,1920)]:
   page.set_viewport_size({'width':w,'height':h})
   box=pop.bounding_box();assert box['x']>=-1 and box['x']+box['width']<=w+1 and box['y']+box['height']<=h+1,(w,box)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not errors,errors
  assert public_calls and private_calls
  other.close();ctx.close();browser.close()
  print('PASS baseline, new public events, route/read/reload, two independent switches, multi-tab, existing private bearer/401, mobile/desktop, no token in public state/request')
finally:server.shutdown()
