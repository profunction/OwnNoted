"""Build Mac zip from pinned Electron, Whisper and npm modules."""

import sys, json, plistlib, shutil, hashlib, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw
from speech_files import copy_speech

root = Path(__file__).resolve().parents[1]
cache = root / ".mac"
cache.mkdir(exist_ok=True)
out = root / "dist"
out.mkdir(exist_ok=True)


def run(*args, **kw):
    subprocess.run(args, check=True, **kw)


def download(url, sha):
    file = cache / url.split("/")[-1]
    if not file.exists():
        run("curl", "-fsSL", url, "-o", file)
    if hashlib.file_digest(file.open("rb"), "sha256").hexdigest() != sha:
        raise ValueError(file)
    return file


if sys.platform != "darwin":
    sys.exit("Use macOS with codesign and ditto to build verified Mac releases.")
arch = sys.argv[1]
hashes = {
    "arm64": "953b6663354bfe9cc51a2a75eb272d1f661a5c508bb0dab0f00cc94325d595ac",
    "x64": "437f2d5572d70ba33109620f246045075849a2042bc2f3c487cf04adb1f5752f",
}
electron = download(
    f"https://github.com/electron/electron/releases/download/v45.8.1/electron-v45.8.1-darwin-{arch}.zip",
    hashes[arch],
)
model = download(
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-base.tar.bz2",
    "911b2083efd7c0dca2ac3b358b75222660dc09fb716d64fbfc417ba6c99ff3de",
)
chinese_voice = download(
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/matcha-icefall-zh-en.tar.bz2",
    "271b804af570400d3bcdcb53bf6e53cc9f75180ee763b9f13eb5eaf2b0d086ef",
)
english_voice = download(
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_GB-cori-high.tar.bz2",
    "42922f07738fcde2e49eed4e959635692f73b933de35a6b7c1010162ff566292",
)
vocoder = download(
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/vocoder-models/vocos-16khz-univ.onnx",
    "b599142a1fb8ff03de3e84ac35ff537c619e56f4267a6fe894851a42844acf9e",
)
work = Path(tempfile.mkdtemp(dir=cache))
run("ditto", "-xk", electron, work)
app = work / "OwnNoted.app"
(work / "Electron.app").rename(app)
contents = app / "Contents"
res = contents / "Resources"
(res / "default_app.asar").unlink()
data = res / "app"
data.mkdir()
for name in ["main.cjs", "storage.cjs", "voice.cjs", "speech.cjs", "social.cjs", "package.json", "package-lock.json"]:
    shutil.copy(root / "desktop" / name, data / name)
shutil.copytree(root / "desktop/notices", data / "notices")
for name in ["LICENSE", "LICENSES.chromium.html"]:
    shutil.copy(work / name, data / "notices" / name)
shutil.copytree(root / "public", data / "public")
run(
    "npm",
    "ci",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "--os=darwin",
    "--cpu=" + arch,
    cwd=data,
)
assert (
    data / "node_modules" / ("sherpa-onnx-darwin-" + arch) / "sherpa-onnx.node"
).is_file()
model_dir = cache / "sherpa-onnx-whisper-base"
if not model_dir.exists():
    run("tar", "-xjf", model, "-C", cache)
(data / "model").mkdir()
for name in ["base-encoder.int8.onnx", "base-decoder.int8.onnx", "base-tokens.txt"]:
    shutil.copy(model_dir / name, data / "model" / name)
copy_speech(chinese_voice, english_voice, vocoder, data / "speech")
info = contents / "Info.plist"
meta = plistlib.load(info.open("rb"))
version = json.loads((data / "package.json").read_text())["version"]
meta.pop("ElectronAsarIntegrity", None)
meta.update(
    CFBundleDisplayName="OwnNoted",
    CFBundleName="OwnNoted",
    CFBundleIdentifier="com.profunction.ownnoted",
    CFBundleVersion=version,
    CFBundleShortVersionString=version,
    LSApplicationCategoryType="public.app-category.productivity",
    NSMicrophoneUsageDescription="仅在你开始录音时使用麦克风，语音在 Mac 上转为笔记。",
)
plistlib.dump(meta, info.open("wb"))
icon = Image.new("RGBA", (1024, 1024))
d = ImageDraw.Draw(icon)
d.rounded_rectangle((60, 60, 964, 964), 205, "#134d42")
d.rounded_rectangle((294, 240, 790, 825), 90, "#bcf195")
d.rounded_rectangle((230, 182, 726, 770), 90, "#fff9dc")
for i, w in enumerate([320, 320, 208]):
    y = 348 + 105 * i
    d.rounded_rectangle((316, y, 316 + w, y + 48), 22, "#176b57")
icon.save(res / "electron.icns")
# Validate signed resources before and after the same archive round trip as Finder.
for binary in (data / "node_modules").rglob("*"):
    if binary.suffix in (".node", ".dylib") and binary.is_file():
        run("codesign", "--force", "--sign", "-", binary)
run("codesign", "--force", "--deep", "--sign", "-", app)
run("codesign", "--verify", "--deep", "--strict", app)
dest = out / f"OwnNoted-{version}-Mac-{arch}.zip"
tmp = work / dest.name
run("ditto", "-c", "-k", "--sequesterRsrc", "--keepParent", app, tmp)
check = work / "check"
run("ditto", "-xk", tmp, check)
run("codesign", "--verify", "--deep", "--strict", check / app.name)
tmp.replace(dest)
print(dest)
