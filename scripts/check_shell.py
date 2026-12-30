"""Regression guard for the shared navigation and footer."""
from pathlib import Path
from html.parser import HTMLParser
import re,sys
r=Path(sys.argv[1])
pages=['index.html','produit.html','confiance.html','partenaires.html','ressources.html','legal/conformite.html','legal/mentions.html','legal/privacy.html','legal/cgu.html','brand-book.html','pitch/kowo-pitch-deck.html','en/index.html','en/product.html','en/trust.html','en/partners.html','en/resources.html','en/pitch.html']
pages += ['cycles-prives.html','communautes.html','collectes.html','marches.html','bridge.html','kowo-partners.html','en/private-cycles.html','en/communities.html','en/fundraising.html','en/markets.html','en/bridge.html','en/kowo-partners.html']
footers={}
for name in pages:
    s=(r/name).read_text()
    assert s.count('class="kw-header"')==1 and s.count('class="kw-footer"')==1,name
    assert 'fonts.googleapis.com' not in s and 'fonts.gstatic.com' not in s, name
    assert not re.search(r'<script\s+src="/assets/(?:home|page|site-shell)\.js"',s),name
    m=re.search(r'<footer class="kw-footer".*?</footer>',s,re.S)
    lang='en' if name.startswith('en/') else 'fr'
    if lang in footers: assert m.group()==footers[lang],name
    else: footers[lang]=m.group()
    assert '/legal/privacy.html' in m.group() and '/legal/mentions.html' in m.group() and 'YandaTech' in m.group(),name
for f in ('assets/jost-400.woff','assets/jost-700.woff','assets/premium.css','assets/premium.js','assets/Jost-OFL.txt'):
    assert (r/f).is_file(), f
print(f'Unified static navigation/footer and self-hosted fonts: {len(pages)} pages')
for name in pages:
    s=(r/name).read_text()
    assert s.count('>Pitch deck</a>')==2,name
    assert '↗' not in s and '👋' not in s,name
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>',s,re.S):
        __import__('json').loads(block)
    if name in ('index.html','en/index.html'):
        assert s.count('class="vmodule"')==6 and s.count('class="mx-slide"')==4 and 'vdevice' not in s
        assert 'kowo-app-screenshot' not in s and 'kw-screen' not in s
    if name in ('pitch/kowo-pitch-deck.html','en/pitch.html'):
        assert all(f'id="slide-{i}"' in s for i in range(1,8))
print('Pitch links, structured data and mobile views checked')
for path in pages:
    s=(r/path).read_text()
    assert '/assets/premium.css?v=11' in s and '/assets/premium.js?v=11' in s,path
    if 'class="v4"' in s:
        assert s.count('class="vmodule"')==6 and 'KOWO Bridge' in s and 'KOWO Partners' in s,path
    if 'class="routes"' in s:
        assert 'KOWO Family' in s and '#commerce' in s and '#finance' in s,path
    if path.endswith(('bridge.html','kowo-partners.html')):
        assert 'class="mx-stage"' not in s,path
for name in ('index.html','en/index.html','produit.html','en/product.html'):
    s=(r/name).read_text()
    stories=re.findall('aria-controls="(case-[0-9]+)"',s)
    assert len(set(stories))==7 and all(s.count(f'id="{x}"')==1 for x in stories),name
    assert s.count('class="case-art"')==7 and 'motion-app.js?v=12' in s,name
for name in ('index.html','en/index.html','pitch/kowo-pitch-deck.html','en/pitch.html'):
    assert not re.search('née au Bénin|born in Benin',(r/name).read_text(),re.I),name
assert (r/'assets/weave.svg').is_file()
# The production build must preserve the order of the client-side NDA scripts.
for name in ('ressources.html','en/resources.html'):
    text=(r/name).read_text()
    assert text.index('</dialog>') < text.index('window.KOWO_NDA_ENDPOINT =') < text.index('window.KowoNdaApi={request}') < text.index("request('availability')"),name
for name in ('partenaires.html','en/partners.html','pitch/kowo-pitch-deck.html','en/pitch.html'):
    text=(r/name).read_text()
    assert ('showSlide(' if 'pitch' in name else 'form.hidden=false') in text,name

for name in ('index.html','en/index.html'):
    home=(r/name).read_text()
    assert home.index('id="infrastructure"') < home.index('id="approche"')
    assert 'href="#infrastructure"' in home and 'id="coverage"' in home
    coverage=home.split('id="coverage"',1)[1].split('</section>',1)[0]
    assert 'YandaTech' in coverage and 'KOWO SARL' in coverage
    assert all(f'class="flag {cc}"' in coverage for cc in ('ci','sn','bj','fr'))
