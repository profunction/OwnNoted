"""An upright film that calls people into a live sale, in five parts: hook, scene, points, price, call. live.py <product.json> <voice folder> <composition folder>"""
import html,json,sys,wave
from pathlib import Path
import numpy as np, sherpa_onnx
d=json.load(open(sys.argv[1])); F=Path(sys.argv[2]); D=F/"matcha-icefall-zh-en"; out=Path(sys.argv[3]); R=48000; e=html.escape
tts=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(matcha=sherpa_onnx.OfflineTtsMatchaModelConfig(acoustic_model=str(D/"model-steps-3.onnx"),vocoder=str(F/"vocos-16khz-univ.onnx"),lexicon=str(D/"lexicon.txt"),tokens=str(D/"tokens.txt"),data_dir=str(D/"espeak-ng-data")),num_threads=2)))
at=0; clips=[]; voice=[]
for k,say in enumerate(d["say"]):
    a=tts.generate(say,sid=0,speed=1.08); s=np.array(a.samples); s=np.interp(np.arange(int(len(s)*R/a.sample_rate))*a.sample_rate/R,np.arange(len(s)),s)
    long=round((max(2.2,len(s)/R+.6)+(1.2 if k==4 else 0))*30)/30; clips.append((at,long)); voice.append((at+.2,s/np.sqrt((s**2).mean())*.13)); at+=long
json.dump([dict(start=b,long=l,say=s) for (b,l),s in zip(clips,d["say"])],open(out/"plan.json","w"),ensure_ascii=False)
mix=np.zeros(int(at*R)+R)
def lay(x,t): i=int(t*R); n=min(len(x),len(mix)-i); mix[i:i+n]+=x[:n]
tone=lambda p,l,f:np.sin(2*np.pi*440*2**((p-69)/12)*np.arange(int(l*R))/R)*np.exp(-np.arange(int(l*R))/R*f)
beat=60/118; dice=np.random.default_rng(2)
for k in range(int(at/beat*2)):
    t=k*beat/2; c=[(45,57,60,64),(41,57,60,65),(48,55,60,64),(43,55,59,62)][int(t/beat/4)%4]
    if k%2==0: x=np.arange(int(.3*R))/R; lay(np.sin(2*np.pi*(48*x+5*(1-np.exp(-x*32))))*np.exp(-x*12)*.2,t); lay(tone(c[0]-12,.4,5)*.10,t)
    else: lay(dice.normal(size=int(.05*R))*np.exp(-np.arange(int(.05*R))/R*90)*.03,t)
    lay(tone(c[1+k%3]+12,.5,8)*.045,t)
