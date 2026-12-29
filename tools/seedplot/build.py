"""Run python3 tools/seedplot/build.py to regenerate the static entry pages."""
import json
from html import escape
from pathlib import Path

source = Path(__file__).resolve().parent
site = source.parents[1] / 'seedplot'
labels = json.loads((source / 'labels.json').read_text())
base = 'https://henryarch.github.io/seedplot/'
store = 'https://apps.apple.com/app/id6845972128'
web = 'https://seedplot-game.web.app/c/2026-12-28-'
langs = {}
for line in (source / 'text.txt').read_text().splitlines():
    key, *values = line.split('|')
    if key in labels:
        lang = key
        langs[lang] = values
    else:
        langs[lang].extend([key, *values])
assert langs.keys() == labels.keys()
paths = {k: ('' if k == 'en' else k.lower() + '/') for k in langs}
alts = '\n'.join(f'<link rel="alternate" hreflang="{k}" href="{base}{v}">' for k,v in {**paths, 'x-default':''}.items())

def icon(name):
    return f'<svg aria-hidden="true" viewBox="0 0 48 48"><use href="/seedplot/plants.svg#{name}"/></svg>'

plants = {'c':'clover','v':'vine','s':'sunflower','m':'mushroom','#':'rock'}
# Garden 58, easy. Use the target only, never the planted coordinates.
plan = '...cccm...cc#m..mcmmmm#mm#m.mmvvvvm#'
assert len(plan) == 36
board = ''.join(f'<i class="{plants[c]}">{icon(plants[c])}</i>' if c in plants else '<i></i>' for c in plan)

for lang, path in paths.items():
    (native,title,headline,desc,play,install,rules,choose,caption,alt,daily,how,
     *moves,q1,a1,q2,a2,support,privacy,price) = map(escape,langs[lang])
    assert len(moves) == 4
    url = base + path
    names = labels[lang]
    app = store + '?pt=128729554&amp;mt=8&amp;ct=seedplot_site_' + lang.lower().replace('-','_')
    # The web app is available globally. Never force the user's store territory.
    links = ''.join(f'<a lang="{k}" hreflang="{k}" href="/seedplot/{paths[k]}">{v[0]}</a>' for k,v in langs.items())
    choices = ''.join(f'<a data-tier="{t}" href="{web}{t}?via=web">{names[i]} <span>↗</span></a>' for i,t in enumerate(['easy','medium','hard']))
    cards = ''.join(f'<article><div class="{plant}">{icon(plant)}</div><h3>{name}</h3><p>{text}</p></article>' for plant,name,text in zip(plants.values(),names[3:7],moves))
    game = {'@context':'https://schema.org','@type':'VideoGame','name':'Seedplot',
            'url':url,'inLanguage':lang,'description':desc,'image':base+'challenge.png',
            'genre':'Logic puzzle','gamePlatform':['iPhone','Web browser'],
            'applicationCategory':'GameApplication','installUrl':store,'isAccessibleForFree':True}
    folder = site / path
    folder.mkdir(exist_ok=True)
    (folder/'index.html').write_text(f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
{alts}
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{base}challenge.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f4f8eb">
<link rel="icon" href="/seedplot/icon.png">
<link rel="stylesheet" href="/seedplot/site.css">
<script type="application/ld+json">{json.dumps(game,ensure_ascii=False)}</script>
<script defer src="/seedplot/today.js"></script>
</head>
<body>
<header>
 <a class="logo" href="{url}">{icon('clover')}Seedplot</a>
 <a class="guide" href="#rules">{rules}</a>
 <details><summary>{native}</summary><nav>{links}</nav></details>
</header>
<main>
 <section class="hero">
  <div><h1>{headline}</h1><p>{desc}</p>
  <div class="actions"><a class="play" data-tier="easy" href="{web}easy?via=web">{play} →</a><a class="install" href="{app}">{install} ↗</a></div>
  <small>{price}</small></div>
  <figure><a aria-label="{caption}" href="{web}easy?via=web"><div class="board" role="img" aria-label="{alt}">{board}</div></a>
  <figcaption>{caption}</figcaption></figure>
 </section>
 <section class="daily">
  <div><h2>{choose}</h2><p>{daily}</p></div><div class="levels">{choices}</div>
 </section>
 <section id="rules">
  <h2>{rules}</h2><p>{how}</p>
  <div class="plants">{cards}</div>
  <div class="faq"><article><h3>{q1}</h3><p>{a1}</p></article><article><h3>{q2}</h3><p>{a2}</p></article></div>
  <div class="actions"><a class="play" data-tier="easy" href="{web}easy?via=web">{play} →</a><a class="install" href="{app}">{install} ↗</a></div>
 </section>
</main>
<footer><b>Seedplot</b><a href="/seedplot/support.html">{support}</a><a href="/seedplot/privacy.html">{privacy}</a></footer>
</body>
</html>
''')
urls = [*paths.values(), 'support.html', 'privacy.html']
(site/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{base}{p}</loc></url>\n' for p in urls) + '</urlset>\n')
