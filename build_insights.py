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
    ---

Writes site/insights/index.html and site/insights/<slug>/index.html, and refreshes the
Insights entries in site/sitemap.xml and site/llms.txt. A "## Frequently asked questions"
section (### question + answer paragraphs) becomes FAQPage JSON-LD automatically.

Run: python3 build_insights.py   (build.py also runs it)
"""
import html, json, os, re, glob

SITE = "https://applied-ai-center.com"
ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "insights")
OUT = os.path.join(ROOT, "site", "insights")
AUTHOR = {"@type": "Person", "name": "Joel Hill", "url": SITE + "/"}
FAQ_HEADING = "frequently asked questions"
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
    return s


def plain(s):
    """Markdown inline -> plain text (for meta tags and JSON-LD)."""
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    s = re.sub(r"\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`", lambda m: next(g for g in m.groups() if g), s)
    return re.sub(r"\s+", " ", s).strip()


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", plain(s).lower()).strip("-")[:60]


def render(md):
    """Small Markdown subset: ## / ### headings, paragraphs, - and 1. lists, | tables |, > notes.
    Returns (html, toc, faq) where faq is [(question, answer_text)]."""
    out, toc, faq = [], [], []
    blocks = re.split(r"\n\s*\n", md.strip())
    section = None
    for b in blocks:
        lines = b.strip("\n").split("\n")
        first = lines[0]
        if first.startswith("## "):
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
        elif all(l.lstrip().startswith("- ") for l in lines):
            out.append("<ul>" + "".join(f"<li>{inline(l.lstrip()[2:])}</li>" for l in lines) + "</ul>")
        elif all(re.match(r"\s*\d+\. ", l) for l in lines):
            items = [inline(re.sub(r"^\s*\d+\. ", "", l)) for l in lines]
            out.append("<ol>" + "".join(f"<li>{i}</li>" for i in items) + "</ol>")
        elif all(l.strip().startswith("|") for l in lines):
            rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in lines]
            head, body = rows[0], [r for r in rows[1:] if not all(re.fullmatch(r":?-{3,}:?", c) for c in r)]
            t = "<thead><tr>" + "".join(f'<th scope="col">{inline(c)}</th>' for c in head) + "</tr></thead><tbody>"
            t += "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body)
            out.append(f'<div class="tablewrap"><table>{t}</tbody></table></div>')
        elif all(l.startswith(">") for l in lines):
            out.append(f'<p class="note">{inline(" ".join(l.lstrip("> ").strip() for l in lines))}</p>')
        else:
            p = " ".join(l.strip() for l in lines)
            out.append(f"<p>{inline(p)}</p>")
            if section == FAQ_HEADING and faq: faq[-1][1].append(plain(p))
    return "\n".join(out), toc, [(q, " ".join(a)) for q, a in faq]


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
:root{--bg:#f3f5f7;--panel:#fff;--ink:#15202b;--ink-2:#56636f;--line:#dde3e9;--accent:#0f5f78;--accent-soft:#e1eff3;
--f-display:"Manrope",system-ui,sans-serif;--f-body:"IBM Plex Sans",system-ui,sans-serif;--f-mono:"IBM Plex Mono",ui-monospace,Menlo,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#0e1419;--panel:#161e25;--ink:#e8edf1;--ink-2:#97a4af;--line:#27323c;--accent:#5fb6d1;--accent-soft:#16303a;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 var(--f-body);padding:28px 16px 48px}
.wrap{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
h1,h2,h3{font-family:var(--f-display);text-wrap:balance;line-height:1.25}
h1{font-size:clamp(26px,4.4vw,36px);letter-spacing:-.02em;margin:4px 0 0}
h2{font-size:21px;margin:34px 0 8px;scroll-margin-top:12px} h3{font-size:16.5px;margin:22px 0 4px;scroll-margin-top:12px}
p{margin:10px 0} a{color:var(--accent)} li{margin:4px 0}
.eyebrow{font:500 11px/1 var(--f-mono);letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.byline{color:var(--ink-2);font-size:14px;margin:6px 0 0}
.nav{display:flex;gap:6px;flex-wrap:wrap}
.nav a{font:600 13px var(--f-body);padding:6px 12px;border-radius:999px;border:1px solid var(--line);text-decoration:none;color:var(--ink-2);background:var(--panel)}
.nav a[aria-current]{background:var(--accent);border-color:var(--accent);color:var(--panel)}
.nav a:hover{border-color:var(--accent);color:var(--accent)}
.nav a[aria-current]:hover{color:var(--panel)}
article,.panel{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:22px clamp(16px,4vw,34px)}
.tldr{border-left:3px solid var(--accent);background:var(--accent-soft);border-radius:8px;padding:12px 16px;margin:16px 0 6px}
.tldr b{font:600 11px/1 var(--f-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--accent);display:block;margin-bottom:6px}
.tldr p{margin:0}
.toc{font-size:14px;color:var(--ink-2);border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:10px 0;margin:14px 0}
.toc ol{margin:6px 0 0;padding-left:20px} .toc li{margin:2px 0}
.tablewrap{overflow-x:auto;margin:14px 0}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{padding:8px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font:500 11px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}
code{font:13.5px var(--f-mono);background:var(--bg);padding:1px 5px;border-radius:4px}
.note{font-size:14px;color:var(--ink-2)}
#faq~h3{border-top:1px solid var(--line);padding-top:14px}
.list h2{font-size:13px;font-family:var(--f-mono);font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-2);margin:26px 0 6px}
.item{border-top:1px solid var(--line);padding:14px 0}
.item h3{margin:0 0 4px;font-size:18px} .item h3 a{text-decoration:none} .item h3 a:hover{text-decoration:underline}
.item p{margin:0;color:var(--ink-2)}
footer{font-size:12.5px;color:var(--ink-2)}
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<nav class="nav" aria-label="Site"><a href="/">AI Agent ROI Calculator</a><a href="/project.html">AI Project Cost Calculator</a><a href="/insights/" aria-current="page">Insights</a></nav>
{body}
<footer>Insights from building the AI Agent ROI Calculator and AI Project Cost Calculator · Written and maintained by Joel Hill · Independent and vendor-neutral. Prices change; follow the links to each vendor's pricing page for current figures.</footer>
</div>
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
<nav class="toc" aria-label="On this page"><b>On this page</b><ol>{toc}</ol></nav>
{p['html']}
</article>"""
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

    # sitemap: replace the Insights entries, keep everything else
    sm_path = os.path.join(ROOT, "site", "sitemap.xml")
    sm = open(sm_path, encoding="utf-8").read()
    sm = re.sub(r"  <url><loc>" + re.escape(SITE) + r"/insights/[^<]*</loc>.*?</url>\n", "", sm)
    mods = [p.get("dateModified") for p in posts if p.get("dateModified")]
    def entry(loc, mod): return f"  <url><loc>{loc}</loc>" + (f"<lastmod>{mod}</lastmod>" if mod else "") + "</url>\n"
    add = entry(SITE + "/insights/", max(mods) if mods else None) + "".join(entry(p["url"], p.get("dateModified")) for p in posts)
    sm = sm.replace("</urlset>", add + "</urlset>")
    open(sm_path, "w", encoding="utf-8").write(sm)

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
