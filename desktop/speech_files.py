"""Unpack the offline reading voices that speech.cjs loads."""
from pathlib import Path
import shutil
import tarfile

FILES = {
    "zh": ("model-steps-3.onnx", "lexicon.txt", "tokens.txt", "phone-zh.fst", "date-zh.fst", "number-zh.fst", "README.md"),
    "en": ("en_GB-cori-high.onnx", "tokens.txt", "MODEL_CARD"),
}


def copy_speech(chinese, english, vocoder, target):
    for language, archive_path in (("zh", chinese), ("en", english)):
        folder = target / language
        folder.mkdir(parents=True)
        with tarfile.open(archive_path, "r:bz2") as archive:
            for member in archive:
                name = Path(member.name)
                if member.isfile() and len(name.parts) == 2 and name.name in FILES[language]:
                    with archive.extractfile(member) as source, (folder / name.name).open("wb") as output:
                        shutil.copyfileobj(source, output)
        missing = [name for name in FILES[language] if not (folder / name).is_file()]
        if missing:
            raise RuntimeError(f"Voice files missing: {missing}")
    shutil.copy(vocoder, target / vocoder.name)
