"""Build the home page, the About page and the 404 page.

The words, tiles and links live in the lists below. Run: python3 build_pages.py (build.py also runs it)
"""
import html
import os

import chrome

SITE, ROI, PROJECT = chrome.SITE, chrome.ROI, chrome.PROJECT
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site")
POST = "/insights/%s/"
CODE = ("Code", chrome.GITHUB)
ASK = "ask"  # link target that opens the site assistant

# ---------- content ----------
QUESTIONS = [
    ("What will it cost, and is it worth it?", [
        ("Estimate the return with the ROI calculator", ROI),
        ("Estimate the team, hours and build cost", PROJECT),
        ("Settle these things before you build", POST % "what-to-consider-before-building-an-ai-agent")]),
    ("How do I keep data and spending safe?", [
        ("Make an agent respect who sees what", POST % "permission-aware-internal-ai-agent-teams"),
        ("Harden your cloud environment first", POST % "hardening-cloud-environment-for-ai"),
        ("Cap a public agent at $0.25 a day", POST % "ai-built-public-site-assistant-agent")]),
    ("Which platform and model should I use?", [
        ("Copilot Studio or Azure to run many agents", POST % "microsoft-agent-orchestration-copilot-studio-vs-azure"),
        ("The same agent, rebuilt in Copilot Studio", POST % "permission-aware-ai-agent-copilot-studio-mcp"),
        ("What's new in AI models this week", POST % "whats-new-in-ai-models")]),
    ("How should my team work with AI?", [
        ("How sprints change when AI writes the code", POST % "software-sprints-when-ai-writes-the-code"),
        ("Use a second model to review the first", POST % "multiple-ai-models-as-reviewers"),
        ("The access and licenses to ask for", POST % "what-you-need-to-build-ai-agents-at-work")]),
]

FACTS = [("0 leaks", "in permission tests of both procurement agents"),
         ("80+ questions", "rerun whenever this site's agent or its content changes"),
         ("$0.25 a day", "hard spending cap in code, about $0.003 a new question")]

# image, alt text, name, status, description, built with, links
EXAMPLES = [
    ("procurement-qa-azure", "Architecture diagram: the agent reads the question, runs a read-only tool as the signed-in person, and answers from Azure SQL and SharePoint",
     "Procurement Q&A (Azure)", "Internal, demo video coming",
     "A Microsoft Foundry model answers purchasing questions in Microsoft Teams as the signed-in person, so a manager and an employee get different, correct answers.",
     "Microsoft Foundry, Agents SDK, Azure SQL, SharePoint, Entra ID, Bicep",
     [("Write-up", POST % "permission-aware-internal-ai-agent-teams"), CODE]),
    ("site-assistant", "The site assistant's chat window, open over an Insight",
     "Site assistant (Azure)", "Live, try it now",
     "A Microsoft Foundry agent that answers questions about this site from its own content, with a fixed test set and a hard daily spending cap.",
     "Microsoft Foundry, Azure Functions, Turnstile, Bicep",
     [("Ask it a question", ASK), ("Write-up", POST % "ai-built-public-site-assistant-agent"), CODE]),
    ("procurement-qa-copilot-studio", "Architecture diagram: a Copilot Studio agent calls a shared tools server that reads Azure SQL and SharePoint as the signed-in person",
     "Procurement Q&A (Copilot Studio)", "Internal, tested as real users",
     "The same procurement agent rebuilt on a low-code platform, sharing one set of tools and permissions with the Azure version.",
     "Copilot Studio, MCP, Azure Functions, Entra ID",
     [("Write-up", POST % "permission-aware-ai-agent-copilot-studio-mcp"), CODE]),
    ("site-qa-aws", "Architecture diagram: a Lambda endpoint checks limits, searches the site's content in a Bedrock knowledge base and answers with Amazon Ergo 1.0",
     "Site Q&A (AWS)", "Live, try it now",
     "The site assistant rebuilt on Amazon Bedrock against the same 82 questions, to compare cost, speed and accuracy.",
     "Amazon Bedrock, S3 Vectors, Lambda, Terraform",
     [("Ask it a question", "/demos/aws-site-qa/"), ("Write-up", POST % "ai-agent-amazon-bedrock-vs-azure"), CODE]),
]

