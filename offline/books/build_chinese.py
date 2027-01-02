"""Turn the English-Chinese dictionary of the app round, so that a Chinese word in a book has an English meaning offline.

Reads only files that are already in public/extras. Run it again after build_books.py.
"""
from collections import Counter, defaultdict
from pathlib import Path
import json
import math
import re
import zlib

EXTRAS = Path(__file__).resolve().parents[2] / "public" / "extras"
unpack = lambda name: zlib.decompress((EXTRAS / f"{name}.packed").read_bytes(), -15).decode()
# Forms of another word say nothing new, and these are not everyday English.
FORM = re.compile(r"的(?:过去|复数|名词复数|第三人称|现在分词|比较级|最高级|变形|缩写)|=|\bpl\b")
# Old and very common words that an English-Chinese dictionary seldom gives alone.
CLASSIC = dict(line.split(" ", 1) for line in """
之 of; it, him, them; to go
乎 (asks a question); in, than
者 the one who; that which
也 (ends a statement); also
矣 (it is done); indeed
焉 here, in it; how
哉 (exclamation)
而 and; but; and then
以 by, with; in order to; because
於 in, at, to; than
于 in, at, to; than
其 his, her, its, their; that
所 that which; place
为 to do, to be; for
曰 said
云 says; cloud
吾 I, my
余 I; surplus
汝 you
尔 you; thus
彼 that; he
此 this
是 to be; this; right
非 not; wrong
无 without, nothing
勿 do not
莫 none; do not
未 not yet
弗 not
不 not, no
毋 do not
则 then; rule
即 then, at once; that is
乃 then; is
若 if; like
如 like, as; if
虽 although
故 so, therefore; old
孰 who, which
何 what, why
安 peace, calm; how
岂 how could
盖 because; for; cover
夫 man, husband; now (opens a sentence)
皆 all
亦 also
犹 still; like
既 already; since
仁 kindness, humanity
义 what is right, duty
礼 courtesy, ritual, proper conduct
智 wisdom
信 trust, honesty; to believe; letter
忠 loyalty
孝 respect for parents
悌 respect for elder brothers
恕 forgiveness, consideration for others
德 virtue; inner power
道 the way; path; to say
善 good, goodness; good at
恶 evil; to hate
美 beautiful
君 ruler; you (polite)
臣 minister, official
民 the people
士 scholar, gentleman; soldier
圣 holy, wise
贤 able and good person
王 king
侯 lord
公 duke; public
子 son, child; Master (title)
君子 a noble person, a gentleman
小人 a petty person
圣人 a sage
天下 all under heaven, the world
万物 all things
百姓 the common people
天 heaven, sky; day
地 earth, ground
人 person, people
心 heart, mind
性 nature, character
命 life; fate; order
气 breath, air; energy
阴 shade, the dark side
阳 sun, the bright side
学 to learn, to study
习 to practise; habit
思 to think
知 to know
言 word; to speak
行 to act, to walk; conduct
闻 to hear
见 to see
问 to ask
教 to teach
师 teacher; army
友 friend
朋 friend
己 oneself
身 body; oneself
家 home, family
国 country, state
邦 state, country
政 government
治 to govern; order
乱 disorder
兵 soldier, weapon, war
战 battle, to fight
死 to die
生 to be born, to live; life
存 to exist, to keep
亡 to perish, to lose
得 to get, to gain
失 to lose
利 profit, benefit; sharp
害 harm
富 rich
贵 noble, precious
贫 poor
贱 low, humble
欲 desire; to want
乐 joy; music
忧 worry, sorrow
怒 anger
哀 grief
喜 delight
爱 to love
敬 respect
畏 to fear
上 above, up; superior
下 below, down
中 middle, in
大 great, big
小 small
多 many, much
少 few, little; young
长 long; to grow; elder
短 short
高 high
深 deep
远 far
近 near
古 ancient
今 now, today
昔 in the past
日 sun; day
月 moon; month
年 year
时 time; hour
春 spring
夏 summer
秋 autumn
冬 winter
风 wind; custom
雨 rain
山 mountain
水 water
火 fire
木 tree, wood
金 gold, metal
土 soil, earth
江 river
河 river
海 sea
花 flower
草 grass
鸟 bird
鱼 fish
马 horse
牛 ox, cow
我 I, me
你 you
他 he, him
她 she, her
它 it
们 (more than one person)
的 of; 's
了 (it has happened)
着 (going on now)
在 in, at; to be there
有 to have; there is
没 not, have not
和 and, with; harmony
与 and, with; to give
就 then, at once
都 all; capital city
要 to want, must
会 can, will; meeting
能 can, to be able
可 can, may
到 to arrive; to
来 to come
去 to go
说 to say, to speak
看 to look, to read
想 to think; to want
这 this
那 that
个 (counts things or people)
一 one
二 two
三 three
四 four
五 five
六 six
七 seven
八 eight
九 nine
十 ten
百 hundred
千 thousand
万 ten thousand; all
很 very
好 good
明 bright, clear; to understand
吃饭 to eat, to have a meal
明月 the bright moon
疑 to doubt, to suspect
举 to lift, to raise
低 low; to lower
头 head
床 bed
光 light
故 so, therefore; old
乡 home village
说 to say, to speak; joy (old writing)
温 to review; warm
新 new
朝 morning; dynasty
夕 evening
志 aim, will
养 to raise, to support
食 food; to eat
衣 clothes
酒 wine
饮 to drink
坐 to sit
起 to rise
归 to return
客 guest; traveller
独 alone
空 empty; sky
白 white
黄 yellow
青 green, blue
红 red
黑 black
东 east
西 west
南 south
北 north
""".strip().splitlines())

entries = [line.split("\t", 2) for line in unpack("dictionary").split("\n")]
used = Counter()
for file in EXTRAS.glob("book-*.packed"):
    text = " ".join(json.loads(unpack(file.stem)))
    if len(re.findall(r"[a-z]", text[:4000])) > 2000:
        used.update(re.findall(r"[a-z]+(?:['-][a-z]+)*", text.lower()))
found = defaultdict(dict)
for word, _, meaning in entries:
    if FORM.search(meaning) or len(word) < 2 or used[word] < 3:
        continue
    meaning = re.sub(r"\[[^\]]*\]|\([^)]*\)|（[^）]*）", "", meaning)
    for part in meaning.split("；"):
        kind = re.match(r"\s*([a-z]+)\.", part)
        for place, sense in enumerate(filter(None, re.split(r"[,，;、\s]+|\b[a-z]+\.", part))):
            sense = sense.replace("...", "")
            for name in {sense, re.sub(r"[的地]$", "", sense)}:
                if re.fullmatch(r"[\u4e00-\u9fff]{1,8}", name):
                    # A common word whose first meaning this is comes first.
                    score = math.log(used[word] + 2) / (1 + 2 * place) * (1 if name == sense else 0.7) * (0.7 if re.search(r"人名|地名|姓氏", part) else 1)
                    found[name][word] = max(score, found[name].get(word, 0))
rows = {name: ", ".join(sorted(words, key=lambda word: (-words[word], word))[:5]) for name, words in found.items()}
rows.update(CLASSIC)
packer = zlib.compressobj(9, zlib.DEFLATED, -15)
packed = packer.compress("\n".join(f"{name}\t{rows[name]}" for name in sorted(rows)).encode()) + packer.flush()
(EXTRAS / "chinese-words.packed").write_bytes(packed)
print(len(rows), "Chinese words,", len(packed) // 1000, "kB")
