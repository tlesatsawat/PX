#!/usr/bin/env python3
"""
Synthesizes 12 distinct 16-bit PCM WAV sound effects for the 6 new Story Campaign Bosses
in sfx/monsters/*.wav using layered FM, subtractive noise, pitch sweeps, and resonant echoes.
"""
import math
import random
import struct
import wave
from pathlib import Path

OUT_DIR = Path('/Users/chind/Desktop/pixel-legends-online/sfx/monsters')
SR = 22050


def write_wav(path: Path, samples):
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 29000.0 / max(1.0, peak)
    with wave.open(str(path), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        raw = bytearray()
        for s in samples:
            v = int(max(-32767, min(32767, s * scale)))
            raw += struct.pack('<h', v)
        wf.writeframes(bytes(raw))


def env_ad(t, dur, atk=0.02, rel=0.25):
    if t < atk:
        return t / max(1e-5, atk)
    if t > dur - rel:
        return max(0.0, (dur - t) / max(1e-5, rel))
    return 1.0


def synth_queen_ant_screech():
    dur = 0.72
    rng = random.Random(101)
    out = []
    phase = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        f = 920 + 620 * math.sin(2 * math.pi * 16 * t) - 480 * (t / dur)
        phase += 2 * math.pi * max(180, f) / SR
        fm = math.sin(phase + 2.4 * math.sin(2 * math.pi * 58 * t))
        chitter = (rng.random() * 2 - 1) * 0.25 * (0.5 + 0.5 * math.sin(2 * math.pi * 42 * t))
        out.append((fm * 0.75 + chitter) * env_ad(t, dur, 0.03, 0.22))
    return out


def synth_queen_ant_acid():
    dur = 0.78
    rng = random.Random(102)
    out = []
    lp = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        noise = rng.random() * 2 - 1
        lp = lp * 0.72 + noise * 0.28
        hiss = (noise - lp) * 0.7
        bubble = math.sin(2 * math.pi * (240 + 380 * ((i % 900) / 900.0)) * t) * 0.45
        out.append((hiss + bubble) * env_ad(t, dur, 0.02, 0.30))
    return out


def synth_pirate_cannon_blast():
    dur = 0.95
    rng = random.Random(201)
    out = []
    lp = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        # 3 rapid staggered cannon thuds!
        val = 0.0
        for off in (0.0, 0.14, 0.28):
            dt = t - off
            if dt >= 0:
                decay = math.exp(-dt * 7.5)
                boom = math.sin(2 * math.pi * (125 * math.exp(-dt * 6.0) + 38) * dt) * decay
                n = (rng.random() * 2 - 1)
                lp = lp * 0.85 + n * 0.15
                val += (boom * 0.9 + lp * 0.7 * math.exp(-dt * 5.2))
        out.append(val * 0.65)
    return out


def synth_pirate_laugh():
    dur = 0.95
    out = []
    for i in range(int(SR * dur)):
        t = i / SR
        # 4 deep booming "HA-HA-HA-HA!" bursts
        burst = max(0.0, math.sin(2 * math.pi * 4.4 * t))
        f0 = 135 - 32 * (t / dur) + 18 * burst
        sig = (math.sin(2 * math.pi * f0 * t) * 0.6 +
               math.sin(2 * math.pi * f0 * 2.02 * t) * 0.35 +
               math.sin(2 * math.pi * f0 * 3.05 * t) * 0.2)
        out.append(sig * (burst ** 1.4) * env_ad(t, dur, 0.02, 0.2))
    return out


def synth_sylphina_wind():
    dur = 0.88
    rng = random.Random(301)
    out = []
    lp1, lp2 = 0.0, 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        n = rng.random() * 2 - 1
        sw = 0.15 + 0.65 * math.sin(math.pi * t / dur)
        lp1 = lp1 * (1 - sw * 0.35) + n * (sw * 0.35)
        lp2 = lp2 * 0.92 + lp1 * 0.08
        chime = math.sin(2 * math.pi * (880 + 330 * math.sin(2 * math.pi * 3 * t)) * t) * 0.18
        out.append(((lp1 - lp2) * 1.4 + chime) * env_ad(t, dur, 0.10, 0.32))
    return out


def synth_sylphina_vine():
    dur = 0.68
    rng = random.Random(302)
    out = []
    for i in range(int(SR * dur)):
        t = i / SR
        whip = math.sin(2 * math.pi * (220 + 780 * ((t / dur) ** 1.8)) * t) * math.exp(-abs(t - 0.22) * 9.0)
        snap = (rng.random() * 2 - 1) * math.exp(-abs(t - 0.26) * 28.0) * 0.85
        rustle = (rng.random() * 2 - 1) * 0.25 * math.exp(-t * 3.5)
        out.append((whip * 0.75 + snap + rustle) * env_ad(t, dur, 0.01, 0.18))
    return out


def synth_mecha_laser():
    dur = 0.85
    out = []
    phase = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        if t < 0.22:
            # Charge-up whine
            f = 320 + 1800 * (t / 0.22)
            amp = 0.5 * (t / 0.22)
        else:
            # Piercing beam discharge
            dt = t - 0.22
            f = 1600 * math.exp(-dt * 2.2) + 210
            amp = 0.95 * math.exp(-dt * 2.6)
        phase += 2 * math.pi * f / SR
        saw = 2.0 * ((phase / (2 * math.pi)) % 1.0) - 1.0
        sig = (math.sin(phase) * 0.6 + saw * 0.4) * amp
        out.append(sig)
    return out


def synth_mecha_stomp():
    dur = 0.72
    rng = random.Random(402)
    out = []
    lp = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        sub = math.sin(2 * math.pi * (95 * math.exp(-t * 8.0) + 32) * t) * math.exp(-t * 4.5)
        clang = math.sin(2 * math.pi * 412 * t) * math.sin(2 * math.pi * 635 * t) * math.exp(-t * 11.0) * 0.45
        n = rng.random() * 2 - 1
        lp = lp * 0.88 + n * 0.12
        out.append((sub * 0.9 + clang + lp * 0.45 * math.exp(-t * 6.0)))
    return out


def synth_malakor_meteor():
    dur = 1.05
    rng = random.Random(501)
    out = []
    lp = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        n = rng.random() * 2 - 1
        lp = lp * 0.82 + n * 0.18
        if t < 0.40:
            # Falling whistle
            f = 780 - 540 * (t / 0.40)
            sig = math.sin(2 * math.pi * f * t) * 0.45 + lp * 0.35
        else:
            # Dark impact explosion
            dt = t - 0.40
            boom = math.sin(2 * math.pi * (110 * math.exp(-dt * 5.0) + 28) * dt) * math.exp(-dt * 3.2)
            sig = boom * 0.9 + lp * 0.85 * math.exp(-dt * 3.8)
        out.append(sig * env_ad(t, dur, 0.02, 0.2))
    return out


def synth_malakor_teleport():
    dur = 0.66
    out = []
    phase = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        f = 240 + 1150 * math.sin(math.pi * t / dur) + 120 * math.sin(2 * math.pi * 24 * t)
        phase += 2 * math.pi * f / SR
        sig = math.sin(phase) * 0.6 + math.sin(phase * 1.5) * 0.35
        out.append(sig * env_ad(t, dur, 0.04, 0.24))
    return out


def synth_bahamut_roar():
    dur = 1.20
    rng = random.Random(601)
    out = []
    lp = 0.0
    phase = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        f = 155 * (1.0 - 0.42 * (t / dur)) + 24 * math.sin(2 * math.pi * 19 * t)
        phase += 2 * math.pi * max(45, f) / SR
        growl = math.tanh(2.8 * (math.sin(phase) + 0.55 * math.sin(phase * 1.52) + 0.35 * math.sin(phase * 2.03)))
        n = rng.random() * 2 - 1
        lp = lp * 0.78 + n * 0.22
        out.append((growl * 0.72 + lp * 0.48) * env_ad(t, dur, 0.06, 0.35))
    return out


def synth_bahamut_nova():
    dur = 1.25
    rng = random.Random(602)
    out = []
    lp = 0.0
    phase = 0.0
    for i in range(int(SR * dur)):
        t = i / SR
        n = rng.random() * 2 - 1
        lp = lp * 0.80 + n * 0.20
        if t < 0.35:
            # Celestial harmonic charge
            p = t / 0.35
            f = 260 + 780 * (p ** 2)
            phase += 2 * math.pi * f / SR
            sig = (math.sin(phase) + 0.5 * math.sin(phase * 1.5)) * p * 0.65
        else:
            dt = t - 0.35
            sub = math.sin(2 * math.pi * (140 * math.exp(-dt * 4.0) + 34) * dt) * math.exp(-dt * 2.4)
            shimmer = math.sin(2 * math.pi * (880 + 440 * math.sin(2 * math.pi * 9 * dt)) * dt) * math.exp(-dt * 3.5) * 0.35
            sig = sub * 0.85 + lp * 0.75 * math.exp(-dt * 2.8) + shimmer
        out.append(sig * env_ad(t, dur, 0.02, 0.25))
    return out


def main():
    jobs = [
        ('queen_ant_screech.wav', synth_queen_ant_screech),
        ('queen_ant_acid.wav', synth_queen_ant_acid),
        ('pirate_cannon_blast.wav', synth_pirate_cannon_blast),
        ('pirate_laugh.wav', synth_pirate_laugh),
        ('sylphina_wind.wav', synth_sylphina_wind),
        ('sylphina_vine.wav', synth_sylphina_vine),
        ('mecha_laser.wav', synth_mecha_laser),
        ('mecha_stomp.wav', synth_mecha_stomp),
        ('malakor_meteor.wav', synth_malakor_meteor),
        ('malakor_teleport.wav', synth_malakor_teleport),
        ('bahamut_roar.wav', synth_bahamut_roar),
        ('bahamut_nova.wav', synth_bahamut_nova),
    ]
    for fname, fn in jobs:
        p = OUT_DIR / fname
        write_wav(p, fn())
        print(f'SFX_OK: {fname} ({p.stat().st_size} B)')


if __name__ == '__main__':
    main()
