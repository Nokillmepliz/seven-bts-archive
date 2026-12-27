"""Public release log, responsive nav and existing notifications. Synthetic routes only."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
import functools,threading,os,json
root=Path(__file__).resolve().parent
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(root),**kwargs)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start();site=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for w in [320,390,768,1024,1320,1366,1440,1536,2560,3840]:
   ctx=browser.new_context(viewport={'width':w,'height':920},service_workers='block');ctx.route('https://**/*',lambda r:r.abort());page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(site)
   history=page.locator('#archive-release-button');menu=page.locator('.menu-toggle');dialog=page.locator('#archive-release-dialog');
   if w<=1320:menu.click();expect(history).to_be_visible()
   else:expect(history).to_be_visible()
   assert page.locator('#mainnav').evaluate('n=>n.scrollWidth<=n.clientWidth+1'),w
   history.click();expect(dialog).to_be_visible();expect(page.locator('.archive-release-entry')).to_have_count(21);expect(page.locator('.archive-release-entry').first).to_contain_text('История обновлений');expect(page.locator('.archive-release-entry').last).to_contain_text('Открытие архива SEVEN');expect(page.locator('.archive-release-entry').last.locator('time')).to_have_text('00:33 МСК');expect(page.locator('.archive-release-entry').nth(1).locator('time')).to_have_text('06:23 МСК')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),w
   assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),w
   if w in [390,1440]:page.screenshot(path=f'/tmp/seven-history-{w}.png')
   page.keyboard.press('Escape');expect(dialog).not_to_be_visible();expect(menu if w<=1320 else history).to_be_focused();expect(page.locator('#archive-release-list')).to_be_empty();expect(page.locator('.feedback-bell')).to_be_visible();expect(page.locator('.search-btn')).to_be_visible();assert not errors,errors
   ctx.close()
  # The release log fetch has no credentials, retries from errors, and renders text rather than HTML.
  ctx=browser.new_context(viewport={'width':1440,'height':900});ctx.route('https://**/*',lambda r:r.abort());calls=[]
  def feed(r):
   calls.append(r.request.headers);assert 'authorization' not in r.request.headers and 'cookie' not in r.request.headers
   if len(calls)==1:r.fulfill(status=503,body='unavailable')
   else:r.fulfill(json={'schema':1,'entries':[{'id':'synthetic','publishedAt':'2026-12-27T00:00:00Z','title':'<img onerror="alert(1)">','changes':['<b>literal</b>']}]})
  ctx.route('**/data/release-history.json',feed);page=ctx.new_page();page.goto(site);page.locator('#archive-release-button').click();expect(page.locator('.archive-release-retry')).to_be_visible();page.locator('.archive-release-retry').click();expect(page.locator('.archive-release-content h3')).to_have_text('<img onerror="alert(1)">');expect(page.locator('.archive-release-content h3 img')).to_have_count(0);page.locator('[data-release-close]').last.click();expect(page.locator('#archive-release-dialog')).not_to_be_visible();assert len(calls)==2
  browser.close()
 print('Release history: 10 widths, exact timestamps, mobile menu, modal/Escape/focus, guest view, no credentials or HTML injection, retry: PASS')
finally:server.shutdown()
