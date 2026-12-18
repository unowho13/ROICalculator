"""Build the Insights section from Markdown posts.

Posts live in insights/*.md with front matter:

    ---
    title: Post title (also the H1)
    slug: url-slug                -> /insights/url-slug/
    topic: Index group heading
    order: 1                      -> position within its topic on the index
    tldr: 2-3 sentences that answer the question directly
    description: optional meta description (defaults to the TL;DR's first sentences)
    dateModified: 2026-12-05      -> schema and sitemap only, never shown on the page
    timeSpent: About 4 h 12 min of hands-on time over 3 days     -> Applied AI Highlights box
    timeBasis: logged             -> logged (tracked) or estimate; shown as a label
    techStack: Azure Functions, Azure SQL, GitHub Actions          -> comma-separated, shown as chips
    runningCost: About $0 a month
    skillLevel: Intermediate: comfortable in the Azure portal
    takeawayPrompt: 4-6 sentence starter prompt for building what the post covers
    ---

Every post needs the Highlights fields; the build stops if one is missing, so new posts
get the "Applied AI Highlights" box after the TL;DR automatically. Never put dates in them.

Writes site/insights/index.html and site/insights/<slug>/index.html, and refreshes the
Insights entries in site/llms.txt (build_sitemap.py adds every page to site/sitemap.xml). A "## Frequently asked questions"
section (### question + answer paragraphs) becomes FAQPage JSON-LD automatically.

Run: python3 build_insights.py   (build.py also runs it)
"""
import html, json, os, re, glob

SITE = "https://applied-ai-center.com"
ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "insights")
OUT = os.path.join(ROOT, "site", "insights")
OUT_ROOT = os.path.join(ROOT, "site")
AUTHOR = {"@type": "Person", "name": "Joel Hill", "url": SITE + "/"}
FAQ_HEADING = "frequently asked questions"
HIGHLIGHTS = ("timeSpent", "timeBasis", "techStack", "runningCost", "skillLevel", "takeawayPrompt")
UMAMI = ('<script defer src="https://cloud.umami.is/script.js" data-website-id="fc80d448-751d-422c-953f-f27f54824bd9" '
         'data-domains="applied-ai-center.com,www.applied-ai-center.com,proud-sand-0d8d5250f.5.azurestaticapps.net"></script>')


# ---------- front matter and Markdown ----------
def parse(path):
    text = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise SystemExit(f"{path}: missing front matter")
    meta, key = {}, None
    for line in m.group(1).split("\n"):
        if line.startswith((" ", "\t")) and key:          # indented line continues the previous value
            meta[key] = (meta[key] + " " + line.strip()).strip()
        elif ":" in line:
            key, val = line.split(":", 1)
            key = key.strip(); meta[key] = val.strip()
    for req in ("title", "slug", "tldr", "topic"):
        if not meta.get(req):
            raise SystemExit(f"{path}: front matter needs '{req}'")
    for req in HIGHLIGHTS:
        if not meta.get(req):
            raise SystemExit(f"{path}: front matter needs '{req}' for the Applied AI Highlights box")
    if meta["timeBasis"] not in ("logged", "estimate"):
        raise SystemExit(f"{path}: timeBasis must be 'logged' or 'estimate'")
    n = len(re.findall(r"[.!?](?=\s|$)", meta["takeawayPrompt"]))
    if not 4 <= n <= 6:
        raise SystemExit(f"{path}: takeawayPrompt should be 4-6 sentences (found {n})")
    if re.search(r"\b20\d\d-\d\d-\d\d\b", " ".join(meta[k] for k in HIGHLIGHTS)):
        raise SystemExit(f"{path}: no dates in the Highlights fields")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", meta["slug"]):
        raise SystemExit(f"{path}: slug must be lowercase words joined by hyphens")
    meta["order"] = float(meta.get("order", 999))
    return meta, m.group(2)


