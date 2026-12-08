"""Tell Bing and other IndexNow search engines which pages changed in a deploy.

The deploy workflow runs this twice on pushes to main:
  1. `python3 scripts/indexnow.py changed`  before upload: compares the new site/sitemap.xml
     with the live one and writes the new or changed URLs to indexnow-urls.txt.
  2. `python3 scripts/indexnow.py submit`   after upload: sends those URLs to IndexNow.

Only new URLs and URLs whose <lastmod> changed are sent, as IndexNow asks.
The key is public by design: IndexNow checks it at https://<host>/<key>.txt (site/<key>.txt).
Google does not use IndexNow; it re-reads the sitemap on its own schedule.
Failures only print a warning: they never fail the deploy.
"""
import json, re, sys, urllib.request

SITE = "https://applied-ai-center.com"
HOST = "applied-ai-center.com"
KEY = "0a8521c0f261520f0391d91202511f1b"
ENDPOINT = "https://api.indexnow.org/indexnow"
SITEMAP = "site/sitemap.xml"
OUT = "indexnow-urls.txt"
ENTRY = re.compile(r"<loc>([^<]+)</loc>\s*(?:<lastmod>([^<]+)</lastmod>)?")


def parse(xml):
    """sitemap XML -> {url: lastmod}"""
    return {loc.strip(): (mod or "").strip() for loc, mod in ENTRY.findall(xml)}


def changed(new, old):
    """URLs that are new or whose lastmod differs, in sitemap order."""
    return [u for u, mod in new.items() if old.get(u) != mod]


def fetch_live():
    req = urllib.request.Request(SITE + "/sitemap.xml", headers={"User-Agent": "site-deploy"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "replace")


def cmd_changed():
    new = parse(open(SITEMAP, encoding="utf-8").read())
    try:
        old = parse(fetch_live())
    except Exception as e:  # live sitemap missing or unreachable: send nothing rather than everything
        print(f"::warning::IndexNow: could not read the live sitemap ({e}); no URLs will be sent")
        old = new
    urls = changed(new, old)
    open(OUT, "w", encoding="utf-8").write("\n".join(urls))
    print(f"IndexNow: {len(urls)} new or changed URL(s)")
    for u in urls:
        print("  " + u)


def cmd_submit():
    try:
        urls = [u for u in open(OUT, encoding="utf-8").read().split("\n") if u]
    except FileNotFoundError:
        urls = []
    if not urls:
        print("IndexNow: nothing to send")
        return
    body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"{SITE}/{KEY}.txt", "urlList": urls[:10000]}).encode()
    req = urllib.request.Request(ENDPOINT, data=body, method="POST",
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            print(f"IndexNow: sent {len(urls)} URL(s), HTTP {r.status}")
    except Exception as e:
        print(f"::warning::IndexNow submit failed: {e}")


if __name__ == "__main__":
    {"changed": cmd_changed, "submit": cmd_submit}[sys.argv[1] if len(sys.argv) > 1 else ""]()