TOOLS = [
    ("roi-calculator", "ROI calculator results: cumulative cash flow with the payback month, and monthly cost against value",
     "AI Agent ROI Calculator", "Free tool", "What an AI agent costs to run and when it pays back, across 7 platforms with prices checked weekly.", "", [("Open the calculator", ROI)]),
    ("project-cost-calculator", "Project cost calculator: build types on the left, estimated cost, hours and duration on the right",
     "AI Project Cost Calculator", "Free tool", "The team, hours, cost and duration to build an agent, from build type and complexity.", "", [("Open the calculator", PROJECT)]),
]

# ---------- look ----------
CSS = """
:root{--bg:#fff;--panel:#fff;--ink:#14212b;--ink-2:#51606b;--line:#d9e1e6;--soft:#eaf3f5;--accent:#0f5f78;--deep:#0b4153;--act:#b84a14;--ok:#08711e;
--f-display:"Manrope","Manrope Fallback",system-ui,sans-serif;--f-body:"IBM Plex Sans","IBM Plex Sans Fallback",system-ui,sans-serif;--sh-top:0px;--sh-x:0px;--sh-gap:0px}
@media (prefers-color-scheme:dark){:root{--bg:#0e1418;--panel:#151e24;--ink:#e9eff2;--ink-2:#a0afb9;--line:#2a3740;--soft:#15252c;--accent:#6cc0da;--deep:#0a2f3c;--ok:#5cc873;color-scheme:dark}}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 var(--f-body);overflow-x:clip}
h1,h2,h3{font-family:var(--f-display);margin:0;line-height:1.14;letter-spacing:-.02em;text-wrap:balance}
h1{font-size:clamp(32px,4.6vw,50px);font-weight:800}h2{font-size:clamp(25px,3vw,33px);font-weight:800}h3{font-size:21px;font-weight:700;letter-spacing:-.01em}
p{margin:0;max-width:68ch}a{color:var(--accent)}img{display:block;max-width:100%;height:auto}ul{margin:0;padding:0;list-style:none}
:focus-visible{outline:3px solid #e2904f;outline-offset:2px}
.w{max-width:1200px;margin:auto;padding-inline:max(16px,4vw)}
.band{padding-block:clamp(40px,6vw,76px)}.soft{background:var(--soft)}
.deep{background:var(--deep);color:#fff}.deep p{color:#d5e6ec}
.hero{padding-block:clamp(36px,5vw,72px)}.hero .w{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(28px,4vw,60px);align-items:center}
.hero p{margin-top:18px;font-size:18px}
.btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}
.b{display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:8px;font:600 16px var(--f-body);text-decoration:none;border:1.5px solid currentColor;background:none;color:var(--ink);cursor:pointer}
.deep .b{color:#fff}.deep .b.act{background:var(--act);border-color:var(--act)}.b.t{background:#0f5f78;border-color:#0f5f78;color:#fff}
[data-ask]:not(.on){visibility:hidden}
.scene{background:#fff;color:#14212b;border-radius:14px;padding:20px;margin:0;box-shadow:0 18px 40px #0005}
.scene .q{background:#0f5f78;color:#fff;border-radius:12px 12px 3px 12px;padding:11px 15px;margin:0 0 16px auto;max-width:92%;width:fit-content;font-size:16px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.two p{border-top:3px solid #0f5f78;padding-top:10px;margin:0;font-size:15px;line-height:1.45;color:#14212b}.two p+p{border-color:#b9c5cc}
.two strong{display:block;font-family:var(--f-display)}.two span{display:block;color:#51606b;font-size:14px;margin-bottom:8px}
.scene figcaption{margin-top:14px;color:#51606b;font-size:13px}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:10px 24px;margin-bottom:28px}.top p{color:var(--ink-2);margin-top:8px}.top>a{min-height:44px;display:flex;align-items:center}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 40px;padding-bottom:32px}
.facts b{display:block;font:800 34px/1.1 var(--f-display);color:var(--accent)}.facts span{font-size:15px;color:var(--ink-2)}
.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px}
.c{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.c>img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;background:#fff;border-bottom:1px solid var(--line)}
.x{padding:20px 22px 16px;display:flex;flex-direction:column;gap:10px;flex:1}.x h3{order:0}.x p{font-size:16px}
.x .st{font-size:14px;font-weight:600;color:var(--ink-2)}.x .live{color:var(--ok)}.x .bw{font-size:14.5px;color:var(--ink-2)}.bw b{color:var(--ink);font-weight:600}
.lk{display:flex;flex-wrap:wrap;gap:0 20px;margin-top:auto}.lk a,.lk button{min-height:44px;display:flex;align-items:center;font:600 15.5px var(--f-body);color:var(--accent);text-decoration:underline;background:none;border:0;padding:0;cursor:pointer}
.qs{gap:36px 48px}.qs h3{margin-bottom:6px}.qs li{border-top:1px solid var(--line)}.qs a{display:flex;align-items:center;min-height:48px;padding:8px 0;font-size:16.5px;line-height:1.35;text-decoration:none;font-weight:500}.qs a:hover{text-decoration:underline}
.who{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:clamp(20px,3vw,40px);align-items:center}.who p{margin-top:10px}.who .btns{margin:0}
.who img,.me img{border-radius:50%;background:#ddd;flex:none}
.me{display:flex;gap:28px;align-items:center;margin-bottom:26px}.ti{font-size:20px;color:var(--ink-2);margin-top:6px}.lead{font-size:20px;max-width:62ch}
.about .facts{padding-block:36px}.about .facts b{font-size:27px}.about h2{margin:52px 0 14px}.about h3{margin-bottom:6px}.about p+p{margin-top:14px}.about ul{list-style:disc;padding-left:20px}.about li{padding:3px 0}
.sf{border-top:1px solid var(--line);padding:18px max(16px,4vw) 90px;font-size:15px;color:var(--ink-2);display:flex;flex-wrap:wrap;align-items:center;gap:0 22px;max-width:1200px;margin:auto}.sf span{margin-right:auto}.sf a{min-height:44px;display:flex;align-items:center}
@media (max-width:900px){.hero .w{grid-template-columns:minmax(0,1fr)}.who{grid-template-columns:auto minmax(0,1fr)}.who .btns{grid-column:1/-1}}
@media (max-width:640px){.g,.who{grid-template-columns:minmax(0,1fr)}.who img,.me img{width:96px}.me{gap:18px}.lead{font-size:18px}.facts{grid-template-columns:minmax(0,1fr);gap:16px}.facts b{font-size:27px}}
"""

