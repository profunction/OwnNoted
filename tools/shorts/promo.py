"""The OwnNoted film: words and solid pictures in, an upright HyperFrames composition out. promo.py <voice folder> <composition folder>"""
import html, json, wave, sys
from pathlib import Path
import numpy as np, sherpa_onnx
F=Path(sys.argv[1]); D=F/"matcha-icefall-zh-en"; out=Path(sys.argv[2])
SHOTS=[("事情写在\n好几个地方","最后还是忘了？",None,"事情写在好几个地方，最后还是忘了？"),
 ("说一句话","就排好一天","day.png","说一句话，就排好一天。"),
 ("钱花去哪里","打开就知道","money.png","钱花去哪里，打开就知道。"),
 ("等车的时候","读几页好书","books.png","等车的时候，读几页好书。"),
 ("OwnNoted","不用账号 · 没有网络也能用",None,"不用账号，没有网络也能用。你的随身生活本。")]
R=48000
tts=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(matcha=sherpa_onnx.OfflineTtsMatchaModelConfig(acoustic_model=str(D/"model-steps-3.onnx"),vocoder=str(F/"vocos-16khz-univ.onnx"),lexicon=str(D/"lexicon.txt"),tokens=str(D/"tokens.txt"),data_dir=str(D/"espeak-ng-data")),num_threads=2)))
at=0; clips=[]; voices=[]
for *_,say in SHOTS:
    a=tts.generate(say,sid=0,speed=1.05); s=np.array(a.samples); s=np.interp(np.arange(int(len(s)*R/a.sample_rate))*a.sample_rate/R,np.arange(len(s)),s)
    long=round(max(2.6,len(s)/R+.75)*30)/30; clips.append((at,long)); voices.append((at+.3,s/np.abs(s).max())); at+=long
clips[-1]=(clips[-1][0],clips[-1][1]+1); at+=1
json.dump([dict(start=b,long=l,say=s[3]) for (b,l),s in zip(clips,SHOTS)],open(out/'plan.json','w'),ensure_ascii=False)
mix=np.zeros(int(at*R)); chords=[(45,57,60,64),(41,57,60,65),(48,55,60,64),(43,55,59,62),(48,55,60,67)]
for (begin,long),chord in zip(clips,chords):
    t=np.arange(int((long+.3)*R))/R; env=np.minimum(1,t/.25)*np.minimum(1,(t[-1]-t)/.3)
    pad=sum(np.sin(2*np.pi*440*2**((p-69)/12)*t) for p in chord)*env*.035; i=int(begin*R); n=min(len(pad),len(mix)-i); mix[i:i+n]+=pad[:n]
    for k in range(int(long/.3)):
        t=np.arange(int(.9*R))/R; p=chord[1+k%3]+12; x=(np.sin(2*np.pi*440*2**((p-69)/12)*t))*np.exp(-t*6)*.07; i=int((begin+k*.3)*R); n=max(0,min(len(x),len(mix)-i)); mix[i:i+n]+=x[:n]
        if k%2==0:
            x=np.sin(2*np.pi*(50*t+4*(1-np.exp(-t*30))))*np.exp(-t*11)*.16; n=max(0,min(len(x),len(mix)-i)); mix[i:i+n]+=x[:n]