for b,_ in clips[1:]: n=int(.35*R); lay(np.convolve(dice.normal(size=n),np.ones(16)/16,"same")*np.linspace(0,1,n)**2*.12,b-.33)
for b,s in voice: i=int(b*R); mix[i-3000:i+len(s)+3000]*=.5; lay(s,b)
mix=mix[:int(at*R)]; mix[-R//2:]*=np.linspace(1,0,R//2)
with wave.open(str(out/"assets/sound.wav"),"wb") as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((np.tanh(mix*1.25)*32767).astype("<i2").tobytes())
b=[c[0] for c in clips]; l=[c[1] for c in clips]; pic=f'<img class="product" src="assets/{e(d["image"])}">'
parts=[f'<h1>{e(d["hook"][0])}</h1><h1 class="hot">{e(d["hook"][1])}</h1><div class="big">{pic}</div>',
 f'<h2>{e(d["scene_title"])}</h2>'+"".join(f'<div class="tag" style="top:{640+k*250}px;left:{80+k*110}px">{e(x)}</div>' for k,x in enumerate(d["scene"])),
 f'<h2>{e(d["product"])}</h2><div class="side">{pic}</div>'+"".join(f'<div class="point" style="top:{1040+k*172}px"><b>✓</b>{e(x)}</div>' for k,x in enumerate(d["points"])),
 f'<h2>直播间价</h2><div class="low">{pic}</div><div class="was">{e(d["money"])} {e(d["was"])}</div><div class="now"><small>{e(d["money"])}</small><span id="price">{e(d["was"])}</span></div>',
 f'<div class="on"><i></i>LIVE</div><h1 class="when">{e(d["when"])}</h1><h2>开播</h2><div class="call">{e(d["action"])}</div><div class="last">{pic}</div>']
m=[f'tl.from("#s4 .last",{{y:700,duration:.7,ease:"back.out(1.3)"}},{b[4]+.2:.3f})']
for k in range(5): m.append(f'tl.fromTo("#s{k}",{{scale:1.12}},{{scale:1,duration:.3,ease:"power3.out"}},{b[k]:.3f})')
m+=[f'tl.from("#s0 h1",{{y:110,opacity:0,duration:.35,stagger:.8,ease:"back.out(1.8)"}},{b[0]:.3f})',f'tl.fromTo("#s0 .big",{{y:500,rotation:14}},{{y:0,rotation:-7,duration:.7,ease:"back.out(1.4)"}},{b[0]+.15:.3f})',f'tl.to("#s0 .big",{{rotation:4,duration:{l[0]-.9:.3f},ease:"sine.inOut"}},{b[0]+.85:.3f})',
 f'tl.from("#s1 h2",{{y:80,opacity:0,duration:.35}},{b[1]:.3f})',f'tl.fromTo("#s1 .tag",{{x:-900}},{{x:0,duration:.4,stagger:{l[1]*.15:.3f},ease:"back.out(1.3)"}},{b[1]+.1:.3f})',
 f'tl.from("#s2 h2",{{y:80,opacity:0,duration:.35}},{b[2]:.3f})',f'tl.fromTo("#s2 .side",{{y:-500,opacity:0}},{{y:0,opacity:1,duration:.6,ease:"bounce.out"}},{b[2]+.1:.3f})',f'tl.fromTo("#s2 .point",{{x:900}},{{x:0,duration:.4,stagger:{l[2]*.22:.3f},ease:"back.out(1.3)"}},{b[2]+l[2]*.24:.3f})',
 f'tl.from("#s3 h2",{{y:80,opacity:0,duration:.35}},{b[3]:.3f})',f'tl.fromTo("#s3 .low",{{scale:.6}},{{scale:1,duration:.5,ease:"back.out(1.6)"}},{b[3]:.3f})',f'tl.from("#s3 .was",{{opacity:0,duration:.25}},{b[3]+.2:.3f})',
 f'const n={{v:{float(d["was"])}}};tl.to(n,{{v:{float(d["now"])},duration:.7,ease:"steps(10)",onUpdate:()=>{{document.getElementById("price").textContent=Math.round(n.v)}}}},{b[3]+l[3]*.5:.3f})',f'tl.fromTo("#s3 .now",{{scale:1}},{{scale:1.18,duration:.22,yoyo:true,repeat:1}},{b[3]+l[3]*.5+.7:.3f})',
 f'tl.from("#s4 .when,#s4 h2",{{y:90,opacity:0,duration:.4,stagger:.15,ease:"back.out(1.6)"}},{b[4]:.3f})',f'tl.fromTo("#s4 .call",{{scale:0}},{{scale:1,duration:.45,ease:"back.out(1.8)"}},{b[4]+l[4]*.35:.3f})',f'tl.to("#s4 .call",{{scale:1.07,duration:.4,yoyo:true,repeat:{max(1,int((l[4]*.6-.5)/.4))},ease:"sine.inOut"}},{b[4]+l[4]*.35+.5:.3f})',f'tl.fromTo("#s4 .on i",{{opacity:1}},{{opacity:.15,duration:.45,yoyo:true,repeat:{int(l[4]/.45)-1}}},{b[4]:.3f})']
body="".join(f'<section class="clip" id="s{k}" data-start="{b[k]:.3f}" data-duration="{l[k]:.3f}" data-track-index="{k}">{x}{"<em>"+e(d["badge"])+"</em>" if d.get("badge") else ""}</section>' for k,x in enumerate(parts))
(out/"index.html").write_text(f'''<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=1080,height=1920"><script src="assets/gsap.min.js"></script><style>
@font-face{{font-family:Noto;src:url(assets/NotoSansSC-Bold.otf);font-weight:700}}*{{box-sizing:border-box;margin:0}}body{{width:1080px;height:1920px;overflow:hidden;font-family:Noto,sans-serif;font-weight:700}}#root{{position:relative;width:1080px;height:1920px;overflow:hidden;background:#1a0b16}}
.clip{{position:absolute;inset:0;overflow:hidden;color:#fff;padding:200px 150px 0 80px;background:radial-gradient(80% 50% at 80% 10%,#ff5c7c,transparent 70%),linear-gradient(170deg,#c01d47,#2a0a1c 80%)}}#s1{{background:linear-gradient(170deg,#2b3450,#10131f)}}#s2{{background:radial-gradient(70% 45% at 50% 32%,#ffe9d6,transparent 75%),linear-gradient(170deg,#ff9b62,#a8322d)}}#s3{{background:radial-gradient(70% 45% at 50% 40%,#ffd34d,transparent 72%),linear-gradient(170deg,#ff7a1a,#b3121f)}}
h1{{font-size:138px;line-height:1.2;letter-spacing:-.03em}}.hot{{color:#ffe04a}}h2{{font-size:112px;line-height:1.2}}.product{{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 50px 50px #0008)}}
.big{{position:absolute;left:190px;top:640px;width:700px;height:1000px}}.side{{position:absolute;left:290px;top:350px;width:440px;height:660px}}.low{{position:absolute;left:290px;top:360px;width:480px;height:700px}}
.last{{position:absolute;left:560px;top:1160px;width:400px;height:600px;transform:rotate(9deg);z-index:-1}}.tag{{position:absolute;padding:44px 70px;border-radius:32px;font-size:92px;color:#10131f;background:#fff}}.point{{position:absolute;left:80px;width:830px;padding:26px 40px;border-radius:28px;font-size:72px;color:#3b1210;background:#fff}}.point b{{margin-right:24px;color:#18a058}}
.was{{position:absolute;left:80px;top:1100px;font-size:76px;text-decoration:line-through;opacity:.85}}.now{{position:absolute;left:80px;top:1190px;color:#fff;transform-origin:20% 60%;white-space:nowrap;text-shadow:0 12px 0 #7a0c14}}.now small{{font-size:110px;margin-right:20px}}.now span{{font-size:300px;line-height:1}}
#s4 h1{{margin-top:70px;font-size:190px;white-space:nowrap}}.on{{display:inline-flex;align-items:center;gap:22px;padding:16px 40px;border-radius:24px;font-size:76px;background:#ff2d55}}.on i{{width:38px;height:38px;border-radius:50%;background:#fff}}.call{{position:absolute;left:80px;top:1010px;padding:44px 60px;border-radius:60px;font-size:84px;color:#b3123f;background:#ffe04a;white-space:nowrap}}
em{{position:absolute;left:80px;top:120px;padding:6px 22px;border-radius:12px;font-style:normal;font-size:34px;background:#0007}}
</style></head><body><div id="root" data-composition-id="root" data-start="0" data-duration="{at:.3f}" data-width="1080" data-height="1920">{body}<audio id="sound" src="assets/sound.wav" data-start="0" data-duration="{at:.3f}" data-track-index="9"></audio></div>
<script>const tl=gsap.timeline({{paused:true}});{";".join(m)};window.__timelines=window.__timelines||{{}};window.__timelines["root"]=tl;</script></body></html>''')
print(round(at,1),"s",[round(x,1) for x in l])
