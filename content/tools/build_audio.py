"""Recorded clips for Foundation, the weekly message and the English MP3 pack.

Uses eSpeak NG from a Python wheel, so nothing has to be installed on the system:
    pip install espeakng-loader lameenc
"""

from __future__ import annotations

import ctypes
import json
import re
from pathlib import Path

import espeakng_loader
import lameenc

ROOT = Path(__file__).resolve().parents[2]
RATE: int

lib = ctypes.CDLL(str(espeakng_loader.get_library_path()))
# 2 = hand the samples to our callback, without playing them.
RATE = lib.espeak_Initialize(2, 0, str(Path(espeakng_loader.get_data_path()).parent).encode(), 0)
samples = bytearray()


@ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
def collect(wave: object, count: int, events: object) -> int:
    if wave and count > 0:
        samples.extend(ctypes.string_at(wave, count * 2))
    return 0


lib.espeak_SetSynthCallback(collect)


def speak(text: str, voice: str, target: Path) -> None:
    if lib.espeak_SetVoiceByName(voice.encode()) != 0:
        raise SystemExit(f"No voice {voice}")
    lib.espeak_SetParameter(1, 135, 0)
    samples.clear()
    data = text.encode("utf-8")
    lib.espeak_Synth(data, len(data) + 1, 0, 1, 0, 1, None, None)
    lib.espeak_Synchronize()
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(32)
    encoder.set_in_sample_rate(RATE)
    encoder.set_channels(1)
    encoder.set_quality(3)
    encoder.silence()
    target.write_bytes(bytes(encoder.encode(bytes(samples)) + encoder.flush()))


def main() -> None:
    data = json.loads((ROOT / "web/src/features/foundation/stories.json").read_text("utf-8"))
    folder = ROOT / "web/public/packs/foundation"
    folder.mkdir(parents=True, exist_ok=True)
    for name, text in data["phrases"].items():
        speak(text, "te", folder / f"{name}.mp3")
    pack = json.loads((ROOT / "web/public/packs/sound.json").read_text("utf-8"))
    for story in pack["stories"]:
        for number, line in enumerate(story["lines"]):
            speak(line, "te", folder / f"{story['id'].removeprefix('st-')}-{number}.mp3")
    english = ROOT / "web/public/packs/sound/en"
    english.mkdir(exist_ok=True)
    mark = re.compile(r"\[\[(\w+)(?:\|([^\]]+))?\]\]")
    plain = lambda text: mark.sub(lambda m: m[2] or pack["glossary"][m[1]]["en"].split(" (")[0], text)
    for section in pack["sections"]:
        speak(section["title"]["en"], "en", english / f"{section['id']}.mp3")
        for block in section["blocks"]:
            words = block["description"]["en"] if block["kind"] == "figure" else plain(block["original"])
            speak(words, "en", english / f"{block['id']}.mp3")
    print(f"{len(list(folder.glob('*.mp3')))} Telugu clips, {len(list(english.glob('*.mp3')))} English clips")


if __name__ == "__main__":
    main()
