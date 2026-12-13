"""Make the 42 second version from the same instrumental master as First Light."""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

import score

SR = score.SR
END = 42
N = SR*END
T = np.arange(N)/SR


def original_speed(path, start, length):
    pcm = subprocess.check_output([
        'ffmpeg', '-loglevel', 'error', '-ss', str(start), '-i', str(path),
        '-t', str(length), '-ar', str(SR), '-ac', '2',
        '-c:a', 'pcm_f32le', '-f', 'f32le', 'pipe:1',
    ])
    return np.frombuffer(pcm, '<f4').reshape(-1, 2)


def ramp(t, start, end):
    x = np.clip((t-start)/(end-start), 0, 1)
    return x*x*(3-2*x)


def score_edit(path):
    # Run the same source edits, extending the last take beyond the short fade.
    track = score.soundtrack(path, seconds=END)
    k = round(32.09*SR)
    # At 32.27 the reference repeats two beats and rejoins at original tempo.
    native = original_speed(path, k/SR + 30.8135, END - k/SR + .02)
    w = ramp(T[k:], 32.145, 32.383)[:, None]
    track[k:] = track[k:]*np.cos(w*np.pi/2) + native[:N-k]*np.sin(w*np.pi/2)
    gain = np.interp(T, [0, 1, 3.65, 4, 10.7, 12.87, 15.8, 16.1, 16.95, 17.36, 21, 24.85,
                        26.5, 28.1, 30.7, 33.6, 34.5, 34.86, 36.44, 37.7, 39.5, 39.96, 40.44, 40.85],
                       [-6, -6, -6, -4, -4.7, -6, -8.5, -11.5, -8.5, -4.5, -5.4, -5,
                        -5.3, -5.2, -5.1, -5.4, -6.4, -3.8, -4.5, -4.35, -4.5, -5, -21, -68])
    out = track*(10**(gain/20))[:, None] + score.effects(seconds=END)
    # Fold the last drum from the album coda under the head-on reveal.
    start = round(SR * 40.48)
    drum = original_speed(path, 153.858, 1.57)[:N-start]
    out[start:] += .49 * drum * ramp(T[start:],40.48,40.582)[:,None]
    return out


def glass_sweep(out):
    rng = np.random.default_rng(1101)
    tau = 2 * np.pi
    def breath(band):
        filt = signal.butter(3, band, btype='bandpass', fs=SR, output='sos')
        y = signal.sosfilt(filt, rng.normal(size=N))
        return y / y.std()
    for i, s in enumerate((-1, 1)):
        # Cabin ambience and short, panned rush of air as the lens passes the glass.
        out[:,i] += breath((84,360)) * .004 * ramp(T,26.6,27.9)*(1-ramp(T,34.23,34.75))
        t = T - 34.665 - .024*s
        out[:,i] += .024*breath((320,2600))*np.exp(-t*t/.053)
        out[:,i] += .008*breath((1300,7600))*np.exp(-t*t/.258)
        out[:,i] += .017*breath((68,237))*np.exp(-t*t/.341)
        out[:,i] += .023*np.sin(tau*(68*t-28*t*t))*np.exp(-t*t/.32)
        out[:,i] += .011*np.sin(tau*((1125+s*22)*t-95*t*t))*np.exp(-t*t/.04)
        u = T - 37.57 - s*.21
        out[:,i] += .013*breath((59,550))*np.exp(-u*u/.54)
        # Diffuse orchestral tail, with headroom for AAC.
        tail = np.arange(round(SR * 2.52))/SR
        impulse = signal.sosfilt(signal.butter(2,[103,6700], fs=SR,btype='bandpass',output='sos'),
                                 rng.normal(size=len(tail)))
        impulse *= ramp(tail,.028,.096)*np.exp(-tail*3.54)
        k = SR*39
        dry = out[k:,i] * .52 * ramp(T[k:],39.14,39.55)
        wet = signal.fftconvolve(dry, impulse / np.linalg.norm(impulse))
        out[k:,i] += wet[:N-k]
    fade = np.minimum(1, T/.27)*np.minimum(1, (END-T)/.71)
    out *= np.sin(fade[:,None]*np.pi/2)**2
    out *= min(1, .877/np.max(np.abs(out)))
    return (out*32767).round().astype('<i2')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('album', type=Path)
    parser.add_argument('output', type=Path, nargs='?', default=Path('renders/extended.wav'))
    args = parser.parse_args()
    args.output.parent.mkdir(exist_ok=True, parents=True)
    wavfile.write(args.output, SR, glass_sweep(score_edit(args.album)))
