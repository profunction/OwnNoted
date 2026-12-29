"""A story in fifteen seconds: it is 3:07, everything forgotten comes back at once, then it is quiet. night.py <voice folder> <composition folder>
The pictures are clock, forgot, day, money and end .webm from solid.py."""
import json,sys,wave
from pathlib import Path
import numpy as np, sherpa_onnx
F=Path(sys.argv[1]); D=F/"matcha-icefall-zh-en"; out=Path(sys.argv[2]); R=48000
# what is said | words on the screen, *marked* ones in yellow | picture | background | silence after it
SHOTS=[("凌晨三点，你突然惊醒。",["凌晨 *3:07*","你突然*惊醒*"],"clock","night",0),
 ("电费没交！",["电费没交"],"","red",-.12),("客户没回！",["客户没回"],"","blue",-.12),("妈妈的生日，",["妈妈的生日"],"","pink",-.05),("忘了！",[],"forgot","dark",.35),
 ("先停一下。",["先停一下。"],"","black",.25),
 ("说一句话，手机帮你排好一天。",["说*一句话*","手机帮你","*排好一天*"],"day","calm",0),
 ("钱花去哪里，打开就知道。",["钱花去哪里","打开*就知道*"],"money","green",0),
 ("今晚，安心睡吧。",["今晚","*安心睡吧*"],"end","sleep",1.3)]
tts=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(matcha=sherpa_onnx.OfflineTtsMatchaModelConfig(acoustic_model=str(D/"model-steps-3.onnx"),vocoder=str(F/"vocos-16khz-univ.onnx"),lexicon=str(D/"lexicon.txt"),tokens=str(D/"tokens.txt"),data_dir=str(D/"espeak-ng-data")),num_threads=2)))
at=0; clips=[]; voice=[]
for k,(say,*_,rest) in enumerate(SHOTS):
    a=tts.generate(say,sid=0,speed=1.22 if 0<k<5 else 1.0 if k in(5,8) else 1.1); s=np.array(a.samples); s=np.interp(np.arange(int(len(s)*R/a.sample_rate))*a.sample_rate/R,np.arange(len(s)),s)
    on=np.flatnonzero(np.abs(s)>.02*np.abs(s).max()); s=s[max(0,on[0]-600):on[-1]+2400]
    lead=.45 if k==0 else .04 if 0<k<5 else .22; long=round((lead+len(s)/R+.18+rest)*30)/30; clips.append((at,long,lead,len(s)/R)); voice.append((at+lead,s/np.sqrt((s**2).mean())*.14)); at+=long
def window(a,b): return dict(start=clips[a][0],long=clips[b][0]+clips[b][1]-clips[a][0],say="".join(s[0] for s in SHOTS[a:b+1]))
json.dump([window(0,0),window(1,4),window(5,5),window(6,6),window(7,7),window(8,8)],open(out/"plan.json","w"),ensure_ascii=False)
B=[c[0] for c in clips]; mix=np.zeros((int(at*R)+2*R,2)); dice=np.random.default_rng(3); T=lambda l:np.arange(int(l*R))/R
def lay(x,t,loud=1,pan=0):
    i=max(0,int(t*R)); n=min(len(x),len(mix)-i); mix[i:i+n,0]+=x[:n]*loud*(1-pan)**.5; mix[i:i+n,1]+=x[:n]*loud*(1+pan)**.5
