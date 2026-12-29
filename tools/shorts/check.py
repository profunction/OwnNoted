"""Checks a finished film before it goes out: size, sound level, black or frozen pictures and every spoken line. check.py <film> <plan.json> <model folder>"""
import json,re,subprocess,sys
from pathlib import Path
film,plan,model=sys.argv[1:4]; run=lambda *a:subprocess.run(a,capture_output=True,text=True); bad=0
def tell(ok,name,what):
    global bad; bad+=not ok; print("OK  " if ok else "FAIL",name,what)
i=json.loads(run("ffprobe","-v","error","-show_streams","-show_format","-of","json",film).stdout); v=next(s for s in i["streams"] if s["codec_type"]=="video"); long=float(i["format"]["duration"]); lines=json.load(open(plan))
tell((v["width"],v["height"])==(1080,1920),"size",f'{v["width"]}x{v["height"]}'); tell(abs(long-lines[-1]["start"]-lines[-1]["long"])<.2,"length",f"{long:.1f} s")
o=run("ffmpeg","-hide_banner","-i",film,"-vf","blackdetect=d=0.3,freezedetect=n=-60dB:d=2.5","-af","loudnorm=print_format=json","-f","null","-").stderr
loud=json.loads(o[o.rindex("{"):o.rindex("}")+1]); lufs,peak=float(loud["input_i"]),float(loud["input_tp"])
tell(-18<=lufs<=-11,"loudness",f"{lufs} LUFS"); tell(peak<=-.5,"peak",f"{peak} dB"); tell("black_start" not in o,"no black pictures",""); tell("freeze_start" not in o,"no frozen pictures"," ".join(re.findall(r"freeze_start: \S+",o)))
# A page that stays one flat colour hides what should be there, also when it is white.
import numpy as np
small=np.frombuffer(subprocess.run(["ffmpeg","-loglevel","error","-i",film,"-vf","fps=10,scale=54:96","-pix_fmt","gray","-f","rawvideo","-"],capture_output=True,check=True).stdout,np.uint8).reshape(-1,96*54)
flat=small.std(axis=1)<4; empty=[k/10 for k in range(len(flat)-2) if flat[k:k+3].all()]; tell(not empty,"no empty pictures",str(empty[:3] or ""))
r=run(sys.executable,str(Path(__file__).with_name("listen.py")),film,plan,model); print(r.stdout.strip() or r.stderr[-300:]); sys.exit(bool(bad or r.returncode))
