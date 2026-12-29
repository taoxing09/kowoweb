"""Regression guard for the shared navigation and footer."""
from pathlib import Path
from html.parser import HTMLParser
import re,sys
r=Path(sys.argv[1])
pages=['index.html','produit.html','confiance.html','partenaires.html','ressources.html','legal/conformite.html','legal/mentions.html','legal/privacy.html','legal/cgu.html','brand-book.html','pitch/kowo-pitch-deck.html','en/index.html','en/product.html','en/trust.html','en/partners.html','en/resources.html','en/pitch.html']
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
        assert s.count('class="vmodule"')==4 and s.count('class="mx-slide"')==4 and 'vdevice' not in s
        assert 'kowo-app-screenshot' not in s and 'kw-screen' not in s
    if name in ('pitch/kowo-pitch-deck.html','en/pitch.html'):
        assert all(f'id="slide-{i}"' in s for i in range(1,8))
print('Pitch links, structured data and mobile views checked')
