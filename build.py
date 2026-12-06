import json
src=open('page.src.html').read()
data=json.dumps(json.load(open('site/pricing.json')),separators=(',',':')).replace('</','<\\/')
bench=json.dumps(json.load(open('site/benchmarks.json')),separators=(',',':')).replace('</','<\\/')
page=src.replace('/*PRICING_FALLBACK*/null',data).replace('/*BENCH_FALLBACK*/null',bench)
open('artifact.html','w').write(page)
head,rest=page.split('</style>',1)
full='<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'+head+'</style>\n</head>\n<body>'+rest+'</body>\n</html>\n'
open('site/index.html','w').write(full)

import build_insights
build_insights.build()

import build_sitemap
build_sitemap.build()