# Before the redesign the ROI calculator was the home page, so shared estimates and section links point here.
# Only the browser sees the part after #, so the forwarding has to happen in the page.
FORWARD = f"""<script>if(/^#(s=|(faq|faq-h|how-calculated|sources|about|details)$)/.test(location.hash))location.replace("{ROI}"+location.hash)</script>
"""

e = lambda s: html.escape(s, quote=True)


def link(text, url):
    return f'<button type="button" data-ask>{e(text)}</button>' if url == ASK else f'<a href="{e(url)}">{e(text)}</a>'


def card(img, alt, name, status, text, built, links):
    live = " live" if status.startswith("Live") else ""
    # Name the tile in each link for screen readers, since "Write-up" and "Code" repeat.
    items = "".join(link(t, u).replace("<a ", f'<a aria-label="{e(t)}: {e(name)}" ') for t, u in links)
    return (f'<article class="c"><img src="/img/{img}.webp" alt="{e(alt)}" width="1000" height="625" loading="lazy"><div class="x">'
            f'<p class="st{live}">{e(status)}</p><h3>{e(name)}</h3><p>{e(text)}</p>'
            + (f'<p class="bw"><b>Built with</b> {e(built)}</p>' if built else "") + f'<div class="lk">{items}</div></div></article>')