def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    def link(m):
        url = m.group(2).replace('"', "%22")
        ext = url.startswith("http") and not url.startswith(SITE)
        return f'<a href="{url}"' + (' rel="noopener"' if ext else "") + f">{m.group(1)}</a>"
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])", r"<em>\1</em>", s)
    # "{company}" marks an item that a one-person build can skip but a company agent needs (Joel, 2026-12-13).
    s = s.replace("{company}", '<span class="tag-co">Company</span>')
    return s


def plain(s):
    """Markdown inline -> plain text (for meta tags and JSON-LD)."""
    s = s.replace("{company}", "(company agent)")
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    s = re.sub(r"\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`", lambda m: next(g for g in m.groups() if g), s)
    return re.sub(r"\s+", " ", s).strip()


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", plain(s).lower()).strip("-")[:60]


def render(md):
    """Small Markdown subset: ## / ### headings, ``` code blocks, paragraphs, - and 1. lists, | tables |, > notes.
    Returns (html, toc, faq) where faq is [(question, answer_text)]."""
    out, toc, faq = [], [], []
    blocks = re.split(r"\n\s*\n", md.strip())
    section = None
    for b in blocks:
        lines = b.strip("\n").split("\n")
        first = lines[0]
        if first.startswith("```") and len(lines) > 1 and lines[-1].strip() == "```":
            # Fenced code block (no blank lines inside). Scrolls sideways in its own box so the page never does.
            code = html.escape("\n".join(lines[1:-1]))
            out.append(f'<pre tabindex="0"><code>{code}</code></pre>')
        elif first.startswith("## "):
            title = first[3:].strip(); hid = slugify(title)
            section = title.lower()
            if section == FAQ_HEADING:
                hid = "faq"
            toc.append((hid, plain(title)))
            out.append(f'<h2 id="{hid}">{inline(title)}</h2>')
            rest = "\n".join(lines[1:]).strip()
            if rest: out.append(f"<p>{inline(rest)}</p>")
        elif first.startswith("### "):
            q = first[4:].strip()
            if section == FAQ_HEADING:
                faq.append([plain(q), []])
            out.append(f'<h3 id="{slugify(q)}">{inline(q)}</h3>')
            rest = " ".join(l.strip() for l in lines[1:]).strip()
            if rest:
                out.append(f"<p>{inline(rest)}</p>")
                if section == FAQ_HEADING: faq[-1][1].append(plain(rest))
        elif len(lines) == 1 and re.match(r'^!\[[^\]]+\]\(\S+ "[^"]+"\)$', first):
            # Image (Joel, 2026-12-13): alt text AND a caption are required, and the text around it must make the
            # same points, so nothing is lost for screen readers, AI answer engines or anyone who can't see it.
            alt, src, cap = re.match(r'^!\[([^\]]+)\]\((\S+) "([^"]+)"\)$', first).groups()
            size = ""
            local = os.path.join(OUT_ROOT, src.lstrip("/")) if src.startswith("/") else None
            if local and local.endswith(".svg") and os.path.exists(local):
                m = re.search(r'viewBox="0 0 (\d+) (\d+)"', open(local, encoding="utf-8").read(2000))
                if m: size = f' width="{m.group(1)}" height="{m.group(2)}"'
            out.append(f'<figure><img src="{html.escape(src)}" alt="{html.escape(alt)}"{size} loading="lazy" decoding="async">'
                       f"<figcaption>{inline(cap)}</figcaption></figure>")
        elif first.startswith("!["):
            raise SystemExit(f"image needs alt text and a caption: ![alt](src \"caption\"): {first[:80]}")
        elif all(l.lstrip().startswith("- ") for l in lines):
            out.append("<ul>" + "".join(f"<li>{inline(l.lstrip()[2:])}</li>" for l in lines) + "</ul>")
        elif all(re.match(r"\s*\d+\. ", l) for l in lines):
            items = [inline(re.sub(r"^\s*\d+\. ", "", l)) for l in lines]
            out.append("<ol>" + "".join(f"<li>{i}</li>" for i in items) + "</ol>")
        elif all(l.strip().startswith("|") for l in lines) or (first.strip() == "{.grid}" and len(lines) > 2
                                                              and all(l.strip().startswith("|") for l in lines[1:])):
            # "{.grid}" on the line above a table styles it as a checklist grid (shaded header, bold first column,
            # banded rows). It stays a real HTML table so screen readers and AI answer engines can read every cell.
            cls = ""
            if first.strip() == "{.grid}":
                cls, lines = ' class="grid"', lines[1:]
            rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in lines]
            head, body = rows[0], [r for r in rows[1:] if not all(re.fullmatch(r":?-{3,}:?", c) for c in r)]
            t = "<thead><tr>" + "".join(f'<th scope="col">{inline(c)}</th>' if c else "<td></td>" for c in head) + "</tr></thead><tbody>"
            t += "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body)
            out.append(f'<div class="tablewrap"><table{cls}>{t}</tbody></table></div>')
        elif all(l.startswith(">") for l in lines):
            out.append(f'<p class="note">{inline(" ".join(l.lstrip("> ").strip() for l in lines))}</p>')
        else:
            p = " ".join(l.strip() for l in lines)
            out.append(f"<p>{inline(p)}</p>")
            if section == FAQ_HEADING and faq: faq[-1][1].append(plain(p))
    return "\n".join(out), toc, [(q, " ".join(a)) for q, a in faq]


