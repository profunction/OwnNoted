"""Cut the film together: python tools/film_cut.py <frames folder> <voice folder> <font> <output.mp4>
Needs numpy, Pillow and ffmpeg. The music is made here, note by note, so nothing has to be licensed."""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

frames, voices, font, output = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
RATE, FPS, FADE = 48000, 24, 12
WIDE, HIGH, BAR = 1920, 1080, 138
SHOTS = [("chaos", 120, "事情太多，写在太多地方，最后还是忘了。", "Too much to do, noted in too many places, and still forgotten."),
         ("gather", 120, "OwnNoted，把它们收进一本随身生活本。", "OwnNoted brings it all into one notebook you carry."),
         ("day", 132, "说一句话，就排好一天，准时提醒你。", "Say one sentence. Your day is planned, and you are reminded on time."),
         ("money", 120, "每天花多少，还剩多少，一看就知道。", "See what you spent today and what is left."),
         ("idea", 144, "一个想法，长出分支，变成可以做的计划。", "One idea grows branches and becomes a plan."),
         ("books", 132, "等车的时候，也能读几页好书。", "Read a few good pages while you wait."),
         ("end", 132, "不用账号，没有网络也能用。你的随身生活本。", "No account needed. Works offline. Your notebook for life.")]
starts, at = [], 0
for _, length, *_ in SHOTS:
    starts.append(at)
    at += length - FADE
total = at + FADE
seconds = total / FPS + 1.5


def tone(pitch, length, attack, release, parts):
    t = np.arange(int(length * RATE)) / RATE
    hz = 440 * 2 ** ((pitch - 69) / 12)
    sound = sum(loud * np.sin(2 * np.pi * hz * part * t * (1 + shift)) for part, loud, shift in parts)
    return sound * np.minimum(1, t / attack) * np.minimum(1, (length - t) / release).clip(0)


def lay(track, sound, second, loud, pan=0.):
    first = int(second * RATE)
    sound = sound[:max(0, track.shape[0] - first)]
    track[first:first + len(sound), 0] += sound * loud * (1 - pan) ** .5
    track[first:first + len(sound), 1] += sound * loud * (1 + pan) ** .5


music, dice = np.zeros((int(seconds * RATE), 2)), np.random.default_rng(5)
# Uneasy at first, then it opens into D major when the notes come together.
chords = [(38, 57, 60, 65), (38, 57, 62, 66), (43, 59, 62, 67), (45, 57, 61, 64), (47, 59, 62, 66), (43, 59, 62, 69), (38, 57, 62, 66)]
soft = [(1, 1, 0), (1, .7, .0025), (1, .7, -.0025), (2, .28, .001), (3, .10, 0)]
bell = [(1, 1, 0), (2, .45, 0), (3, .16, 0), (4.02, .07, 0)]
for index, ((name, length, *_), chord) in enumerate(zip(SHOTS, chords)):
    begin, last = starts[index] / FPS, length / FPS + (3 if index == len(SHOTS) - 1 else 1.2)
    for voice, pitch in enumerate(chord):
        lay(music, tone(pitch, last, 1.1, 1.4, soft), max(0, begin - .3), .055 if voice else .11, (voice - 1.5) * .35)
    if index:
        rise = [chord[1] + 12, chord[2] + 12, chord[3] + 12, chord[2] + 24, chord[3] + 12, chord[2] + 12, chord[1] + 12, chord[3] + 12]
        for step in range(int(length / FPS / .42)):
            pluck = tone(rise[step % 8], 1.7, .006, 1.65, bell) * np.exp(-np.arange(int(1.7 * RATE)) / RATE * 2.6)
            lay(music, pluck, begin + step * .42, .05 + .008 * min(index, 4), (-.5, .5, -.2, .3)[step % 4])
        # A low drum on every cut.
        t = np.arange(int(1.6 * RATE)) / RATE
        lay(music, np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3.2), begin + .1, .34)
        swell = dice.normal(size=int(1.1 * RATE))
        swell = np.convolve(swell, np.ones(40) / 40, "same") * np.linspace(0, 1, len(swell)) ** 3
        lay(music, swell, begin - 1, .30)