def facts(rows):
    return '<div class="facts">' + "".join(f"<div><b>{e(a)}</b><span>{e(b)}</span></div>" for a, b in rows) + "</div>"


def home():
    qs = "".join(f"<div><h3>{e(q)}</h3><ul>" + "".join(f"<li>{link(t, u)}</li>" for t, u in ls) + "</ul></div>" for q, ls in QUESTIONS)
    return f"""<div class="deep hero"><div class="w"><div>
<h1>How to build, secure and cost AI agents, with working examples</h1>
<p>Practical guides, free calculators and real agents built on more than one cloud, with the test results, running costs and code. Independent and vendor-neutral.</p>
<div class="btns"><button type="button" class="b act" data-ask>Ask this site's agent</button><a class="b" href="#examples">See the examples</a></div></div>
<figure class="scene"><p class="q">Why is invoice FW-2026-4007 on hold?</p>
<div class="two"><p><strong>Lena</strong><span>Manager, German Manufacturing</span>Fenix Werkstoffe billed €40,805.46 against a €38,751.62 order. The €2,053.84 difference is over the €775.03 allowed.</p>
<p><strong>Tom</strong><span>Employee, policies only</span>I found no records you have access to.</p></div>
<figcaption>Same agent, same question. The database decides who sees what. Illustration with fictional company data.</figcaption></figure></div></div>
<section class="band"><div class="w"><div class="top"><div><h2>Start with your question</h2><p>Each guide opens with a short answer, then shows how it was done and what it cost.</p></div><a href="/insights/">All insights</a></div><div class="g qs">{qs}</div></div></section>
<section class="band soft" id="examples"><div class="w"><div class="top"><div><h2>Working examples</h2><p>Agents you can try, read about or rebuild from the code.</p></div></div>{facts(FACTS)}<div class="g">{"".join(card(*x) for x in EXAMPLES)}</div></div></section>
<section class="band" id="tools"><div class="w"><div class="top"><div><h2>Free planning tools</h2><p>Estimate what an AI agent costs and returns before you fund it.</p></div></div><div class="g">{"".join(card(*x) for x in TOOLS)}</div></div></section>
<section class="band deep"><div class="w who"><img src="/img/joel-hill.webp" alt="Joel Hill" width="132" height="131" loading="lazy"><div><h2>Who writes this</h2><p>Joel Hill is a Principal AI Architect who works with CIOs and CTOs on which AI investments are worth making, how to govern them and what they really cost to run. The agents on this site put that advice to the test, in the open.</p></div><div class="btns"><a class="b" href="/about/">About Joel</a><a class="b" href="/contact.html">Contact</a></div></div></section>"""