hz=lambda p:440*2**((p-69)/12)
def boom(l=1.1): t=T(l); return np.sin(2*np.pi*(42*t+7*(1-np.exp(-t*24))))*np.exp(-t*4.5)+dice.normal(size=len(t))*np.exp(-t*30)*.25
def rise(l): n=int(l*R); return np.convolve(dice.normal(size=n),np.ones(12)/12,"same")*np.linspace(0,1,n)**3
# The alarm rings like two real bells, struck eighteen times a second.
stop=B[1]; t=T(stop-.05); ring=sum(np.sin(2*np.pi*f*t)*a for f,a in((2093,1),(2637,.7),(4310,.35),(5510,.2)))*(np.exp(-(t%(1/18))*38)); level=np.where(t<clips[0][2],1,.26); lay(ring*np.convolve(level,np.ones(2000)/2000,"same"),0,.085)
for k in range(1,4): lay(boom(),B[k],.42); lay(ring[:int(.12*R)],B[k],.05)
for k in range(int((B[5]-B[1])/.19)): x=T(.12); lay(np.sin(2*np.pi*(58*x+3*(1-np.exp(-x*40))))*np.exp(-x*26),B[1]+k*.19,.24)
lay(rise(.4),B[4]-.3,.35); lay(boom(1.8),B[4]+.17,.75)
for k in(0,.28): x=T(.3); lay(np.sin(2*np.pi*(48*x+2*(1-np.exp(-x*30))))*np.exp(-x*13),B[5]+.12+k,.5)
lay(rise(.7),B[6]-.62,.26); lay(boom(1.4),B[6],.4)
beat=60/104
for k in range(int((B[8]-B[6])/beat*2)+1):
    t0=B[6]+k*beat/2; c=[(41,60,65,69),(48,60,64,67),(43,59,62,67),(45,60,64,69)][int(k/8)%4]
    if t0>B[8]-.1: break
    if k%2==0: x=T(.3); lay(np.sin(2*np.pi*(46*x+5*(1-np.exp(-x*32))))*np.exp(-x*11),t0,.3)
    if k%4==2: x=T(.16); lay(dice.normal(size=len(x))*np.exp(-x*34),t0,.09)
    x=T(.7); lay(np.sin(2*np.pi*hz(c[1+k%3]+12)*x)*np.exp(-x*6),t0,.07,(-.4,.4)[k%2])
    if k%8==0: x=T(beat*4); lay(sum(np.sin(2*np.pi*hz(p)*x) for p in c)*np.minimum(1,x/.05)*np.minimum(1,(x[-1]-x)/.2),t0,.04)
