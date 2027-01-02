from pathlib import Path
import re, json, base64
root=Path(__file__).resolve().parent
dist=Path('dist')
runtime=next(Path('.mac/wasm').glob('sherpa-onnx-wasm-*/'))
model=Path('.mac/sherpa-onnx-whisper-base')
html=(dist/'OwnNoted.html').read_text().replace("script-src 'unsafe-inline';","script-src 'unsafe-inline' 'wasm-unsafe-eval' 'self' file:; worker-src blob:;")
html=html.replace('语音输入可在文本框中使用 Mac 的「编辑 → 开始听写」。','Whisper 本机转写 · 请把 Whisper.js 与本网页放在同一文件夹。')
voice=Path('public/voice.js').read_text()
voice=voice[voice.index('  for (const target'):].rstrip()[:-1]
voice=voice[:voice.index('          const r = await fetch')]+'          result.push(await transcribe(samples.slice(i, i+448000)));\n'+voice[voice.index('        }\n        const text = result'):]
voice=voice[:voice.index('        if (!(await (await fetch')]+voice[voice.index('        mic = await navigator'):]
voice=voice.replace('允许 OwnNoted','允许 Chrome，并检查网页麦克风权限')
(dist/'OwnNoted-Voice.html').write_text(html+'<script>'+ (root/'transcribe.js').read_text()+voice+'</script>')
files=[]
payload=bytearray()
for source,dest in [('tokens.txt','tokens.txt'),('decoder.int8.onnx','whisper-decoder.onnx'),('encoder.int8.onnx','whisper-encoder.onnx')]:
    start=len(payload)
    payload.extend((model/('base-'+source)).read_bytes())
    files.append(dict(filename='/'+dest,start=start,end=len(payload)))
main=next(runtime.glob('*main*.js')).read_text()
main,count=re.subn(r'loadPackage\(\{files:.*?remote_package_size:\d+\}\)',lambda m:'loadPackage('+json.dumps(dict(files=files,remote_package_size=len(payload)))+')',main)
assert count==1
with (dist/'Whisper.js').open('w') as out:
    out.write('window.whisperParts=[\n')
    def part(code):
        out.write(json.dumps(code+'\n')+',\n')
    part("function bytes(s){if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a}")
    for name,data in [('wasm',next(runtime.glob('*.wasm')).read_bytes()),('model',payload)]:
        part(f'const {name}=new Uint8Array({len(data)});')
        for i in range(0,len(data),3000000):
            encoded=base64.b64encode(data[i:i+3000000]).decode()
            part(f"{name}.set(bytes('{encoded}'),{i});")
    part((root/'worker.js').read_text())
    part((runtime/'sherpa-onnx-asr.js').read_text())
    part(main)
    out.write('];')