def about():
    results = [("8 hours to 1 minute", "for a financial analysis at a Fortune 50 company, now available on demand instead of once a quarter"),
               ("95%+", "on quality benchmarks for competing agent designs, tested side by side"),
               ("10,000+ people", "the target audience for an AI platform being scaled up from a pilot")]
    return f"""<div class="w band about"><div class="me"><img src="/img/joel-hill.webp" alt="Joel Hill" width="150" height="149"><div><h1>Joel Hill</h1><p class="ti">Principal AI Architect</p></div></div>
<p class="lead">Joel sets AI strategy with executives at Fortune 50 and Fortune 500 companies: which investments are worth making, how to govern them, and how to get from pilot to production. The work spans healthcare, consumer products, hospitality and industrial technology, and builds on more than 15 years of leading enterprise technology products.</p>
{facts(results)}
<h2>What Joel focuses on</h2>
<div class="g"><div><h3>Strategy and investment</h3><p>Tying AI spending to outcomes a finance team can measure. Recent work: product strategy for agents that track depreciation, return on assets and forecasts across a multi-million-dollar portfolio.</p></div>
<div><h3>Governance and cost</h3><p>Deciding who may see what, what it may spend and who answers for it. Recent work: an executive framework for security, governance and AI cost.</p></div>
<div><h3>Architecture and platform choice</h3><p>Comparing platforms on evidence instead of vendor claims. Recent work: an employee HR assistant built two ways and judged on quality, performance and cost.</p></div>
<div><h3>Quality and production readiness</h3><p>Proving an agent is safe to release. Recent work: a voice AI line for hospital patients, tested for speech accuracy, made-up answers and hand-off to a person.</p></div></div>
<h2>Why this site exists</h2><p>Leaders are asked to fund AI on vendor claims. Applied AI Center tests those claims with real agents and publishes the costs, the results and the failures. Joel designs and builds every example from the ground up, because the strongest AI decisions come from leaders who can take a system from blank page to production.</p>
<p>It is an independent learning site, not a company, and is not affiliated with the vendors it covers.</p>
<h2>Background</h2><ul><li>MBA in finance</li><li>Bachelor's degrees in mathematics and economics</li><li>Project Management Professional (PMP)</li><li>Microsoft Certified: AI Transformation Leader</li><li>Microsoft 365 Certified: Copilot and Agent Administration Fundamentals</li></ul>
<div class="btns"><a class="b t" href="/contact.html">Contact Joel</a><a class="b" href="{chrome.LINKEDIN}">LinkedIn</a><a class="b" href="{chrome.GITHUB}">GitHub</a></div></div>"""


def write(rel, title, desc, body, schema, current="none", extra=""):
    url = f"{SITE}/{rel}".removesuffix("index.html")
    page = (chrome.head(title, desc, url, schema, CSS, extra=extra) + f'<body>\n{chrome.header(current)}\n<main id="main">\n{body}\n</main>\n'
            f'{chrome.FOOTER}\n<script src="/assistant.js" defer></script>\n</body>\n</html>\n')
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(page)


def build():
    ctx = {"@context": "https://schema.org"}
    person = {**chrome.AUTHOR, "image": SITE + "/img/joel-hill.webp",
              "description": "Principal AI Architect working on AI strategy, governance, cost and enterprise architecture.",
              "knowsAbout": ["AI strategy", "AI governance", "AI agents", "Enterprise architecture", "AI cost management", "AI evaluation"]}
    desc = "Practical guides, free calculators and working AI agents, published with their test results, running costs and code. Independent and vendor-neutral, by Joel Hill."
    write("index.html", "Applied AI Center: how to build, secure and cost AI agents", desc, home(), [
        {**ctx, "@type": "WebSite", "@id": SITE + "/#website", "name": chrome.NAME, "url": SITE + "/", "description": desc, "inLanguage": "en",
         "author": {"@id": person["@id"]}, "publisher": {"@id": person["@id"]}}, {**ctx, **person}], extra=FORWARD)
    write("about/index.html", "About Joel Hill, Principal AI Architect | Applied AI Center",
          "Joel Hill sets AI strategy with executives at Fortune 50 and Fortune 500 companies: which investments are worth making, how to govern them and how to reach production.",
          about(), [{**ctx, "@type": "ProfilePage", "url": SITE + "/about/", "mainEntity": person}], "about")
    write("404.html", "Page not found | Applied AI Center", "This page doesn't exist.",
          '<div class="w band"><h1>This page doesn\'t exist</h1><p style="margin-top:14px">It may have moved. Try the <a href="/insights/">Insights</a>, the <a href="/#examples">working examples</a> or the <a href="/#tools">calculators</a>.</p></div>',
          [], extra='<meta name="robots" content="noindex">\n')
    print("Pages: home, about, 404")


if __name__ == "__main__":
    build()
