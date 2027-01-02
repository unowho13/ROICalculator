# Builds site/ai-roi-calculator.xlsx: a one-sheet Excel copy of the ROI calculator (same fields, formulas and charts) for checking the math.
# Usage: python3 scripts/build-roi-workbook.py . site/ai-roi-calculator.xlsx   then recalculate in LibreOffice or Excel so the file opens with values.
# Rerun after pricing.json or calculator changes. Optional 3rd argument: JSON of input overrides (used for verification).
import json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.chart import LineChart, BarChart, Reference
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.drawing.line import LineProperties
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter as CL

REPO, OUT = sys.argv[1], sys.argv[2]
OVR = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
P = json.load(open(f"{REPO}/site/pricing.json"))
SH = "ROI Calculator"

# ---------------- data copied from page.src.html ----------------
ACTIONS = [
  dict(id="qa", name="Basic Q&A", on=True, vol=6000, saved=4, calls=1, tin=2000, tout=400),
  dict(id="rag", name="Answer from company documents", on=True, vol=4000, saved=8, calls=1, tin=10000, tout=600),
  dict(id="agent", name="Multi-step task with tools", on=True, vol=1500, saved=12, calls=6, tin=8000, tout=500, toolActions=3),
  dict(id="doc", name="Generate a file", on=False, vol=300, saved=45, calls=2, tin=8000, tout=4000),
  dict(id="extract", name="Read and extract from documents", on=False, vol=2000, saved=6, pages=5, tinPage=2500, toutPage=300),
  dict(id="vision", name="Analyze an image", on=False, vol=1000, saved=5, calls=1, tin=2000, tout=300),
  dict(id="image", name="Generate an image", on=False, vol=200, saved=20, images=1, calls=1, tin=600, tout=200),
  dict(id="voice", name="Real-time voice conversation", on=False, vol=1000, saved=6, minutes=5),
  dict(id="code", name="Coding agent task", on=False, vol=400, saved=60, calls=25, tin=40000, tout=1500),
  dict(id="transcribe", name="Transcribe audio", on=False, vol=500, saved=20, minutes=30),
  dict(id="computer", name="Use a computer or website", on=False, vol=500, saved=10, calls=20, tin=20000, tout=200),
  dict(id="research", name="Deep research report", on=False, vol=100, saved=90, searches=80, calls=10, tin=25000, tout=6000),
  dict(id="classify", name="Classify or route", on=False, vol=10000, saved=1, calls=1, tin=1000, tout=10),
  dict(id="video", name="Generate a video clip", on=False, vol=50, saved=60, calls=3, seconds=8),
]
MORE = ["transcribe", "computer", "research", "classify", "video"]  # their rows sit below step 7
# (action, list in pricing.json, price field, label); the cheapest on the platform is the page's default
EXTRAS = [("transcribe", "transcriptionModels", "perMinute", "Transcription ($ per minute)"), ("video", "videoModels", "perSecond", "Video ($ per second)"),
  ("classify", "decisionModels", "pin", "Classification model ($ per 1M input tokens)"), ("research", "searchPrices", "perSearch", "Web search ($ per search)")]
SUPPORT = {
  "foundry": ["qa","rag","agent","doc","extract","vision","image","voice","code","transcribe","computer","research","classify"],
  "copilotstudio": ["qa","rag","agent","doc","extract","vision","voice","computer","classify"],
  "github": ["qa","agent","doc","code","classify"],
  "anthropic": ["qa","rag","agent","doc","extract","vision","code","computer","research","classify"],
  "google": ["qa","rag","agent","doc","extract","vision","image","voice","code","transcribe","computer","research","classify","video"],
  "bedrock": ["qa","rag","agent","doc","extract","vision","code","computer","research","classify"],
  "openai": ["qa","rag","agent","doc","extract","vision","image","voice","code","transcribe","computer","research","classify"],
}
NA_WHY = {"image":"No image model", "voice":"No real-time voice", "code":"Not a coding tool", "transcribe":"No transcription model", "video":"No video model"}
UNVERIFIED = {"image":["bedrock"], "voice":["bedrock"], "transcribe":["bedrock"], "video":["bedrock","foundry"]}
CS_WAIVE = {"qa","rag","agent","doc","vision","classify"}
TEMPLATES = [
  ("support", "Customer support agent", dict(dur=4, rate=45, build=40000, outcome=("support ticket", 10000, 8, 45, 1.5),
    actions={"qa":dict(on=True, vol=6000, saved=4), "rag":dict(on=True, vol=4000, saved=8), "agent":dict(on=True, vol=1500, saved=12)})),
  ("sales", "Sales email writer", dict(dur=3, rate=40, build=25000, outcome=("personalized email", 3000, 6, 85, 0.75),
    actions={"rag":dict(on=True, vol=3000, saved=6, tin=6000, tout=400), "doc":dict(on=True, vol=3000, saved=9, calls=1, tin=5000, tout=700)})),
  ("invoice", "Invoice processor", dict(dur=4, rate=40, build=35000, outcome=("invoice", 4000, 5, 80, 0.5),
    actions={"extract":dict(on=True, vol=4000, saved=6, pages=2), "agent":dict(on=True, vol=4000, saved=3, calls=3, tin=4000, tout=300, toolActions=2)})),
  ("voice", "Voice receptionist", dict(dur=5, rate=35, build=50000, outcome=("call", 3000, 4.5, 60, 1),
    actions={"voice":dict(on=True, vol=3000, saved=5, minutes=3), "agent":dict(on=True, vol=1200, saved=3, calls=3, toolActions=2)})),
  ("code", "Code review agent", dict(dur=2, rate=90, build=20000, outcome=("pull request review", 800, 40, 70, 12),
    actions={"code":dict(on=True, vol=800, saved=30, calls=12, tin=30000, tout=2000), "qa":dict(on=True, vol=2000, saved=5)})),
  # Blank: all actions off at base values; the page keeps whatever rate/build/duration/outcome you had, here the HTML defaults
  ("custom", "Blank (build your own)", dict(dur=4, rate=55, build=40000, outcome=("support ticket", 10000, 8, 45, 1.5), actions={})),
]
BUILD_CATS = [("b_discovery","Discovery and design",.10), ("b_develop","Development and integration",.20),
  ("b_data","Data and knowledge preparation",.15), ("b_security","Security, privacy and compliance",.10),
  ("b_testing","Testing and evaluation",.30), ("b_change","Training and change management",.10),
  ("b_pm","Project management",.05), ("b_contingency","Contingency (buffer for unknowns)",0)]
CASE_DRIVERS = [("vol","Volume (interactions and outcomes)",-25,20), ("val","Value per result",-15,15), ("ai","AI cost",25,-10),
  ("build","Build cost",25,0), ("fix","Hosting, maintenance and other running costs",20,0), ("dur","Project duration",50,-25)]
# Model the page recommends on each platform (recommend() with default inputs; captured from the page with Playwright)
SITE_REC = {"foundry":("Claude Haiku 5.5","GPT Image 2.6","GPT Realtime 2.1 mini"), "copilotstudio":("—","—","—"),
  "github":("Claude Haiku 5.5","—","—"), "anthropic":("Claude Haiku 5.5","—","—"), "bedrock":("Claude Haiku 5.5","—","—"),
  "openai":("GPT-6.1 Terra","GPT Image 2.6","GPT Realtime 2.1 mini"), "google":("Muse Ember 1.1","Imagen 4 Standard","Gemini 3.1 Flash Live")}  # captured 2027-01-02
PLATS = P["platforms"]
PIDS = [p["id"] for p in PLATS]

# ---------------- styles ----------------
F = "Arial"
f_base = Font(name=F, size=10)
f_title = Font(name=F, size=16, bold=True)
f_step = Font(name=F, size=12, bold=True, color="FFFFFF")
f_role = Font(name=F, size=9, italic=True, color="FFFFFF")
f_hdr = Font(name=F, size=10, bold=True)
f_in = Font(name=F, size=10, color="0000FF")
f_note = Font(name=F, size=9, italic=True, color="666666")
f_bold = Font(name=F, size=10, bold=True)
f_big = Font(name=F, size=12, bold=True)
fill_step = PatternFill("solid", fgColor="1F3A5F")
fill_in = PatternFill("solid", fgColor="FFF7CC")
fill_hdr = PatternFill("solid", fgColor="E8EDF3")
fill_res = PatternFill("solid", fgColor="EEF6EE")
fill_calc = PatternFill("solid", fgColor="F4F4F4")
thin = Side(style="thin", color="BBBBBB")
box = Border(left=thin, right=thin, top=thin, bottom=thin)
USD0, USD2, USD4 = '$#,##0;-$#,##0;$0', '$#,##0.00;-$#,##0.00;$0.00', '$#,##0.0000;-$#,##0.0000;$0'
NUM0, NUM1, PCT0 = '#,##0;-#,##0;0', '#,##0.0;-#,##0.0;0', '0%'

wb = Workbook(); ws = wb.active; ws.title = SH
ws.sheet_view.showGridLines = False
ws.sheet_view.zoomScale = 90
widths = {"A":2, "B":62, "C":14, "D":14, "E":14, "F":13, "G":13, "H":3, "I":40, "J":15, "K":17, "L":16, "M":30, "N":3, "O":3}
for k, v in widths.items(): ws.column_dimensions[k].width = v

def A(c): return "$" + "".join(ch for ch in c if ch.isalpha()) + "$" + "".join(ch for ch in c if ch.isdigit())
def name(n, cell):
    wb.defined_names[n] = DefinedName(n, attr_text=f"'{SH}'!{A(cell)}")
def name_rng(n, c1, c2):
    wb.defined_names[n] = DefinedName(n, attr_text=f"'{SH}'!{A(c1)}:{A(c2)}")
def put(cell, v, font=f_base, fmt=None, fill=None, al=None, border=None):
    c = ws[cell]; c.value = v; c.font = font
    if fmt: c.number_format = fmt
    if fill: c.fill = fill
    if al: c.alignment = al
    if border: c.border = border
    return c
def inp(cell, v, fmt=None, note=None):
    c = put(cell, v, f_in, fmt, fill_in, Alignment(horizontal="right"), box)
    if note: c.comment = Comment(note, "Workbook")
    return c
def out(cell, v, fmt=None, bold=False):
    return put(cell, v, f_bold if bold else f_base, fmt, None, Alignment(horizontal="right"), box)
def step(row, n, title, role, c1="B", c2="G"):
    for col in range(ord(c1), ord(c2) + 1): ws[f"{chr(col)}{row}"].fill = fill_step
    put(f"{c1}{row}", f"{n}   {title}", f_step, fill=fill_step)
    if role: put(f"{c2}{row}", role, f_role, fill=fill_step, al=Alignment(horizontal="right"))
    ws.row_dimensions[row].height = 20
