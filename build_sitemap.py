"""Generate site/sitemap.xml from every page in site/.

Runs on each build (build.py) and again in the deploy workflow right before upload, so the
live sitemap always lists every page and nobody has to edit or resubmit it.

Included: every *.html under site/ (index.html -> its folder URL) unless it has a robots
noindex meta tag, plus downloadable documents with an extension in DOC_EXTS.
lastmod:
  - Insights posts: the post's dateModified front matter (the Insights index uses the latest).
  - Everything else: the date of the last git commit that touched the file, or today if the
    file has uncommitted changes or is not in git yet.

Run: python3 build_sitemap.py
"""
import datetime, glob, os, re, subprocess

SITE = "https://applied-ai-center.com"
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "site")
DOC_EXTS = (".pdf",)
NOINDEX = re.compile(r'<meta[^>]+name=["\']robots["\'][^>]+noindex', re.I)


def git_date(path):
    rel = os.path.relpath(path, ROOT)
    try:
        dirty = subprocess.run(["git", "status", "--porcelain", "--", rel], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        date = subprocess.run(["git", "log", "-1", "--format=%cs", "--", rel], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        dirty, date = "", ""
    return datetime.date.today().isoformat() if dirty or not date else date


def insights_dates():
    """slug -> dateModified from insights/*.md front matter."""
    out = {}
    for md in glob.glob(os.path.join(ROOT, "insights", "*.md")):
        fm = open(md, encoding="utf-8").read().split("---", 2)
        if len(fm) < 3:
            continue
        slug = re.search(r"^slug:\s*(\S+)", fm[1], re.M)
        mod = re.search(r"^dateModified:\s*(\d{4}-\d{2}-\d{2})", fm[1], re.M)
        if slug and mod:
            out[slug.group(1)] = mod.group(1)
    return out


def url_for(rel):
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return SITE + "/"
    if rel.endswith("/index.html"):
        return SITE + "/" + rel[: -len("index.html")]
    return SITE + "/" + rel


def sort_key(rel):
    rel = rel.replace(os.sep, "/")
    # home first, other top-level pages, documents, then the Insights index and posts
    return (rel != "index.html", rel.startswith("insights/"), rel.endswith(DOC_EXTS), rel != "insights/index.html", rel)


def build():
    posts = insights_dates()
    files = []
    for path in glob.glob(os.path.join(OUT, "**", "*"), recursive=True):
        rel = os.path.relpath(path, OUT)
        if path.endswith(".html"):
            if NOINDEX.search(open(path, encoding="utf-8", errors="ignore").read(5000)):
                continue
        elif not path.endswith(DOC_EXTS):
            continue
        files.append(rel)

    lines = []
    for rel in sorted(files, key=sort_key):
        parts = rel.replace(os.sep, "/").split("/")
        if parts[0] == "insights" and len(parts) == 3 and parts[1] in posts:
            mod = posts[parts[1]]
        elif rel.replace(os.sep, "/") == "insights/index.html" and posts:
            mod = max(posts.values())
        else:
            mod = git_date(os.path.join(OUT, rel))
        lines.append(f"  <url><loc>{url_for(rel)}</loc><lastmod>{mod}</lastmod></url>")

    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "\n".join(lines) + "\n</urlset>\n")
    with open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(xml)
    print(f"Sitemap: {len(lines)} URL(s)")


if __name__ == "__main__":
    build()
