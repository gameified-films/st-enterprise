"""Measure effect envelopes. The game ships the measurements and creates
fresh waveforms in the browser. The reference recordings stay local.

To rebuild from the matching reference set, run
python3 scripts/drive/combat.py REFERENCE_DIRECTORY /tmp/contours.json
Requires NumPy, SciPy and ffmpeg. Normal builds need none of these.
"""

from functools import lru_cache
import argparse
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal as sig

parser = argparse.ArgumentParser(description="Measure short nonverbal sound effects")
parser.add_argument(
    "reference", type=Path, help="Directory containing sound/ and stereo/ FLAC files"
)
parser.add_argument("output", type=Path, help="Destination JSON")
args = parser.parse_args()
r = 32000


@lru_cache(None)
def source(name):
    group = "stereo" if name.startswith("s") else "sound"
    path = args.reference / group / (name[-3:] + ".flac")
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(path),
            "-ac",
            "2",
            "-ar",
            str(r),
            "-f",
            "f32le",
            "-",
        ]
    )
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2)


# Cue, start/end seconds and the range to measure in Hz.
# Prefix s selects the alternate stereo balance of the same event.
# Frames are 6 ms apart on fast attacks. Keep the clatter away from the
# voices, and avoid the long stereo tails which include the orchestral cue.
clips = {
    "bow": ("sE06", 0.831, 1.015, 255, 12600),
    "kick": ("sE06", 0.829, 1.034, 28, 250),
    "kick2": ("sE06", 1.024, 1.226, 28, 250),
    "kick3": ("E06", 1.757, 1.969, 28, 220),
    "wing": ("E06", 1.636, 1.891, 300, 11000),
    "port": ("sE06", 2.079, 2.368, 240, 12600),
    "coil": ("sE06", 3.024, 3.314, 320, 12800),
    "glide": ("sE06", 3.323, 3.624, 370, 12200),
    "release": ("sE06", 3.701, 4.005, 395, 11700),
    "overtone": ("sE06", 4.106, 4.397, 450, 7470),
    "return": ("E06", 1.001, 1.267, 310, 10500),
    "breath": ("K05", 1.085, 1.49, 230, 13200),
    "metal": ("V04", 0.351, 0.862, 182, 12200),
    "locks": ("W05", 0.092, 0.304, 350, 14100),
    "bolt": ("W05", 0.39, 0.936, 400, 11300),
    "needles": ("W03", 2.479, 2.826, 550, 12500),
    "arc": ("K02", 0.525, 0.95, 990, 13800),
    "shock": ("D03", 1.38, 2.048, 77, 12400),
    "thump": ("D03", 2.048, 2.483, 28, 174),
    "blast": ("D03", 2.233, 3.576, 29, 9300),
    "boom": ("K02", 1.026, 2.273, 28, 5690),
    "crack": ("W03", 3.012, 3.867, 78, 14000),
    "tearing": ("V04", 1.389, 2.202, 182, 12500),
    "plume": ("K01", 0.184, 1.387, 200, 12900),
    "dart": ("sE02", 0.469, 1.092, 359, 11400),
    "cut": ("E02", 2.035, 2.45, 275, 12300),
    "flank": ("D01", 2.481, 3.18, 298, 12100),
    "whip": ("D01", 3.182, 3.746, 335, 12900),
    "graze": ("W03", 3.718, 4.7, 128, 11300),
    "pass": ("V03", 0.234, 1.18, 790, 10800),
    "surge": ("W05", 1.488, 2.69, 29, 468),
    "resonance": ("K03", 4.106, 5.04, 183, 3590),
    "fall": ("K01", 0.37, 1.982, 178, 7200),
    "swell": ("K03", 4.643, 6.079, 27, 842),
    "drive": ("E06", 1.46, 2.78, 29, 295),
    "breach": ("V04", 0.034, 0.418, 41, 8200),
    "sweep": ("E02", 3.71, 4.525, 260, 9100),
    "relay": ("K05", 0.932, 1.11, 1100, 12000),
    "buckle": ("W03", 4.88, 5.62, 36, 3900),
    "wave": ("sE02", 1.282, 1.941, 340, 6740),
    "wind": ("E02", 3.411, 4.482, 350, 3570),
    "shriek": ("W05", 0.354, 1.214, 608, 8010),
    "keel": ("D03", 2.685, 4.052, 30, 825),
    "brace": ("sE06", 4.066, 4.691, 537, 4450),
    "motor": ("sE06", 4.684, 5.916, 29, 310),
    "clatter": ("D03", 3.96, 4.822, 165, 11880),
}
# Broad and narrow bands. Store only integer levels and the weighted
# centroids of up to two moving resonances per frame, with no phase data.
bands = np.array(
    [
        29,
        63,
        92,
        128,
        173,
        225,
        282,
        356,
        434,
        531,
        639,
        770,
        930,
        1120,
        1330,
        1580,
        1860,
        2180,
        2540,
        2990,
        3530,
        4200,
        5080,
        6270,
        7870,
        9900,
        12400,
        14900,
    ]
)
out = {"edges": bands.tolist(), "layers": {}}
chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
for name, (file, start, end, low, high) in clips.items():
    data = source(file)

    def energies(span, centers):
        n = int(span * r)
        n += n % 2
        ids = (centers * r).astype(int)[:, None] + np.arange(-n // 2, n // 2)
        win = np.hanning(n)
        x = data[ids.clip(0, len(data) - 1)] * win[None, :, None]
        mag = np.abs(np.fft.rfft(x, n=2048, axis=1)) ** 2
        return np.mean(mag, axis=2) / (2048 * np.sum(win**2))

    hop = 0.006 if end - start < 0.38 else 0.009 if end - start < 0.88 else 0.015
    t = np.arange(start, end, hop)
    freq = np.fft.rfftfreq(2048, 1 / r)
    mid = energies(0.023, t)
    p = energies(0.009, t)
    p[:, freq < 840] = mid[:, freq < 840]
    p[:, freq < 335] = energies(0.055, t)[:, freq < 335]
    p[:, (freq < low) | (freq >= high)] = 0
    # Discard unrelated persistent harmonics leaking through the shot.
    if low >= 170:
        p = np.maximum(p - np.percentile(p, 24, axis=0) * 1.18, 0.04 * p)
    A = np.stack(
        [
            np.sum(p[:, (freq >= l) & (freq < h)], axis=1)
            for l, h in zip(bands, bands[1:])
        ],
        axis=1,
    )
    db = 10 * np.log10(1e-12 + A / np.max(A))
    q = np.clip(np.round(59 + db / 1.07), 0, 59).astype(int)
    tones = []
    for row in p:
        peaks = sig.find_peaks(row, distance=6)[0]
        selected = []
        for k in sorted(peaks, key=lambda k: -row[k]):
            if not 335 < freq[k] < 5400 or row[k] < np.max(row) * 0.032:
                continue
            weight = row[k - 2 : k + 3]
            center = round(np.average(freq[k - 2 : k + 3], weights=weight) / 20) * 20
            strength = weight.sum() / row[max(0, k - 10) : k + 11].sum()
            if strength > 0.30:
                selected += [center, round(10 * np.log10(weight.sum() / np.max(A)))]
            if len(selected) >= 4:
                break
        tones.append(selected)
    out["layers"][name] = {
        "source": file,
        "step": round(hop * 1000),
        "levels": ["".join(chars[c] for c in frame) for frame in q],
        "partials": tones,
    }
# Keep each layer on a separate line for small diffs.
lines = [
    json.dumps(name) + ": " + json.dumps(layer, separators=(",", ":"))
    for name, layer in out["layers"].items()
]
args.output.write_text(
    '{\n"edges": '
    + json.dumps(out["edges"])
    + ',\n"layers": {\n'
    + ",\n".join(lines)
    + "\n}\n}\n"
)
print(
    len(out["layers"]),
    "layers",
    sum(len(x["levels"]) for x in out["layers"].values()),
    "frames",
)
