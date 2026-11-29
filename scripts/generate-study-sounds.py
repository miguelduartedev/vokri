"""Render Vokri's acoustic cues from pinned CC0 recordings (Python stdlib only)."""
import argparse
from io import BytesIO
from math import cos, exp, pi, sqrt, tau
from pathlib import Path
from struct import pack
from urllib.parse import quote
from urllib.request import urlopen
import wave

RATE = 44100
OUTPUT = Path(__file__).resolve().parents[1] / "assets/sounds"
LIBRARY = "https://raw.githubusercontent.com/sgossner/VCSL/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/"
PIANO = "Chordophones/Zithers/Upright Piano, Knight/Sustains/Player_vl1_rr1_"
WOOD = "Idiophones/Struck Idiophones/"
# Original recording, milliseconds to trim before the acoustic attack, and tone filter in Hz.
SOURCES = {
    "tap": (WOOD + "Woodblock/wood_click_pp_rr2.wav", 33, 900),
    "mallet": (WOOD + "Marimba/Marimba_hit_Outrigger_F3_soft_01.wav", 5, 3700),
    "bar": (WOOD + "Balafon/Soft Mallet/EthnicXylo_softM_F3_vl1_rr1_Mid.wav", 6, 3100),
    "low_a": (PIANO + "A2.wav", 2, 1800),
    "cs": (PIANO + "C#3.wav", 2, 2650),
    "f": (PIANO + "F3.wav", 2, 2850),
    "a": (PIANO + "A3.wav", 2, 3000),
}

# Source, entrance, damper onset, full release (seconds), relative level, semitone shift.
# The marimba room microphones and the upright player's perspective supply the ambience.
CUES = {
    "reveal": (-31.5, [("bar", 0, .023, .158, 1, -5),
                        ("tap", .003, .024, .095, .12, -4)]),
    "knew-it": (-22.0, [("f", 0, .115, .350, .76, 0),
                        ("bar", 0, .050, .175, .12, 0),
                        ("a", .137, .185, .435, 1, 0)]),
    "almost": (-24.0, [("mallet", 0, .135, .365, 1, 0),
                       ("bar", .002, .050, .150, .15, 0)]),
    "again": (-24.5, [("low_a", 0, .082, .310, 1, 0)]),
    "complete": (-22.0, [("low_a", 0, .210, .530, .70, 0),
                         ("cs", .142, .245, .570, .79, -1),
                         ("f", .332, .320, .775, 1, 0),
                         ("mallet", .339, .295, .730, .19, 0)]),
}


def recording(name, source_dir):
    path, trim_ms, cutoff = SOURCES[name]
    if source_dir:
        data = (source_dir / Path(path).name).read_bytes()
    else:
        with urlopen(LIBRARY + quote(path), timeout=30) as response:
            data = response.read()
    with wave.open(BytesIO(data)) as wav:
        width = wav.getsampwidth()
        assert (wav.getnchannels(), wav.getframerate()) == (2, RATE) and width in (2, 3)
        wav.setpos(round(trim_ms * RATE / 1000))
        raw = wav.readframes(RATE)

    # Narrow the real stereo image for a phone speaker and soften the hardest hammer transients.
    frames = []
    alpha = 1 - exp(-tau * cutoff / RATE)
    left = right = 0.
    for i in range(0, len(raw), 2 * width):
        l = int.from_bytes(raw[i:i + width], "little", signed=True)
        r = int.from_bytes(raw[i + width:i + 2 * width], "little", signed=True)
        mid, side = (l + r) / 2, (l - r) * .27
        left += alpha * (mid + side - left)
        right += alpha * (mid - side - right)
        frames.append((left, right))
    peak = max(max(abs(l), abs(r)) for l, r in frames)
    return [(l / peak, r / peak) for l, r in frames]


def render(name, level_db, strikes, sources):
    length = max(round(start * RATE) + round(end * RATE) for _, start, _, end, _, _ in strikes)
    mix = [[0., 0.] for _ in range(length)]
    for source, start, hold, end, level, shift in strikes:
        frames = sources[source]
        speed = 2 ** (shift / 12)
        offset = round(start * RATE)
        for i in range(round(end * RATE)):
            t = i / RATE
            release = max(0, (t - hold) / (end - hold))
            attack = .013 if name == "reveal" else .0015
            gain = level * min(1, t / attack) * (.5 + .5 * cos(pi * release)) ** 1.7
            position = i * speed
            j = int(position)
            fraction = position - j
            for channel in (0, 1):
                x = frames[j][channel]
                y = frames[j + 1][channel]
                mix[offset + i][channel] += gain * (x + fraction * (y - x))

    # Match the prominent part of each gesture. Leave room for the woodblock's short crest.
    window = round(.050 * RATE)
    roll = highest = peak = 0.
    powers = [(l*l + r*r) / 2 for l, r in mix]
    for i, power in enumerate(powers):
        roll += power
        if i >= window:
            roll -= powers[i - window]
        highest = max(highest, roll)
        peak = max(peak, abs(mix[i][0]), abs(mix[i][1]))
    gain = min(10 ** (level_db / 20) / sqrt(highest / window), .36 / peak)
    with wave.open(str(OUTPUT / (name + ".wav")), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(b"".join(pack("<hh", round(l * gain * 32767), round(r * gain * 32767))
                                 for l, r in mix))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--source-dir", type=Path, help="Use local copies of the original WAVs by basename")
    args = cli.parse_args()
    sounds = {name: recording(name, args.source_dir) for name in SOURCES}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for cue, (level, notes) in CUES.items():
        render(cue, level, notes, sounds)
