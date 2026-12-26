# Builds site/ai-project-cost-calculator.xlsx, the Excel version of site/tools/ai-project-cost-calculator/index.html.
# Keep its constants and formulas in step with that page. Run: python3 scripts/build-project-workbook.py site/ai-project-cost-calculator.xlsx
# then open and save it in Excel (or recalculate with LibreOffice) so cached values are stored.
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo, TableColumn, TableFormula
from openpyxl.worksheet.hyperlink import Hyperlink
from openpyxl.comments import Comment

OUT = sys.argv[1]
F = "Arial"
BLUE = Font(name=F, color="0000FF"); BLACK = Font(name=F); GREEN = Font(name=F, color="008000")
B = lambda color="000000", size=10: Font(name=F, bold=True, color=color, size=size)
YEL = PatternFill("solid", fgColor="FFFF00"); HDR = PatternFill("solid", fgColor="1F3864"); SUB = PatternFill("solid", fgColor="D9E1F2")
KEY = PatternFill("solid", fgColor="E2EFDA"); GRAYF = PatternFill("solid", fgColor="F2F2F2")
thin = Side(style="thin", color="BFBFBF"); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
USD = '$#,##0;($#,##0);"$0"'; HRS = '#,##0'; MULT = '0.00'

wb = Workbook()
pc = wb.active; pc.title = "Project Cost"
pr = wb.create_sheet("Project Roles")
for ws in (pc, pr): ws.sheet_view.showGridLines = False

def put(ws, ref, v, fmt=None, font=None, fill=None, wrap=False, h=None):
    c = ws[ref]; c.value = v
    c.font = font or (BLACK if not (isinstance(v, str) and v.startswith("=") and "!" in v and v.count("!") == 1 and len(v) < 30) else GREEN)
    if fmt: c.number_format = fmt
    if fill: c.fill = fill
    if wrap or h: c.alignment = Alignment(wrap_text=wrap, horizontal=h, vertical="top" if wrap else None)
    return c
def inp(ws, ref, v, fmt=None, lst=None):
    c = put(ws, ref, v, fmt, BLUE, YEL); c.border = BOX
    if lst:
        dv = DataValidation(type="list", formula1=lst, allow_blank=True); ws.add_data_validation(dv); dv.add(ref)
    return c
def bar(ws, row, c1, c2, text, size=11):
    for col in range(ord(c1), ord(c2) + 1): ws[f"{chr(col)}{row}"].fill = HDR
    put(ws, f"{c1}{row}", text, font=B("FFFFFF", size))
def head(ws, row, cols, labels):
    for c, l in zip(cols, labels):
        x = put(ws, f"{c}{row}", l, font=B()); x.fill = SUB; x.border = BOX; x.alignment = Alignment(wrap_text=True, vertical="center")

# ------------------------------------------------------------------ reference values (bottom of Project Cost)
TYPES = [("Basic Q&A", 80, "Yes"), ("Answer from company documents", 160, "Yes"), ("Multi-step task with tools", 200, "Yes"), ("Generate a file", 120, "No"),
         ("Read and extract from documents", 180, "No"), ("Generate an image", 100, "No"), ("Real-time voice conversation", 260, "No"), ("Coding agent task", 200, "No")]
CX = [("Simple", .6), ("Standard", 1), ("Complex", 1.6)]
FACT = {"approach": ("Build approach", [("Low-code (e.g. Copilot Studio)", .7), ("Pro-code (SDK, Foundry, API)", 1), ("Mix of both", .85)], 1),
        "data": ("Data readiness", [("Clean and in one place", 1), ("Some cleanup needed", 1.15), ("Scattered or out of date", 1.35)], 1),
        "risk": ("Audience and risk", [("Internal staff", 1), ("Customer-facing", 1.2), ("Regulated or government", 1.4)], 1),
        "exp": ("Team's AI experience", [("First AI agent", 1.25), ("Built one or two", 1), ("Experienced", .85)], 1)}
PHASES = [("Discovery and design", .10), ("Development and integration", .20), ("Data and knowledge prep", .15), ("Security and compliance", .10),
          ("Testing and evaluation", .30), ("Training and change", .10), ("Project management", .05)]
