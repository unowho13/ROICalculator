"""Shared site header, used by every page, plus the author details used in structured data.

build.py stamps the header into the hand-edited pages between the SITE-HEADER markers:

    <!--SITE-HEADER:tools--> ... <!--/SITE-HEADER-->

The word after the colon is the menu item to mark as current (insights, tools, about, contact or none).
Change the menu here only, then run python3 build.py.
"""
import html
import json
import re

SITE = "https://applied-ai-center.com"
NAME = "Applied AI Center"
LINKEDIN = "https://www.linkedin.com/in/joelrhill/"
GITHUB = "https://github.com/unowho13/applied-ai-agents"
ROI = "/tools/ai-agent-roi-calculator/"
PROJECT = "/tools/ai-project-cost-calculator/"
AUTHOR = {"@type": "Person", "@id": SITE + "/about/#joel", "name": "Joel Hill", "jobTitle": "Principal AI Architect",
          "url": SITE + "/about/", "sameAs": [LINKEDIN, "https://github.com/unowho13"]}

MENU = [("insights", "/insights/", "Insights"), ("examples", "/#examples", "Examples"), ("tools", "/#tools", "Tools"),
        ("about", "/about/", "About Joel"), ("contact", "/contact.html", "Contact")]

# Always visible. On phones the name row scrolls away and the menu row stays fixed, to save space.
# --sh-x / --sh-top undo the page's own body padding so the bar reaches the edges.
CSS = """<style>
html{scroll-padding-top:82px}
.sh{position:sticky;top:0;z-index:40;margin:calc(-1*var(--sh-top,28px)) calc(-1*var(--sh-x,max(16px,env(safe-area-inset-left,0px)))) var(--sh-gap,22px);padding-top:env(safe-area-inset-top,0px);background:var(--panel);border-bottom:1px solid var(--line)}
.sh-in{max-width:1200px;margin:0 auto;padding:0 max(16px,4vw,env(safe-area-inset-left,0px));min-height:62px;display:flex;align-items:center;gap:0 24px}
.sh a{color:var(--ink);text-decoration:none;font:500 16px/1.25 var(--f-body);min-height:44px;display:flex;align-items:center;white-space:nowrap}
.sh a:hover{color:var(--accent)}
.sh a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.sh .sh-brand{margin-right:auto;flex-direction:column;align-items:flex-start;justify-content:center;font:800 18px/1.25 var(--f-display)}
.sh-brand small{font:500 13.5px/1.25 var(--f-body);color:var(--ink-2)}
.sh-links{display:flex;gap:0 24px}
.sh a[aria-current]{color:var(--accent);box-shadow:inset 0 -3px var(--accent)}
@media (max-width:720px){.sh-in{flex-direction:column;align-items:stretch;padding-top:6px;min-height:0}.sh-links{gap:0 clamp(9px,3.2vw,20px)}.sh-links a{font-size:15px}.sh{top:-52px}.sh:has(.sh-brand:focus-visible){top:0}.sh .sh-brand{height:46px}html{scroll-padding-top:60px}}
@media (max-width:380px){.sh-links{gap:0 9px}.sh-links a{font-size:13.5px}}
@media print{.sh{display:none}}
</style>"""


def header(current="none"):
    links = "".join(f'<a href="{u}"' + (' aria-current="page"' if k == current else "") + f">{t}</a>" for k, u, t in MENU)
    return (f'{CSS}<nav class="sh" aria-label="Site"><div class="sh-in"><a class="sh-brand" href="/">{NAME}<small>by Joel Hill, Principal AI Architect</small></a>'
            f'<div class="sh-links">{links}</div></div></nav>')


def stamp(text):
    """Refresh the header between the markers in a page's HTML."""
    out, n = re.subn(r"<!--SITE-HEADER:(\w+)-->.*?<!--/SITE-HEADER-->",
                     lambda m: f"<!--SITE-HEADER:{m.group(1)}-->{header(m.group(1))}<!--/SITE-HEADER-->", text, flags=re.S)
    if n != 1:
        raise SystemExit(f"expected one SITE-HEADER block, found {n}")
    return out


UMAMI = ('<script defer src="https://cloud.umami.is/script.js" data-website-id="fc80d448-751d-422c-953f-f27f54824bd9" '
         'data-domains="applied-ai-center.com,www.applied-ai-center.com,proud-sand-0d8d5250f.5.azurestaticapps.net"></script>')

FONT_CSS = """/* Web fonts served from this site, so the page does not wait on fonts.googleapis.com before it can draw. Same files Google Fonts serves (license: /fonts/OFL.txt) */
@font-face{font-family:"Manrope";font-style:normal;font-weight:600 800;font-display:swap;src:url(/fonts/manrope-v23-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"Manrope";font-style:normal;font-weight:600 800;font-display:swap;src:url(/fonts/manrope-v23-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400 600;font-display:swap;src:url(/fonts/ibm-plex-sans-v23-greek.woff2) format("woff2");unicode-range:U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400 600;font-display:swap;src:url(/fonts/ibm-plex-sans-v23-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400 600;font-display:swap;src:url(/fonts/ibm-plex-sans-v23-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-mono-v23-latin-ext-400.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-mono-v23-latin-400.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-v23-latin-ext-500.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-v23-latin-500.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
/* Size-matched fallbacks so the page does not shift when the web fonts finish loading (CLS) */
@font-face{font-family:"Manrope Fallback";font-display:swap;src:local("Arial Bold"),local("Arial-BoldMT"),local("Liberation Sans Bold"),local("Helvetica Bold"),local("Arimo Bold");font-weight:100 900;size-adjust:100.64%;ascent-override:105.93%;descent-override:29.81%;line-gap-override:0%}@font-face{font-family:"IBM Plex Sans Fallback";font-display:swap;src:local("Arial"),local("ArialMT"),local("Liberation Sans"),local("Helvetica"),local("Arimo");font-weight:100 400;size-adjust:101.56%;ascent-override:100.93%;descent-override:27.08%;line-gap-override:0%}@font-face{font-family:"IBM Plex Sans Fallback";font-display:swap;src:local("Arial Bold"),local("Arial-BoldMT"),local("Liberation Sans Bold"),local("Helvetica Bold"),local("Arimo Bold");font-weight:500 900;size-adjust:97.88%;ascent-override:104.72%;descent-override:28.1%;line-gap-override:0%}@font-face{font-family:"IBM Plex Mono Fallback";font-display:swap;src:local("Courier New"),local("CourierNewPSMT"),local("Liberation Mono"),local("Cousine");size-adjust:99.98%;ascent-override:102.52%;descent-override:27.5%;line-gap-override:0%}"""

FOOTER = (f'<footer class="sf"><span>{NAME}, by Joel Hill. Independent and vendor-neutral.</span><a href="{LINKEDIN}">LinkedIn</a>'
          f'<a href="{GITHUB}">GitHub</a><a href="/contact.html">Contact</a></footer>')


def head(title, desc, canonical, schema, css, og_type="website", extra=""):
    """Everything up to </head> for a generated page."""
    e = lambda s: html.escape(s, quote=True)
    ld = "\n".join('<script type="application/ld+json">' + json.dumps(s, ensure_ascii=False).replace("</", "<\\/") + "</script>" for s in schema)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
{extra}<link rel="canonical" href="{canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#0f5f78">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{SITE}/og-site.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{SITE}/og-site.png">
{ld}
{UMAMI}
<style>{FONT_CSS}{css}</style>
</head>
"""
