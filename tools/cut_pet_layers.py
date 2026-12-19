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
    if whole:layers=[]
    for ln,shape,opts in layers:
        mk=m(im.size,shape)
        if opts.get('fadeTop'):
            y0,y1=opts['fadeTop'];yy=np.arange(im.height)[:,None];mk=mk*np.clip((yy-y0)/(y1-y0),0,1)
        claim=mk*left if not opts.get('share') else mk
        out=A.copy();out[...,3]=alpha*claim*255
        if opts.get('fadeTop'):
            y0,y1=opts['fadeTop'];yy=np.arange(im.height)[:,None];left=left*(1-m(im.size,shape)*np.clip((yy-(y0+25))/12,0,1))
        elif not opts.get('keep'):left=left*(1-mk)
        L=Image.fromarray(out.astype(np.uint8),'RGBA');bb=L.getbbox()
        L.crop(bb).save(OUT+f'{name}_{ln}.webp',quality=90);info['layers'][ln]=bb[:2]
    out=A.copy();out[...,3]=alpha*left*255;L=Image.fromarray(out.astype(np.uint8),'RGBA');bb=L.getbbox()
    L.crop(bb).save(OUT+f'{name}_body.webp',quality=90);info['layers']['body']=bb[:2];meta[name]=info
cut('q34','q34.png',[('head',[('e',(475,95,885,505))],{}),('earL',[('e',(410,225,546,435))],{}),('earR',[('e',(846,208,930,392))],{}),('tail',[('e',(152,300,388,500))],{})])
cut('front','front_sit.png',[('head',[('e',(340,95,705,530))],{}),('earL',[('e',(245,235,355,425))],{}),('earR',[('e',(693,213,803,423))],{}),('tail',[('e',(155,610,295,870))],{})])
cut('frontb','front_blink.png',[('head',[('e',(340,95,705,530))],{})])
cut('side','side_stand.png',[('legBN',[('p',[(200,600),(352,600),(352,700),(345,870),(200,870)])],{'fadeTop':(600,645)}),('legBF',[('p',[(352,600),(485,600),(485,830),(352,830)])],{'fadeTop':(600,645)}),('legFN',[('p',[(620,600),(775,600),(805,870),(620,870)])],{'fadeTop':(600,645)}),('legFF',[('p',[(775,600),(880,600),(880,840),(790,840)])],{'fadeTop':(600,645)}),('tail',[('e',(205,220,440,420))],{})])
for n,src in [('sleep','sleep.png'),('play','play.png'),('jump','jump.png'),('eat','eat.png')]:cut(n,src,[],True)
json.dump(meta,open(OUT+'meta.json','w'));print(json.dumps(meta))