def highlights(meta):
    """The "Applied AI Highlights" box shown after the TL;DR on every post."""
    e = html.escape
    basis = "Logged" if meta["timeBasis"] == "logged" else "Estimate"
    chips = "".join(f"<li>{e(t.strip())}</li>" for t in meta["techStack"].split(",") if t.strip())
    return f"""<aside class="highlights" aria-labelledby="applied-ai-highlights">
<h2 id="applied-ai-highlights">Applied AI Highlights</h2>
<dl>
<div><dt>Time spent</dt><dd>{inline(meta['timeSpent'])} <span class="basis basis-{meta['timeBasis']}">{basis}</span></dd></div>
<div><dt>Running cost</dt><dd>{inline(meta['runningCost'])}</dd></div>
<div><dt>Skill level</dt><dd>{inline(meta['skillLevel'])}</dd></div>
<div class="wide"><dt>Tech stack</dt><dd><ul class="chips">{chips}</ul></dd></div>
</dl>
<div class="prompt"><div class="prompt-head"><b>Takeaway prompt</b><button type="button" class="copy" hidden>Copy</button></div>
<p>{e(meta['takeawayPrompt'])}</p></div>
</aside>"""


# Sticky site navigation: adds a divider once scrolled; on phones hides on scroll down, returns on scroll up
NAV_JS = """<script>(function(){var n=document.currentScript.previousElementSibling,m=matchMedia("(max-width:640px)"),y=scrollY;function f(){var s=scrollY,d=s-y;n.classList.toggle("stuck",s>4);if(!m.matches||s<=120){n.classList.remove("hide");y=s;return}if(Math.abs(d)<8)return;n.classList.toggle("hide",d>0);y=s}addEventListener("scroll",f,{passive:true});n.addEventListener("focusin",function(){n.classList.remove("hide")});f()})()</script>"""

