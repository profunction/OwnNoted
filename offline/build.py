from pathlib import Path
import base64,re,zipfile
here=Path(__file__).resolve().parent
public=here.parent/'public'
dist=here.parent/'dist'
dist.mkdir(exist_ok=True)
html=(public/'index.html').read_text()
html=re.sub(r'<link rel="stylesheet" href="([^"]+)" />',
            lambda m:'<style>'+(public/m[1]).read_text()+'</style>',html)
html=html.replace('<main>', '''<details id="offlineBackup" style="width:94%;max-width:1480px;margin:10px auto;font-size:12px;color:#617594">
<summary style="cursor:pointer">离线版 · 备份与恢复</summary>
<p>仅保存在此浏览器中。请用 Chrome 普通窗口打开，避免清除网站数据或移动文件。重要记录请导出备份。备份含图片和正文，请妥善保管。</p>
<p>语音输入可在文本框中使用 Mac 的「编辑 → 开始听写」。计时期间请保持页面打开和电脑唤醒。</p>
<button id="backup">导出备份</button> <button id="restore">恢复备份</button> <a href="https://github.com/TypeCellOS/BlockNote" target="_blank" rel="noopener noreferrer">BlockNote · MPL-2.0</a><input id="archive" type="file" hidden accept=".json">
</details><main>''')
html=html.replace('<meta charset="utf-8" />','''<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">''')
for name, kind in (('jarvis-orb.webp', 'image/webp'), ('jarvis-orb.webm', 'video/webm')):
    html = html.replace(f'"{name}"', f'"data:{kind};base64,{base64.b64encode((public / name).read_bytes()).decode()}"')
for asset in ('pdfjs', 'pdfjs-worker'):
    marker = f'<script id="{asset}-inline" type="text/plain">'
    code = (public / 'vendor' / f'{asset}.mjs').read_text()
    if re.search(r'</script', code, re.IGNORECASE):
        raise ValueError(f'{asset} contains a script closing tag')
    html = html.replace(marker, marker + code)
def inline(m):
    name=m[1]
    if name=="voice.js":return ""
    code=(public/name).read_text()
    if name=='agents.js':
        code=(here/'store.js').read_text()+'\n'+code
        code=code.replace('src="/api/photo/${encodeURIComponent(id)}"','data-picture="${encodeURIComponent(id)}"')
        start=code.index('    img.src = pic.raw')
        end=code.index('    b.append(img',start)
        code=code[:start]+'''    if(pic.raw) img.src="data:image/jpeg;base64,"+pic.raw
    else loadImage(img,pic.id)
'''+code[end:]
    if name=='app.js':
        code=code.replace('fetch("/api/state"', 'offlineRequest("/api/state"').replace('● 已同步','● 本机储存').replace('连接中断','无法储存，请使用 Chrome 普通窗口')
        code=code.replace('zoom.detach();','document.querySelectorAll("img[data-picture]").forEach(img=>loadImage(img,decodeURIComponent(img.dataset.picture)));zoom.detach();')
    return '<script>'+code.replace('</script','<\\/script')+'\n</script>'
html=re.sub(r'<script src="([^"]+)"></script>',inline,html)
html+='\n<!--'+ '\n'.join(f.read_text() for f in sorted((public/'vendor').glob('*.LICENSE')))+'-->'
out=dist/'OwnNoted.html'
out.write_text(html)
with zipfile.ZipFile(dist/'OwnNoted-Offline.zip','w',zipfile.ZIP_DEFLATED) as z:
 z.write(out,out.name)
