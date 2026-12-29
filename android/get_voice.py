"""Put the natural Chinese voice into android/app/voice, from where Gradle takes it into the app."""
from pathlib import Path
import hashlib, shutil, subprocess, sys, tarfile

HERE = Path(__file__).parent
SOURCE = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
FILES = [("tts-models/matcha-icefall-zh-en.tar.bz2", "271b804af570400d3bcdcb53bf6e53cc9f75180ee763b9f13eb5eaf2b0d086ef"),
         ("vocoder-models/vocos-16khz-univ.onnx", "b599142a1fb8ff03de3e84ac35ff537c619e56f4267a6fe894851a42844acf9e")]
WANTED = ("model-steps-3.onnx", "lexicon.txt", "tokens.txt", "README.md")


def get(name, sha, folder):
    file = folder / Path(name).name
    if not file.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "4", "--retry-all-errors", "-o", str(file), SOURCE + name], check=True)
    found = hashlib.sha256(file.read_bytes()).hexdigest()
    if found != sha:
        raise SystemExit(f"{file} is not the expected file: {found}")
    return file


cache = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "build" / "voice"
cache.mkdir(parents=True, exist_ok=True)
model, vocoder = (get(*file, cache) for file in FILES)
target = HERE / "app" / "voice" / "voice"
shutil.rmtree(target, ignore_errors=True)
target.mkdir(parents=True)
with tarfile.open(model, "r:bz2") as archive:
    for member in archive:
        name = Path(member.name)
        if member.isfile() and len(name.parts) == 2 and name.name in WANTED:
            with archive.extractfile(member) as source, (target / name.name).open("wb") as output:
                shutil.copyfileobj(source, output)
shutil.copy(vocoder, target / vocoder.name)
shutil.copy(HERE.parent / "desktop" / "notices" / "reading-voices.txt", target / "NOTICE.txt")
missing = [name for name in WANTED if not (target / name).is_file()]
if missing:
    raise SystemExit(f"Voice files missing: {missing}")
print("Voice ready:", sum(file.stat().st_size for file in target.iterdir()) // 1_000_000, "MB")