SCROLL_JS = """<script>
// Tables and formula boxes that scroll sideways get a tab stop, so keyboard users can scroll them (WCAG 2.1.1).
(function(){var q=0;function f(){q=0;document.querySelectorAll(".tablewrap,.formula").forEach(function(e,i){var o=e.scrollWidth>e.clientWidth+1;
if(o&&!e.hasAttribute("tabindex")){e.tabIndex=0;e.dataset.sx="1";if(!e.getAttribute("role")){e.setAttribute("role","region");var t=e.querySelector("table[aria-label]");e.setAttribute("aria-label",t?t.getAttribute("aria-label")+", scrolls sideways":(e.classList.contains("formula")?"Formulas":"Table")+" "+(i+1)+", scrolls sideways")}}
else if(!o&&e.dataset.sx){e.removeAttribute("tabindex");e.removeAttribute("role");e.removeAttribute("aria-label");delete e.dataset.sx}})}
function s(){if(!q){q=1;requestAnimationFrame(f)}}addEventListener("load",s);addEventListener("resize",s);document.addEventListener("input",s);document.addEventListener("change",s);document.addEventListener("click",s);})();
</script>"""


COPY_JS = """<script>document.querySelectorAll('.highlights .copy').forEach(function(b){if(!navigator.clipboard)return;b.hidden=false;
b.addEventListener('click',function(){navigator.clipboard.writeText(b.closest('.prompt').querySelector('p').textContent).then(function(){
b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},2000)})})});</script>"""


def describe(meta):
    if meta.get("description"):
        return plain(meta["description"])
    d = ""
    for sent in re.split(r"(?<=[.!?])\s+", plain(meta["tldr"])):
        if d and len(d) + len(sent) > 160: break
        d = (d + " " + sent).strip()
    return d


