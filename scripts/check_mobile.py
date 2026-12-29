"""Optional local smoke test: python scripts/check_mobile.py _site (Playwright WebKit)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import threading
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1]).resolve()
paths = [urlsplit(item.text).path for item in ET.parse(root / 'sitemap.xml').iterfind('.//{*}loc')]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(page, origin, width):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Isolate all tests from real mail, APIs and confidential files.
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin)
               else r.fulfill(json={'enabled': True}, headers={'Access-Control-Allow-Origin': '*'})
               if r.request.url.endswith('/functions/v1/kowo-nda') else r.abort())
    page.set_default_timeout(10000)
    for path in paths:
        page.goto(origin + path)
        page.evaluate('document.fonts.ready.then(()=>true)')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,path)
        assert page.locator('.kw-menu-toggle').is_visible(), (width,path)
    page.goto(origin + '/')
    page.locator('.kw-menu-toggle').tap()
    assert page.locator('.kw-mobile').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
    page.locator('.kw-menu-toggle').tap()
    for selector in ('.mx-controls [data-pick]', '.case-nav button'):
        heights = []
        for button in page.locator(selector).all():
            button.tap()
            assert button.get_attribute('aria-pressed') == 'true'
            heights.append(page.evaluate("document.querySelector('#usages').offsetHeight"))
        assert heights and len(set(heights)) == 1, (width, selector, heights)
    page.goto(origin+'/pitch/kowo-pitch-deck.html')
    for index in range(1,8):
        if index>1:
            page.locator('#next-slide').tap()
        assert page.locator('.slide:visible').get_attribute('id') == f'slide-{index}'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.goto(origin+'/ressources.html')
    page.locator('.nda-trigger').first.tap()
    assert page.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth')
    page.locator('[data-nda-close]').tap()
    assert not errors, errors
    print(width, len(paths), 'pages OK', flush=True)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(root))) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.webkit.launch(executable_path=pw.webkit.executable_path)
        for width in map(int,sys.argv[2:] or [320,375,390,393,430,844]):
            page=browser.new_page(viewport={'width':width,'height':390 if width==844 else 844},
                                  is_mobile=True,has_touch=True,reduced_motion='reduce')
            check(page,f'http://127.0.0.1:{server.server_port}',width)
            page.close()
        browser.close()
        server.shutdown()
