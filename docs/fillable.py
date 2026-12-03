import pdfplumber, sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, TextStringObject
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
import io
src='site/business-checklist.pdf'
fields=[]; boxes=[]
with pdfplumber.open(src) as pdf:
    for pi,pg in enumerate(pdf.pages):
        H=pg.height
        edges=[e for e in pg.edges if e['orientation']=='h']
        for rc in pg.rects+pg.curves:
            if 6<rc['width']<10 and 6<rc['height']<10 and rc['x0']<60: boxes.append((pi,rc['x0'],rc['top'],rc['width'],H))
        for w in pg.extract_words():
            if w['text'].startswith('FLD'):
                x0,top=w['x0'],w['top']
                below=[e['top'] for e in edges if e['top']>top+2 and e['x0']<=x0+5 and e['x1']>=x0+5]
                bottom=min(below) if below else top+20
                right=max([e['x1'] for e in edges if abs(e['top']-bottom)<1 and e['x0']<=x0+5] or [572])
                fields.append((pi,w['text'],x0-3,top-3,right,bottom-1,H))
# build field overlay via reportlab acroform per page
r=PdfReader(src); wtr=PdfWriter()
buf=io.BytesIO(); c=canvas.Canvas(buf,pagesize=letter)
for pi in range(len(r.pages)):
    for (p,name,x0,top,x1,bot,H) in fields:
        if p!=pi: continue
        c.acroForm.textfield(name='answer_'+name[3:],x=x0,y=H-bot,width=x1-x0-2,height=bot-top,
            borderWidth=0,fillColor=None,borderColor=None,fontSize=0,fieldFlags='multiline',forceBorder=False,
            tooltip='Your answer')
    k=0
    for (p,x0,top,wd,H) in boxes:
        if p!=pi: continue
        k+=1
        c.acroForm.checkbox(name=f'done_p{pi+1}_{k:02d}',x=x0,y=H-top-wd,size=wd,borderWidth=0,fillColor=None,borderColor=None,buttonStyle='check',tooltip='Answered')
    c.showPage()
c.save(); buf.seek(0)
ov=PdfReader(buf)
wtr=PdfWriter(clone_from=ov)
for i,pg in enumerate(wtr.pages): pg.merge_page(r.pages[i], over=False)
wtr.add_metadata({'/Title':'AI Agent Business Checklist','/Author':'Joel Hill'})
wtr.set_need_appearances_writer(True)
wtr.write('site/business-checklist.pdf')
print(len(fields),len(boxes), [f[1:6] for f in fields[:3]])