# A hall made of fading noise.
tail = dice.normal(size=(int(2.4 * RATE), 2)) * np.exp(-np.arange(int(2.4 * RATE)) / RATE * 2.4)[:, None]
size = 1 << int(np.ceil(np.log2(len(music) + len(tail))))
hall = np.stack([np.fft.irfft(np.fft.rfft(music[:, side], size) * np.fft.rfft(tail[:, side], size), size)[:len(music)] for side in (0, 1)], 1)
music += hall / np.abs(hall).max() * np.abs(music).max() * .32

speech, duck = np.zeros_like(music), np.ones(len(music))
lines = []
for index, begin in enumerate(starts):
    with wave.open(str(voices / f"{index}.wav")) as file:
        rate, sound = file.getframerate(), np.frombuffer(file.readframes(file.getnframes()), np.int16) / 32768
    sound = np.interp(np.arange(int(len(sound) * RATE / rate)) * rate / RATE, np.arange(len(sound)), sound)
    room = SHOTS[index][1] / FPS
    second = begin / FPS + max(.25, min(.6, (room - len(sound) / RATE) / 2))
    lay(speech, sound / np.abs(sound).max(), second, .62)
    lines.append((second, second + len(sound) / RATE))
    first, last = int(second * RATE), int((second + len(sound) / RATE) * RATE)
    duck[first:last] = .5
duck = np.convolve(duck, np.ones(9600) / 9600, "same")
mix = music / np.abs(music).max() * .62 * duck[:, None] + speech
fade = int(1.4 * RATE)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = np.tanh(mix * 1.05) * .92


def still(shot, frame):
    return Image.open(frames / f"{SHOTS[shot][0]}-{frame:04}.png").convert("RGB")


big, small = ImageFont.truetype(font, 42), ImageFont.truetype(font, 26)


def words(line, second):
    """Two lines of subtitles in the black bar below the picture."""
    begin, last = lines[line]
    clear = max(0, min(1, (second - begin + .15) / .3, (last + .5 - second) / .3))
    if not clear:
        return None
    strip = Image.new("RGB", (WIDE, BAR))
    pen = ImageDraw.Draw(strip)
    for text, face, high, tone_ in ((SHOTS[line][2], big, 12, 255), (SHOTS[line][3], small, 74, 175)):
        pen.text(((WIDE - pen.textlength(text, font=face)) / 2, high), text, font=face, fill=(int(tone_ * clear),) * 3)
    return strip


with tempfile.TemporaryDirectory() as folder:
    sound = Path(folder) / "sound.wav"
    with wave.open(str(sound), "wb") as file:
        file.setnchannels(2), file.setsampwidth(2), file.setframerate(RATE)
        file.writeframes((mix.clip(-1, 1) * 32767).astype("<i2").tobytes())
    film = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDE}x{HIGH}", "-r", str(FPS), "-i", "-", "-i", str(sound),
                             "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", output], stdin=subprocess.PIPE)
    picture_high, grain = HIGH - 2 * BAR, [dice.normal(0, 2.2, (HIGH - 2 * BAR, WIDE, 1)) for _ in range(6)]
    y, x = np.mgrid[-1:1:picture_high * 1j, -1:1:WIDE * 1j]
    edge = (1 - .26 * (x * x * .7 + y * y * .5) ** 1.4)[..., None]
    for frame in range(int(seconds * FPS)):
        shot = max(index for index, begin in enumerate(starts) if begin <= min(frame, total - 1))
        inside = min(frame - starts[shot], SHOTS[shot][1] - 1)
        picture = still(shot, inside)
        if shot and inside < FADE:
            picture = Image.blend(still(shot - 1, SHOTS[shot - 1][1] - FADE + inside), picture, (inside + 1) / (FADE + 1))
        shade = np.asarray(picture.resize((WIDE, picture_high), Image.LANCZOS), np.float32) * edge + grain[frame % 6]
        shade *= min(1, (frame + 1) / 20, max(0, (seconds * FPS - frame) / 30))
        page = np.zeros((HIGH, WIDE, 3), np.uint8)
        page[BAR:HIGH - BAR] = shade.clip(0, 255)
        text = next((strip for line in range(len(SHOTS)) if (strip := words(line, frame / FPS))), None)
        if text:
            page[HIGH - BAR:] = np.asarray(text)
        film.stdin.write(page.tobytes())
    film.stdin.close()
    if film.wait():
        raise SystemExit("ffmpeg failed")
print(f"{output}: {seconds:.1f} s")