ROLES = [("AI engineer", 150, ["Development and integration", "Testing and evaluation"]), ("Prompt engineer", 120, ["Development and integration", "Testing and evaluation"]),
         ("Data engineer", 130, ["Data and knowledge prep"]), ("Solution architect", 165, ["Discovery and design", "Security and compliance"]),
         ("Project manager", 120, ["Project management", "Training and change"]), ("Product owner / BA", 110, ["Discovery and design", "Training and change"]),
         ("QA / evaluation engineer", 95, ["Testing and evaluation"]), ("Security and compliance", 140, ["Security and compliance"]),
         ("UX / conversation designer", 110, ["Discovery and design"]), ("Change and training lead", 90, ["Training and change"])]
LOCS = [("United States", 1), ("Canada", .8), ("United Kingdom", .85), ("Western Europe", .8), ("Australia / NZ", .85), ("Eastern Europe", .45),
        ("Latin America", .4), ("India", .25), ("Southeast Asia", .3)]

for col, w in {"A": 2, "B": 34, "C": 8, "D": 14, "E": 14, "F": 3, "G": 32, "H": 16, "I": 44}.items(): pc.column_dimensions[col].width = w
put(pc, "B1", "AI Project Cost Calculator", font=B(size=16))
put(pc, "B2", "Yellow cells are inputs. Team members are entered on Project Roles.", font=Font(name=F, italic=True, color="808080"))

# reference block placed low on the sheet
R = 60
bar(pc, R, "B", "I", "Reference values (constants used by the web page)")
head(pc, R + 1, ["B", "D"], ["Build type", "Standard base hours"])
REF_T = R + 2
for i, (n, h, _) in enumerate(TYPES):
    put(pc, f"B{REF_T+i}", n); inp(pc, f"D{REF_T+i}", h, HRS)
r = REF_T + len(TYPES) + 1
head(pc, r, ["B", "D"], ["Complexity", "Multiplier"]); CX0 = r + 1
for i, (n, m) in enumerate(CX): put(pc, f"B{CX0+i}", n); inp(pc, f"D{CX0+i}", m, MULT)
CXN, CXM = f"$B${CX0}:$B${CX0+2}", f"$D${CX0}:$D${CX0+2}"
r = CX0 + 4
FREF = {}
for k, (label, opts, _) in FACT.items():
    head(pc, r, ["B", "D"], [label, "Multiplier"]); r0 = r + 1
    for i, (n, m) in enumerate(opts): put(pc, f"B{r0+i}", n); inp(pc, f"D{r0+i}", m, MULT)
    FREF[k] = (f"$B${r0}:$B${r0+2}", f"$D${r0}:$D${r0+2}"); r = r0 + 4
head(pc, r, ["B", "D"], ["Phase", "Share of hours"]); PH0 = r + 1
for i, (n, s) in enumerate(PHASES): put(pc, f"B{PH0+i}", n); inp(pc, f"D{PH0+i}", s, "0%")
r = PH0 + len(PHASES) + 1
head(pc, r, ["B", "D"], ["Other constants", "Value"]); K0 = r + 1
CONST = [("Hours per connected system", 40, HRS), ("Share counted for each type after the largest", .6, "0%"), ("Base hours rounded to nearest", 20, HRS),
         ("Hours per week", 40, HRS), ("Range low", .7, MULT), ("Range high", 1.4, MULT), ("Weeks per month", 4.33, MULT), ("Weeks before the 6-month warning", 26, HRS),
         ("Maximum base hours per build type", 5000, HRS), ("Maximum systems", 20, HRS), ("Maximum contingency %", 100, HRS)]
K = {}
for i, (n, v, f) in enumerate(CONST):
    put(pc, f"B{K0+i}", n); inp(pc, f"D{K0+i}", v, f); K[n] = f"$D${K0+i}"
SYS_H, OTHER, R20, WK_H, LO, HI, WPM, LONG, MAXH, MAXSYS, MAXCONT = (K[c[0]] for c in CONST)