# ---------- page shell ----------
CSS = """
/* Size-matched fallbacks so the page does not shift when the web fonts finish loading (CLS) */
@font-face{font-family:"Manrope Fallback";font-display:swap;src:local("Arial Bold"),local("Arial-BoldMT"),local("Liberation Sans Bold"),local("Helvetica Bold"),local("Arimo Bold");font-weight:100 900;size-adjust:100.64%;ascent-override:105.93%;descent-override:29.81%;line-gap-override:0%}@font-face{font-family:"IBM Plex Sans Fallback";font-display:swap;src:local("Arial"),local("ArialMT"),local("Liberation Sans"),local("Helvetica"),local("Arimo");font-weight:100 400;size-adjust:101.56%;ascent-override:100.93%;descent-override:27.08%;line-gap-override:0%}@font-face{font-family:"IBM Plex Sans Fallback";font-display:swap;src:local("Arial Bold"),local("Arial-BoldMT"),local("Liberation Sans Bold"),local("Helvetica Bold"),local("Arimo Bold");font-weight:500 900;size-adjust:97.88%;ascent-override:104.72%;descent-override:28.1%;line-gap-override:0%}@font-face{font-family:"IBM Plex Mono Fallback";font-display:swap;src:local("Courier New"),local("CourierNewPSMT"),local("Liberation Mono"),local("Cousine");size-adjust:99.98%;ascent-override:102.52%;descent-override:27.5%;line-gap-override:0%}

:root{--bg:#f3f5f7;--panel:#fff;--ink:#15202b;--ink-2:#56636f;--line:#dde3e9;--accent:#0f5f78;--accent-soft:#e1eff3;
--f-display:"Manrope","Manrope Fallback",system-ui,sans-serif;--f-body:"IBM Plex Sans","IBM Plex Sans Fallback",system-ui,sans-serif;--f-mono:"IBM Plex Mono","IBM Plex Mono Fallback",ui-monospace,Menlo,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#0e1419;--panel:#161e25;--ink:#e8edf1;--ink-2:#97a4af;--line:#27323c;--accent:#5fb6d1;--accent-soft:#16303a;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 var(--f-body);padding:28px 16px 48px}
.wrap{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
h1,h2,h3{font-family:var(--f-display);text-wrap:balance;line-height:1.25}
h1{font-size:clamp(26px,4.4vw,36px);letter-spacing:-.02em;margin:4px 0 0}
h2{font-size:21px;margin:34px 0 8px} h3{font-size:16.5px;margin:22px 0 4px}
p{margin:10px 0} a{color:var(--accent)} li{margin:4px 0}
.eyebrow{font:500 11px/1 var(--f-mono);letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.byline{color:var(--ink-2);font-size:14px;margin:6px 0 0}
.nav{display:flex;gap:6px;flex-wrap:wrap}
.nav a{font:600 13px var(--f-body);padding:6px 12px;border-radius:999px;border:1px solid var(--line);text-decoration:none;color:var(--ink-2);background:var(--panel)}
.nav a[aria-current]{background:var(--accent);border-color:var(--accent);color:var(--panel)}
.nav a:hover{border-color:var(--accent);color:var(--accent)}
.nav a[aria-current]:hover{color:var(--panel)}
/* Sticky site navigation: always visible on desktop; on phones it hides while scrolling down and returns on any scroll up */
html{scroll-padding-top:66px}
.nav{position:sticky;top:0;z-index:40;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:-8px 0 -8px;padding:max(8px,env(safe-area-inset-top,0px)) 3px 8px;background:var(--bg);clip-path:inset(0 -100vmax -1px);transition:transform .2s ease}
.nav::-webkit-scrollbar{display:none}
.nav a{flex:none;white-space:nowrap}
.nav a:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.nav.stuck{box-shadow:0 0 0 100vmax var(--bg),0 1px 0 100vmax var(--line)}
@media (max-width:640px){.nav{gap:4px}.nav a{font-size:12px;padding:6px 9px}.nav .nx{display:none}.nav.hide{transform:translateY(calc(-100% - 2px))}}
@media (prefers-reduced-motion:reduce){.nav{transition:none}}
@media print{.nav{position:static;box-shadow:none}}
article,.panel{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:22px clamp(16px,4vw,34px)}
.tldr{border-left:3px solid var(--accent);background:var(--accent-soft);border-radius:8px;padding:12px 16px;margin:16px 0 6px}
.tldr b{font:600 11px/1 var(--f-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--accent);display:block;margin-bottom:6px}
.tldr p{margin:0}
.toc{font-size:14px;color:var(--ink-2);border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px 0;margin:14px 0}
.toc ol{margin:6px 0 0;padding-left:20px} .toc li{margin:2px 0}
.tablewrap{overflow-x:auto;margin:14px 0}.tablewrap:focus-visible,.formula:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{padding:8px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font:500 11px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}
table.grid{min-width:640px;font-size:13.5px;border:1px solid var(--line)}table.grid th{background:var(--accent-soft);color:var(--ink);font-weight:600}
table.grid td:first-child{font-weight:600;color:var(--ink);width:17%}table.grid tbody tr:nth-child(even){background:var(--bg)}
.tag-co{display:inline-block;font:600 10.5px/1.5 var(--f-mono);letter-spacing:.04em;text-transform:uppercase;color:#7a4300;background:#fbeccd;border:1px solid #e3b25c;border-radius:4px;padding:0 5px;margin-left:4px;vertical-align:1px;white-space:nowrap}
@media (prefers-color-scheme:dark){.tag-co{color:#f3c46a;background:#33260e;border-color:#7a5a1e}}
code{font:13.5px var(--f-mono);background:var(--bg);padding:1px 5px;border-radius:4px}
pre{max-width:100%;overflow-x:auto;background:var(--bg);padding:10px 12px;border-radius:6px}pre code{padding:0;background:none;white-space:pre}
.note{font-size:14px;color:var(--ink-2)}
figure{margin:18px 0}figure img{display:block;max-width:100%;height:auto;border:1px solid var(--line);border-radius:8px;background:#fff}figcaption{font-size:14px;color:var(--ink-2);margin-top:6px}
#faq~h3{border-top:1px solid var(--line);padding-top:14px}
.list h2{font-size:13px;font-family:var(--f-mono);font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-2);margin:26px 0 6px}
.item{border-top:1px solid var(--line);padding:14px 0}
.item h3{margin:0 0 4px;font-size:18px} .item h3 a{text-decoration:none} .item h3 a:hover{text-decoration:underline}
.item p{margin:0;color:var(--ink-2)}
footer{font-size:12.5px;color:var(--ink-2)}
.highlights{border:1px solid var(--line);border-top:3px solid var(--accent);border-radius:8px;padding:14px 16px;margin:14px 0}
.highlights h2{font:600 11px/1 var(--f-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin:0 0 10px}
.highlights dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 18px;margin:0}
.highlights .wide{grid-column:1/-1}
.highlights dt{font:500 11px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}
.highlights dd{margin:2px 0 0;font-size:14.5px}
.basis{font:500 10.5px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;padding:1px 6px;border-radius:999px;border:1px solid var(--line);color:var(--ink-2);white-space:nowrap}
.basis-logged{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
.chips{list-style:none;padding:0;margin:4px 0 0;display:flex;flex-wrap:wrap;gap:6px}
.chips li{margin:0;font-size:13px;padding:2px 9px;border-radius:999px;background:var(--bg);border:1px solid var(--line)}
.prompt{margin-top:12px;background:var(--bg);border-radius:6px;padding:10px 12px}
.prompt-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.prompt b{font:500 11px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}
.prompt p{margin:6px 0 0;font:13.5px/1.6 var(--f-mono)}
.copy{font:600 12px var(--f-body);padding:3px 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--accent);cursor:pointer}
.copy:hover{border-color:var(--accent)}
"""


