"""Generate the shared, static KOWO navigation/footer on public editorial pages."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
pairs=[('index.html','en/index.html'),('produit.html','en/product.html'),('confiance.html','en/trust.html'),('partenaires.html','en/partners.html'),('ressources.html','en/resources.html'),('pitch/kowo-pitch-deck.html','en/pitch.html')]
fr=['legal/mentions.html','legal/privacy.html','legal/cgu.html','legal/conformite.html','brand-book.html']
def url(p):
    return '/'+p.removesuffix('index.html') if p.endswith('index.html') else '/'+p
def footer(en):
    home='/en/' if en else '/'
    prod,trust,part,res,pitch=('/en/product.html','/en/trust.html','/en/partners.html','/en/resources.html','/en/pitch.html') if en else ('/produit.html','/confiance.html','/partenaires.html','/ressources.html','/pitch/kowo-pitch-deck.html')
    headings=['Explore','Trust & security','Legal'] if en else ['Explorer','Confiance & sécurité','Informations légales']
    lists=[[(prod,'Platform' if en else 'Plateforme'),(part,'Partners' if en else 'Partenaires'),(res,'Resources' if en else 'Ressources'),(pitch,'KOWO presentation' if en else 'Présentation KOWO')],[(trust,'Trust Centre' if en else 'Centre de confiance'),('/legal/conformite.html','Compliance (FR)' if en else 'Conformité'),('/brand-book.html','Brand book'),('mailto:contact@getkowo.com','Contact')],[('/legal/mentions.html','Legal notice (FR)' if en else 'Mentions légales'),('/legal/privacy.html','Privacy policy (FR)' if en else 'Confidentialité'),('/legal/cgu.html','Terms of use (FR)' if en else 'Conditions d’utilisation')]]
    cols=''.join('<div class="kw-footer-col"><h2>'+h+'</h2>'+''.join(f'<a href="{u}">{t}</a>' for u,t in links)+'</div>' for h,links in zip(headings,lists))
    tagline='The trusted infrastructure for community finance.' if en else 'L’infrastructure de confiance pour la finance communautaire.'
    notice='KOWO is not a bank or a payment service provider.' if en else 'KOWO n’est ni une banque ni un prestataire de services de paiement.'
    return f'''<footer class="kw-footer" aria-label="{'Footer' if en else 'Pied de page'}">
<div class="kw-footer-inner">
<div class="kw-footer-top">
<div class="kw-footer-brand"><a class="kw-wordmark" href="{home}" aria-label="KOWO"><img src="/assets/apple-touch-icon.png" width="48" height="48" alt=""><span>KOWO</span></a><p>{tagline}</p><a class="kw-contact" href="mailto:contact@getkowo.com">contact@getkowo.com</a></div>
{cols}
</div>
<div class="kw-footer-apps"><span>{'Available on' if en else 'Disponible sur'}</span><a href="https://play.google.com/store/apps/details?id=com.kowo.app">Google Play <span aria-hidden="true">↗</span></a><a href="https://apps.apple.com/fr/app/kowo/id6777103160">App Store <span aria-hidden="true">↗</span></a></div>
<div class="kw-footer-bottom"><span>© 2026 KOWO · {'A YandaTech product' if en else 'Un produit de YandaTech'}</span><span>{notice}</span></div>
</div></footer>'''
def navbar(p, peer, en):
    home='/en/' if en else '/'
    links=[('/en/product.html','Product'),('/en/trust.html','Trust'),('/en/partners.html','Partners'),('/en/resources.html','Resources')] if en else [('/produit.html','Produit'),('/confiance.html','Confiance'),('/partenaires.html','Partenaires'),('/ressources.html','Ressources')]
    u=url(p)
    def navlinks(): return ''.join(f'<a href="{href}"'+(' aria-current="page"' if href==u else '')+f'>{label}</a>' for href,label in links)
    fr_url, en_url=(url(peer),u) if en else (u,url(peer) if peer else '/en/')
    langs=f'<div class="kw-langs" aria-label="{"Language" if en else "Langue"}"><a href="{fr_url}" lang="fr" hreflang="fr"'+(' aria-current="page"' if not en else '')+f'>FR</a><a href="{en_url}" lang="en" hreflang="en"'+(' aria-current="page"' if en else '')+'>EN</a></div>'
    cta='Get KOWO' if en else 'Obtenir KOWO'
    target='/en/#download' if en else '/#telecharger'
    return f'''<header class="kw-header">
<nav class="kw-nav" aria-label="{'Main navigation' if en else 'Navigation principale'}">
<a class="kw-wordmark" href="{home}" aria-label="{'KOWO home' if en else 'Accueil KOWO'}"><img src="/assets/apple-touch-icon.png" width="42" height="42" alt=""><span>KOWO</span></a>
<div class="kw-nav-links">{navlinks()}</div><div class="kw-nav-actions">{langs}<a class="kw-nav-cta" href="{target}">{cta} <span aria-hidden="true">↗</span></a></div>
<button type="button" class="kw-menu-toggle" aria-label="{'Menu' if en else 'Ouvrir le menu'}" aria-expanded="false" aria-controls="kw-mobile"><span></span><span></span></button>
</nav><div class="kw-mobile" id="kw-mobile" hidden>{navlinks()}{langs}<a class="kw-nav-cta" href="{target}">{cta} ↗</a></div>
</header>'''
for p,peer in [(p,q) for p,q in pairs]+[(q,p) for p,q in pairs]+[(p,None) for p in fr]:
    en=p.startswith('en/')
    file=root/p; src=file.read_text(); 
    src=re.sub(r'<link\b[^>]*href=["\']https://fonts\.(?:googleapis|gstatic)\.com[^"\']*["\'][^>]*>\s*','',src,flags=re.I)
    src=src.replace('</head>','<link rel="stylesheet" href="/assets/premium.css">\n</head>',1)
    src=re.sub(r'<footer\b[^>]*>.*?</footer>',lambda _:footer(en),src,count=1,flags=re.S|re.I) if '<footer' in src else src.replace('</body>',footer(en)+'\n</body>',1)
    if 'pitch' in p:
        # Keep the presentation controls (outside site navigation).
        src=re.sub(r'<header class="deck-header">.*?</header>',lambda _:navbar(p,peer,en),src,flags=re.S,count=1)
        src=src.replace('<div class="deck-frame">\n    <header class="kw-header">','<header class="kw-header">',1)
        src=src.replace('</header>\n    <nav class="deck-nav"','</header>\n<div class="deck-frame">\n    <nav class="deck-nav"',1)
        src=src.replace('</header>\n    <nav class="deck-nav"','</header>\n<div class="deck-frame">\n    <nav class="deck-nav"',1)
    elif p in ['brand-book.html','legal/mentions.html','legal/privacy.html','legal/cgu.html']:
        if p=='brand-book.html':
            # Legacy mobile panel and inline JS only serve the replaced menu.
            src=re.sub(r'<nav class="nav">.*?</nav>',lambda _:navbar(p,peer,en),src,flags=re.S,count=1)
            src=re.sub(r'<div class="mobile-panel"[^>]*>.*?(?=<header class="hero">)','',src,flags=re.S,count=1)
            src=re.sub(r'<script>\s*\(function\(\).*?</script>','',src,flags=re.S,count=1)
        else:
            src=re.sub(r'<nav>.*?</nav>',lambda _:navbar(p,peer,en),src,flags=re.S,count=1)
        src=src.replace('<body>','<body class="kw-editorial">',1)
    else:
        src=re.sub(r'<header class="(?:site-header|page-header)"[^>]*>.*?</header>',lambda _:navbar(p,peer,en),src,flags=re.S,count=1)
        src=src.replace('<body>','<body class="kw-home">' if p=='index.html' else '<body class="kw-page">',1)
    # No observers that hide/animate content; neither legacy header JS is needed.
    src=re.sub(r'<script\s+src="/assets/(?:home|page|site-shell)\.js"[^>]*></script>','',src)
    src=src.replace('<script src="/assets/pitch.js"></script>','<script src="/assets/pitch.js" defer></script>')
    src=src.replace('</body>','<script src="/assets/premium.js" defer></script>\n</body>',1)
    src=src.replace('<link rel="stylesheet" href="/assets/motion.css">','')
    # Remove repeated homepage store availability row (store CTAs already provide the same actions).
    if p=='index.html':
        src=re.sub(r'<div class="availability">.*?</div>\s*','',src,count=1,flags=re.S)
        src=src.replace('La nouvelle infrastructure de la finance communautaire','La finance communautaire, mieux organisée')
    assert src.count('class="kw-header"')==1, p
    assert src.count('class="kw-footer"')==1,p
    file.write_text(src)
