#!/usr/bin/env python3
"""Standard library only.
  python audio_analyze.py analyze   -> assets/audio_clip.mp3 + assets/analysis.json
  python audio_analyze.py clicks    -> assets/keyclicks.wav (reads assets/events.json)
"""
import array, json, math, os, random, subprocess, sys, wave

ROOT = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(ROOT, "assets")


def path(*p):
    return os.path.join(ROOT, *p)


def load_config():
    with open(path("lyrics.json"), encoding="utf-8") as f:
        return json.load(f)


def find_song():
    for name in ("song.mp3", "song.mp3.mp3"):
        if os.path.exists(path(name)):
            return path(name)
    sys.exit("song.mp3 not found next to audio_analyze.py")


def analyze():
    cfg = load_config()
    start, end = float(cfg.get("start", 5)), float(cfg.get("end", 44))
    dur = end - start
    os.makedirs(ASSETS, exist_ok=True)
    clip = os.path.join(ASSETS, "audio_clip.mp3")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(start), "-t", str(dur),
                    "-i", find_song(), "-c:a", "libmp3lame", "-b:a", "192k", clip], check=True)

    sr, hop = 11025, 128
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", clip, "-ac", "1", "-ar", str(sr),
                          "-f", "s16le", "-"], check=True, capture_output=True).stdout
    pcm = array.array("h")
    pcm.frombytes(raw[: len(raw) // 2 * 2])
    if sys.byteorder == "big":
        pcm.byteswap()

    # Per-hop energy of a low band (kick) and a high band (snare / hats).
    low, high = [], []
    lp, prev = 0.0, 0.0
    alpha = 1 - math.exp(-2 * math.pi * 150 / sr)
    for i in range(0, len(pcm) - hop, hop):
        el = eh = 0.0
        for x in pcm[i:i + hop]:
            lp += alpha * (x - lp)
            d = x - prev
            prev = x
            el += lp * lp
            eh += d * d
        low.append(math.log1p(el / hop))
        high.append(math.log1p(eh / hop))

    def flux(e):
        return [0.0] + [max(0.0, e[i] - e[i - 1]) for i in range(1, len(e))]

    fl, fh = flux(low), flux(high)
    onset = [a * 1.4 + b for a, b in zip(fl, fh)]
    mean = sum(onset) / len(onset)
    onset = [max(0.0, o - mean) for o in onset]
    n, fps = len(onset), sr / hop

    def at(sig, x):
        i = int(x)
        if i < 0 or i + 1 >= len(sig):
            return 0.0
        f = x - i
        return sig[i] * (1 - f) + sig[i + 1] * f

    def comb(period, phase):
        total, count, x = 0.0, 0, phase
        while x < n - 1:
            total += at(onset, x)
            count += 1
            x += period
        return total / max(count, 1)

    lo_bpm, hi_bpm = cfg.get("bpmRange", [90, 180])
    best = (-1.0, 120.0, 0.0)
    # coarse pass, then a fine pass around the winner
    for step, span in ((0.5, None), (0.02, 0.6)):
        a, b = (lo_bpm, hi_bpm) if span is None else (best[1] - span, best[1] + span)
        bpm = a
        while bpm <= b + 1e-9:
            period = fps * 60 / bpm
            for k in range(48):
                phase = period * k / 48
                score = comb(period, phase)
                if score > best[0]:
                    best = (score, bpm, phase)
            bpm += step
    _, bpm, phase = best
    if cfg.get("bpm"):
        bpm = float(cfg["bpm"])
        period = fps * 60 / bpm
        phase = max((period * k / 96 for k in range(96)), key=lambda p: comb(period, p))

    beat = 60.0 / bpm
    first = (phase / fps) % beat
    beats = []
    t = first
    while t < dur:
        beats.append(round(t, 4))
        t += beat
    # downbeat: the position (of 4) with the most low-band attack
    strength = [0.0] * 4
    for i, t in enumerate(beats):
        c = int(t * fps)
        strength[i % 4] += max(fl[max(0, c - 3):c + 4] or [0.0])
    down = strength.index(max(strength))

    out = {"duration": dur, "bpm": round(bpm, 2), "beat": beat, "beats": beats,
           "downbeats": beats[down::4]}
    with open(os.path.join(ASSETS, "analysis.json"), "w") as f:
        json.dump(out, f)
    print(f"BPM {out['bpm']}  first beat {first:.3f}s  first downbeat {out['downbeats'][0]:.3f}s")


def clicks():
    with open(os.path.join(ASSETS, "events.json")) as f:
        data = json.load(f)
    sr = 44100
    total = int(data["duration"] * sr)
    left, right = array.array("f", [0.0]) * total, array.array("f", [0.0]) * total
    rng = random.Random(7)

    def add(t, samples, gain, pan):
        s = int(t * sr)
        gl, gr = gain * (1 - max(0, pan)), gain * (1 + min(0, pan))
        for i, v in enumerate(samples):
            j = s + i
            if 0 <= j < total:
                left[j] += v * gl
                right[j] += v * gr

    def key(body, decay, length):
        out, lp = [], 0.0
        for i in range(int(sr * length)):
            t = i / sr
            w = rng.uniform(-1, 1)
            lp += 0.35 * (w - lp)
            tick = (w - lp) * math.exp(-t / 0.0025)
            thock = math.sin(2 * math.pi * body * t) * math.exp(-t / decay)
            tail = lp * math.exp(-t / (decay * 1.6)) * 0.35
            out.append(tick * 0.7 + thock * 0.55 + tail)
        return out

    def chime(freqs, decay, length):
        return [sum(math.sin(2 * math.pi * f * i / sr) for f in freqs) / len(freqs)
                * math.exp(-i / sr / decay) * min(1.0, i / 200) for i in range(int(sr * length))]

    for ev in data["events"]:
        t, kind = ev["t"], ev["type"]
        pan = rng.uniform(-0.25, 0.25)
        gain = rng.uniform(0.8, 1.0)
        if kind == "key":
            add(t, key(rng.uniform(170, 260), 0.012, 0.06), 0.34 * gain, pan)
        elif kind == "space":
            add(t, key(rng.uniform(110, 135), 0.022, 0.09), 0.40 * gain, pan)
        elif kind in ("enter", "tab"):
            add(t, key(125 if kind == "enter" else 155, 0.028, 0.11), 0.52, 0.15)
            add(t + 0.055, key(210, 0.008, 0.04), 0.16, 0.15)
        elif kind == "alert":
            add(t, chime((740, 988), 0.07, 0.25), 0.20, 0)
        elif kind == "log":
            add(t, key(320, 0.008, 0.04), 0.20, pan)
        elif kind == "success":
            add(t, chime((784, 1175, 1568), 0.35, 1.1), 0.30, 0)

    frames = array.array("h")
    for a, b in zip(left, right):
        frames.append(int(max(-1, min(1, a)) * 32767))
        frames.append(int(max(-1, min(1, b)) * 32767))
    if sys.byteorder == "big":
        frames.byteswap()
    with wave.open(os.path.join(ASSETS, "keyclicks.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(frames.tobytes())
    print(f"keyclicks.wav: {len(data['events'])} events")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "analyze"
    {"analyze": analyze, "clicks": clicks}[cmd]()
