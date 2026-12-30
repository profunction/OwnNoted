"""Assemble the OwnNoted Windows x64 distribution from pinned dependencies."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import zipfile

from PIL import Image, ImageDraw
from speech_files import copy_speech

ROOT = Path(__file__).resolve().parents[1]
DESKTOP = ROOT / "desktop"
CACHE = ROOT / ".windows"
OUTPUT = ROOT / "dist"
ELECTRON_VERSION = "45.8.1"
ELECTRON_SHA256 = "79952d052efe63056a11e868b1261585222a2bad42591d92ee90e7c0e10d1178"
MODEL_SHA256 = "911b2083efd7c0dca2ac3b358b75222660dc09fb716d64fbfc417ba6c99ff3de"
SPEECH_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
SPEECH_FILES = (
    ("tts-models/matcha-icefall-zh-en.tar.bz2", "271b804af570400d3bcdcb53bf6e53cc9f75180ee763b9f13eb5eaf2b0d086ef"),
    ("tts-models/vits-piper-en_GB-cori-high.tar.bz2", "42922f07738fcde2e49eed4e959635692f73b933de35a6b7c1010162ff566292"),
    ("vocoder-models/vocos-16khz-univ.onnx", "b599142a1fb8ff03de3e84ac35ff537c619e56f4267a6fe894851a42844acf9e"),
)
MODEL_NAME = "sherpa-onnx-whisper-base"
MODEL_FILES = ("base-encoder.int8.onnx", "base-decoder.int8.onnx", "base-tokens.txt")


def download(url, expected):
    file = CACHE / url.rsplit("/", 1)[-1]
    if not file.exists():
        partial = file.with_suffix(file.suffix + ".partial")
        subprocess.run(["curl.exe" if shutil.which("curl.exe") else "curl",
                        "-fsSL", "--retry", "3", url, "-o", str(partial)], check=True)
        partial.replace(file)
    with file.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"SHA-256 mismatch for {file.name}")
    return file


def copy_model(model, target):
    target.mkdir()
    with tarfile.open(model, "r:bz2") as archive:
        for member in archive:
            name = member.name.removeprefix("./")
            if name in {f"{MODEL_NAME}/{file}" for file in MODEL_FILES}:
                output = target / Path(name).name
            elif name == f"{MODEL_NAME}/test_wavs/0.wav":
                output = CACHE / "test-speech.wav"
            else:
                continue
            with archive.extractfile(member) as source, output.open("wb") as destination:
                shutil.copyfileobj(source, destination)
    if not all((target / file).is_file() for file in MODEL_FILES):
        raise RuntimeError("Incomplete Whisper model")


def make_icon(destination):
    icon = Image.new("RGBA", (256, 256))
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle((8, 8, 248, 248), radius=53, fill="#304ca0")
    draw.rounded_rectangle((74, 53, 197, 211), radius=19, fill="#c7d7ff")
    draw.rounded_rectangle((57, 43, 183, 197), radius=19, fill="#fff9dc")
    for y, width in ((89, 76), (117, 76), (145, 53)):
        draw.rounded_rectangle((81, y, 81 + width, y + 11), radius=5, fill="#304ca0")
    icon.save(destination)


def main():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(exist_ok=True)
    electron = download(
        f"https://github.com/electron/electron/releases/download/v{ELECTRON_VERSION}/electron-v{ELECTRON_VERSION}-win32-x64.zip",
        ELECTRON_SHA256,
    )
    model = download(
        f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{MODEL_NAME}.tar.bz2",
        MODEL_SHA256,
    )
    bundle = CACHE / "OwnNoted"
    if bundle.exists():
        shutil.rmtree(bundle)
    bundle.mkdir()
    with zipfile.ZipFile(electron) as archive:
        archive.extractall(bundle)
    (bundle / "electron.exe").rename(bundle / "OwnNoted.exe")
    shutil.copy2(DESKTOP / "Install-Ollama-for-OwnNoted.cmd", bundle)
    (bundle / "resources" / "default_app.asar").unlink()
    app = bundle / "resources" / "app"
    app.mkdir()
    for file in ("main.cjs", "storage.cjs", "voice.cjs", "speech.cjs", "social.cjs", "package.json", "package-lock.json"):
        shutil.copy2(DESKTOP / file, app)
    shutil.copytree(ROOT / "public", app / "public")
    shutil.copytree(DESKTOP / "notices", app / "notices")
    make_icon(app / "ownnoted.ico")
    npm = shutil.which("npm.cmd") or shutil.which("npm")
    subprocess.run([npm, "ci", "--ignore-scripts", "--no-audit", "--no-fund",
                    "--os=win32", "--cpu=x64"], cwd=app, check=True)
    native = app / "node_modules" / "sherpa-onnx-win-x64"
    if not (native / "sherpa-onnx.node").is_file() or not (native / "onnxruntime.dll").is_file():
        raise RuntimeError("Windows speech runtime was not installed")
    copy_model(model, app / "model")
    copy_speech(*(download(SPEECH_URL + name, sha) for name, sha in SPEECH_FILES), app / "speech")
    version = json.loads((app / "package.json").read_text())["version"]
    archive_name = f"OwnNoted-{version}-Windows-x64-Portable"
    shutil.make_archive(str(OUTPUT / archive_name), "zip", CACHE, "OwnNoted")
    print(f"dist/{archive_name}.zip")


if __name__ == "__main__":
    main()