def page(title, desc, canonical, body, schema, og_type="article"):
    blobs = [json.dumps(s, ensure_ascii=False).replace("</", "<\\/") for s in schema]
    ld = "\n".join(f'<script type="application/ld+json">{b}</script>' for b in blobs)
    e = lambda s: html.escape(s, quote=True)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#0f5f78">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="Applied AI Center">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{SITE}/og-image.png">
{ld}
{UMAMI}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<nav class="nav" aria-label="Site"><a href="/"><span class="nx">AI </span>Agent ROI<span class="nx"> Calculator</span></a><a href="/project.html"><span class="nx">AI </span>Project Cost<span class="nx"> Calculator</span></a><a href="/insights/" aria-current="page">Insights</a><a href="/contact.html">Contact</a></nav>{NAV_JS}
<main id="main">
{body}
</main>
<footer>Insights from building the AI Agent ROI Calculator and AI Project Cost Calculator · Written and maintained by Joel Hill · Independent and vendor-neutral. Prices change; follow the links to each vendor's pricing page for current figures.</footer>
</div>
{SCROLL_JS}
<script src="/assistant.js" defer></script>
</body>
</html>
"""


# ---------- build ----------
def build():
    posts = []
    for path in sorted(glob.glob(os.path.join(SRC, "*.md"))):
        meta, md = parse(path)
        meta["html"], meta["toc"], meta["faq"] = render(md)
        meta["url"] = f"{SITE}/insights/{meta['slug']}/"
        meta["desc"] = describe(meta)
        posts.append(meta)
    if len({p["slug"] for p in posts}) != len(posts):
        raise SystemExit("two posts share a slug")
    topics = []
    for p in posts:
        if p["topic"] not in topics: topics.append(p["topic"])
    posts.sort(key=lambda p: (topics.index(p["topic"]), p["order"], p["title"]))

    os.makedirs(OUT, exist_ok=True)
    keep = {p["slug"] for p in posts}
    for d in os.listdir(OUT):   # remove pages for deleted posts
        if os.path.isdir(os.path.join(OUT, d)) and d not in keep:
            f = os.path.join(OUT, d, "index.html")
            if os.path.exists(f): os.remove(f)
            if not os.listdir(os.path.join(OUT, d)): os.rmdir(os.path.join(OUT, d))

    for p in posts:
        crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Insights", "item": SITE + "/insights/"},
            {"@type": "ListItem", "position": 3, "name": plain(p["title"]), "item": p["url"]}]}
        article = {"@context": "https://schema.org", "@type": "Article", "headline": plain(p["title"]),
                   "description": p["desc"], "abstract": plain(p["tldr"]), "url": p["url"],
                   "mainEntityOfPage": p["url"], "image": SITE + "/og-image.png", "inLanguage": "en",
                   "author": AUTHOR, "publisher": AUTHOR, "articleSection": p["topic"]}
        if p.get("dateModified"): article["dateModified"] = p["dateModified"]
        article["keywords"] = [t.strip() for t in p["techStack"].split(",") if t.strip()]
        schema = [article, crumbs]
        if p["faq"]:
            schema.append({"@context": "https://schema.org", "@type": "FAQPage", "url": p["url"] + "#faq",
                           "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faq"]]})
        toc = "".join(f'<li><a href="#{i}">{html.escape(t)}</a></li>' for i, t in p["toc"])
        body = f"""<article>
