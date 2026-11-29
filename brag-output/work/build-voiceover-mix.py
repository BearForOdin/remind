import asyncio
import json
import math
import os
import struct
import subprocess
import wave
import edge_tts

WORK_DIR = os.path.abspath("brag-output/work")
VO_DIR = os.path.join(WORK_DIR, "vo")
os.makedirs(VO_DIR, exist_ok=True)

VOICE = "en-GB-RyanNeural"
RATE = "+14%"
SAMPLE_RATE = 48000

SCENES = [
    (
        "hook",
        "Life insurance shouldn't lapse over a missed debit. Meet PruAI by Kirulabs, built for Prudential Life Insurance Ghana.",
    ),
    (
        "persistency",
        "Overdue policyholders get a polite WhatsApp nudge in Twi, Pidgin, or English, settle in one tap via MTN MoMo, and receive an instant receipt.",
    ),
    (
        "agent",
        "Field agents generate instant quotes and send automated Twi welcome checks so every buyer confirms terms in seconds.",
    ),
    (
        "claims",
        "For micro-claims, PruAI reads hospital receipts, checks waiting periods, approves clean payouts via MoMo, and flags altered documents immediately.",
    ),
    (
        "benefits",
        "The result: higher persistency, zero core IT integration, full Act 843 compliance, and millions in protected annual premiums.",
    ),
    (
        "outro",
        "Launch a sixty-day controlled pilot on five hundred policies today. PruAI by Kirulabs.",
    ),
]


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


async def synth_all():
    paths = {}
    for key, text in SCENES:
        mp3_path = os.path.join(VO_DIR, f"{key}.mp3")
        wav_path = os.path.join(VO_DIR, f"{key}.wav")
        comm = edge_tts.Communicate(text, VOICE, rate=RATE)
        await comm.save(mp3_path)
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                mp3_path,
                "-ar",
                str(SAMPLE_RATE),
                "-ac",
                "1",
                wav_path,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        paths[key] = wav_path
    return paths


def read_wav_mono(path: str):
    with wave.open(path, "rb") as wf:
        n = wf.getnframes()
        raw = wf.readframes(n)
        samples = struct.unpack(f"<{n}h", raw)
        return [s / 32768.0 for s in samples]


def snap_beat(t: float, step: float = 0.5) -> float:
    return math.ceil(t / step) * step


def generate_music(total_sec: float, vo_spans: list):
    total_samples = int(total_sec * SAMPLE_RATE)
    left = [0.0] * total_samples
    right = [0.0] * total_samples

    # 120 BPM -> 0.5s per beat, 2.0s per bar
    chords = [
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
        [196.00, 246.94, 293.66, 392.00],  # G6
    ]
    bass_notes = [110.00, 87.31, 130.81, 98.00]
    arp_ratios = [1.0, 1.5, 2.0, 1.5]

    for i in range(total_samples):
        t = i / SAMPLE_RATE
        bar = int(t / 2.0) % 4
        beat_pos = (t % 0.5) / 0.5
        eighth_pos = (t % 0.25) / 0.25
        eighth_idx = int(t / 0.25) % 4

        # Soft kick on beats 0 and 2
        kick = 0.0
        if beat_pos < 0.16:
            f_kick = 115.0 * math.exp(-beat_pos * 22.0) + 46.0
            kick = math.sin(2.0 * math.pi * f_kick * (beat_pos * 0.5)) * math.exp(-beat_pos * 18.0) * 0.24

        # Warm pad
        pad = 0.0
        for idx, freq in enumerate(chords[bar]):
            pad += math.sin(2.0 * math.pi * freq * t + idx * 0.4) * 0.042

        # Bass pulse
        bass_f = bass_notes[bar]
        bass = math.sin(2.0 * math.pi * bass_f * t) * math.exp(-beat_pos * 3.2) * 0.12

        # Subtle plucked arpeggio
        arp_f = chords[bar][eighth_idx % len(chords[bar])] * arp_ratios[eighth_idx]
        arp = math.sin(2.0 * math.pi * arp_f * t) * math.exp(-eighth_pos * 10.0) * 0.045

        # Master envelope fade in / out
        env = 1.0
        if t < 0.6:
            env = t / 0.6
        elif t > total_sec - 1.2:
            env = max(0.0, (total_sec - t) / 1.2)

        # Ducking during voiceover
        duck = 1.0
        for s_start, s_end in vo_spans:
            if s_start - 0.15 <= t <= s_end + 0.20:
                duck = 0.24
                break

        val_l = (kick + pad * 1.05 + bass + arp * 0.85) * env * duck
        val_r = (kick + pad * 0.95 + bass + arp * 1.15) * env * duck
        left[i] = val_l
        right[i] = val_r

    return left, right


def main():
    vo_paths = asyncio.run(synth_all())

    timings = {}
    vo_spans = []
    cursor = 0.5  # start VO cleanly on beat 1

    vo_buffers = []
    for key, text in SCENES:
        dur = probe_duration(vo_paths[key])
        start = cursor
        end = start + dur
        scene_end = snap_beat(end + 0.55, 0.5)
        timings[key] = {
            "start": round(start, 3),
            "voEnd": round(end, 3),
            "end": round(scene_end, 3),
            "duration": round(scene_end - start, 3),
            "text": text,
        }
        vo_spans.append((start, end))
        vo_buffers.append((start, read_wav_mono(vo_paths[key])))
        cursor = scene_end

    total_sec = round(cursor + 1.0, 3)
    timings["total"] = total_sec
    timings["fps"] = 30
    timings["totalFrames"] = int(round(total_sec * 30))

    left, right = generate_music(total_sec, vo_spans)

    # Mix voiceover centered at crisp broadcast loudness
    for start, buf in vo_buffers:
        offset = int(start * SAMPLE_RATE)
        for i, sample in enumerate(buf):
            idx = offset + i
            if idx < len(left):
                left[idx] += sample * 0.95
                right[idx] += sample * 0.95

    mix_wav = os.path.join(WORK_DIR, "final-audio.wav")
    mix_m4a = os.path.join(WORK_DIR, "final-audio.m4a")

    with wave.open(mix_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for l, r in zip(left, right):
            li = max(-32767, min(32767, int(math.tanh(l) * 30000)))
            ri = max(-32767, min(32767, int(math.tanh(r) * 30000)))
            frames += struct.pack("<hh", li, ri)
        wf.writeframes(bytes(frames))

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            mix_wav,
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            str(SAMPLE_RATE),
            mix_m4a,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    timings_path = os.path.join(WORK_DIR, "vo-timings.json")
    with open(timings_path, "w", encoding="utf-8") as f:
        json.dump(timings, f, indent=2)

    print(f"AUDIO MIX READY: {mix_m4a} ({total_sec}s, {timings['totalFrames']} frames)")


if __name__ == "__main__":
    main()