def sub(cell, text): put(cell, text, f_hdr)
def hdr(row, cols, labels):
    for c, l in zip(cols, labels): put(f"{c}{row}", l, f_hdr, fill=fill_hdr, al=Alignment(horizontal="center", wrap_text=True, vertical="center"), border=box)
DV = []
def dv(cell, formula):
    d = DataValidation(type="list", formula1=formula, allow_blank=False); d.add(cell); ws.add_data_validation(d)

# JS display helpers as Excel text formulas
def fmtD(x):
    s = f'IF({x}<0,"−","")&"$"'
    a = f"ABS({x})"
    return (f'IF(ABS({x})>=1000000,{s}&TEXT({a}/1000000,"0.00")&"M",IF({a}>=10000,{s}&ROUND({a}/1000,0)&"K",'
            f'IF({a}>=100,{s}&TEXT(ROUND({a},0),"#,##0"),{s}&TEXT({a},"0.00"))))')
def fmtU(x): return f'IF({x}>=1,"$"&TEXT({x},"0.00"),IF({x}>=0.01,"$"&TEXT({x},"0.000"),IF({x}>0,"$"&TEXT({x},"0.0000"),"$0")))'
def fmtP(x): return f'IF({x}>10,">1,000%",IF({x}<-10,"<−1,000%",IF({x}<0,"−","")&TEXT(ABS(ROUND({x}*100,0)),"#,##0")&"%"))'
def fmtPay(x): return f'IF(ISNUMBER({x}),IF({x}=0,"Immediate",{x}&" mo"),"Not in horizon")'

# ================= CALCULATION AREA (columns Q onward) =================
CX = "Q"   # first calc column
def cc(i): return CL(ord(CX) - 64 + i)   # calc column i (0-based)
for i in range(0, 60): ws.column_dimensions[cc(i)].width = 12
ws.column_dimensions[cc(0)].width = 34
crow = 1
put(f"{cc(0)}{crow}", "CALCULATIONS AND REFERENCE DATA (drive the calculator on the left; no need to edit)", f_big); crow += 2

# --- Platforms
put(f"{cc(0)}{crow}", "Platforms (pricing.json)", f_hdr); crow += 1
ph = ["Platform", "id", "Billing", "Default hosting $/mo", "Credit price $", "Seat Business $", "Seat Enterprise $", "Recommended text model (site)", "Recommended image model (site)", "Recommended voice model (site)"]
hdr(crow, [cc(i) for i in range(len(ph))], ph); crow += 1
PL0 = crow
for p in PLATS:
    r = SITE_REC[p["id"]]
    vals = [p["name"], p["id"], p["billing"], p.get("defaultPlatformMonthly") or 0, p.get("creditPrice") or 0,
            (p.get("seatPrices") or {}).get("Business", 0), (p.get("seatPrices") or {}).get("Enterprise", 0), r[0], r[1], r[2]]
    for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
    crow += 1
PL1 = crow - 1
name_rng("PlatNames", f"{cc(0)}{PL0}", f"{cc(0)}{PL1}")
def plcol(i): return f"${cc(i)}${PL0}:${cc(i)}${PL1}"
crow += 1

# --- Support matrix
put(f"{cc(0)}{crow}", "Actions each platform supports (SUPPORT in page code)", f_hdr); crow += 1
hdr(crow, [cc(i) for i in range(len(PIDS) + 1)], ["Action"] + PIDS); crow += 1
SU0 = crow
for a in ACTIONS:
    put(f"{cc(0)}{crow}", a["id"], border=box)
    for j, pid in enumerate(PIDS): put(f"{cc(j+1)}{crow}", 1 if a["id"] in SUPPORT[pid] else 0, border=box)
    crow += 1
SU_RNG = f"${cc(1)}${SU0}:${cc(len(PIDS))}${SU0+len(ACTIONS)-1}"
crow += 1

# --- Copilot credits
put(f"{cc(0)}{crow}", "Copilot Studio credit rates (pricing.json copilotStudioCredits)", f_hdr); crow += 1
CR = P["copilotStudioCredits"]
for k, nm in [("generativeAnswer","cs_gen"), ("agentAction","cs_action"), ("aiToolStandardPer1kTokens","cs_aitool"), ("contentProcessingPerPage","cs_page"), ("voicePerMinute","cs_voice")]:
    put(f"{cc(0)}{crow}", k, border=box); put(f"{cc(1)}{crow}", CR[k], border=box); name(nm, f"{cc(1)}{crow}"); crow += 1
crow += 1

# --- Text models
put(f"{cc(0)}{crow}", "Text models (pricing.json models; $ per 1M tokens)", f_hdr); crow += 1
hdr(crow, [cc(i) for i in range(4 + len(PIDS))], ["Model", "Input $/1M", "Output $/1M", "Cache factor"] + PIDS); crow += 1
TM0 = crow
for m in P["models"]:
    vals = [m["name"], m["prices"]["pin"], m["prices"]["pout"], m.get("cacheFactor", 0.1)] + [1 if pid in m["platforms"] else 0 for pid in PIDS]
    for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
    crow += 1
TM1 = crow - 1
NTM = TM1 - TM0 + 1
def tmcol(i): return f"${cc(i)}${TM0}:${cc(i)}${TM1}"
TM_FLAGS = f"${cc(4)}${TM0}:${cc(3+len(PIDS))}${TM1}"
crow += 1
put(f"{cc(0)}{crow}", "Image models ($ per image)", f_hdr); crow += 1
hdr(crow, [cc(i) for i in range(2 + len(PIDS))], ["Model", "$ / image"] + PIDS); crow += 1
IM0 = crow
for m in P["imageModels"]:
    vals = [m["name"], m["prices"]["perImage"]] + [1 if pid in m["platforms"] else 0 for pid in PIDS]
    for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
    crow += 1
IM1 = crow - 1
crow += 1
put(f"{cc(0)}{crow}", "Voice models ($ per minute)", f_hdr); crow += 1
hdr(crow, [cc(i) for i in range(3 + len(PIDS))], ["Model", "In $/min", "Out $/min"] + PIDS); crow += 1
VM0 = crow
for m in P["voiceModels"]:
    vals = [m["name"], m["prices"]["inPerMin"], m["prices"]["outPerMin"]] + [1 if pid in m["platforms"] else 0 for pid in PIDS]
    for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
    crow += 1
VM1 = crow - 1
crow += 1
put(f"{cc(0)}{crow}", "Other prices (transcription, video, classification, web search)", f_hdr); crow += 1
hdr(crow, [cc(i) for i in range(2 + len(PIDS))], ["Item", "Price $"] + PIDS); crow += 1
XROW = {}
for aid, key, fld, lbl in EXTRAS:
    for m in P[key]:
        for i, v in enumerate([m["name"], m["prices"][fld]] + [1 if pid in m["platforms"] else 0 for pid in PIDS]): put(f"{cc(i)}{crow}", v, border=box)
        crow += 1
    put(f"{cc(0)}{crow}", f"Lowest on each platform: {lbl}", f_bold, border=box)
    for j, pid in enumerate(PIDS): put(f"{cc(j+2)}{crow}", min([m["prices"][fld] for m in P[key] if pid in m["platforms"]], default=0), border=box)
    XROW[aid] = crow; crow += 1
crow += 1

# --- Model lists per platform (for dropdowns)
put(f"{cc(0)}{crow}", "Model lists per platform (dropdown sources)", f_hdr); crow += 1
LS = crow
col = 0
for kind, key in [("TM", "models"), ("IM", "imageModels"), ("VM", "voiceModels")]:
    for pid in PIDS:
        lst = [m["name"] for m in P[key] if pid in m["platforms"]] if not (kind == "TM" and pid == "copilotstudio") else []
        lst = lst or ["Not available"]
        put(f"{cc(col)}{LS}", f"{kind}_{pid}", f_hdr)
        for i, n in enumerate(lst): put(f"{cc(col)}{LS+1+i}", n)
        name_rng(f"{kind}_{pid}", f"{cc(col)}{LS+1}", f"{cc(col)}{LS+len(lst)}")
        col += 1
crow = LS + 2 + NTM

# --- Other list sources
put(f"{cc(0)}{crow}", "Other dropdown sources", f_hdr); crow += 1
LISTS = {"L_tmpl": [t[1] for t in TEMPLATES], "L_yn": ["Yes", "No"], "L_mode": ["Time saved", "Cost per outcome"],
         "L_plan": ["Business ($19)", "Enterprise ($39)"], "L_phase": ["Up front", "Evenly over the project"]}
col = 0
for k, lst in LISTS.items():
    put(f"{cc(col)}{crow}", k, f_hdr)
    for i, v in enumerate(lst): put(f"{cc(col)}{crow+1+i}", v)
    name_rng(k, f"{cc(col)}{crow+1}", f"{cc(col)}{crow+len(lst)}")
    col += 1
crow += 9

# --- Templates
put(f"{cc(0)}{crow}", "Templates (TEMPLATES in page code): scalar defaults", f_hdr); crow += 1
th = ["Template", "id", "Labor $/hr", "Build $", "Duration mo", "Outcome", "Outcomes / mo", "Cost per outcome $", "% resolves", "Residual $"]
hdr(crow, [cc(i) for i in range(len(th))], th); crow += 1
TT0 = crow
for tid, tname, t in TEMPLATES:
    o = t["outcome"]
    vals = [tname, tid, t["rate"], t["build"], t["dur"], o[0], o[1], o[2], o[3], o[4]]
    for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
    crow += 1
TT1 = crow - 1
def ttcol(i): return f"${cc(i)}${TT0}:${cc(i)}${TT1}"
crow += 1
put(f"{cc(0)}{crow}", "Templates: action settings (base values merged with each template's overrides)", f_hdr); crow += 1
ah = ["Key (template|action)", "On", "Per month", "Gross min saved", "Calls / pages", "Input tok", "Output tok", "Units"]
hdr(crow, [cc(i) for i in range(len(ah))], ah); crow += 1
TA0 = crow
for tid, tname, t in TEMPLATES:
    for a in ACTIONS:
        m = dict(a); m["on"] = False; m.update(t["actions"].get(a["id"], {}))
        if a["id"] == "extract": c1, c2, c3 = m["pages"], m["tinPage"], m["toutPage"]
        elif a["id"] in ("voice", "transcribe"): c1, c2, c3 = 0, 0, 0
        elif a["id"] == "video": c1, c2, c3 = m["calls"], 0, 0
        else: c1, c2, c3 = m["calls"], m["tin"], m["tout"]
        units = m.get("images") or m.get("toolActions") or m.get("minutes") or m.get("searches") or m.get("seconds") or 0
        vals = [f"{tid}|{a['id']}", "Yes" if m["on"] else "No", m["vol"], m["saved"], c1, c2, c3, units]
        for i, v in enumerate(vals): put(f"{cc(i)}{crow}", v, border=box)
        crow += 1