<div class="eyebrow">Insights · {html.escape(p['topic'])}</div>
<h1>{inline(p['title'])}</h1>
<p class="byline">By Joel Hill</p>
<div class="tldr" role="note"><b>TL;DR</b><p>{inline(p['tldr'])}</p></div>
{highlights(p)}
<nav class="toc" aria-label="On this page"><b>On this page</b><ol>{toc}</ol></nav>
{p['html']}
</article>
{COPY_JS}"""
        os.makedirs(os.path.join(OUT, p["slug"]), exist_ok=True)
        with open(os.path.join(OUT, p["slug"], "index.html"), "w", encoding="utf-8") as f:
            f.write(page(plain(p["title"]) + " | Insights", p["desc"], p["url"], body, schema))

    # index
    groups = ""
    for t in topics:
        items = "".join(f'<div class="item"><h3><a href="/insights/{p["slug"]}/">{inline(p["title"])}</a></h3><p>{inline(p["tldr"])}</p></div>'
                        for p in posts if p["topic"] == t)
        groups += f'<section class="list"><h2>{html.escape(t)}</h2>{items}</section>'
    idx_desc = "Practical write-ups on building, costing and running AI agents and AI-built tools, from the builder of the AI Agent ROI Calculator."
    idx_schema = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Insights", "url": SITE + "/insights/",
                   "description": idx_desc, "author": AUTHOR, "hasPart": [{"@type": "Article", "headline": plain(p["title"]), "url": p["url"]} for p in posts]}]
    body = f"""<div class="panel">
<div class="eyebrow">Insights</div>
<h1>Insights</h1>
<p class="byline">{html.escape(idx_desc)} Each one opens with a short answer.</p>
{groups}
</div>"""
    with open(os.path.join(OUT, "index.html"), "w", encoding="utf-8") as f:
        f.write(page("Insights | Applied AI Center", idx_desc, SITE + "/insights/", body, idx_schema, og_type="website"))

    # llms.txt: rewrite the "## Insights" section, placed before "## Resources"
    lt_path = os.path.join(ROOT, "site", "llms.txt")
    lt = open(lt_path, encoding="utf-8").read()
    lt = re.sub(r"## Insights\n.*?(?=\n## |\Z)", "", lt, flags=re.S).replace("\n\n\n", "\n\n")
    sec = "## Insights\n\n" + f"- [Insights index]({SITE}/insights/): {idx_desc}\n" + "".join(
        f"- [{plain(p['title'])}]({p['url']}): {plain(p['tldr'])}\n" for p in posts)
    lt = lt.replace("## Resources", sec + "\n## Resources", 1) if "## Resources" in lt else lt.rstrip() + "\n\n" + sec
    open(lt_path, "w", encoding="utf-8").write(lt)
    print(f"Insights: {len(posts)} post(s) built")


if __name__ == "__main__":
    build()
