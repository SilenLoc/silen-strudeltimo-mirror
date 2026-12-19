// ─────────────────────────────────────────────────────────────
//  SOMEONE WE LOVED  —  techno @ 150 BPM over the Glastonbury 2023 crowd
//  1 cycle = 1 bar (4 beats, 1.6 s) = 1 crowd bar. Ctrl+Enter = play, Ctrl+. = stop
//
//  The crowd recording (~110 BPM, drifting live) was beat-warped offline to a
//  fixed 150 BPM grid, so it locks bar-for-bar to the kick,
//  then compressed/limited (crowd-loud.ogg) so it sits loud over the drums.
//  Key: G minor, progression Gm → Eb → Bb → F, one chord per cycle.
// ─────────────────────────────────────────────────────────────
setcpm(150 / 4)

await samples({ crowd: 'crowd-loud.ogg' }, '/files/samples/')

const LEN = 64 // song length in cycles (64 crowd bars ≈ 102 s, then loops)

// ── mixer: fader per track in dB (0 = as designed), balanced from offline renders ──
// targets (solo, at full intensity): kick ≈ crowd ≈ -14 LUFS, bass -18, rumble/clap/acid ≈ -20,
// synths ≈ -21, hats/perc ≈ -25; whole mix peaks below 0 dBFS so nothing clips
const MASTER = -3 // drive into the limiter
const mix = {
  crowd: -10, kick: -1.5, rumble: .5, bass: -2.5,
  hats: 5.8, openHat: -2.7, clap: 3.6, ride: -4.5, perc: -4.3,
  stab: 1.2, acid: 5.8, pad: 1.1, snareRoll: 0, riser: 0,
}
const fader = (track) => Math.pow(10, (mix[track] + MASTER) / 20)

// ── master bus limiter: Strudel has none, so summed transients (kick + clap + crowd) would clip
// the speakers. Inserted once between Strudel's output mixer and its master gain.
// (single quotes on purpose: double-quoted strings are mini-notation in Strudel)
const out = getSuperdoughAudioController().output
if (!out.destinationGain.limiter) {
  const limiter = new DynamicsCompressorNode(getAudioContext(), {
    threshold: -6, knee: 0, ratio: 20, attack: .001, release: .1,
  })
  out.channelMerger.disconnect()
  out.channelMerger.connect(limiter).connect(out.destinationGain)
  out.destinationGain.limiter = limiter
}
out.destinationGain.gain.value = 1 // output ceiling trim

// ── the crowd: chopped into 0.8 s half-bar pieces, two per cycle, so it always stays in sync ──
// (+1 shifts the recording half a crowd-bar so its chord changes land on our downbeats)
const crowd = s("crowd").slice(132, run(LEN * 2).add(1).slow(LEN))
  .gain(1.5).hpf(180).room(.25).size(.5)
  .postgain(fader('crowd'))
  .orbit(4)
$: crowd

// ── harmony helpers ──────────────────────────────────────────
// scale-degree offset of each chord inside G minor: Gm=0, Eb=-2, Bb=2, F=-1
const prog = "<0 -2 2 -1>"
const chords = "<[g3,bb3,d4] [eb3,g3,bb3] [bb3,d4,f4] [f3,a3,c4]>"

// ── drums ────────────────────────────────────────────────────
// four-to-the-floor 909 kick + sine body tuned to G
const kick = stack(
  s("bd*4").bank("RolandTR909").distort("2:.5").lpf(6000).gain(1),
  note("g1*4").s("sine").penv(30).pdecay(.03).decay(.2).sustain(0)
    .distort("1.2:.6").gain(.9),
)
  .postgain(fader('kick'))
  // sidechain: the kick pumps bass + rumble (2), synths (3) and — gently — the crowd (4)
  .duck("2:3:4").duckattack(.12).duckdepth(".9:.7:.25")

// techno rumble: the kick smeared through a dark reverb, ducked so it breathes between kicks
const rumble = s("bd*4").bank("RolandTR909")
  .room(.9).size(.95).dry(0).lpf(140).distort("3:.5").gain(.9)
  .postgain(fader('rumble'))
  .orbit(2)