TA1 = crow - 1
def tacol(i): return f"${cc(i)}${TA0}:${cc(i)}${TA1}"
crow += 1

# Normalized inputs block is placed later (needs input cell addresses). Reserve its start.
NORM_ROW = crow

# ================= LEFT: INPUTS (steps 1 to 7) =================
put("B1", "AI Agent ROI Calculator: verification workbook", f_title)
put("B2", f"Mirrors applied-ai-center.com (page version 1.12). Prices: pricing.json snapshot, last updated {P['lastUpdated']}. One sheet: inputs on the left, results and charts on the right, calculations from column Q.", f_note)
put("B3", "Yellow cells with blue text are inputs. Some start as formulas that fill in the template or platform default, as the page does; type over them to set your own (changing the template no longer resets a cell you typed over).", f_note)
ws["B3"].alignment = Alignment(wrap_text=False)

# ---- Step 1
step(5, 1, "What will the agent produce?", "Business owner")
put("B6", "Start from a template")
ws.merge_cells("C6:E6"); inp("C6", OVR.get("template", "Customer support agent")); ws["C6"].alignment = Alignment(horizontal="left"); dv("C6", "=L_tmpl")
hdr(8, list("BCDEFG"), ["Action", "On", "Per month", "Gross min saved", "Cost each", "Monthly cost"])
AR = {a["id"]: 9 + i for i, a in enumerate(ACTIONS)}       # action rows
PR = {a["id"]: 20 + i for i, a in enumerate(ACTIONS)}      # token profile rows
for i, aid in enumerate(MORE): AR[aid], PR[aid] = 115 + i, 122 + i
XP = {aid: f"C{128 + i}" for i, (aid, *_rest) in enumerate(EXTRAS)}  # price cells
put("B7", "Five more actions (transcribe, computer use, deep research, classify, video) are in rows 113 to 131.", f_note)
step(113, "1b", "More actions (the page's All view)", "Business owner")
hdr(114, list("BCDEFG"), ["Action", "On", "Per month", "Gross min saved", "Cost each", "Monthly cost"])
sub("B120", "Token profile per action")
hdr(121, list("BCDEFG"), ["Action", "Model calls", "Input tokens / call", "Output tokens / call", "Units", ""])
sub("B127", "Prices for these actions (default: the lowest on the chosen platform; 0 = none there)")
for aid, key, fld, lbl in EXTRAS:
    rr = int(XP[aid][1:]); put(f"B{rr}", lbl); inp(XP[aid], f"=INDEX(${cc(2)}${XROW[aid]}:${cc(1+len(PIDS))}${XROW[aid]},p_platidx)", '$0.0000')
def tmpl_lookup(col_i, aid):
    return f'=INDEX({tacol(col_i)},MATCH(p_tmpl&"|{aid}",{tacol(0)},0))'
for a in ACTIONS:
    r = AR[a["id"]]
    put(f"B{r}", a["name"], border=box)
    inp(f"C{r}", tmpl_lookup(1, a["id"])); ws[f"C{r}"].alignment = Alignment(horizontal="center"); dv(f"C{r}", "=L_yn")
    inp(f"D{r}", tmpl_lookup(2, a["id"]), NUM0)
    inp(f"E{r}", tmpl_lookup(3, a["id"]), NUM0)
sub("B18", "Token profile per action")
hdr(19, list("BCDEFG"), ["Action", "Model calls", "Input tokens / call", "Output tokens / call", "Units", ""])
UNIT_LBL = {"agent": "tool actions", "image": "images", "voice": "min / call", "extract": "per page", "transcribe": "min / recording", "research": "web searches", "video": "sec / clip (calls = tries)", "computer": "calls = steps"}
for a in ACTIONS:
    r = PR[a["id"]]; aid = a["id"]
    put(f"B{r}", a["name"], border=box)
    if aid in ("voice", "transcribe"):
        for c in "CDE": out(f"{c}{r}", "—")
    elif aid == "video":
        inp(f"C{r}", tmpl_lookup(4, aid), NUM0)
        for c in "DE": out(f"{c}{r}", "—")
    else:
        inp(f"C{r}", tmpl_lookup(4, aid), NUM0); inp(f"D{r}", tmpl_lookup(5, aid), NUM0); inp(f"E{r}", tmpl_lookup(6, aid), NUM0)
    if aid in ("agent", "image", "voice", "transcribe", "research", "video"): inp(f"F{r}", tmpl_lookup(7, aid), NUM0)
    else: out(f"F{r}", "per page" if aid == "extract" else "—")
    put(f"G{r}", ("pages" if aid == "extract" else UNIT_LBL.get(aid, "")) if aid != "extract" else "pages (calls column)", f_note)
put("G24", "pages in Model calls; per page", f_note)

# ---- Step 2
step(29, 2, "Where will the agent run?", "Analyst or technical lead")
put("B30", "Platform"); ws.merge_cells("C30:E30"); inp("C30", OVR.get("platform", "Microsoft Foundry")); ws["C30"].alignment = Alignment(horizontal="left"); dv("C30", "=PlatNames")
put("B31", "Internal agent used by people who have Microsoft 365 Copilot licenses"); inp("C31", OVR.get("m365", "No")); dv("C31", "=L_yn"); put("D31", "Copilot Studio only", f_note)
put("B32", "Developer seats"); inp("C32", OVR.get("ghseats", 50), NUM0); put("D32", "GitHub Copilot only", f_note)
put("B33", "Plan"); ws.merge_cells("C33:D33"); inp("C33", OVR.get("ghplan", "Business ($19)")); dv("C33", "=L_plan"); put("E33", "GitHub Copilot only", f_note)

# ---- Step 3
step(35, 3, "Which model?", "Analyst or technical lead")
put("B36", "The agent makes complex or high-stakes judgments"); inp("C36", OVR.get("complex", "No")); dv("C36", "=L_yn")
put("D36", "Only changes the page's recommendation; the model below sets the cost", f_note)
put("B37", "Recommended (as the page picks with default inputs)")
ws.merge_cells("C37:E37"); out("C37", f'=INDEX({plcol(7)},p_platidx)'); ws["C37"].alignment = Alignment(horizontal="left")
put("B38", "Text and reasoning model"); ws.merge_cells("C38:E38"); inp("C38", OVR.get("model", "Claude Haiku 5.5")); ws["C38"].alignment = Alignment(horizontal="left")
dv("C38", '=INDIRECT("TM_"&p_platid)')
put("B39", "Image model"); ws.merge_cells("C39:E39"); inp("C39", OVR.get("imgmodel", "GPT Image 2.6")); ws["C39"].alignment = Alignment(horizontal="left"); dv("C39", '=INDIRECT("IM_"&p_platid)')
put("B40", "Voice model"); ws.merge_cells("C40:E40"); inp("C40", OVR.get("voicemodel", "GPT Realtime 2.1 mini")); ws["C40"].alignment = Alignment(horizontal="left"); dv("C40", '=INDIRECT("VM_"&p_platid)')
put("B41", "Cached input %"); inp("C41", OVR.get("cache", f'=IF(OR(C{AR["rag"]}="Yes",C{AR["agent"]}="Yes",C{AR["extract"]}="Yes",C{AR["computer"]}="Yes",C{AR["research"]}="Yes"),40,20)'), NUM0,
    "Page default: 40% when Answer from documents, Multi-step task, Read and extract, Use a computer or Deep research is on, otherwise 20%, until you type your own.")
put("B42", "Models used in results"); ws.merge_cells("C42:G42"); out("C42", None); ws["C42"].alignment = Alignment(horizontal="left")

# ---- Step 4
step(44, 4, "What is it worth?", "Business owner")
put("B45", "How to measure value"); ws.merge_cells("C45:D45"); inp("C45", OVR.get("mode", "Time saved")); ws["C45"].alignment = Alignment(horizontal="left"); dv("C45", "=L_mode")
sub("B46", "Cost per outcome")
def tt(i): return f"=INDEX({ttcol(i)},MATCH(p_tmpl,{ttcol(1)},0))"
put("B47", "Outcome"); ws.merge_cells("C47:D47"); inp("C47", OVR.get("outLabel", tt(5))); ws["C47"].alignment = Alignment(horizontal="left")
put("B48", "Outcomes per month"); inp("C48", OVR.get("outCount", tt(6)), NUM0)
put("B49", "Current cost per outcome ($)"); inp("C49", OVR.get("outCost", tt(7)), USD2)
put("B50", "% the agent resolves"); inp("C50", OVR.get("outResolved", tt(8)), NUM0)
put("B51", "Human cost left per resolved outcome ($)"); inp("C51", OVR.get("outResidual", tt(9)), USD2)
put("B52", "Extra cost when the agent hands off or gets it wrong %"); inp("C52", OVR.get("outFail", 10), NUM0)
sub("B53", "Time saved")
put("B54", "Loaded labor cost ($/hr)"); inp("C54", OVR.get("rate", tt(2)), USD2)
put("B55", "Success rate %"); inp("C55", OVR.get("success", 80), NUM0)
put("B56", "Manual Time Spent Validating Results"); inp("C56", OVR.get("review", 2), NUM1); put("D56", "min per successful result", f_note)
put("B57", "Manual Time Remediating Errors"); inp("C57", OVR.get("remediate", 5), NUM1); put("D57", "min per failed result", f_note)
put("B58", "Value capture %"); inp("C58", OVR.get("capture", 75), NUM0)
sub("B59", "How time saved is worked out (your actions, per month at full volume)")
NET_ROWS = [("Gross time saved (hrs)", 60), ("− Validating results (hrs)", 61), ("− Remediating errors (hrs)", 62), ("Net hours saved", 63),
            ("Actions that save time (hrs, before capture)", 64), ("Actions that add work (hrs, charged in full)", 65), ("Hours captured", 66), ("Value / month (hours captured × labor cost)", 67)]
for l, r in NET_ROWS: put(f"B{r}", l, f_bold if l.startswith(("Net","Hours","Value")) else f_base)

