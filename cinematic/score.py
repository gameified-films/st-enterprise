"""Cut the supplied stereo album master to the first 28 seconds of the reference.

The dialogue/effects recording was only used to determine the edit points.
All musical samples come from the single album file supplied at the command line.
"""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
SECONDS = 28
N = SECONDS * SR
RATE = .98365
PRE_ROLL = 31
# Output time, intercept in the original track, crossfade width in seconds.
# In each interval, source time (seconds) = output time * RATE + intercept.
# The music editor extends the build before the second theme by one beat.
CUES = [
    (0, 33.738, 0),
    (3.19, 33.902, .094),
    (4.31, 33.822, .124),
    (16.055, 33.056, .119),
    (18.447, 32.978, .182),
    (24.829, 32.894, .162),
]


def soundtrack(path, seconds=SECONDS):
    samples = round(seconds * SR)
    # Stretch the continuous master once, before cutting. The pre-roll
    # protects the transient of the first audible note.
    raw = subprocess.check_output([
        'ffmpeg', '-loglevel', 'error', '-ss', str(PRE_ROLL), '-i', str(path),
        '-t', str(seconds + 4), '-af', f'atempo={RATE}', '-ar', str(SR), '-ac', '2',
        '-c:a', 'pcm_f32le', '-f', 'f32le', 'pipe:1',
    ])
    source = np.frombuffer(raw, '<f4').reshape(-1, 2)
    if len(source) < (seconds+3) * SR:
        raise ValueError('Use the full album recording of Enterprising Young Men.')
    result = np.zeros((samples, 2), dtype=float)
    for when, offset, overlap in CUES:
        # Compensate 10 ms of measured FFmpeg WSOLA alignment lead.
        start = round(((offset - PRE_ROLL) / RATE - .010) * SR)
        take = source[start:start+samples]
        cut = round(SR * (when - overlap / 2))
        size = round(SR * overlap)
        if size:
            curve = np.linspace(0, np.pi / 2, size)[:, None]
            a, b = result[cut:cut+size], take[cut:cut+size]
            correlation = np.sum(a*b) / np.sqrt(np.sum(a*a) * np.sum(b*b))
            # Correlated material needs a shallower crossfade than ambience.
            power = np.sqrt(1 + np.clip(correlation, -.45, 1) * np.sin(2*curve))
            a[:] = (a*np.cos(curve) + b*np.sin(curve)) / power
        result[cut+size:] = take[cut+size:]
    return result


def effects(seconds=SECONDS):
    samples = round(seconds * SR)
    rng = np.random.default_rng(1701)
    fx = np.zeros((samples, 2))
    tau = 2 * np.pi

    def noise(x, low, high):
        sos = signal.butter(3, [low, high], btype='bandpass', fs=SR, output='sos')
        y = signal.sosfilt(sos, rng.normal(size=len(x)))
        return y / y.std()

    def sound(when, duration, gain, make, attack=.01, release=.08, pan=0):
        k = round(when*SR)
        x = np.arange(min(round(duration*SR), samples-k)) / SR
        env = np.minimum(1, x/attack) * np.minimum(1, (duration-x)/release)
        values = make(x) * gain * env
        fx[k:k+len(x)] += values[:, None] * np.sqrt([1-pan, 1+pan])

    # The nacelle pitch falls away on the wide cut.
    sound(0, 4.38, .024, lambda t: np.sin(tau*(64*t-1.55*t*t)) +
          .27*np.sin(tau*(130*t-3.1*t*t)), .37, .54)
    for side in (-1, 1):
        sound(0, 4.51, .009, lambda t: noise(t, 66, 302), .69, .49, .63*side)
        sound(3.33, .95, .012, lambda t: noise(t, 220, 1240), .65, .29, side)
    # Panel acknowledgement, seal release, stereo pockets and cushioned stops.
    for when, hz in [(16.525, 880), (16.643, 1318.51)]:
        sound(when, .37, .048, lambda t: np.sin(tau*hz*t)*np.exp(-9*t), .005, .1)
    for side in (-1, 1):
        sound(16.807, .29, .041, lambda t: noise(t, 417, 5150)*np.exp(-24*t), .003, .066, side)
        sound(16.832, 1.1, .024, lambda t: noise(t, 244, 917), .22, .39, side)
        sound(16.842, 1.0, .015, lambda t: noise(t, 1041, 6540), .17, .62, side)
        sound(16.862, 1.05, .013, lambda t: np.sin(tau*(123*t-19*np.sin(4.1*t))), .26, .36, side)
        sound(17.897+.006*side, .30, .043, lambda t:
              (noise(t, 128, 523)+1.35*np.sin(426*t))*np.exp(-24*t), .003, .13, side)
        sound(16, 12, .0037, lambda t: noise(t, 84, 360), .37, 2, side)
    for when, hz, side in [(21.42, 1438, .8), (21.52, 1174, .8), (24.6, 784, -.8)]:
        sound(when, .54, .009, lambda t: np.sin(tau*hz*t)*np.exp(-8*t), .007, .2, side)
    return fx


def mixdown(music):
    time = np.arange(N) / SR
    db = np.interp(time, [0, 1, 3.65, 4, 10.7, 12.87, 15.8, 16.1, 16.95, 17.36, 21, 24.85, 26.5, 27.11, 27.53, 28],
                   [-6, -6, -6, -4, -4.7, -6, -8.5, -11.5, -8.5, -4.5, -5.4, -5, -5.3, -8.5, -25, -54])
    out = music * (10**(db/20))[:, None] + effects()
    # Carry the last accent through a short diffuse tail into the live room.
    tail = np.arange(int(SR*1.8))/SR
    rng = np.random.default_rng(239)
    for channel in range(2):
        impulse = signal.sosfilt(signal.butter(3,[140, 5800], fs=SR, btype='bandpass', output='sos'),
                                 rng.normal(size=len(tail)))
        impulse *= np.minimum(1., tail/.051) * np.exp(-tail*4.3)
        impulse[:int(SR*.027)] = 0
        zone = time >= 26
        dry = out[zone, channel] * np.clip((time[zone]-26)*.85, 0., .68)
        wet = signal.fftconvolve(dry, impulse/np.linalg.norm(impulse))
        out[zone, channel] += wet[:len(dry)]
    edge = np.minimum(1, time/.27) * np.minimum(1, (SECONDS-time)/.45)
    out *= np.sin(edge[:, None]*np.pi/2)**2
    out *= min(1, .854/np.max(np.abs(out)))
    return (out*32767).round().astype('<i2')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('album', type=Path)
    parser.add_argument('output', type=Path, nargs='?', default=Path('renders/score.wav'))
    args = parser.parse_args()
    args.output.parent.mkdir(exist_ok=True, parents=True)
    wavfile.write(args.output, SR, mixdown(soundtrack(args.album)))
