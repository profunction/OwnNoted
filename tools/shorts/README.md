# Upright videos for TikTok

Everything runs on this computer: no account and no paid service. Needs Node 22, ffmpeg, Chrome and Python 3.13 with
`bpy==5.3.1 numpy sherpa-onnx pypinyin`.

| File | What it does |
| --- | --- |
| `live.py` | A film that calls people into a live sale: hook, scene, points, price, call. Copy `example.json` for another product. |
| `solid.py` | Phones, coins, books and the mark as solid things on a clear background, made with Blender. |
| `promo.py` | The OwnNoted film, with the pictures from `solid.py` joined as `day`, `money`, `books` and `end` `.webm`. |
| `night.py` | A story in fifteen seconds: 3:07, everything forgotten at once, then quiet. Uses `clock` and `forgot` from `solid.py` too. |
| `check.py` | Checks size, length, loudness, black, empty and frozen pictures, and listens to every spoken line. Fails if one is wrong. |

```sh
mkdir -p live/assets   # with NotoSansSC-Bold.otf, gsap.min.js and the product's picture
python live.py example.json <voices> live
npx hyperframes render live -o live.mp4 -f 30
python check.py live.mp4 live/plan.json <listening model>
```

The voice is `matcha-icefall-zh-en` with `vocos-16khz-univ.onnx`, and the listening model is
`sherpa-onnx-paraformer-zh-small-2024-03-09`, all from the releases of
[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). [HyperFrames](https://github.com/heygen-com/hyperframes) is Apache-2.0.

The old price, the offer and what the product can do must be true. `example.json` is made up and marked as an example.
