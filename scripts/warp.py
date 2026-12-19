# Beat-warp the crowd recording onto a fixed 150 BPM grid (1 bar = 1.6 s), pitch preserved.
import sys, json, numpy as np, librosa, soundfile as sf
src, out = sys.argv[1], sys.argv[2]
y, sr = librosa.load(src, sr=44100, mono=False)
if y.ndim == 1: y = np.stack([y, y])
mono = librosa.to_mono(y)
onset = librosa.onset.onset_strength(y=mono, sr=sr)
tempo, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr, start_bpm=110, tightness=200)
# downbeat phase: pick beat offset (0-3) with the strongest onsets
strength = onset[beats]
phase = int(np.argmax([strength[k::4].mean() for k in range(4)]))
bt = librosa.frames_to_samples(beats[phase::4], hop_length=512)  # bar starts (samples)
BAR = int(round(1.6 * sr))
fade = int(0.012 * sr)
bars = []
for a, b in zip(bt[:-1], bt[1:]):
    seg = y[:, a:b + fade]
    rate = (seg.shape[1]) / (BAR + fade)
    st = np.stack([librosa.effects.time_stretch(ch, rate=rate) for ch in seg])
    st = st[:, :BAR + fade]
    if st.shape[1] < BAR + fade: st = np.pad(st, ((0, 0), (0, BAR + fade - st.shape[1])))
    bars.append(st)
outbuf = np.zeros((2, BAR * len(bars) + fade))
ramp = np.linspace(0, 1, fade)
for i, st in enumerate(bars):
    st = st.copy()
    if i > 0: st[:, :fade] *= ramp
    st[:, BAR:] *= ramp[::-1]
    outbuf[:, i * BAR:i * BAR + BAR + fade] += st
outbuf /= max(1e-9, np.abs(outbuf).max()) / 0.9
sf.write(out, outbuf.T.astype(np.float32), sr, subtype='PCM_16')
print(json.dumps({"tempo": float(np.atleast_1d(tempo)[0]), "phase": phase, "bars": len(bars), "first_bar_s": float(bt[0] / sr), "out_seconds": outbuf.shape[1] / sr}))
