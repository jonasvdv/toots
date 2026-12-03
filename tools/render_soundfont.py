"""Render MIDI.js/abcjs-style sample folders from a General MIDI soundfont with libfluidsynth.
Output layout (what abcjs requests): <out>/<instrument>-mp3/<NoteName>.mp3, flats, C4 = MIDI 60."""
import ctypes, numpy as np, subprocess, os, sys, wave
from concurrent.futures import ThreadPoolExecutor

SF = '/usr/share/sounds/sf2/TimGM6mb.sf2'
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'soundfont')
SR = 44100
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
name = lambda m: NAMES[m % 12] + str(m // 12 - 1)

fl = ctypes.CDLL('libfluidsynth.so.3')
fl.new_fluid_settings.restype = ctypes.c_void_p
fl.new_fluid_synth.restype = ctypes.c_void_p
fl.new_fluid_synth.argtypes = [ctypes.c_void_p]
fl.fluid_settings_setnum.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_double]
fl.fluid_settings_setint.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int]
fl.fluid_synth_sfload.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int]
for f in ['fluid_synth_noteon']: getattr(fl, f).argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int]
fl.fluid_synth_noteoff.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int]
fl.fluid_synth_program_change.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int]
fl.fluid_synth_write_float.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_void_p, ctypes.c_int, ctypes.c_int]

st = fl.new_fluid_settings()
fl.fluid_settings_setnum(st, b'synth.sample-rate', SR)
fl.fluid_settings_setint(st, b'synth.reverb.active', 0)
fl.fluid_settings_setint(st, b'synth.chorus.active', 0)
fl.fluid_settings_setnum(st, b'synth.gain', 0.6)
syn = fl.new_fluid_synth(st)
assert fl.fluid_synth_sfload(syn, SF.encode(), 1) >= 0

def render(chan, prog, midi, hold, tail):
    if prog is not None: fl.fluid_synth_program_change(syn, chan, prog)
    def run(sec):
        n = int(sec * SR); L = np.zeros(n, np.float32); R = np.zeros(n, np.float32)
        fl.fluid_synth_write_float(syn, n, L.ctypes.data, 0, 1, R.ctypes.data, 0, 1)
        return (L + R) / 2
    run(.05)
    fl.fluid_synth_noteon(syn, chan, midi, 100)
    a = run(hold)
    fl.fluid_synth_noteoff(syn, chan, midi)
    b = run(tail)
    x = np.concatenate([a, b])
    # trim trailing silence, short fade
    thr = np.max(np.abs(x)) * 0.002
    nz = np.nonzero(np.abs(x) > thr)[0]
    if len(nz): x = x[:nz[-1] + int(.02 * SR)]
    f = min(len(x), int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f)
    return x

def save(x, path):
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    wav = path[:-4] + '.wav'
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    return wav

INSTR = {  # abcjs name: (GM program, low, high, hold seconds)
    'acoustic_grand_piano': (0, 21, 108, 3.5),
    'acoustic_guitar_nylon': (24, 24, 100, 3.5),
    'electric_guitar_jazz': (26, 24, 100, 3.5),
}
jobs = []
for inst, (prog, lo, hi, hold) in INSTR.items():
    d = os.path.join(OUT, inst + '-mp3'); os.makedirs(d, exist_ok=True)
    xs = [(m, render(0, prog, m, hold, .6)) for m in range(lo, hi + 1)]
    k = .75 / max(np.max(np.abs(x)) for _, x in xs)
    for m, x in xs: jobs.append(save(x * k, os.path.join(d, name(m) + '.mp3')))
d = os.path.join(OUT, 'percussion-mp3'); os.makedirs(d, exist_ok=True)
for m in [37, 42, 76, 77]:  # side stick, hi-hat, hi/low wood block (metronome)
    x = render(9, None, m, .4, .4)
    jobs.append(save(x * (.6 / np.max(np.abs(x))), os.path.join(d, name(m) + '.mp3')))

def enc(wav):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '56k', wav[:-4] + '.mp3'], check=True)
    os.remove(wav)
with ThreadPoolExecutor(8) as ex: list(ex.map(enc, jobs))
print(len(jobs), 'samples')
