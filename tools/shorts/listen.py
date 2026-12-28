"""Listens to a finished film and compares what is heard with what should be said. Fails below 85 % in any line."""
import difflib,re,subprocess,sys,json
import numpy as np, sherpa_onnx
film,plan,model=sys.argv[1:4]
try:
    from pypinyin import lazy_pinyin as sound
except ImportError: sound=list
pcm=np.frombuffer(subprocess.run(["ffmpeg","-loglevel","error","-i",film,"-ac","1","-ar","16000","-f","f32le","-"],capture_output=True,check=True).stdout,np.float32)
asr=sherpa_onnx.OfflineRecognizer.from_paraformer(paraformer=model+"/model.int8.onnx",tokens=model+"/tokens.txt",num_threads=1)
clean=lambda t:sound(re.sub(r"[^\u4e00-\u9fff]","",t)); bad=0
for line in json.load(open(plan)):
    s=asr.create_stream(); s.accept_waveform(16000,pcm[int(line["start"]*16000):int((line["start"]+line["long"])*16000)]); asr.decode_stream(s)
    near=difflib.SequenceMatcher(None,clean(line["say"]),clean(s.result.text)).ratio(); bad+=near<.85; print(f"{'OK  ' if near>=.85 else 'FAIL'} {near:.0%}  {line['say']}  ->  {s.result.text}")
sys.exit(bad>0)
