# Cuts the Nano Banana pose images (on a #00FF00 background) into animation layers.
# Usage: python3 tools/cut_pet_layers.py <folder with pose PNGs> assets/pet/bichon
# Shapes are hand-placed for the Bichon test art; automatic cutting is still an open question.
import json,numpy as np
from PIL import Image, ImageDraw, ImageFilter
import sys
G=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2].rstrip('/')+'/'
def key(p):
    a=np.asarray(Image.open(G+p).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    al=np.clip(1-((g-np.maximum(r,b))-40)/80,0,1);g2=np.minimum(g,np.maximum(r,b)+10)
    return Image.fromarray(np.dstack([r,g2,b,al*255]).astype(np.uint8),'RGBA')
def m(size,shape):
    M=Image.new('L',size,0);d=ImageDraw.Draw(M)
    for s in shape:
        if s[0]=='e':d.ellipse(s[1],fill=255)
        else:d.polygon(s[1],fill=255)
    return np.asarray(M.filter(ImageFilter.GaussianBlur(1.5))).astype(float)/255
meta={}
def cut(name,src,layers,whole=False):
    im=key(src);A=np.asarray(im).astype(float);alpha=A[...,3]/255;left=np.ones(alpha.shape);info={'w':im.width,'h':im.height,'layers':{}}
    under=np.zeros(alpha.shape)  # areas of moving parts to underpaint on the body
    if whole:layers=[]
    for ln,shape,opts in layers:
        mk=m(im.size,shape)
        if opts.get('soft'):mk=np.asarray(Image.fromarray((mk*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(opts['soft']))).astype(float)/255
        if opts.get('fadeTop'):
            y0,y1=opts['fadeTop'];yy=np.arange(im.height)[:,None];mk=mk*np.clip((yy-y0)/(y1-y0),0,1)
        hard=(mk>0.995).astype(float)
        # A layer drawn under the body is solid across the seam so the body's soft edge
        # blends onto it; a layer drawn over the body leaves the body solid under its soft edge.
        claim=mk*left if not (opts.get('share') or opts.get('full')) else mk
        if opts.get('below'):claim=(mk>0.005)*left
        out=A.copy();out[...,3]=alpha*claim*255
        if opts.get('fadeTop'):
            y0,y1=opts['fadeTop'];yy=np.arange(im.height)[:,None];left=left*(1-m(im.size,shape)*np.clip((yy-(y0+25))/12,0,1))
        elif opts.get('over') or opts.get('below'):left=left*(1-hard)
        elif not opts.get('keep'):left=left*(1-mk)
        if opts.get('under'):under=np.maximum(under,mk)
        L=Image.fromarray(out.astype(np.uint8),'RGBA');bb=L.getbbox()
        L.crop(bb).save(OUT+f'{name}_{ln}.webp',quality=90);info['layers'][ln]=bb[:2]
    # Underpaint: fill the body behind the head and ears with plain fur (inset from the
    # outline), so small head and ear movements never open a see-through gap.
    sil=Image.fromarray(((alpha>0.5)*255).astype(np.uint8),'L').filter(ImageFilter.MinFilter(25)).filter(ImageFilter.GaussianBlur(2))
    U=under*np.asarray(sil).astype(float)/255
    out=A.copy();fur=np.array([251,246,241],float)
    out[...,:3]=A[...,:3]*left[...,None]+fur*(1-left[...,None])
    out[...,3]=alpha*np.clip(left+U*(1-left),0,1)*255;L=Image.fromarray(out.astype(np.uint8),'RGBA');bb=L.getbbox()
    L.crop(bb).save(OUT+f'{name}_body.webp',quality=90);info['layers']['body']=bb[:2];meta[name]=info
cut('q34','q34.png',[('head',[('e',(475,95,885,505)),('p',[(455,85),(905,85),(905,300),(455,300)])],{'under':1,'over':1}),('earL',[('e',(410,225,546,435))],{'full':1,'under':1,'over':1}),('earR',[('e',(846,208,930,392))],{'full':1,'under':1,'over':1}),('tail',[('e',(152,300,388,500))],{'below':1})])
cut('front','front_sit.png',[('head',[('e',(340,95,705,530)),('p',[(320,85),(730,85),(730,300),(320,300)])],{'under':1,'over':1}),('earL',[('e',(245,235,355,425))],{'full':1,'under':1,'over':1}),('earR',[('e',(693,213,803,423))],{'full':1,'under':1,'over':1}),('tail',[('e',(155,610,295,870))],{'below':1})])
cut('frontb','front_blink.png',[('head',[('e',(340,95,705,530))],{}),('eyes',[('e',(392,262,655,372))],{'soft':9,'share':1})])
cut('side','side_stand.png',[('legBN',[('p',[(200,600),(352,600),(352,700),(345,870),(200,870)])],{'fadeTop':(600,645)}),('legBF',[('p',[(352,600),(485,600),(485,830),(352,830)])],{'fadeTop':(600,645)}),('legFN',[('p',[(620,600),(775,600),(805,870),(620,870)])],{'fadeTop':(600,645)}),('legFF',[('p',[(775,600),(880,600),(880,840),(790,840)])],{'fadeTop':(600,645)}),('tail',[('e',(205,220,440,420))],{})])
for n,src in [('sleep','sleep.png'),('play','play.png'),('jump','jump.png'),('eat','eat.png')]:cut(n,src,[],True)
json.dump(meta,open(OUT+'meta.json','w'));print(json.dumps(meta))