# ------------------------------------------------------------------ Project Roles sheet
for col, w in {"A": 2, "B": 30, "C": 18, "D": 18, "E": 10, "F": 10, "G": 16, "H": 4, "I": 30, "J": 11}.items(): pr.column_dimensions[col].width = w
put(pr, "B1", "Project Roles", font=B(size=16))
c = put(pr, "B2", "Back to Project Cost", font=Font(name=F, color="0563C1", underline="single")); c.hyperlink = Hyperlink(ref="B2", location="'Project Cost'!B22", display="Back to Project Cost")
put(pr, "D2", "Add a row for each person: type in the row under the table, or right-click > Insert > Table Rows.", font=Font(name=F, italic=True, color="808080"))
# role and location rates (right side)
bar(pr, 3, "I", "Q", "Role rates (US baseline $/hr) and phases each role covers (1 = covers)")
head(pr, 4, ["I", "J"] + [chr(ord("K") + i) for i in range(7)], ["Role", "US $/hr"] + [p[0] for p in PHASES]); pr.row_dimensions[4].height = 45
RR0 = 5
for i, (n, rate, cov) in enumerate(ROLES):
    rr = RR0 + i; put(pr, f"I{rr}", n); inp(pr, f"J{rr}", rate, USD)
    for j, p in enumerate(PHASES): inp(pr, f"{chr(ord('K')+j)}{rr}", 1 if p[0] in cov else 0, "0")
RR1 = RR0 + len(ROLES) - 1
for j in range(7): pr.column_dimensions[chr(ord("K") + j)].width = 11
LR = RR1 + 3
bar(pr, LR - 1, "I", "J", "Location rate multipliers")
head(pr, LR, ["I", "J"], ["Location", "Multiplier"])
for i, (n, m) in enumerate(LOCS): put(pr, f"I{LR+1+i}", n); inp(pr, f"J{LR+1+i}", m, MULT)
LR0, LR1 = LR + 1, LR + len(LOCS)
ROLE_N, ROLE_R = f"'Project Roles'!$I${RR0}:$I${RR1}", f"'Project Roles'!$J${RR0}:$J${RR1}"
LOC_N, LOC_M = f"$I${LR0}:$I${LR1}", f"$J${LR0}:$J${LR1}"
# team table
TEAM = [("Solution architect", "", "United States", 25), ("AI engineer", "", "United States", 100), ("Data engineer", "", "Eastern Europe", 50),
        ("QA / evaluation engineer", "", "India", 100), ("Project manager", "", "United States", 50)]
cols = ["Role", "Name", "Location", "$/hr", "% time", "Weekly (40 h)"]
head(pr, 4, list("BCDEFG"), cols)
T0 = 5
rate_f = lambda r: f'=IF(B{r}="","",ROUND(INDEX($J${RR0}:$J${RR1},MATCH(B{r},$I${RR0}:$I${RR1},0))*IF(D{r}="",1,INDEX({LOC_M},MATCH(D{r},{LOC_N},0)))/5,0)*5)'
week_f = lambda r: f'=IF(B{r}="","",MAX(0,E{r})*40*MIN(100,MAX(0,F{r}))/100)'
for i, (role, nm, loc, pct) in enumerate(TEAM):
    r = T0 + i
    inp(pr, f"B{r}", role); inp(pr, f"C{r}", nm or None); inp(pr, f"D{r}", loc)
    c = inp(pr, f"E{r}", rate_f(r), USD); c.font = BLACK  # formula, but you can type over it
    inp(pr, f"F{r}", pct, "0")
    put(pr, f"G{r}", week_f(r), USD)
T1 = T0 + len(TEAM) - 1
tab = Table(displayName="TeamRoles", ref=f"B4:G{T1}")
tab.tableStyleInfo = TableStyleInfo(name="TableStyleLight9", showRowStripes=True)
tab._initialise_columns()
calc = {"$/hr": 'IF([@Role]="","",ROUND(INDEX($J$5:$J$14,MATCH([@Role],$I$5:$I$14,0))*IF([@Location]="",1,INDEX(' + LOC_M + ',MATCH([@Location],' + LOC_N + ',0)))/5,0)*5)',
        "Weekly (40 h)": 'IF([@Role]="","",MAX(0,[@[$/hr]])*40*MIN(100,MAX(0,[@[% time]]))/100)'}
for tc, name in zip(tab.tableColumns, cols):
    tc.name = name
    if name in calc: tc.calculatedColumnFormula = TableFormula(attr_text=calc[name])
