"""Render Vokri's five original, mono 44.1 kHz wooden-tine study cues."""
from math import exp, sin, tau
from pathlib import Path
from struct import pack
import wave

ROOT = Path(__file__).resolve().parents[1] / "assets/sounds"
RATE = 44100

# Seconds, note (MIDI), relative strike strength and decay time.
CUES = {
    "reveal": (0.071, [(0, 79, 0.13, 0.014)]),
    "knew-it": (0.236, [(0, 74, 0.21, 0.046), (0.074, 81, 0.22, 0.047)]),
    "almost": (0.152, [(0, 69, 0.22, 0.036)]),
    "again": (0.187, [(0, 62, 0.24, 0.044)]),
    "complete": (0.535, [(0, 71, 0.18, 0.060), (0.091, 74, 0.20, 0.068),
                         (0.204, 79, 0.17, 0.076), (0.205, 67, 0.12, 0.088)]),
}


def tine(t, note, strike, decay):
    frequency = 440 * 2 ** ((note - 69) / 12)
    phase = tau * frequency * t
    attack = 1 - exp(-t / 0.0021)
    # The upper modes decay first, leaving a rounded fundamental and a quiet octave.
    body = sin(phase) + 0.26 * exp(-t / 0.043) * sin(2 * phase + 0.24)
    tap = 0.18 * exp(-t / 0.012) * sin(3.07 * phase + 0.6)
    return strike * attack * exp(-t / decay) * (body + tap)


def render(name, duration, notes):
    count = round(duration * RATE)
    voice = []
    for i in range(count):
        t = i / RATE
        sample = sum(tine(t - start, note, gain, decay)
                     for start, note, gain, decay in notes if t >= start)
        # A faint early reflection gives the note a small space without a reverb tail.
        voice.append(sample)
    samples = bytearray()
    delay = round(0.013 * RATE)
    for i, sample in enumerate(voice):
        if i >= delay:
            sample += 0.078 * voice[i - delay]
        fade = min(1, (count - i - 1) / (0.010 * RATE))
        assert abs(sample) < 0.8
        samples.extend(pack("<h", round(32767 * sample * fade)))
    with wave.open(str(ROOT / (name + ".wav")), "wb") as output:
        output.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        output.writeframes(samples)


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    for cue, (length, strikes) in CUES.items():
        render(cue, length, strikes)