for b,s in voices: i=int(b*R); n=min(len(s),len(mix)-i); mix[i-4000:i+n+4000]*=.6; mix[i:i+n]+=s[:n]*.6
mix[-R//2:]*=np.linspace(1,0,R//2)
with wave.open(str(out/"assets/sound.wav"),"wb") as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((np.tanh(mix)*32767).astype("<i2").tobytes())
body=[]; move=[]
notes=[("交电费",90,980,-8),("开会 10:00",560,900,6),("买牛奶",330,1150,3),("午餐 RM 12",120,1330,5),("回复客户",590,1240,-7),("想到一个点子",300,1470,-4)]
for i,((big,small,pic,_),(b,l)) in enumerate(zip(SHOTS,clips)):
    kind="open" if i==0 else "end" if i==len(SHOTS)-1 else "show"
    inner=f'<div class="words"><h1>{html.escape(big).replace(chr(10),"<br>")}</h1><p>{html.escape(small)}</p></div>'
    if i==0: inner+="".join(f'<div class="note n{k%3}" id="n{k}" style="left:{x}px;top:{y}px">{w}</div>' for k,(w,x,y,_) in enumerate(notes))
    solid=Path(pic).stem if pic else "end" if kind=="end" else ""
    if solid: inner+=f'<div class="solid" id="d{i}"><video class="solid" id="v{i}" src="assets/{solid}.webm" muted playsinline data-start="{b:.3f}" data-duration="{l:.3f}"></video></div>'
    if kind=="end": pass
    body.append(f'<section class="clip {kind} c{i}" id="s{i}" data-start="{b:.3f}" data-duration="{l:.3f}" data-track-index="{i}">{inner}</section>')
    move+= [f'tl.from("#s{i} h1",{{y:90,opacity:0,duration:.45,ease:"back.out(1.6)"}},{b+(0 if i==0 else .05):.3f})',f'tl.from("#s{i} p",{{y:50,opacity:0,duration:.4,ease:"power3.out"}},{b+.3:.3f})']
    if i==0:
        for k,(*_,r) in enumerate(notes): move+=[f'tl.fromTo("#n{k}",{{scale:0,rotation:{r*4}}},{{scale:1,rotation:{r},duration:.35,ease:"back.out(2)"}},{b+.25+k*.16:.3f})',f'tl.to("#n{k}",{{y:900,rotation:{r*7},opacity:0,duration:.45,ease:"power2.in"}},{b+l-.6+k*.02:.3f})']
b,l=clips[-1]; move.append(f'tl.to("#d{len(SHOTS)-1}",{{y:-26,rotation:2.5,duration:.9,yoyo:true,repeat:{int((l-1)/.9)},ease:"sine.inOut"}},{b+1:.3f})')
(out/"index.html").write_text(f'''<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=1080,height=1920"><script src="assets/gsap.min.js"></script><style>
@font-face{{font-family:Noto;src:url(assets/NotoSansSC-Bold.otf);font-weight:700}}
*{{box-sizing:border-box;margin:0}}body{{width:1080px;height:1920px;overflow:hidden;background:#12183f;font-family:Noto,sans-serif;font-weight:700}}
#root{{position:relative;width:1080px;height:1920px;overflow:hidden}}
.clip{{position:absolute;inset:0;overflow:hidden;color:#fff;background:radial-gradient(90% 55% at 15% 8%,#5b78ff,transparent 70%),linear-gradient(165deg,#3247b8,#12183f 75%)}}
.c2{{background:radial-gradient(90% 55% at 85% 8%,#1fb3a6,transparent 70%),linear-gradient(165deg,#12696d,#0b2230 75%)}}.c3{{background:radial-gradient(90% 55% at 15% 8%,#ff9a5a,transparent 70%),linear-gradient(165deg,#b3502b,#33140f 75%)}}
.solid{{position:absolute;inset:0;width:1080px;height:1920px}}.words{{z-index:2;position:absolute;left:80px;right:150px;top:190px}}h1{{font-size:136px;line-height:1.14;letter-spacing:-.02em}}p{{margin-top:18px;font-size:76px;line-height:1.25;color:#ffe27a}}
.phone{{position:absolute;left:215px;top:640px;width:650px;height:1407px;padding:14px;border-radius:78px;background:#0b0e1c;box-shadow:0 60px 120px #0009,0 0 0 3px #ffffff40}}.show{{perspective:1800px}}.phone img{{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:64px}}
.note{{position:absolute;padding:34px 40px;border-radius:14px;font-size:52px;color:#1c2340;background:#ffe27a;box-shadow:0 24px 50px #0006}}.n1{{background:#bfe3ff}}.n2{{background:#ffc7d6}}
.end div.solid{{transform-origin:50% 38%;scale:.6}}.end .words{{top:1080px;left:60px;right:60px;text-align:center}}.end h1{{font-size:170px}}.end p{{font-size:60px;color:#dfe5ff}}
.mark{{position:absolute;left:390px;top:570px;width:300px;height:330px;padding:78px 58px;border-radius:66px;background:linear-gradient(160deg,#7d93ff,#3f55d8);box-shadow:0 50px 100px #0008}}.mark i{{display:block;height:30px;margin-bottom:34px;border-radius:15px;background:#fff}}.mark i:last-child{{width:60%}}
</style></head><body><div id="root" data-composition-id="root" data-start="0" data-duration="{at:.3f}" data-width="1080" data-height="1920">
{chr(10).join(body)}
<audio id="sound" src="assets/sound.wav" data-start="0" data-duration="{at:.3f}" data-track-index="9"></audio></div>
<script>const tl=gsap.timeline({{paused:true}});
{";".join(move)};
window.__timelines=window.__timelines||{{}};window.__timelines["root"]=tl;</script></body></html>''')
print(round(at,2),[round(l,2) for _,l in clips])
