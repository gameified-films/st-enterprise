"""Compare the opening with the supplied clip, which starts at 0:36.

Estimate a local offset each second, using the shared musical harmonics.
A positive offset means that the edited score trails the reference.
"""
import argparse
import subprocess
from pathlib import Path

import numpy as np
from scipy import ndimage, signal

SR, STEP = 16000, 80
FRAME_MS = 1000 / 24
HOP_MS = 1000 * STEP / SR


def fingerprint(path, seconds):
    raw = subprocess.check_output([
        'ffmpeg', '-loglevel', 'error', '-i', str(path), '-map', '0:a:0',
        '-vn', '-ar', str(SR), '-ac', '1', '-t', str(seconds), '-f', 'f32le', '-',
    ])
    mono = np.frombuffer(raw, dtype='<f4')
    if len(mono) < SR * seconds - STEP:
        raise ValueError(f'{path} is shorter than the opening')
    # A slowly varying spectral envelope is less useful than narrow peaks
    # when one of the recordings also contains dialogue and engine sound.
    _, _, spectra = signal.stft(mono, SR, nperseg=1792, noverlap=1792-STEP, nfft=2048)
    peaks = np.log(np.abs(spectra[8:430]) + 0.000036)
    peaks -= ndimage.gaussian_filter1d(peaks, sigma=4, axis=0)
    peaks -= peaks.mean(axis=1, keepdims=True)
    return peaks / np.maximum(np.linalg.norm(peaks, axis=0), 0.0001)


def compare(clip, film, seconds=39):
    ref, score = fingerprint(clip, seconds), fingerprint(film, seconds)
    # Search 160 ms either way. Zero padding prevents wrapping through a cut.
    half = 32
    steps = seconds * SR // STEP
    pad = np.pad(score, ((0, 0), (half, half)))
    scores = []
    for j in range(2 * half + 1):
        similarity = np.einsum('ij,ij->j', ref[:, :steps], pad[:, j:j+steps])
        scores.append(similarity.reshape(seconds, -1).mean(axis=1))
    scores = np.stack(scores)
    offsets = (scores.argmax(axis=0) - half) * HOP_MS
    best = scores.max(axis=0)
    for i, (delay, strength) in enumerate(zip(offsets, best)):
        print(f'{i:2d}–{i+1:2d} s   {delay:+4.0f} ms   correlation {strength:.3f}')
    print(f'Largest estimated offset: {np.abs(offsets).max():.0f} ms (step {HOP_MS:g} ms)')
    if np.any(best < 0.15):
        raise SystemExit('Insufficient common music for a reliable timing check.')
    if np.any(np.abs(offsets) >= FRAME_MS):
        raise SystemExit('Estimated drift exceeds one frame.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('clip', type=Path)
    parser.add_argument('film', type=Path, nargs='?', default=Path('public/opening.mp4'))
    parser.add_argument('--seconds', type=int, choices=(28, 39), default=39,
                        help='Compare 28 seconds for the original or 39 for the extended film.')
    args = parser.parse_args()
    compare(args.clip, args.film, args.seconds)