# ---- Step 5
step(69, 5, "Project costs", "Analyst or manager")
sub("B70", "Build cost, one-time")
BC = {}
for i, (bid, bname, share) in enumerate(BUILD_CATS):
    r = 71 + i; BC[bid] = r
    put(f"B{r}", f"{bname} ($)")
    if bid == "b_contingency":
        inp(f"E{r}", OVR.get("contOn", "Yes")); dv(f"E{r}", '"Yes,No"'); put(f"F{r}", "include? (No = best case)", f_note)
    else:
        put(f"E{r}", share, f_note, PCT0); put(f"F{r}", "typical", f_note)
put("B79", "Total build cost ($)", f_bold); out("C79", '=SUMIF(C71:C77,">0")+IF(E78="Yes",MAX(0,C78),0)', USD0, True)
for bid, bname, share in BUILD_CATS:
    r = BC[bid]
    if bid == "b_develop":
        f = "=MAX(0,p_tmplbuild-" + "-".join(f"ROUND(p_tmplbuild*E{BC[x]}/500,0)*500" for x, _, _ in BUILD_CATS if x not in ("b_develop", "b_contingency")) + ")"
    elif bid == "b_contingency":
        f = 0
    else:
        f = f"=ROUND(p_tmplbuild*E{r}/500,0)*500"
    inp(f"C{r}", OVR.get(bid, f), USD0)
    out(f"D{r}", f'=IF(AND($C$79,OR(ROW()<>78,$E$78="Yes")),ROUND(C{r}/$C$79*100,0)&"% of total","")')
put("B80", "Project duration (months)"); inp("C80", OVR.get("duration", tt(4)), NUM0)
put("B81", "Build cost is paid"); ws.merge_cells("C81:E81"); inp("C81", OVR.get("buildPhase", "Up front")); ws["C81"].alignment = Alignment(horizontal="left"); dv("C81", "=L_phase")

# ---- Step 6
step(82, 6, "Operating costs and timing", "Analyst or manager")
S6 = [("platformMonthly", "Hosting and platform ($/mo)", "=INDEX(%s,p_platidx)" % plcol(3), USD0),
      ("maint", "Technical maintenance ($/mo)", 1500, USD0), ("ops", "Business operations and oversight ($/mo)", 0, USD0),
      ("extFixed", "External tools and APIs, fixed ($/mo)", 0, USD0), ("extVar", "External tools and APIs, usage-based ($/mo)", 0, USD0),
      ("licenses", "Required licenses ($/mo)", 0, USD0), ("retest", "Model upgrade re-testing ($/yr)", 5000, USD0),
      ("phone", "Phone charges ($/min)", 0.01, '$0.000'), ("overhead", "Retries and overhead %", 15, NUM0),
      ("discount", "Vendor price discount %", 0, NUM0), ("ramp", "Ramp-up months", 3, NUM0), ("horizon", "Horizon (months)", 24, NUM0),
      ("disc", "Cost of capital % / year", 8, '0.0')]
IN = {}
for i, (k, l, d, fm) in enumerate(S6):
    r = 83 + i; IN[k] = f"C{r}"
    put(f"B{r}", l); inp(f"C{r}", OVR.get(k, d), fm)
put("D83", "Pay-per-token platforms only; default differs by platform", f_note)
put("D95", "Only used for NPV", f_note)
put("D94", "1 to 60 (cash flow table runs to 60)", f_note)
sub("B96", "Advanced: growth and escalation (optional, 0% by default)")
for i, (k, l) in enumerate([("growVol", "Volume growth % / year"), ("growRate", "Labor cost growth % / year"), ("growCost", "Operating cost escalation % / year")]):
    r = 97 + i; IN[k] = f"C{r}"; put(f"B{r}", l); inp(f"C{r}", OVR.get(k, 0), '0.0')

# ---- Step 7
step(101, 7, "Risk adjustments", "Analyst or manager")
put("B102", "Chance it reaches production %"); inp("C102", OVR.get("prodChance", 100), NUM0)
sub("B103", "Conservative and optimistic cases")
hdr(104, list("BCD"), ["Change from your inputs", "Conservative %", "Optimistic %"])
CASE_R = {}
for i, (k, l, cv, op) in enumerate(CASE_DRIVERS):
    r = 105 + i; CASE_R[k] = r
    put(f"B{r}", l, border=box); inp(f"C{r}", OVR.get("cv_" + k, cv), NUM0); inp(f"D{r}", OVR.get("op_" + k, op), NUM0)

# ---- Bounds: the page holds every number field to its own min/max (v1.8). Same here, plus data validation on the cells.
BOUNDS = {"C32": (0, None), "C41": (0, 95), "C48": (0, None), "C49": (0, None), "C50": (0, 100), "C51": (0, None), "C52": (0, 200),
  "C54": (0, None), "C55": (0, 100), "C56": (0, None), "C57": (0, None), "C58": (0, 100), "C80": (0, 60), "C102": (0, 100),
  IN["platformMonthly"]: (0, None), IN["maint"]: (0, None), IN["ops"]: (0, None), IN["extFixed"]: (0, None), IN["extVar"]: (0, None),
  IN["licenses"]: (0, None), IN["retest"]: (0, None), IN["phone"]: (0, None), IN["overhead"]: (0, 200), IN["discount"]: (0, 100),
  IN["ramp"]: (0, 24), IN["horizon"]: (6, 60), IN["disc"]: (0, 50), IN["growVol"]: (-50, 100), IN["growRate"]: (-20, 50), IN["growCost"]: (-50, 50)}
for r_ in range(71, 79): BOUNDS[f"C{r_}"] = (0, None)
for k_, r_ in CASE_R.items(): BOUNDS[f"C{r_}"] = (-90, 300); BOUNDS[f"D{r_}"] = (-90, 300)
for a_ in ACTIONS:
    for c_ in ("D", "E"): BOUNDS[f"{c_}{AR[a_['id']]}"] = (0, None)
    for c_ in ("C", "D", "E", "F"): BOUNDS[f"{c_}{PR[a_['id']]}"] = (0, None)
for c_ in XP.values(): BOUNDS[c_] = (0, None)
def BD(cell):
    lo, hi = BOUNDS[cell]; x = f"N({cell})"
    if lo is not None: x = f"MAX({lo},{x})"
    if hi is not None: x = f"MIN({hi},{x})"
    return x
for cell_, (lo_, hi_) in BOUNDS.items():
    d_ = DataValidation(type="decimal", operator="between" if hi_ is not None else "greaterThanOrEqual", formula1=str(lo_), formula2=str(hi_) if hi_ is not None else None,
                        showErrorMessage=True, errorTitle="Out of range", error=f"Enter a number from {lo_}" + (f" to {hi_}." if hi_ is not None else " up."))
    d_.add(cell_); ws.add_data_validation(d_)

# ================= normalized inputs (as inputs() reads them) =================
r = NORM_ROW
put(f"{cc(0)}{r}", "Inputs as the page's inputs() reads them (percent fields ÷ 100, clamps, rounding)", f_hdr); r += 1
NORM = [
  ("p_tmpl", "Template id", f"=INDEX({ttcol(1)},MATCH(C6,{ttcol(0)},0))"),
  ("p_tmplbuild", "Template typical build $ (for the split)", f"=INDEX({ttcol(3)},MATCH(p_tmpl,{ttcol(1)},0))"),
  ("p_platidx", "Platform index", f"=MATCH(C30,PlatNames,0)"),
  ("p_platid", "Platform id", f"=INDEX({plcol(1)},p_platidx)"),
  ("p_billing", "Billing", f"=INDEX({plcol(2)},p_platidx)"),
  ("p_credit", "Credit price $", f"=INDEX({plcol(4)},p_platidx)"),
  ("p_m365", "M365 waiver (1/0)", '=IF(C31="Yes",1,0)'),
  ("p_ghseats", "GitHub seats", "=" + BD("C32")),
  ("p_seatprice", "Seat price after discount", f'=IF(LEFT(C33,3)="Ent",INDEX({plcol(6)},p_platidx),INDEX({plcol(5)},p_platidx))*(1-p_discount)'),
  ("p_tmOK", "Selected text model is on platform", f"=IFERROR(INDEX({TM_FLAGS},MATCH(C38,{tmcol(0)},0),p_platidx),0)"),
  ("p_mname", "Text model used (falls back to recommended)", f"=IF(p_tmOK=1,C38,INDEX({plcol(7)},p_platidx))"),
  ("p_pin", "Model input $/1M", f"=IFERROR(INDEX({tmcol(1)},MATCH(p_mname,{tmcol(0)},0)),0)"),
  ("p_pout", "Model output $/1M", f"=IFERROR(INDEX({tmcol(2)},MATCH(p_mname,{tmcol(0)},0)),0)"),
  ("p_cf", "Model cache factor", f"=IFERROR(INDEX({tmcol(3)},MATCH(p_mname,{tmcol(0)},0)),0.1)"),
  ("p_imname", "Image model used", f"=IF(IFERROR(INDEX(${cc(2)}${IM0}:${cc(1+len(PIDS))}${IM1},MATCH(C39,${cc(0)}${IM0}:${cc(0)}${IM1},0),p_platidx),0)=1,C39,INDEX({plcol(8)},p_platidx))"),
  ("p_imprice", "$ per image", f"=IFERROR(INDEX(${cc(1)}${IM0}:${cc(1)}${IM1},MATCH(p_imname,${cc(0)}${IM0}:${cc(0)}${IM1},0)),0)"),
  ("p_vmname", "Voice model used", f"=IF(IFERROR(INDEX(${cc(3)}${VM0}:${cc(2+len(PIDS))}${VM1},MATCH(C40,${cc(0)}${VM0}:${cc(0)}${VM1},0),p_platidx),0)=1,C40,INDEX({plcol(9)},p_platidx))"),
  ("p_vmin", "Voice in $/min", f"=IFERROR(INDEX(${cc(1)}${VM0}:${cc(1)}${VM1},MATCH(p_vmname,${cc(0)}${VM0}:${cc(0)}${VM1},0)),0)"),
  ("p_vmout", "Voice out $/min", f"=IFERROR(INDEX(${cc(2)}${VM0}:${cc(2)}${VM1},MATCH(p_vmname,${cc(0)}${VM0}:${cc(0)}${VM1},0)),0)"),
  ("p_cache", "cache", f"={BD('C41')}/100"),
  ("p_outmode", "Cost per outcome mode (1/0)", '=IF(C45="Cost per outcome",1,0)'),
  ("p_outlabel", "Outcome label", '=IF(TRIM(C47)="","outcome",TRIM(C47))'),
  ("p_outplural", "Outcome label, plural", '=IF(AND(RIGHT(p_outlabel,1)="y",ISERROR(FIND(MID(p_outlabel,LEN(p_outlabel)-1,1),"aeiouAEIOU"))),LEFT(p_outlabel,LEN(p_outlabel)-1)&"ies",IF(OR(RIGHT(p_outlabel,1)="s",RIGHT(p_outlabel,1)="x",RIGHT(p_outlabel,1)="z",RIGHT(p_outlabel,2)="ch",RIGHT(p_outlabel,2)="sh"),p_outlabel&"es",p_outlabel&"s"))'),
  ("p_outCount", "outCount", "=" + BD("C48")), ("p_outCost", "outCost", "=" + BD("C49")),
  ("p_outResolved", "outResolved", f"={BD('C50')}/100"), ("p_outResidual", "outResidual", "=" + BD("C51")), ("p_outFail", "outFail", f"={BD('C52')}/100"),
  ("p_rate", "rate", "=" + BD("C54")), ("p_succ", "success", f"={BD('C55')}/100"), ("p_review", "review", "=" + BD("C56")), ("p_remediate", "remediate", "=" + BD("C57")),
  ("p_capture", "capture", f"={BD('C58')}/100"), ("p_build", "build", "=C79"), ("p_duration", "duration", f"=ROUND({BD('C80')},0)"),
  ("p_even", "Build paid evenly (1/0)", '=IF(C81="Evenly over the project",1,0)'),
  ("p_platformMonthly", "platformMonthly", "=" + BD(IN["platformMonthly"])), ("p_maint", "maint", "=" + BD(IN["maint"])), ("p_ops", "ops", "=" + BD(IN["ops"])),
  ("p_extFixed", "extFixed", "=" + BD(IN["extFixed"])), ("p_extVar", "extVar", "=" + BD(IN["extVar"])), ("p_licenses", "licenses", "=" + BD(IN["licenses"])),
  ("p_retest", "retest", "=" + BD(IN["retest"])), ("p_phone", "phone", "=" + BD(IN["phone"])), ("p_overhead", "overhead", "=" + BD(IN["overhead"]) + "/100"),
  ("p_discount", "discount", "=" + BD(IN["discount"]) + "/100"), ("p_ramp", "ramp", "=" + BD(IN["ramp"])),
  ("p_horizon", "horizon", "=MAX(1,ROUND(" + BD(IN["horizon"]) + ",0))"), ("p_disc", "disc", "=" + BD(IN["disc"]) + "/100"),
  ("p_growVol", "growVol", "=" + BD(IN["growVol"]) + "/100"), ("p_growRate", "growRate", "=" + BD(IN["growRate"]) + "/100"), ("p_growCost", "growCost", "=" + BD(IN["growCost"]) + "/100"),
  ("p_prodChance", "prodChance", f"={BD('C102')}/100"),
  ("p_r", "Monthly discount rate", "=(1+p_disc)^(1/12)-1"),
]
for n, l, f in NORM:
    put(f"{cc(0)}{r}", l, border=box); put(f"{cc(1)}{r}", f, border=box); put(f"{cc(2)}{r}", n, f_note); name(n, f"{cc(1)}{r}"); r += 1