pr.add_table(tab)
for col, lst in (("B", f"=$I${RR0}:$I${RR1}"), ("D", f"=$I${LR0}:$I${LR1}")):
    dv = DataValidation(type="list", formula1=lst, allow_blank=True); pr.add_data_validation(dv); dv.add(f"{col}5:{col}1000")
dv = DataValidation(type="decimal", operator="between", formula1="0", formula2="100", allow_blank=True); pr.add_data_validation(dv); dv.add("F5:F1000")
pr["E4"].comment = Comment("Suggested rate = role's US $/hr x location multiplier, rounded to the nearest $5. Type over it with your real rate.", "Calculator")
pr.freeze_panes = "B5"
TR = "'Project Roles'!"
RB, RF, RG = f"{TR}$B$5:$B$1000", f"{TR}$F$5:$F$1000", f"{TR}$G$5:$G$1000"

# ------------------------------------------------------------------ Project Cost: step 1
bar(pc, 3, "B", "E", "1   What will you build?")
head(pc, 4, list("BCDE"), ["Build type", "On", "Complexity", "Base hours"])
S1 = 5
for i, (n, h, on) in enumerate(TYPES):
    r = S1 + i
    put(pc, f"B{r}", n)
    inp(pc, f"C{r}", on, lst='"Yes,No"')
    inp(pc, f"D{r}", "Standard", lst=f"={CXN}")
    c = inp(pc, f"E{r}", f"=MIN({MAXH},MAX(0,ROUND(D{REF_T+i}*INDEX({CXM},MATCH(D{r},{CXN},0))/{R20},0)*{R20}))", HRS); c.font = BLACK
S1E = S1 + len(TYPES) - 1
pc["E4"].comment = Comment("Formula = standard hours x complexity, rounded to 20. Type over it to adjust; the calculation snaps typed values to the nearest 20. Clear back to the formula if you change complexity (the page resets it).", "Calculator")
# step 2
bar(pc, 14, "B", "E", "2   What shapes the effort?")
S2 = {}
rows2 = [("systems", "Systems it connects to", 2, HRS, None), ("approach", "Build approach", "Pro-code (SDK, Foundry, API)", None, FREF["approach"][0]),
         ("data", "Data readiness", "Some cleanup needed", None, FREF["data"][0]), ("risk", "Audience and risk", "Customer-facing", None, FREF["risk"][0]),
         ("exp", "Team's AI experience", "Built one or two", None, FREF["exp"][0]), ("cont", "Contingency %", 15, "0", None)]
for i, (k, l, v, f, lst) in enumerate(rows2):
    r = 15 + i; put(pc, f"B{r}", l); pc.merge_cells(f"C{r}:E{r}")
    inp(pc, f"C{r}", v, f, lst=(f"={lst}" if lst else None)); S2[k] = f"$C${r}"
    for col in "DE": pc[f"{col}{r}"].border = BOX
# step 3
bar(pc, 22, "B", "E", "3   Who is on the team?")
c = put(pc, "B23", "Go to Project Roles", font=Font(name=F, color="0563C1", underline="single", bold=True))
c.hyperlink = Hyperlink(ref="B23", location="'Project Roles'!B4", display="Go to Project Roles")
put(pc, "B24", "Team weekly cost", font=B())
WEEKLY = "$C$24"; pc.merge_cells("C24:E24"); put(pc, "C24", f"=SUM({RG})", USD, font=B())
put(pc, "B25", f'="· "&People&" people, "&ROUND(FTE,2)&" full-time equivalent"', font=Font(name=F, color="595959"))

