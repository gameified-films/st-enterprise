"""Rebuild the interval before the exit while preserving both synchronized hits."""
from pathlib import Path
import sys

import numpy as np
import bridge03 as audio


def flex():
    # Several inharmonic resonances move together as a large section of hull
    # takes the load. The smaller ribs give the bend presence on small speakers.
    audio.seed(4106)
    t = audio.clk(1.26)
    body = audio.buf(1.26)
    flexion = audio.curve(t, 0, 0, .22, .11, .55, .74, .83, 1, 1.03, .86, 1.26, .48)
    pressure = audio.edge(t, .56, .38) * (.48 + .52 * flexion)
    scrape = np.tanh(.48 * audio.air(t, 13, 36) + .34 * audio.jitter(t, 16))
    pitch = 78 - 22 * flexion + .66 * audio.jitter(t, 5) + 1.17 * scrape
    a = audio.phase(pitch)
    audio.mix(body, 0, .057 * pressure * np.tanh(1.37 * np.sin(a + .24 * np.sin(2.14 * a))))
    for ratio, width, gain, pan in [
        (1.08, 2.4, .018, .13), (1.94, 2.9, .026, -.29), (2.21, 3.3, .019, .42),
        (3.48, 3.7, .018, -.51), (4.87, 6.6, .013, .37), (7.34, 8.1, .006, -.16),
        (10.25, 9.4, .003, .36),
    ]:
        mode = audio.resonant(t, pitch * ratio + width * audio.jitter(t, 3), width, 5)
        grip = 1 + .27 * scrape + .18 * np.sin(ratio + t * 7.1)
        audio.mix(body, 0, gain * mode * pressure * grip, pan * (.71 + .24 * t))
    audio.noise(body, 0, t, pressure * .022, 44, 117, .03, .32)
    audio.noise(body, 0, t, pressure * .008 * (1 + .55 * scrape), 172, 443, -.08, .7)
    return audio.room(body, .82, .25, 107, 1650)


def flight():
    original = audio.jump()[0]
    # Restore the underlying transit bed without the old percussive layers.
    # Only this interval is remixed. Both edges join the existing stereo master.
    t = audio.clk(audio.EXIT)
    bed = audio.under() * audio.curve(t, 0, 1, 5.10, 1, 5.49, .085, 5.86, .24, 6.66, .19, 6.82, 0)[:, None]
    audio.mix(bed, audio.EXIT - 1.26, flex())
    weight = audio.smooth((t - 5.56) / .14) * audio.smooth((6.797 - t) / .083)
    original[:len(t)] += weight[:, None] * (audio.master(bed, 1.12) - original[:len(t)])
    return original


if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('hull04-out')
    audio.wave(out / 'warp-flex.wav', flight())
