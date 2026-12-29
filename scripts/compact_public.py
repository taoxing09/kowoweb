"""Inline small, page-specific assets in the built pages only, preserving order."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
for names,style,script in [
    (['pitch/kowo-pitch-deck.html','en/pitch.html'],'pitch.css','pitch.js?v=5'),
    (['partenaires.html','en/partners.html'],None,'inquiry.js?v=9'),
    (['ressources.html','en/resources.html'],'nda.css',None)
]:
    for name in names:
        page=root/name
        text=page.read_text()
        if style:
            tag=f'<link rel="stylesheet" href="/assets/{style}">'
            css=(root/'assets'/style).read_text()
            assert text.count(tag)==1 and '</style' not in css.lower() and 'url(' not in css
            text=text.replace(tag,f'<style>{css}</style>')
        if script:
            js=(root/'assets'/script.split('?')[0]).read_text()
            assert '</script' not in js.lower()
            tag=next(t for t in (f'<script defer src="/assets/{script}"></script>',f'<script src="/assets/{script}" defer></script>') if t in text)
            text=text.replace(tag,'').replace('</body>',f'<script>\n{js}\n</script>\n</body>')
        page.write_text(text)

# These scripts already ship to the browser. Preserve order and use the public URL only.
import re
config=(root/'assets/nda-config.js').read_text()
if not re.fullmatch(r"(?:\s*//[^\n]*\n)*\s*window\.KOWO_NDA_ENDPOINT\s*=\s*['\"]https://[a-z0-9-]+\.supabase\.co/functions/v1/kowo-nda['\"];\s*",config):
    raise ValueError('Unexpected public NDA endpoint configuration')
for name in ['ressources.html','en/resources.html']:
    page=root/name
    text=page.read_text()
    for file in ('nda-config.js','nda-api.js','nda.js'):
        tag=f'<script src="/assets/{file}" defer></script>'
        js=(root/'assets'/file).read_text()
        assert text.count(tag)==1 and '</script' not in js.lower()
        assert text.index(tag)>text.index('</dialog>')
        text=text.replace(tag,f'<script>\n{js}\n</script>')
    page.write_text(text)

# Combine adjacent styles in their original cascade order. URLs stay relative to /assets/.
for out,first,second in [
    ('base','page.css','accessibility.css'),
]:
    bundle=root/'assets'/f'{out}.css'
    bundle.write_text('\n'.join((root/'assets'/src.split('?')[0]).read_text() for src in (first,second)))
    for path in [*root.glob('*.html'),*(root/'en').glob('*.html')]:
        text=path.read_text()
        if 'premium.js?v=11' not in text:continue
        one,two=[f'<link rel="stylesheet" href="/assets/{f}">' for f in (first,second)]
        if one not in text or two not in text:continue
        assert 'rel="stylesheet"' not in text.split(one,1)[1].split(two,1)[0]
        text=text.replace(one,f'<link rel="stylesheet" href="/assets/{out}.css?v=11">').replace(two,'')
        path.write_text(text)

# Single-view module pages have no playback or story controls.
for path in [*root.glob('*.html'),*(root/'en').glob('*.html')]:
    text=path.read_text()
    if 'class="mx-stage"' in text and 'class="mx-controls"' not in text and 'class="case-nav"' not in text:
        path.write_text(text.replace('<script defer src="/assets/motion-app.js"></script>',''))