const hats = s("hh*16").bank("RolandTR909")
  .gain("[.3 .15 .45 .15]*4").hpf(8000).pan(sine.range(.4, .6).fast(2))
  .postgain(fader('hats'))
const openHat = s("[~ oh]*4").bank("RolandTR909").decay(.12).sustain(0).hpf(6000).gain(.5).postgain(fader('openHat'))
const clap = s("~ cp ~ cp").bank("RolandTR909").room(.3).size(.45).gain(.75).postgain(fader('clap'))
const ride = s("rd*4").bank("RolandTR909").hpf(5000).gain(.3).postgain(fader('ride'))
const perc = s("~ ~ rim ~ ~ rim ~ ~ ~ rim ~ ~ rim ~ ~ ~").bank("RolandTR909")
  .gain(.4).pan(.65).delay(.3).delaytime(.3).delayfeedback(.35)
  .postgain(fader('perc'))

// ── offbeat bass, following the chords ───────────────────────
const bass = n(prog).struct("[~ x]*4").scale("G1:minor")
  .s("sawtooth")
  .lpf(320).lpenv(3).lpdecay(.08).lpsustain(0).lpq(6).ftype("ladder")
  .decay(.14).sustain(0)
  .shape(.4).distort("3:.5")
  .gain(.9)
  .postgain(fader('bass'))
  .orbit(2)

// ── synths ───────────────────────────────────────────────────
// hypnotic dub-chord stab with echo, filter breathing over 8 bars
const stab = note(chords)
  .struct("~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~")
  .s("sawtooth").decay(.15).sustain(0)
  .lpf(sine.range(500, 2600).slow(8)).lpq(6)
  .delay(.4).delaytime(.3).delayfeedback(.5)
  .room(.3).gain(.4).hpf(150)
  .postgain(fader('stab'))
  .orbit(3)
// acid line for the second drop
const acid = n("<[0 0 7 0 2 0 4 0 -1 0 7 0 3 0 2 4] [0 0 7 0 2 0 4 0 -1 0 7 0 4 3 2 1]>".add(prog)).scale("G2:minor")
  .s("sawtooth")
  .lpf(sine.range(300, 2000).slow(16)).lpq(18).ftype("ladder")
  .lpenv("[3 1 4 1]*4").lpdecay(.08).lpsustain(0)
  .decay(.1).sustain(.15)
  .distort("2:.3")
  .gain(.45).hpf(100)
  .postgain(fader('acid'))
  .orbit(3)
const pad = note(chords)
  .s("supersaw").unison(5).spread(.9).detune(.25)
  .attack(.4).release(.8).lpf(sine.range(600, 1600).slow(8))
  .room(.8).size(.9).gain(.3).hpf(200)
  .postgain(fader('pad'))
  .orbit(3)

// ── break / build elements ───────────────────────────────────
const snareRoll = s("<sd*4 sd*8 sd*16 [sd*16,sd*32]>").bank("RolandTR909")
  .gain(saw.range(.25, .85).slow(4)).hpf(saw.range(200, 2500).slow(4)).room(.3)
  .postgain(fader('snareRoll'))
const riser = s("white*16").decay(.06).sustain(0)
  .hpf(saw.range(300, 9000).slow(4)).gain(saw.range(.03, .25).slow(4))
  .postgain(fader('riser'))

// ── arrangement (must add up to LEN = 64 cycles) ─────────────
$: arrange(
  [4,  pad.gain(.2)],                                                       // crowd alone, soft pad
  [4,  stack(kick, hats.hpf(10000))],                                       // kick comes in
  [16, stack(kick, rumble, bass, hats, openHat, clap, perc, stab)],         // drop 1
  [8,  stack(pad, stab.lpf(800), hats.gain(.5))],                           // break: crowd takes over
  [4,  stack(snareRoll, riser, pad.gain(.2))],                              // build
  [24, stack(kick, rumble, bass, hats, openHat, clap, perc, ride, acid, stab)], // drop 2
  [4,  stack(kick, rumble, hats)],                                          // outro
)
