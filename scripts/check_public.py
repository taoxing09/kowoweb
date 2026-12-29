"""Check build invariants without any third-party Python dependencies."""
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit,unquote
from pathlib import Path
import xml.etree.ElementTree as ET
import sys,json
root=Path(sys.argv[1] if len(sys.argv)>1 else '_site')
class Page(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.links=[];self.meta={};self.canon=[];self.alts={};self.title=0;self.h1=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if a.get('id'):self.ids.append(a['id'])
  for k in ('href','src'):
   if a.get(k):self.links.append(a[k])
  if tag=='meta' and a.get('name'):self.meta[a['name']]=a.get('content','')
  if tag=='link' and a.get('rel')=='canonical':self.canon.append(a.get('href'))
  if tag=='link' and a.get('rel')=='alternate' and a.get('hreflang'):self.alts[a['hreflang']]=a.get('href')
  if tag=='title':self.title+=1
  if tag=='h1':self.h1+=1
pages={}
for p in root.rglob('*.html'):
 doc=Page();doc.feed(p.read_text());pages[p]=doc
 def fail(msg):raise AssertionError(f'{p}: {msg}')
 if len(doc.ids)!=len(set(doc.ids)):fail('duplicate IDs')
for p,doc in pages.items():
 for link in doc.links:
  u=urlsplit(link)
  if u.scheme or u.netloc:continue
  q=urlsplit(urljoin('/'+str(p.relative_to(root)),link));t=root/unquote(q.path.lstrip('/'));t=t/'index.html' if t.is_dir() else t
  assert t.exists(),f'{p}: broken internal link {link}'
  if t in pages and q.fragment:assert unquote(q.fragment) in pages[t].ids,f'{p}: broken anchor {link}'
assert not any(p.suffix.lower() in {'.pdf','.pptx','.zip','.env','.sql'} for p in root.rglob('*') if p.is_file()),'Private files in public output'
assert (root/'favicon.ico').is_file() and (root/'robots.txt').is_file()
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
entries=[x.text for x in ET.parse(root/'sitemap.xml').findall('s:url/s:loc',ns)]
assert len(entries)==len(set(entries))
for item in entries:
 u=urlsplit(item);assert u.scheme=='https' and u.netloc=='getkowo.com';t=root/u.path.lstrip('/');t=t/'index.html' if t.is_dir() else t
 d=pages[t]; assert d.canon==[item] and d.title==1 and d.h1==1 and d.meta.get('description') and 'noindex' not in d.meta.get('robots',''),f'Invalid indexable page {item}'
 for lang,alt in d.alts.items():
  assert lang in ('fr','en','x-default') and alt in entries
  q=root/urlsplit(alt).path.lstrip('/');q=q/'index.html' if q.is_dir() else q
  assert pages[q].alts==d.alts, f'Nonreciprocal language link on {item}'
print(f'Validated {len(pages)} HTML pages, {len(entries)} sitemap URLs, internal links and private-file exclusion.')

# Universal Links must not send a query-only URL to a path-only native screen.
aasa=(root/'.well-known/apple-app-site-association').read_bytes()
assert aasa==(root/'apple-app-site-association').read_bytes()
components=json.loads(aasa)['applinks']['details'][0]['components']
from fnmatch import fnmatchcase
def routes_to_app(path):
    for rule in components:
        if fnmatchcase(path,rule['/']):
            return not rule.get('exclude',False)
    return False
assert routes_to_app('/invite/KOWO-TEST-0000')
assert not any(map(routes_to_app,['/invite/','/invite','/invite/index.html','/join/','/']))
bridge=(root/'invite/index.html').read_text()
assert bridge==(root/'join/index.html').read_text()
assert "'kowo://invite/' + encodeURIComponent(value)" in bridge and 'kowo://invite/?' not in bridge
assert 'button.href = deepLink(code)' in bridge and 'location.href = deepLink(entry.toUpperCase())' in bridge
assert "location.replace('/join/?code='" in (root/'404.html').read_text()
print('Invitation links, fallback and Apple association checked')