r += 1

# ================= per-action calc =================
put(f"{cc(0)}{r}", "Per action (unitCost in page code; base case)", f_hdr); r += 1
ach = ["Action", "id", "On (1/0)", "Per month", "Gross min", "Calls/pages", "Input tok", "Output tok", "Units", "Supported", "Token $ each", "Credits each", "Cost each (u)", "Vol (on & supported)", "Missing", "Text flag", "Monthly AI", "Not-available reason", "Non-text $ each"]
hdr(r, [cc(i) for i in range(len(ach))], ach); r += 1
AC0 = r
ACR = {}
for i, a in enumerate(ACTIONS):
    aid = a["id"]; ACR[aid] = r; ar, pr = AR[aid], PR[aid]
    q = lambda j: f"{cc(j)}{r}"
    put(q(0), a["name"]); put(q(1), aid)
    put(q(2), f'=IF(C{ar}="Yes",1,0)'); put(q(3), "=" + BD(f"D{ar}")); put(q(4), "=" + BD(f"E{ar}"))
    if aid in ("voice", "transcribe"):
        for j in (5, 6, 7): put(q(j), 0)
    elif aid == "video":
        put(q(5), "=" + BD(f"C{pr}")); put(q(6), 0); put(q(7), 0)
    else:
        put(q(5), "=" + BD(f"C{pr}")); put(q(6), "=" + BD(f"D{pr}")); put(q(7), "=" + BD(f"E{pr}"))
    put(q(8), "=" + BD(f"F{pr}") if aid in ("agent", "image", "voice", "transcribe", "research", "video") else 0)
    put(q(9), f"=INDEX({SU_RNG},{i+1},p_platidx)")
    text = f"{q(5)}*({q(6)}*((1-p_cache)*p_pin+p_cache*p_pin*p_cf)+{q(7)}*p_pout)/1000000"
    tok = {"image": f"={q(8)}*p_imprice+{text}", "voice": f"={q(8)}*(0.5*p_vmin+0.5*p_vmout)",
           "transcribe": f"={q(18)}", "video": f"={q(18)}", "research": f"={q(18)}+{text}", "classify": f"=IF({q(15)}=0,{q(18)},{text})"}.get(aid, "=" + text)
    put(q(10), tok)
    cr = {"qa": "cs_gen", "rag": "cs_gen", "agent": f"cs_gen+cs_action*{q(8)}", "doc": f"cs_gen+cs_aitool*{q(5)}*({q(6)}+{q(7)})/1000",
          "vision": f"cs_gen+cs_aitool*{q(5)}*({q(6)}+{q(7)})/1000",
          "extract": f"cs_page*{q(5)}", "voice": f"cs_voice*{q(8)}", "computer": f"cs_action*{q(5)}", "classify": f"cs_gen+cs_aitool*{q(5)}*({q(6)}+{q(7)})/1000"}.get(aid, "0")
    put(q(11), f"=IF(p_m365*{1 if aid in CS_WAIVE else 0}=1,0,{cr})*p_credit")
    put(q(12), f'=IF({q(9)}=1,IF(p_billing="credits",{q(11)},{q(10)})*(1+p_overhead)*(1-p_discount),0)', fmt=USD4)
    put(q(13), f"=IF(AND({q(2)}=1,{q(9)}=1),{q(3)},0)")
    put(q(14), f"=IF(AND({q(2)}=1,{q(9)}=0),1,0)")
    put(q(15), f"=IF({BD(XP['classify'])}>0,0,1)" if aid == "classify" else 0 if aid in ("voice", "transcribe", "video") else 1)
    xp = BD(XP[aid]) if aid in XP else "0"   # part of the cost that doesn't come from the text model
    put(q(18), {"transcribe": f"={q(8)}*{xp}", "video": f"={q(5)}*{q(8)}*{xp}", "research": f"={q(8)}*{xp}", "classify": f"={q(5)}*{q(6)}*{xp}/1000000"}.get(aid, 0))
    put(q(16), f"={q(12)}*{q(13)}", fmt=USD2)
    why = NA_WHY.get(aid, "Not offered here")
    put(q(17), "=IF(OR(" + ",".join(f'p_platid="{x}"' for x in UNVERIFIED[aid]) + f'),"Price not verified yet","{why}")' if aid in UNVERIFIED else why)
    r += 1
AC1 = r - 1
def acol(j): return f"${cc(j)}${AC0}:${cc(j)}${AC1}"
name("p_inc", f"{cc(1)}{r}"); put(f"{cc(0)}{r}", "Incomplete (an action is on that the platform can't do)"); put(f"{cc(1)}{r}", f"=IF(SUM({acol(14)})>0,1,0)"); r += 1
put(f"{cc(0)}{r}", "Missing actions"); put(f"{cc(1)}{r}", "=" + "&".join(f'IF({cc(14)}{ACR[a["id"]]}=1,"{a["name"]}; ","")' for a in ACTIONS)); name("p_missing", f"{cc(1)}{r}"); r += 2

# Fill Step 1 cost columns and model line
for a in ACTIONS:
    ar, rr = AR[a["id"]], ACR[a["id"]]
    out(f"F{ar}", f'=IF({cc(9)}{rr}=0,{cc(17)}{rr},{cc(12)}{rr})', USD4)
    out(f"G{ar}", f'=IF(OR({cc(9)}{rr}=0,{cc(2)}{rr}=0),"—",{cc(12)}{rr}*{cc(3)}{rr})', USD2)
ws["C42"].value = '=IF(p_billing="credits","Copilot Credits (model doesn\'t change the price)",p_mname&IF(p_tmOK=1,"","  (selected model isn\'t on this platform; using the recommended one)")&" · image: "&p_imname&" · voice: "&p_vmname)'

# ================= scenarios: conservative / base / optimistic =================
put(f"{cc(0)}{r}", "Scenario (scenario() in page code) for each case", f_hdr); r += 1
SC = ["Conservative", "Base", "Optimistic"]
hdr(r, [cc(i) for i in range(4)], ["Item"] + SC); r += 1
SR = {}
def scol(j): return cc(1 + j)
def srow(key, label, fn, fmt=None):
    global r
    SR[key] = r; put(f"{cc(0)}{r}", label, border=box)
    for j in range(3): put(f"{scol(j)}{r}", fn(j), fmt=fmt, border=box)
    r += 1
def S(key, j): return f"{scol(j)}{SR[key]}"
def SA(key, j): return f"${scol(j)}${SR[key]}"
def kf(k):
    return lambda j: 1 if j == 1 else "=MAX(0,1+" + BD(f"{'C' if j == 0 else 'D'}{CASE_R[k]}") + "/100)"
srow("kVol", "Volume factor", kf("vol")); srow("kVal", "Value factor", kf("val")); srow("kAI", "AI cost factor", kf("ai"))
srow("kBuild", "Build factor", kf("build")); srow("kFix", "Running cost factor", kf("fix")); srow("kDur", "Duration factor", kf("dur"))
srow("ai", "AI usage / mo (raw)", lambda j: f"=SUMPRODUCT({acol(12)},{acol(13)})*{S('kVol',j)}*{S('kAI',j)}", USD2)
srow("vol", "Interactions / mo", lambda j: f"=SUM({acol(13)})*{S('kVol',j)}", NUM0)
# time saved per action
def tm(part):
    def f(j):
        v, s = f"{acol(13)}*{S('kVol',j)}", "p_succ"
        if part == "gross": return f"=SUMPRODUCT({acol(13)},{acol(4)})*{S('kVol',j)}*p_succ*{S('kVal',j)}/60"
        if part == "review": return f"=SUM({acol(13)})*{S('kVol',j)}*p_succ*p_review/60"
        if part == "fix": return f"=SUM({acol(13)})*{S('kVol',j)}*(1-p_succ)*p_remediate/60"
    return f
