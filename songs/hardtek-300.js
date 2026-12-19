// ─────────────────────────────────────────────────────────────
//  SOMEONE WE LOVED  —  hardtek @ 300 BPM over the Glastonbury 2023 crowd
//  1 cycle = 1 bar of hardtek (4 beats, 0.8 s). Ctrl+Enter = play, Ctrl+. = stop
//
//  The crowd recording (~110 BPM, drifting live) was beat-warped offline to a
//  fixed 150 BPM grid (= half-time of 300), so one crowd bar = 2 cycles.
//  Key: G minor, progression Gm → Eb → Bb → F, one chord every 2 cycles.
// ─────────────────────────────────────────────────────────────
setcpm(300 / 4)

await samples({ crowd: 'crowd-150.ogg' }, '/files/samples/')

const LEN = 128 // song length in cycles (64 crowd bars ≈ 102 s, then loops)

// ── the crowd: chopped into 0.8 s pieces, one per cycle, so it always stays in sync ──
// (+1 shifts the recording half a crowd-bar so its chord changes land on our downbeats)
$: s("crowd").slice(132, run(LEN).add(1).slow(LEN))
  .gain(1.1).hpf(140).room(.25).size(.5)
  .orbit(4)

// ── harmony helpers ──────────────────────────────────────────
// scale-degree offset of each chord inside G minor: Gm=0, Eb=-2, Bb=2, F=-1
const prog = "<0 0 -2 -2 2 2 -1 -1>"
const chords = "<[g3,bb3,d4]!2 [eb3,g3,bb3]!2 [bb3,d4,f4]!2 [f3,a3,c4]!2>"

// ── drums ────────────────────────────────────────────────────
// distorted 909 kick + pitched sine body tuned to G; kick fill every 8th bar
const kickPat = "<[x x x x]!7 [x x x [x x x x]]>"
const kick = stack(
  s("bd").struct(kickPat).bank("RolandTR909")
    .distort("3:.45").lpf(7000).gain(1.1),
  note("g1").struct(kickPat).s("sine")
    .penv(36).pdecay(.035).decay(.16).sustain(0)
    .distort("1.5:.6").gain(.9),
)
  // sidechain: each kick pumps bass (2), leads (3) and — gently — the crowd (4)
  .duck("2:3:4").duckattack(.09).duckdepth(".85:.85:.45")

const hats = stack(
  s("hh*16").bank("RolandTR909").gain("[.25 .45 .3 .6]*4").hpf(7000).pan(sine.range(.35, .65).fast(2)),
  s("[~ oh]*4").bank("RolandTR909").decay(.09).sustain(0).gain(.55).hpf(5000),
)
const clap = s("~ cp ~ cp").bank("RolandTR909").room(.35).size(.4).gain(.8).distort("1:.6")
const ride = s("rd*4").bank("RolandTR909").gain(.25).hpf(6000)

// ── rolling bass: 3 sixteenths after every kick, following the chords ──
const bass = n("[~ 0 0 0]*4".add(prog)).scale("G1:minor")
  .s("sawtooth")
  .lpf(300).lpenv(4).lpattack(.001).lpdecay(.05).lpsustain(0).lpq(9).ftype("ladder")
  .decay(.045).sustain(0)
  .distort("2:.4")
  .orbit(2)

// ── acid line (303-ish 16ths, diatonic to G minor, follows the chords) ──
const acidDeg = "<[0 0 7 0 2 0 4 0 -1 0 7 0 3 0 2 4] [0 0 7 0 2 0 4 0 -1 0 7 0 4 3 2 1]>"
const acid = n(acidDeg.add(prog)).scale("G2:minor")
  .s("sawtooth")
  .lpf(sine.range(350, 2400).slow(16)).lpq(16).ftype("ladder")
  .lpenv("[3 1 5 1]*4").lpdecay(.07).lpsustain(0)
  .decay(.09).sustain(.15)
  .velocity("[1 .6 .8 .6]*4")
  .distort("2.5:.3")
  .delay(.25).delaytime(.15).delayfeedback(.45)
  .gain(.6)
  .orbit(3)

// ── supersaw stabs on the crowd's chords (drop 2) ────────────
const stabs = note(chords)
  .struct("x ~ ~ x ~ ~ x ~ ~ ~ x ~ x ~ ~ ~")
  .s("supersaw").unison(7).spread(.8).detune(.35)
  .lpf(3200).decay(.12).sustain(0)
  .room(.4).size(.6).gain(.45)
  .orbit(3)

// ── break / build elements ───────────────────────────────────
const pad = note(chords)
  .s("supersaw").unison(5).spread(.9).detune(.25)
  .attack(.4).release(.8).lpf(sine.range(600, 1800).slow(8))
  .room(.8).size(.9).gain(.35)
  .orbit(3)
const snareRoll = s("<sd*4 sd*4 sd*8 sd*8 sd*16 sd*16 [sd*16,sd*32] [sd*16,sd*32]>").bank("RolandTR909")
  .gain(saw.range(.25, .9).slow(8)).hpf(saw.range(200, 2500).slow(8)).room(.3)
const riser = s("white*16").decay(.06).sustain(0)
  .hpf(saw.range(300, 9000).slow(8)).gain(saw.range(.03, .3).slow(8))
const filteredAcid = acid.lpf(700).lpq(12).gain(.4)

// ── arrangement (must add up to LEN = 128 cycles) ────────────
$: arrange(
  [8,  pad.gain(.25)],                                            // crowd alone, soft pad
  [8,  stack(kick, hats.hpf(9000))],                              // kick comes in
  [32, stack(kick, hats, clap, bass, acid, ride)],                // drop 1
  [16, stack(pad, filteredAcid, hats.gain(.4))],                  // break: crowd takes over
  [8,  stack(snareRoll, riser, pad.gain(.25))],                   // build
  [48, stack(kick, hats, clap, bass, acid.lpq(20), stabs, ride)], // drop 2
  [8,  stack(kick, hats, bass.lpf(200))],                         // outro
)