# ------------------------------------------------------------------ hidden-in-plain-sight working: "How the hours are estimated"
W = 34
bar(pc, W, "B", "I", "How the hours are estimated")
head(pc, W + 1, ["B", "D", "G"], ["Step", "Value", "Formula on the web page"])
on_rng, h_rng = f"$C${S1}:$C${S1E}", f"$E${S1}:$E${S1E}"
sn = f"(({h_rng}>0)*ROUND({h_rng}/{R20},0)*{R20})"
snap = f"({sn}-({sn}>{MAXH})*({sn}-{MAXH}))"
work = [
 ("Types turned on", f'=COUNTIF({on_rng},"Yes")', "0", "", "Types_On"),
 ("Largest build type (hours)", f'=SUMPRODUCT(MAX(({on_rng}="Yes")*{snap}))', HRS, "", "Largest"),
 ("All types turned on (hours)", f'=SUMPRODUCT(({on_rng}="Yes")*{snap})', HRS, "", "All_On"),
 ("base", f"=IF(Types_On=0,0,Largest+{OTHER}*(All_On-Largest))", '#,##0.0', "base = largest build type + 60% of each other type", "Base"),
 ("systems", f"=MIN({MAXSYS},MAX(0,ROUND({S2['systems']},0)))*{SYS_H}", HRS, "systems = 40 hours per connected system", "Systems_H"),
 ("approach", f"=INDEX({FREF['approach'][1]},MATCH({S2['approach']},{FREF['approach'][0]},0))", MULT, "", "M_Approach"),
 ("data", f"=INDEX({FREF['data'][1]},MATCH({S2['data']},{FREF['data'][0]},0))", MULT, "", "M_Data"),
 ("risk", f"=INDEX({FREF['risk'][1]},MATCH({S2['risk']},{FREF['risk'][0]},0))", MULT, "", "M_Risk"),
 ("experience", f"=INDEX({FREF['exp'][1]},MATCH({S2['exp']},{FREF['exp'][0]},0))", MULT, "", "M_Exp"),
 ("1 + contingency", f"=1+MIN({MAXCONT},MAX(0,{S2['cont']}))/100", MULT, "", "M_Cont"),
 ("suggested hours", "=IF(Types_On=0,0,(Base+Systems_H)*M_Approach*M_Data*M_Risk*M_Exp*M_Cont)", '#,##0.00', "hours = (base + systems) × approach × data × risk × experience × (1 + contingency)", "Sugg"),
 ("hours used", '=IF($H$11="Yes",MAX(0,$I$11),Sugg)', '#,##0.00', "your own total hours when that box is ticked", "Hours"),
 ("range low", f"=Sugg*{LO}", HRS, "range = hours × 0.7 to hours × 1.4", "Range_Lo"),
 ("range high", f"=Sugg*{HI}", HRS, "", "Range_Hi"),
 ("team people", f'=COUNTA({RB})', "0", "", "People"),
 ("team full-time equivalent", f"=SUMPRODUCT(({RB}<>\"\")*(({RF}>0)*({RF}<=100)*{RF}+({RF}>100)*100))/100", "0.00", "sum of % time across the team", "FTE"),
 ("blended rate", f"=IF(FTE=0,0,{WEEKLY}/{WK_H}/FTE)", '$#,##0.00', "team weekly cost ÷ 40 ÷ full-time equivalent", "Blended"),
 ("cost", "=Hours*Blended", '$#,##0.00', "cost = hours × blended rate", "Cost"),
 ("duration (weeks)", f"=IF(FTE=0,0,Hours/({WK_H}*FTE))", '#,##0.00', "duration = hours ÷ (40 × sum of % time across the team)", "Weeks"),
]
from openpyxl.workbook.defined_name import DefinedName
for i, (l, f, fmt, note, nm) in enumerate(work):
    r = W + 2 + i; put(pc, f"B{r}", l); pc.merge_cells(f"D{r}:E{r}"); put(pc, f"D{r}", f, fmt)
    if note: put(pc, f"G{r}", note, font=Font(name=F, color="595959"))
    wb.defined_names[nm] = DefinedName(nm, attr_text=f"'Project Cost'!$D${r}")