srow("gross", "Gross hours saved", tm("gross"), NUM1); srow("review", "Validating hours", tm("review"), NUM1); srow("fix", "Remediating hours", tm("fix"), NUM1)
srow("hrs", "Net hours saved", lambda j: f"={S('gross',j)}-{S('review',j)}-{S('fix',j)}", NUM1)
# per action signed net (minutes), needed for capture: put a small matrix
r += 0
put(f"{cc(5)}{SR['kVol']-1}", "Net min per action (signed)", f_hdr)
for k, a in enumerate(ACTIONS):
    put(f"{cc(5)}{SR['kVol']+k}", a["name"])
    for j in range(3):
        rr = ACR[a["id"]]
        put(f"{cc(6+j)}{SR['kVol']+k}", f"={cc(13)}{rr}*{S('kVol',j)}*(p_succ*{cc(4)}{rr}*{S('kVal',j)}-p_succ*p_review-(1-p_succ)*p_remediate)", fmt=NUM0)
NETM = [f"${cc(6+j)}${SR['kVol']}:${cc(6+j)}${SR['kVol']+len(ACTIONS)-1}" for j in range(3)]
srow("posHrs", "Hours on actions that save time", lambda j: f'=SUMIF({NETM[j]},">0")/60', NUM1)
srow("negHrs", "Hours on actions that add work", lambda j: f'=SUMIF({NETM[j]},"<0")/60', NUM1)
srow("capHrs", "Hours captured", lambda j: f"={S('posHrs',j)}*p_capture+{S('negHrs',j)}", NUM1)
srow("timeValue", "Time-saved value / mo", lambda j: f"={S('capHrs',j)}*p_rate", USD0)
srow("outN", "Outcomes / mo", lambda j: f"=p_outCount*{S('kVol',j)}", NUM0)
srow("resolved", "Resolved", lambda j: f"={S('outN',j)}*p_outResolved", NUM0)
srow("unresolved", "Not resolved", lambda j: f"={S('outN',j)}-{S('resolved',j)}", NUM0)
srow("saveResolved", "Savings on resolved", lambda j: f"={S('resolved',j)}*(p_outCost-p_outResidual)*{S('kVal',j)}", USD0)
srow("failCost", "Extra cost on unresolved", lambda j: f"={S('unresolved',j)}*p_outCost*p_outFail", USD0)
srow("value", "Value / mo", lambda j: f"=IF(p_outmode=1,{S('saveResolved',j)}-{S('failCost',j)},{S('timeValue',j)})", USD0)
srow("seats", "GitHub seats $ / mo", lambda j: '=IF(p_billing="tokens+seat",p_ghseats*p_seatprice,0)', USD0)
srow("aiBilled", "AI billed / mo", lambda j: f'=IF(p_billing="tokens+seat",{S("seats",j)}+MAX(0,{S("ai",j)}-{S("seats",j)}),{S("ai",j)})', USD2)
srow("hosting", "Hosting and platform", lambda j: f'=IF(p_billing="tokens",p_platformMonthly,0)*{S("kFix",j)}', USD0)
srow("maint", "Technical maintenance", lambda j: f"=p_maint*{S('kFix',j)}", USD0)
srow("ops", "Business operations and oversight", lambda j: f"=p_ops*{S('kFix',j)}", USD0)
srow("licenses", "Required licenses", lambda j: f"=p_licenses*{S('kFix',j)}", USD0)
srow("retestMo", "Model upgrade re-testing (yearly ÷ 12)", lambda j: f"=p_retest/12*{S('kFix',j)}", USD0)
srow("phone", "Phone charges", lambda j: f"={cc(13)}{ACR['voice']}*{S('kVol',j)}*{cc(8)}{ACR['voice']}*p_phone*{S('kFix',j)}", USD2)
srow("extFixed", "External tools and APIs, fixed", lambda j: f"=p_extFixed*{S('kFix',j)}", USD0)
srow("extVar", "External tools and APIs, usage-based", lambda j: f"=IF({S('vol',j)}>0,p_extVar*{S('kVol',j)}*{S('kFix',j)},0)", USD0)
srow("monthly", "Total running cost / mo", lambda j: "=" + "+".join(S(k, j) for k in ["aiBilled","hosting","maint","ops","licenses","retestMo","phone","extFixed","extVar"]), USD0)
srow("fixedMo", "Fixed running cost / mo", lambda j: "=" + "+".join(S(k, j) for k in ["hosting","maint","ops","licenses","retestMo","extFixed"]), USD0)
srow("varMo", "Volume-based running cost / mo (phone, usage-based tools)", lambda j: f"={S('phone',j)}+{S('extVar',j)}", USD0)
srow("build", "Build cost", lambda j: f"=p_build*{S('kBuild',j)}", USD0)
srow("dur", "Project months", lambda j: f"=MAX(0,ROUND(p_duration*{S('kDur',j)},0))", NUM0)
srow("phased", "Build paid evenly (1/0)", lambda j: f"=IF(AND(p_even=1,{S('dur',j)}>0),1,0)")
srow("gV", "Monthly volume growth", lambda j: "=(1+p_growVol)^(1/12)-1", '0.0000%')
srow("gR", "Monthly labor growth", lambda j: "=(1+p_growRate)^(1/12)-1", '0.0000%')
srow("gC", "Monthly cost escalation", lambda j: "=(1+p_growCost)^(1/12)-1", '0.0000%')
srow("cum0", "Cash at start (month 0)", lambda j: f"=IF({S('phased',j)}=1,0,-{S('build',j)})", USD0)
SUMROWS_AT = r
r_sum = r
# placeholders, filled after monthly table exists
for key, label, fmt in [("totB", "Total value over horizon", USD0), ("totC", "Total cost over horizon", USD0), ("roi", "ROI", '0.0%'),
                        ("npv", "NPV (if launched)", USD0), ("failNpv", "NPV if it never launches", USD0), ("npvRisk", "Risk-adjusted NPV", USD0),
                        ("payback", "Payback month", NUM0), ("postAI", "Cost of all outcomes with the agent / mo", USD0), ("perOutcome", "Cost per outcome with the agent", USD4)]:
    SR[key] = r; put(f"{cc(0)}{r}", label, border=box); r += 1
r += 1

# ================= monthly table =================
put(f"{cc(0)}{r}", "Month by month (the loop in scenario()); months past the horizon are ignored", f_hdr); r += 1
MCOLS = ["spend", "live", "k", "t", "cost", "ben", "cum", "npvc", "failcum", "pb"]
mh = ["Month", "Label", "Discount factor"]
for s in SC: mh += [f"{s}: {c}" for c in MCOLS]
mh += ["Chart: your inputs", "Chart: conservative", "Chart: optimistic", "Chart: risk-adjusted"]
hdr(r, [cc(i) for i in range(len(mh))], mh); ws.row_dimensions[r].height = 42; r += 1
M0 = r
def mc(j, c): return cc(3 + j * len(MCOLS) + MCOLS.index(c))
for mo in range(0, 61):
    rr = M0 + mo
    put(f"{cc(0)}{rr}", mo); put(f"{cc(1)}{rr}", "Start" if mo == 0 else f"Mo {mo}"); put(f"{cc(2)}{rr}", f"=(1+p_r)^{cc(0)}{rr}")
    for j in range(3):
        M = f"{cc(0)}{rr}"
        g = lambda c: f"{mc(j,c)}{rr}"
        prev = lambda c: f"{mc(j,c)}{rr-1}"
        if mo == 0:
            put(g("spend"), 0); put(g("live"), 0); put(g("k"), 0); put(g("t"), 0); put(g("cost"), 0); put(g("ben"), 0)
            put(g("cum"), f"={SA('cum0',j)}"); put(g("npvc"), 0); put(g("failcum"), f"={SA('cum0',j)}"); put(g("pb"), 0)
            continue
        put(g("spend"), f"=IF(AND({M}<=p_horizon,{M}<={SA('dur',j)},{SA('phased',j)}=1),{SA('build',j)}/{SA('dur',j)},0)")
        put(g("live"), f"=IF(AND({M}<=p_horizon,{M}>{SA('dur',j)}),1,0)")
        put(g("k"), f"=IF(p_ramp>0,MIN(1,({M}-{SA('dur',j)})/p_ramp),1)")
        put(g("t"), f"=MAX(0,{M}-{SA('dur',j)}-p_ramp)")
        fv, fr, fc = f"(1+{SA('gV',j)})^{g('t')}", f"(1+{SA('gR',j)})^{g('t')}", f"(1+{SA('gC',j)})^{g('t')}"
        use = f"{SA('ai',j)}*{g('k')}*{fv}*{fc}"
        billed = f'IF(p_billing="tokens+seat",{SA("seats",j)}+MAX(0,{use}-{SA("seats",j)}),{use})'
        put(g("cost"), f"=IF({g('live')}=1,{billed}+({SA('fixedMo',j)}+{SA('varMo',j)}*{g('k')}*{fv})*{fc},0)", fmt=USD0)
        put(g("ben"), f"=IF({g('live')}=1,{SA('value',j)}*{g('k')}*{fv}*{fr},0)", fmt=USD0)
        put(g("cum"), f"={prev('cum')}-{g('spend')}+{g('ben')}-{g('cost')}", fmt=USD0)
        put(g("npvc"), f"=({g('ben')}-{g('cost')}-{g('spend')})/{cc(2)}{rr}", fmt=USD0)
        put(g("failcum"), f"={prev('failcum')}-{g('spend')}", fmt=USD0)
        put(g("pb"), f"=IF(AND({g('live')}=1,{g('cum')}>=0),1,0)")
    base = 3 + 3 * len(MCOLS)
    na = f"OR({cc(0)}{rr}>p_horizon,p_inc=1)"
    put(f"{cc(base)}{rr}", f"=IF({na},NA(),{mc(1,'cum')}{rr})", fmt=USD0)
    put(f"{cc(base+1)}{rr}", f"=IF({na},NA(),{mc(0,'cum')}{rr})", fmt=USD0)
    put(f"{cc(base+2)}{rr}", f"=IF({na},NA(),{mc(2,'cum')}{rr})", fmt=USD0)
    put(f"{cc(base+3)}{rr}", f"=IF(OR({na},p_prodChance>=1),NA(),p_prodChance*{mc(1,'cum')}{rr}+(1-p_prodChance)*{mc(1,'failcum')}{rr})", fmt=USD0)