x=T(at-B[8]+1.4); lay(sum(np.sin(2*np.pi*hz(p)*x*(1+d)) for p in(41,53,60,64,69) for d in(0,.002))*np.minimum(1,x/.4)*np.exp(-x*.35),B[8],.04)
for k,p in enumerate((72,76,79,84,88)): x=T(1.8); lay(np.sin(2*np.pi*hz(p)*x)*np.exp(-x*3),B[8]+.1+k*.17,.06,(-.5,.5)[k%2])
for b,s in voice: i=int(b*R); mix[i-1500:i+len(s)+2500]*=.52; lay(s,b)
mix=mix[:int(at*R)]; mix[-R//3:]*=np.linspace(1,0,R//3)[:,None]
with wave.open(str(out/"assets/sound.wav"),"wb") as w: w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((np.tanh(mix*1.2)*.9*32767).astype("<i2").tobytes())
body=[]; m=[]
for k,((say,words,solid,back,_),(b,l,lead,long)) in enumerate(zip(SHOTS,clips)):
    x=""
    if back in("night","sleep","dark"): x+="".join(f'<i class="star" style="left:{int(dice.integers(20,1060))}px;top:{int(dice.integers(20,1500))}px;scale:{dice.uniform(.4,1.3):.2f}"></i>' for _ in range(40))
    if back=="sleep": x+='<div class="moon"></div>'
    if solid: x+=f'<div class="solid" id="d{k}"><video class="solid" id="v{k}" src="assets/{solid}.webm" muted playsinline data-start="{b:.3f}" data-duration="{l:.3f}"></video></div>'
    # Each part of the sentence appears when it is spoken and replaces the one before.
    size=lambda w:len(w.replace("*","").replace(" ","")); whole=sum(map(size,words)) or 1; done=0
    for n,w in enumerate(words):
        show=b+lead+long*done/whole-.05; done+=size(w); html="".join(f"<b>{p}</b>" if q%2 else p for q,p in enumerate(w.split("*")))
        x+=f'<div class="say" id="w{k}-{n}"><span>{html}</span></div>'; m.append(f'tl.set("#w{k}-{n}",{{opacity:1}},{max(b,show):.3f})'); m.append(f'tl.fromTo("#w{k}-{n} span",{{scale:{2.6 if 0<k<4 else 1.5},rotation:{(-5,4)[k%2] if 0<k<4 else 0}}},{{scale:1,rotation:{(-5,4)[k%2] if 0<k<4 else 0},duration:.16,ease:"power4.out"}},{max(b,show):.3f})')
        if n<len(words)-1: m.append(f'tl.set("#w{k}-{n}",{{opacity:0}},{b+lead+long*done/whole-.05:.3f})')
    if k==8: x+='<div class="name">OwnNoted<small>不用账号 · 没有网络也能用</small></div>'; m+=[f'tl.fromTo(".name",{{opacity:0,y:50}},{{opacity:1,y:0,duration:.5}},{b+lead+long+.1:.3f})',f'tl.to("#d8",{{y:-24,rotation:2,duration:1,yoyo:true,repeat:3,ease:"sine.inOut"}},{b+1:.3f})']
    body.append(f'<section class="clip {back} k{k}" id="s{k}" data-start="{b:.3f}" data-duration="{l:.3f}" data-track-index="{k}"><div class="all" id="a{k}">{x}</div></section>')
    if 0<k<5:  # A hit shakes the whole picture.
        hit=b+(.2 if k==4 else 0)
        for q in range(7): m.append(f'tl.set("#a{k}",{{x:{(-1)**q*34*.66**q:.1f},y:{(-1)**(q//2)*26*.66**q:.1f}}},{hit+q/30:.3f})')
        m.append(f'tl.fromTo("#flash",{{opacity:.85}},{{opacity:0,duration:.18,immediateRender:false}},{hit:.3f})'); m.append(f'tl.fromTo("#s{k} .say",{{scale:1}},{{scale:1.13,duration:{l:.3f},ease:"none"}},{b:.3f})' if words else "0")
m.append(f'tl.fromTo("#flash",{{opacity:1}},{{opacity:0,duration:.5,immediateRender:false}},{B[6]:.3f})'); m.append(f'tl.fromTo("#s7 .all",{{x:1080}},{{x:0,duration:.3,ease:"power4.out"}},{B[7]:.3f})')
(out/"index.html").write_text(f'''<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=1080,height=1920"><script src="assets/gsap.min.js"></script><style>
@font-face{{font-family:Noto;src:url(assets/NotoSansSC-Bold.otf);font-weight:700}}*{{box-sizing:border-box;margin:0}}body{{width:1080px;height:1920px;overflow:hidden;font-family:Noto,sans-serif;font-weight:700}}#root{{position:relative;width:1080px;height:1920px;overflow:hidden;background:#000}}
.clip,.all,.solid,#flash{{position:absolute;inset:0;width:1080px;height:1920px}}.clip{{overflow:hidden;color:#fff}}#flash{{background:#fff;opacity:0;z-index:50}}
.night{{background:radial-gradient(60% 36% at 50% 38%,#a3182b,transparent 75%),#0b0716}}.red{{background:#e5162b}}.blue{{background:#1d3bff}}.pink{{background:#ff2f86}}.dark{{background:radial-gradient(70% 42% at 50% 40%,#7d0f2c,transparent 75%),#0a0510}}.black{{background:radial-gradient(60% 30% at 50% 47%,#30344f,transparent 80%),#141626}}
.calm{{background:radial-gradient(80% 45% at 50% 55%,#6f8bff,transparent 75%),linear-gradient(170deg,#2f45c0,#10163c)}}.green{{background:radial-gradient(80% 45% at 50% 55%,#26c3b0,transparent 75%),linear-gradient(170deg,#0f6b6c,#07202a)}}.sleep{{background:linear-gradient(180deg,#0a1034,#2b2f7a 70%,#6b4f9a)}}
.say{{position:absolute;z-index:9;left:60px;right:60px;top:1250px;text-align:center;opacity:0;font-size:150px;line-height:1.15;letter-spacing:-.02em;text-shadow:0 8px 0 #000,0 0 40px #000a;-webkit-text-stroke:14px #000;paint-order:stroke fill}}.say span{{display:inline-block;white-space:nowrap}}.say b{{color:#ffe03a}}
.k1 .say,.k2 .say,.k3 .say{{top:720px;font-size:226px;left:0;right:0}}.k3 .say{{font-size:190px}}.k5 .say{{top:840px;font-size:120px;-webkit-text-stroke:0;text-shadow:none;color:#c9cbe0}}.k6 .say,.k7 .say{{top:300px;font-size:160px}}
.k8 .say{{top:900px;font-size:150px}}.k8 div.solid{{transform-origin:50% 38%;scale:.42;translate:0 -210px}}.k8 .solid .solid{{scale:1;translate:none}}.name{{position:absolute;left:0;right:0;top:1200px;text-align:center;font-size:120px;opacity:0}}.name small{{display:block;margin-top:12px;font-size:50px;color:#cfd3ff}}
.star{{position:absolute;width:7px;height:7px;border-radius:50%;background:#fff;opacity:.55}}.moon{{position:absolute;right:110px;top:180px;width:180px;height:180px;border-radius:50%;box-shadow:-46px 34px 0 0 #ffe9a8}}
</style></head><body><div id="root" data-composition-id="root" data-start="0" data-duration="{at:.3f}" data-width="1080" data-height="1920">{"".join(body)}<div id="flash"></div><audio id="sound" src="assets/sound.wav" data-start="0" data-duration="{at:.3f}" data-track-index="20"></audio></div>
<script>const tl=gsap.timeline({{paused:true}});{";".join(m)};window.__timelines=window.__timelines||{{}};window.__timelines["root"]=tl;</script></body></html>''')
print(round(at,1),"s",[round(c[1],2) for c in clips])
