import json, os
import chrome
src=open('page.src.html').read()
data=json.dumps(json.load(open('site/pricing.json')),separators=(',',':')).replace('</','<\\/')
bench=json.dumps(json.load(open('site/benchmarks.json')),separators=(',',':')).replace('</','<\\/')
page=src.replace('/*PRICING_FALLBACK*/null',data).replace('/*BENCH_FALLBACK*/null',bench)

# Static copies of the price date and vendor pricing links, so crawlers and AI tools that don't run
# JavaScript can read them. The page's script replaces both with the live values when it runs.
import datetime, html
P=json.load(open('site/pricing.json'))
asof=max(d for d in (P.get('lastUpdated'),P.get('lastChecked')) if d)
dt=datetime.date.fromisoformat(asof)
page=page.replace('<!--PRICES_ASOF-->',f'<time datetime="{asof}">{dt.strftime("%b")} {dt.day}, {dt.year}</time>')
e=lambda x: html.escape(str(x),quote=True)
page=page.replace('<!--SRC_LIST-->',''.join(
  f'<div><h3>{e(v)}</h3><ul>'+''.join(f'<li><a class="ext" href="{e(x["url"])}" target="_blank" rel="noopener">{e(x["label"])}</a></li>' for x in d['pricingPages'])+'</ul></div>'
  for v,d in P['vendors'].items()))
open('artifact.html','w').write(page)
head,rest=page.split('</style>',1)
full='<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'+head+'</style>\n</head>\n<body>'+rest+'</body>\n</html>\n'
full=chrome.stamp(full)
os.makedirs('site'+chrome.ROI,exist_ok=True)
open('site'+chrome.ROI+'index.html','w').write(full)

# Pages edited by hand carry the shared header between markers; refresh it.
for p in ('site'+chrome.PROJECT+'index.html','site/contact.html','site/demos/aws-site-qa/index.html'):
    old=open(p,encoding='utf-8').read(); new=chrome.stamp(old)
    if new!=old: open(p,'w',encoding='utf-8').write(new)

import build_pages
build_pages.build()

import build_insights
build_insights.build()

import build_sitemap
build_sitemap.build()