M1 = M0 + 60
CH_BASE = 3 + 3 * len(MCOLS)
def mrng(j, c): return f"{mc(j,c)}{M0+1}:{mc(j,c)}{M1}"
for j in range(3):
    put(f"{scol(j)}{SR['totB']}", f"=SUM({mrng(j,'ben')})", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['totC']}", f"=IF({S('phased',j)}=1,0,{S('build',j)})+SUM({mrng(j,'spend')})+SUM({mrng(j,'cost')})", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['roi']}", f"=IF({S('totC',j)}<>0,({S('totB',j)}-{S('totC',j)})/{S('totC',j)},0)", fmt='0.0%', border=box)
    put(f"{scol(j)}{SR['npv']}", f"={S('cum0',j)}+SUM({mrng(j,'npvc')})", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['failNpv']}", f"={S('cum0',j)}-SUMPRODUCT({mrng(j,'spend')}/{cc(2)}{M0+1}:{cc(2)}{M1})", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['npvRisk']}", f"=p_prodChance*{S('npv',j)}+(1-p_prodChance)*{S('failNpv',j)}", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['payback']}", f'=IFERROR(INDEX({cc(0)}{M0+1}:{cc(0)}{M1},MATCH(1,{mrng(j,"pb")},0)),"Not in horizon")', border=box)
    put(f"{scol(j)}{SR['postAI']}", f"={S('monthly',j)}+{S('resolved',j)}*(p_outCost-(p_outCost-p_outResidual)*{S('kVal',j)})+{S('unresolved',j)}*p_outCost*(1+p_outFail)", fmt=USD0, border=box)
    put(f"{scol(j)}{SR['perOutcome']}", f'=IF({S("outN",j)}>0,{S("postAI",j)}/{S("outN",j)},"none")', fmt=USD4, border=box)
r = M1 + 2
put(f"{cc(0)}{r}", "No financial results (incomplete, or no actions on)"); put(f"{cc(1)}{r}", f"=IF(OR(p_inc=1,${scol(1)}${SR['vol']}=0),1,0)"); name("p_na", f"{cc(1)}{r}"); r += 2
B = lambda k: f"${scol(1)}${SR[k]}"   # base-case cell

# ================= model comparison =================
put(f"{cc(0)}{r}", "Same agent, different model: AI usage / mo for each text model on this platform (base case)", f_hdr); r += 1
hdr(r, [cc(i) for i in range(5)], ["Model", "On platform", "AI usage / mo", "Sort key", "Rank"]); r += 1
MM0 = r
for i in range(NTM):
    tr = TM0 + i
    pin, pout, cf = f"{cc(1)}{tr}", f"{cc(2)}{tr}", f"{cc(3)}{tr}"
    put(f"{cc(0)}{r}", f"={cc(0)}{tr}")
    put(f"{cc(1)}{r}", f"=INDEX({cc(4)}{tr}:{cc(3+len(PIDS))}{tr},1,p_platidx)")
    tokA = (f"(SUMPRODUCT({acol(13)},{acol(15)},{acol(9)},{acol(5)},{acol(6)})*((1-p_cache)*{pin}+p_cache*{pin}*{cf})"
            f"+SUMPRODUCT({acol(13)},{acol(15)},{acol(9)},{acol(5)},{acol(7)})*{pout})/1000000"
            f"+{cc(13)}{ACR['image']}*{cc(8)}{ACR['image']}*p_imprice+{cc(13)}{ACR['voice']}*{cc(8)}{ACR['voice']}*(0.5*p_vmin+0.5*p_vmout)+SUMPRODUCT({acol(13)},{acol(18)})")
    put(f"{cc(2)}{r}", f'=IF(p_billing="credits",{B("ai")},({tokA})*(1+p_overhead)*(1-p_discount))', fmt=USD2)
    put(f"{cc(3)}{r}", f"=IF({cc(1)}{r}=1,{cc(2)}{r}+ROW()*1E-9,1E+99)")
    put(f"{cc(4)}{r}", f"=IF({cc(1)}{r}=1,RANK({cc(3)}{r},{cc(3)}${MM0}:{cc(3)}${MM0+NTM-1},1),\"\")")
    r += 1
MM1 = r - 1
r += 1

# ================= sorted AI cost by action (chart source) =================
put(f"{cc(0)}{r}", "AI cost by action, sorted (chart source; actions that are on and supported)", f_hdr); r += 1
hdr(r, [cc(i) for i in range(4)], ["Sort key", "Rank", "Action", "Monthly AI"]); r += 1
SA0 = r
for i, a in enumerate(ACTIONS):
    rr = ACR[a["id"]]
    put(f"{cc(0)}{r}", f"={cc(16)}{rr}+{len(ACTIONS)-i}*1E-9")
    r += 1
SKR = f"${cc(0)}${SA0}:${cc(0)}${SA0+len(ACTIONS)-1}"
for i in range(len(ACTIONS)):
    rr = SA0 + i
    put(f"{cc(1)}{rr}", f"=MATCH(LARGE({SKR},{i+1}),{SKR},0)")
    put(f"{cc(2)}{rr}", f'=IF(INDEX({acol(16)},{cc(1)}{rr})>0,INDEX({acol(0)},{cc(1)}{rr}),"")')
    put(f"{cc(3)}{rr}", f'=IF(INDEX({acol(16)},{cc(1)}{rr})>0,INDEX({acol(16)},{cc(1)}{rr}),NA())', fmt=USD2)
r += 1
put(f"{cc(0)}{r}", "Cost vs value chart source", f_hdr); r += 1
CV0 = r
hdr(r, [cc(i) for i in range(6)], ["", "=IF(p_billing=\"tokens+seat\",\"AI (seats + usage)\",\"AI usage\")", "Hosting", "Maintenance and operations", "Licenses, tools, phone, re-testing", "=IF(" + B("value") + "<0,\"Value (loss)\",\"Value\")"])
put(f"{cc(0)}{r+1}", "Running cost"); put(f"{cc(0)}{r+2}", "=IF(" + B("value") + "<0,\"Value (loss)\",\"Value\")")
put(f"{cc(1)}{r+1}", f"={B('aiBilled')}"); put(f"{cc(2)}{r+1}", f"={B('hosting')}"); put(f"{cc(3)}{r+1}", f"={B('maint')}+{B('ops')}")
put(f"{cc(4)}{r+1}", f"={B('licenses')}+{B('retestMo')}+{B('phone')}+{B('extFixed')}+{B('extVar')}"); put(f"{cc(5)}{r+1}", 0)
for j in range(1, 5): put(f"{cc(j)}{r+2}", 0)
put(f"{cc(5)}{r+2}", f"=IF(p_inc=1,0,{B('value')})")
r += 4

# Step 4 worked-out numbers
for (l, rr), k in zip(NET_ROWS, ["gross", "review", "fix", "hrs", "posHrs", "negHrs", "capHrs", "timeValue"]):
    out(f"C{rr}", f"={B(k)}", USD0 if k == "timeValue" else NUM0, l.startswith(("Net","Hours","Value")))
put("D63", f'=ROUND({B("hrs")}/160,1)&" full-time staff (÷160)"', f_note)
put("D64", '="× "&ROUND(p_capture*100,0)&"% capture"', f_note)

# ================= RIGHT: RESULTS =================
step(5, "", "", None, "I", "M")
put("I5", '="Result: "&C30&IF(p_billing="credits",""," · "&p_mname)', f_step, fill=fill_step)
put("I6", "Your numbers stay in this file. Values are exact; the 'As shown on site' column applies the page's rounding.", f_note)
hdr(7, list("IJKLM"), ["", "Value", "As shown on site", "", "Note"])
risk = "p_prodChance<1"
TILES = [
  ("AI run cost", f"={B('aiBilled')}", fmtD(B('aiBilled')), '"per month at full volume"', USD2),
  (f'=IF(p_outmode=1,"Cost per "&p_outlabel,"Per interaction")',
   f'=IF(p_outmode=1,IF(AND(p_inc=0,ISNUMBER({B("perOutcome")})),{B("perOutcome")},"—"),IF({B("vol")}>0,{B("ai")}/{B("vol")},"—"))',
   f'IF(ISNUMBER(J9),{fmtU("J9")},"—")',
   f'IF(p_outmode=1,IF(p_inc=1,"Not calculable: incomplete","all "&p_outplural&", with the agent, vs "&{fmtU("p_outCost")}&" today; running cost, excl. build"),"AI cost, blended across actions")', USD4),
  ("Value", f'=IF(p_na=1,"—",{B("value")})', f'IF(ISNUMBER(J10),{fmtD("J10")},"—")', '"per month at full volume"', USD0),
  (f'=IF({risk},"ROI if launched","ROI")', f'=IF(p_na=1,"—",{B("roi")})', f'IF(ISNUMBER(J11),{fmtP("J11")},"—")', '"over "&p_horizon&" months"', '0.0%'),
  (f'=IF({risk},"Risk-adjusted NPV","NPV")', f'=IF(p_na=1,"—",IF({risk},{B("npvRisk")},{B("npv")}))', f'IF(ISNUMBER(J12),{fmtD("J12")},"—")',
   f'IF({risk},ROUND(p_prodChance*100,0)&"% chance; "&{fmtD(B("npv"))}&" if it launches","at "&TEXT(p_disc*100,"0.0")&"% a year")', USD0),
  (f'=IF({risk},"Payback if launched","Payback")', f'=IF(p_na=1,"—",{B("payback")})', f'IF(p_na=1,"—",{fmtPay("J13")})', '"from project start (months)"', NUM0),
  (f'=IF(p_outmode=1,"Resolved","Net hours saved")', f'=IF(p_outmode=1,{B("resolved")},{B("hrs")})', f'IF(ROUND(J14,0)<0,"−","")&TEXT(ABS(ROUND(J14,0)),"#,##0")',
   f'IF(p_outmode=1,p_outplural&" per month by the agent",IF(J14>=0,"per month after validating and fixing, about "&TEXT(J14/160,"0.0")&" full-time staff","per month: validating and fixing take more time than the agent saves"))', NUM0),
  ("Work items", f"={B('vol')}", 'TEXT(ROUND(J15,0),"#,##0")', '"per month at full volume"', NUM0),
  (f'=IF(p_outmode=1,"Resolution rate","Value captured")', f'=IF(p_outmode=1,p_outResolved,{B("capHrs")})',
   f'IF(p_outmode=1,ROUND(J16*100,0)&"%",IF(ROUND(J16,0)<0,"−","")&TEXT(ABS(ROUND(J16,0)),"#,##0")&" hrs")',
   f'IF(p_outmode=1,"of "&TEXT(p_outCount,"#,##0")&" "&p_outplural&" a month",ROUND(p_capture*100,0)&IF({B("negHrs")}<0,"% of time saved, minus added work in full","% of saved time turned into real output"))', NUM1),
]
for i, (lab, val, disp, subt, fm) in enumerate(TILES):
    rr = 8 + i
    if i in (2, 3, 4, 5): subt = f'IF(p_na=1,IF(p_inc=1,"Not calculable: incomplete","No actions turned on"),{subt})'
    put(f"I{rr}", lab, f_bold, border=box)
    out(f"J{rr}", val, fm)
    put(f"K{rr}", "=" + disp, f_big, al=Alignment(horizontal="right"), border=box, fill=fill_res)
    ws.merge_cells(f"L{rr}:M{rr}"); put(f"L{rr}", "=" + subt, f_note)