# ------------------------------------------------------------------ Estimate panel
bar(pc, 3, "G", "I", "Estimate")
tiles = [
 ("Estimated build cost", '=IF(OR(FTE=0,Hours<=0),"—",Cost)', USD, f'=IF(FTE=0,"Add at least one team member",IF(Hours<=0,IF($H$11="Yes","Enter your hours","Turn on a build type"),IF($H$11="Yes","your hours × blended rate","Range "&TEXT(Cost*{LO},"$#,##0")&" to "&TEXT(Cost*{HI},"$#,##0"))))'),
 ('=IF($H$11="Yes","Your hours","Suggested hours")', '=IF(Hours<=0,"—",Hours)', HRS, '=IF($H$11="Yes","Your figure · suggested "&TEXT(Sugg,"#,##0"),IF(Types_On=0,"Turn on a build type","Range "&TEXT(Range_Lo,"#,##0")&" to "&TEXT(Range_Hi,"#,##0")))'),
 ("Estimated duration", '=IF(OR(FTE=0,Hours<=0),"—",TEXT(MAX(ROUND(Weeks,1),0.1),"0.0")&" wks")', None, f'=IF(OR(FTE=0,Hours<=0),"",IF(MAX(ROUND(Weeks,1),0.1)/{WPM}<1,"less than a month at current staffing","about "&ROUND(MAX(ROUND(Weeks,1),0.1)/{WPM},0)&" month"&IF(ROUND(MAX(ROUND(Weeks,1),0.1)/{WPM},0)>1,"s","")&" at current staffing"))'),
 ("Blended rate", '=IF(FTE=0,"—",TEXT(Blended,"$#,##0")&"/hr")', None, ""),
 ("Team weekly cost", f"={WEEKLY}", USD, f'=IF(OR(FTE=0,Hours<=0),TEXT({WEEKLY}*{WPM},"$#,##0")&" a month","× "&TEXT(MAX(ROUND(Weeks,1),0.1),"0.0")&" wks ≈ "&TEXT(Cost,"$#,##0")&" build cost")'),
]
for i, (l, v, fmt, sub) in enumerate(tiles):
    r = 4 + i
    put(pc, f"G{r}", l, font=B()); c = put(pc, f"H{r}", v, fmt, font=B(size=12)); c.fill = KEY; c.alignment = Alignment(horizontal="right")
    put(pc, f"I{r}", sub or None, font=Font(name=F, color="595959"))
put(pc, "G11", "Use my own total hours instead"); inp(pc, "H11", "No", lst='"Yes,No"'); inp(pc, "I11", 600, '#,##0 "hours"'); pc["I11"].alignment = Alignment(horizontal="left")
put(pc, "G13", "Hours by phase", font=B(size=11))
head(pc, 14, ["G", "H", "I"], ["Phase", "Hours", "Cost"])
for i, (n, s) in enumerate(PHASES):
    r = 15 + i; put(pc, f"G{r}", f"=B{PH0+i}"); put(pc, f"H{r}", f"=Hours*D{PH0+i}", '#,##0" h"'); put(pc, f"I{r}", f"=Hours*D{PH0+i}*Blended", USD); pc[f"I{r}"].alignment = Alignment(horizontal="left")
put(pc, "G23", "Team coverage", font=B(size=11))
for i, (n, s) in enumerate(PHASES):
    r = 24 + i; colL = chr(ord("K") + i)
    covered = f"SUMPRODUCT(({RF}>0)*SUMIF({ROLE_N},{RB},'Project Roles'!${colL}${RR0}:${colL}${RR1}))"
    put(pc, f"G{r}", f'=IF({covered}>0,"","No one covers "&LOWER(B{PH0+i})&" ("&ROUND(D{PH0+i}*100,0)&"% of hours, "&TEXT(Hours*D{PH0+i},"#,##0")&" h). Add a role or assign it to someone.")', font=Font(name=F, color="C00000"))
    pc.merge_cells(f"G{r}:I{r}")
put(pc, "G31", f'=IF(SUMPRODUCT(({RB}<>"")*({RF}>0)*({TR}$E$5:$E$1000<=0))>0,"Some rates are $0. Enter an hourly rate for each person, or the cost will be too low.","")', font=Font(name=F, color="C00000")); pc.merge_cells("G31:I31")
put(pc, "G34", f'=IF(Weeks>{LONG},"Longer than 6 months. Add people or raise % time, or split the build into phases.","")', font=Font(name=F, color="C00000")); pc.merge_cells("G34:I34")
put(pc, "G32", f'=IF(Hours>{MAXH},"Over 5,000 hours. That is more than a single AI agent usually takes to build, even one that does several kinds of work. Check base hours, systems and factors for a typing mistake. If the figure is right, the project is probably several agents or a wider program: estimate each one separately.","")', font=Font(name=F, color="C00000")); pc.merge_cells("G32:I32")
put(pc, "G33", '=IF(AND(COUNTIF(G24:G32,"?*")+COUNTIF(G34,"?*")=0),"Every phase has at least one person on it.","")', font=Font(name=F, color="008000")); pc.merge_cells("G33:I33")
pc.freeze_panes = "A3"
wb.save(OUT); print("saved")