ws["J16"].number_format = '#,##0.0;-#,##0.0;0'
# cases
hdr(18, list("IJKLM"), ["Case", f'=IF({risk},"Risk-adj. NPV","NPV")', f'=IF({risk},"ROI if launched","ROI")', f'=IF({risk},"Payback if launched","Payback")', "As shown on site"])
for j, nm in enumerate(["Conservative", "Base (your inputs)", "Optimistic"]):
    rr = 19 + j
    put(f"I{rr}", nm, f_bold if j == 1 else f_base, border=box)
    npvc = f"IF({risk},{SA('npvRisk',j)},{SA('npv',j)})"
    out(f"J{rr}", f'=IF(p_na=1,"Not calculable",{npvc})', USD0)
    out(f"K{rr}", f'=IF(p_na=1,"",{SA("roi",j)})', '0.0%')
    out(f"L{rr}", f'=IF(p_na=1,"",{SA("payback",j)})', NUM0)
    put(f"M{rr}", f'=IF(p_na=1,"Not calculable",{fmtD("J"+str(rr))}&"  ·  "&{fmtP("K"+str(rr))}&"  ·  "&{fmtPay("L"+str(rr))})', f_base, border=box)
# verdict
put("I23", "Verdict", f_bold)
ws.merge_cells("J23:M23")
put("J23", f'=IF(AND({B("vol")}=0,p_inc=0),"No actions",IF(p_inc=1,"Incomplete: can\'t do "&p_missing,IF({B("value")}=0,"Not viable (the agent produces no value with these inputs)",IF({B("value")}<0,"Not viable (value is negative before running costs)",'
           f'IF(AND(p_prodChance<1,{B("npv")}>=0,{B("npvRisk")}<0),"Too risky (pays back if launched, but the risk-adjusted NPV is negative)",IF({B("npv")}<0,"Not viable (doesn\'t recover the build cost within the horizon)",IF(AND(ISNUMBER({B("payback")}),{B("payback")}>p_horizon*0.6),"Slow payback","Strong case")))))))'
           f'&IF(AND(p_inc=0,{B("vol")}>0,NOT(ISNUMBER({SA("payback",0)}))),". In the conservative case it doesn\'t pay back within "&p_horizon&" months.","")', f_bold, fill=fill_res)

# breakdown
step(25, "", "", None, "I", "M"); put("I25", "Detailed results", f_step, fill=fill_step)
sub("I26", "Monthly cost at full volume")
BRK = [(f'=IF(p_billing="tokens+seat","AI (seats + usage beyond what seats include)",IF(p_billing="credits","AI (Copilot Credits)","AI usage"))', "aiBilled"),
       ("Hosting and platform", "hosting"), ("Technical maintenance", "maint"), ("Business operations and oversight", "ops"), ("Required licenses", "licenses"),
       ("Model upgrade re-testing (yearly ÷ 12)", "retestMo"), ("Phone charges", "phone"), ("External tools and APIs, fixed", "extFixed"),
       ("External tools and APIs, usage-based", "extVar")]
for i, (l, k) in enumerate(BRK):
    rr = 27 + i; put(f"I{rr}", l, border=box); out(f"J{rr}", f"={B(k)}", USD2); put(f"K{rr}", "=" + fmtD(f"J{rr}"), al=Alignment(horizontal="right"), border=box)
put("L28", '=IF(p_billing="tokens","","not added on this platform")', f_note)
for i, (l, f) in enumerate([("Total running cost / month", f"={B('monthly')}"), ("Value / month", f'=IF(p_na=1,"Not calculable",{B("value")})'),
                            ("Net / month", f'=IF(p_na=1,"Not calculable",{B("value")}-{B("monthly")})')]):
    rr = 36 + i; put(f"I{rr}", l, f_bold, border=box); out(f"J{rr}", f, USD2, True); put(f"K{rr}", f'=IF(ISNUMBER(J{rr}),{fmtD(f"J{rr}")},J{rr})', f_bold, al=Alignment(horizontal="right"), border=box)
put("I39", f'=IF(p_billing="tokens+seat","GitHub Copilot: "&p_ghseats&" seats at "&{fmtD(B("seats"))}&" include "&{fmtD(B("seats"))}&" of usage; raw model usage is "&{fmtD(B("ai"))}&".","")', f_note)

# charts
sub("I41", "Cumulative cash flow")
sub("I63", "Monthly cost vs value")
sub("I81", "AI cost by action")
# model comparison table
sub("I99", "Same agent, different model")
put("I100", '=IF(p_billing="credits","Copilot Studio bills by credits, so every model costs the same here.","Monthly AI usage at full volume for each model on this platform, cheapest first")', f_note)
hdr(101, list("IJK"), ["Model", "AI usage / mo", "As shown on site"])
for i in range(NTM):
    rr = 102 + i
    idx = f"MATCH({i+1},${cc(4)}${MM0}:${cc(4)}${MM1},0)"
    put(f"I{rr}", f'=IFERROR(INDEX(${cc(0)}${MM0}:${cc(0)}${MM1},{idx})&IF(INDEX(${cc(0)}${MM0}:${cc(0)}${MM1},{idx})=p_mname,"  ◀ selected",""),"")', border=box)
    out(f"J{rr}", f'=IFERROR(INDEX(${cc(2)}${MM0}:${cc(2)}${MM1},{idx}),"")', USD2)
    put(f"K{rr}", f'=IF(ISNUMBER(J{rr}),{fmtD(f"J{rr}")},"")', al=Alignment(horizontal="right"), border=box)
put(f"I{102+NTM+1}", "Not included: 'Same agent, different platform' (needs the page's per-platform model recommendation) and the 'How models compare' benchmark chart.", f_note)

# ---- Charts
lc = LineChart(); lc.title = "Cumulative cash flow"; lc.display_blanks = "gap"; lc.height = 10.5; lc.width = 24
lc.y_axis.title = "Cumulative net ($)"; lc.y_axis.number_format = '$#,##0'; lc.x_axis.title = None
cats = Reference(ws, min_col=ord(CX) - 64 + 1, min_row=M0, max_row=M1)
for k, (hdr_txt, color, dash, w) in enumerate([("Your inputs", "257DE0", None, 28000), ("Conservative", "9DB9DE", "dash", 15000), ("Optimistic", "9DB9DE", "sysDot", 15000), ("Risk-adjusted", "F47230", "dash", 22000)]):
    colx = ord(CX) - 64 + CH_BASE + k
    hc = f"{CL(colx)}{M0-1}"
    ws[hc].value = hdr_txt
    data = Reference(ws, min_col=colx, min_row=M0 - 1, max_row=M1)
    lc.add_data(data, titles_from_data=True)
    s = lc.series[-1]; s.smooth = False; s.marker.symbol = "none"
    s.graphicalProperties.line.solidFill = color; s.graphicalProperties.line.width = w
    if dash: s.graphicalProperties.line.dashStyle = dash
lc.set_categories(cats)
lc.x_axis.tickLblSkip = 6; lc.x_axis.tickMarkSkip = 6
lc.legend.position = "b"
for ch in [lc]:
    ch.title.overlay = False; ch.roundedCorners = False; ch.legend.overlay = False; ch.x_axis.delete = False; ch.y_axis.delete = False
from openpyxl.chart.axis import ChartLines
lc.x_axis.majorGridlines = None
ws.add_chart(lc, "I42")

bc = BarChart(); bc.title = "Monthly cost vs value (full volume)"; bc.type = "bar"; bc.grouping = "stacked"; bc.overlap = 100; bc.height = 6.5; bc.width = 24
data = Reference(ws, min_col=ord(CX) - 64 + 1, max_col=ord(CX) - 64 + 5, min_row=CV0, max_row=CV0 + 2)
bc.add_data(data, titles_from_data=True)
bc.set_categories(Reference(ws, min_col=ord(CX) - 64, min_row=CV0 + 1, max_row=CV0 + 2))
for s, col in zip(bc.series, ["257DE0", "F47230", "00B894", "F2A600", "008A17"]):
    s.graphicalProperties.solidFill = col; s.graphicalProperties.line.noFill = True
bc.x_axis.scaling.orientation = "maxMin"; bc.y_axis.number_format = '$#,##0'; bc.legend.position = "b"; bc.gapWidth = 40
bc.title.overlay = False; bc.roundedCorners = False; bc.legend.overlay = False; bc.x_axis.delete = False; bc.y_axis.delete = False
ws.add_chart(bc, "I64")

ab = BarChart(); ab.title = "AI cost by action (full volume)"; ab.type = "bar"; ab.height = 7.5; ab.width = 24; ab.legend = None
ab.add_data(Reference(ws, min_col=ord(CX) - 64 + 3, min_row=SA0, max_row=SA0 + len(ACTIONS) - 1), titles_from_data=False)
ab.set_categories(Reference(ws, min_col=ord(CX) - 64 + 2, min_row=SA0, max_row=SA0 + len(ACTIONS) - 1))
ab.series[0].graphicalProperties.solidFill = "257DE0"; ab.series[0].graphicalProperties.line.noFill = True
from openpyxl.chart.label import DataLabelList
ab.dataLabels = DataLabelList(); ab.dataLabels.showVal = True; ab.dataLabels.showSerName = False; ab.dataLabels.showCatName = False; ab.dataLabels.showLegendKey = False; ab.dataLabels.showPercent = False; ab.dataLabels.numFmt = '$#,##0.00'
ab.x_axis.scaling.orientation = "maxMin"; ab.y_axis.number_format = '$#,##0'; ab.gapWidth = 50
ab.title.overlay = False; ab.roundedCorners = False; ab.x_axis.delete = False; ab.y_axis.delete = False
ws.add_chart(ab, "I82")

ws.freeze_panes = "A5"
ws.sheet_properties.pageSetUpPr = None
wb.calculation.fullCalcOnLoad = True  # Excel recalculates on open, so a CI rebuild without LibreOffice still shows values
wb.save(OUT)
print("saved", OUT, "names", len(wb.defined_names))
