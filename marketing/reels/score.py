"""Original scores for reels G, H, I, J from real sampled instruments (lemo-opuscar sampler, CC0 libraries),
plus the full mix (voice + score + foley) for the lemo-opuscar films I and J.
Run with the lemo-opuscar venv:  ~/lemo-opuscar/.venv/bin/python score.py g h i j
G and H get assets/music.wav (HyperFrames mixes voice and effects); I and J get mix.wav for core/render/mux.sh."""
import json, os, sys
import numpy as np, soundfile as sf

LIB = os.path.expanduser("~/lemo-opuscar")
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio import sfx
from core.audio.sfx import SR, add, noise, bp, lp, hp, t_, env_exp, norm, compress

S.seed(9)
B = 0.5  # 120 bpm


def chord_events(t, inst, notes, dur, vel, pan=0.0):
    return [(t, inst, n, dur, vel, pan + 0.15 * (i - 1)) for i, n in enumerate(notes)]


def ostinato(t0, t1, notes, inst="marimba", vel=0.5, step=B / 2, pan=-0.2):
    ev, t, i = [], t0, 0
    while t < t1 - 1e-6:
        ev.append((round(t, 4), inst, notes[i % len(notes)], step * 1.6, vel * (1.0 if i % 4 == 0 else 0.8), pan))
        t += step; i += 1
    return ev


def hits(t0, t1, inst, var, every, vel, pan=0.0, offset=0.0):
    ev, t = [], t0 + offset
    while t < t1 - 1e-6:
        ev.append((round(t, 4), inst, var, None, vel, pan)); t += every
    return ev


def score_g(D=15.9):
    ev = []
    ev += ostinato(0.0, 6.0, ["A3", "C4", "E4", "A4", "E4", "C4"], vel=0.42)
    ev += ostinato(6.0, 7.0, ["A3", "E4"], vel=0.3, step=B)                       # the quiet hold
    ev += ostinato(7.0, 11.4, ["A3", "C4", "E4", "A4", "G4", "E4", "C4", "E4"], vel=0.5)
    ev += hits(1.8, 6.0, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(7.0, 11.4, "hihat", "closed", B / 2, 0.28, 0.3)
    ev += hits(7.0, 11.4, "frame_drum", "large", B * 2, 0.55)
    for k, ch in enumerate([["A3", "C4", "E4"], ["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"]] * 2):
        t = 1.8 + k * 2 * B * 2
        if t < 11.3: ev += chord_events(t, "vibraphone", ch, 1.8, 0.35)
    ev += chord_events(11.45, "vibraphone", ["A3", "C4", "E4", "A4"], 4.0, 0.45)
    ev += chord_events(13.45, "vibraphone", ["C4", "E4", "G4", "C5"], 2.4, 0.4)
    ev.append((12.2, "glockenspiel", "A6", 2.5, 0.5, 0.0))
    return ev, D


def score_h(D=16.0):
    ev = []
    riff = ["D3", "D3", "F3", "A3", "C4", "A3", "F3", "E3"]
    for a, b in [(0.0, 3.0), (3.12, 11.3)]:
        ev += ostinato(a, b, riff, vel=0.5, step=B / 2)
        ev += hits(a, b, "shaker", "down", B / 2, 0.25, 0.35)
        ev += hits(a + B, b, "claps", "group", B * 2, 0.35, -0.1)
        ev += hits(a, b, "frame_drum", "large", B * 2, 0.6)
        ev += hits(a + 0.75, b, "frame_drum", "small", B * 2, 0.4, 0.2)
    ev += chord_events(11.45, "vibraphone", ["D3", "F3", "A3", "D4"], 4.5, 0.45)
    ev += chord_events(13.4, "vibraphone", ["F3", "A3", "C4", "F4"], 2.5, 0.4)
    ev.append((11.5, "glockenspiel", "D6", 2.5, 0.45, 0.0))
    return ev, D


def score_i(D=14.9):
    ev = []
    ev += ostinato(0.0, 9.9, ["C4", "G4", "E4", "G4"], vel=0.42)
    ev += hits(1.9, 9.9, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(6.46, 9.9, "frame_drum", "large", B, 0.55)
    for k, n in enumerate(["C5", "D5", "E5", "G5", "A5", "C6", "D6"]):        # one note per hop of the gold square
        ev.append((round(6.46 + k * 0.42, 3), "glockenspiel", n, 1.2, 0.5, 0.1))
    # 9.9 → 10.45: hard stop, a near-silent bar. Then the resolve
    ev += chord_events(10.45, "vibraphone", ["C4", "E4", "G4", "C5"], 4.4, 0.45)
    ev += ostinato(10.45, 12.4, ["C5", "G4", "E4", "C4"], vel=0.35, step=B / 2)
    ev.append((11.55, "glockenspiel", "E6", 2.5, 0.5, 0.0))
    return ev, D


def score_j(D=15.0):
    L = 0.35  # the film runs 0.35 s ahead of the drawing schedule
    mel = [  # one unbroken clarinet line (D major, gentle); time in drawing time
        (0.2, "D4", 0.9), (1.25, "F#4", 0.6), (1.85, "A4", 0.6), (2.45, "B4", 0.4), (2.85, "A4", 0.45), (3.3, "F#4", 1.0),
        # 4.35 → 4.85: the stop. Silence.
        (4.85, "D4", 1.2), (6.0, "E4", 0.6), (6.6, "F#4", 0.6), (7.2, "G4", 0.6), (7.8, "A4", 0.6), (8.4, "B4", 0.6), (9.0, "C#5", 0.9),
        (9.9, "D5", 1.6), (11.55, "F#5", 1.3), (12.9, "D5", 2.3),
    ]
    ev = [(round(t - L, 3), "clarinet", p, d, 0.5, 0.0) for t, p, d in mel if t - L >= 0]
    ev.append((round(11.6 - L, 3), "glockenspiel", "A6", 2.5, 0.5, 0.0))      # the one gold moment
    return ev, D


def score_k(D=14.6):
    ev = []
    ev += ostinato(0.0, 9.0, ["D4", "A4", "F4", "A4"], vel=0.42)
    ev += hits(1.35, 9.0, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(5.3, 9.0, "frame_drum", "large", B, 0.55)
    ev.append((5.75, "glockenspiel", "D6", 1.4, 0.5, 0.1))                    # the gold fills the hole
    for i, n in enumerate(["F5", "A5", "D6"]):                                 # one note per check
        ev.append((round(7.2 + i * 0.09, 3), "glockenspiel", n, 1.0, 0.4, 0.1))
    ev.append((8.63, "glockenspiel", "F6", 1.6, 0.5, 0.0))                     # 29 → 30
    # 9.0 → 9.5: the near-silent bar, then the resolve on the knife
    ev += chord_events(9.5, "vibraphone", ["D4", "F4", "A4", "D5"], 4.4, 0.45)
    ev += ostinato(9.5, 11.4, ["D5", "A4", "F4", "D4"], vel=0.35, step=B / 2)
    ev.append((10.6, "glockenspiel", "A6", 2.5, 0.5, 0.0))
    return ev, D


def score_l(D=15.9):
    ev = []
    ev += ostinato(0.0, 10.7, ["G3", "D4", "B3", "D4"], vel=0.42)
    ev += hits(1.65, 10.7, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(5.95, 10.7, "frame_drum", "large", B, 0.55)
    for t, ch in [(5.95, ["G3", "B3", "D4"]), (7.39, ["C4", "E4", "G4"]), (8.87, ["D4", "F#4", "A4"])]:   # one chord per step, rising
        ev += chord_events(t, "vibraphone", ch, 1.4, 0.4)
    for t, n in [(6.3, "G5"), (7.72, "B5"), (9.2, "D6")]:
        ev.append((t, "glockenspiel", n, 1.2, 0.5, 0.1))
    ev += hits(10.55, 11.15, "hihat", "closed", B / 4, 0.3, 0.3)              # the timer
    ev += chord_events(11.2, "vibraphone", ["G3", "B3", "D4", "G4"], 4.6, 0.45)
    ev += ostinato(11.2, 13.2, ["G4", "D4", "B3", "G3"], vel=0.35, step=B / 2)
    ev.append((12.3, "glockenspiel", "B6", 2.5, 0.5, 0.0))
    return ev, D


def score_m(D=16.0):
    L = 0.35
    mel = [  # drawing time; a slow night line in A minor, then up into A major at the peak
        (0.1, "E4", 0.9), (1.0, "A4", 0.6), (1.6, "C5", 0.6), (2.2, "B4", 0.5), (2.7, "A4", 0.45),
        # 3.15 → 3.6: the stop on the dot. Silence.
        (3.6, "A3", 1.2), (4.8, "C4", 0.6), (5.4, "E4", 0.6), (6.0, "A4", 0.6), (6.6, "B4", 0.6), (7.2, "C5", 0.9),
        (8.2, "E5", 1.0), (9.2, "D5", 0.6), (9.8, "C#5", 0.8),
        (10.6, "E5", 1.4), (12.0, "A5", 1.2), (13.2, "E5", 2.3),
    ]
    ev = [(round(t - L, 3), "clarinet", p, d, 0.5, 0.0) for t, p, d in mel if t - L >= 0]
    ev.append((round(12.25 - L, 3), "glockenspiel", "A6", 2.5, 0.5, 0.0))
    return ev, D


def score_n(D=15.0):
    L = 0.35
    mel = [  # drawing time; warm G major, one unbroken line
        (0.1, "G4", 0.9), (1.1, "B4", 0.6), (1.7, "D5", 0.6), (2.4, "C5", 0.5), (2.9, "B4", 0.5),
        (3.4, "A4", 0.4), (3.8, "B4", 0.4), (4.2, "C5", 0.4), (4.6, "D5", 0.7),           # the chart rises
        (5.4, "G4", 1.2), (6.6, "A4", 0.6), (7.2, "B4", 0.6), (7.8, "C5", 0.6), (8.4, "D5", 0.6), (9.0, "E5", 0.9),
        (10.1, "D5", 1.5), (11.8, "B5", 1.3), (13.0, "G5", 2.0),
    ]
    ev = [(round(t - L, 3), "clarinet", p, d, 0.5, 0.0) for t, p, d in mel if t - L >= 0]
    ev.append((round(11.8 - L, 3), "glockenspiel", "D7", 2.5, 0.5, 0.0))
    return ev, D


def score_o(D=16.5):
    # the failed jump: a run up and a thud. Then one rising note per step, and the resolve on the peak
    ev = [(round(0.45 + k * 0.06, 3), "glockenspiel", n, 0.5, 0.4, 0.1) for k, n in enumerate(["A4", "C5", "E5", "A5", "C6", "E6"])]
    ev += [(round(1.05 + k * 0.07, 3), "marimba", n, 0.4, 0.4, -0.1) for k, n in enumerate(["E5", "C5", "A4", "E4", "C4"])]
    ev.append((1.5, "frame_drum", "large", None, 0.9, 0.0))
    ev += ostinato(1.75, 11.2, ["A3", "E4", "C4", "E4"], vel=0.4)
    ev += hits(2.6, 11.2, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(8.05, 11.2, "frame_drum", "large", B, 0.5)
    for t, n in [(2.6, "A4"), (2.95, "B4"), (4.45, "C5"), (5.85, "D5"), (7.0, "E5"), (8.05, "G5"), (8.87, "A5"), (9.84, "C6")]:
        ev.append((t, "glockenspiel", n, 1.2, 0.5, 0.1))
        ev.append((t, "frame_drum", "small", None, 0.4, 0.2))
    for t, ch in [(3.64, ["A3", "C4", "E4"]), (5.85, ["F3", "A3", "C4"]), (8.05, ["C4", "E4", "G4"]), (9.84, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.8, 0.35)
    # 11.2 -> 11.9: the near-silent bar
    for t, n in [(12.08, "D6"), (12.4, "E6"), (12.72, "G6")]:
        ev.append((t, "glockenspiel", n, 0.8, 0.5, 0.1)); ev.append((t, "frame_drum", "small", None, 0.45, 0.2))
    ev += chord_events(13.34, "vibraphone", ["A3", "C#4", "E4", "A4"], 4.2, 0.5)
    ev.append((13.34, "frame_drum", "large", None, 0.7, 0.0)); ev.append((13.34, "glockenspiel", "A6", 2.5, 0.5, 0.0))
    return ev, D


def score_p(D=16.3):
    # a pulse that climbs a tone on every dive, held on what Dhirwa is, then the whole run backwards on the pull-out
    ev = []
    dives = [(0.0, "D3"), (1.45, "E3"), (2.3, "F#3"), (4.2, "A3"), (5.05, "B3")]
    for (t, n), t1 in zip(dives, [1.45, 2.3, 4.2, 5.05, 6.5]):
        ev += ostinato(t, t1, [n, n], inst="marimba", vel=0.45, step=B / 2)
    for t, n in [(1.45, "E5"), (2.3, "F#5"), (4.2, "A5"), (5.05, "B5"), (6.5, "D6")]:
        ev.append((t, "glockenspiel", n, 1.2, 0.5, 0.1)); ev.append((t, "frame_drum", "large", None, 0.6, 0.0))
    ev += hits(1.45, 6.5, "hihat", "closed", B / 2, 0.22, 0.3)
    for t, ch in [(6.5, ["D4", "F#4", "A4"]), (8.72, ["G3", "B3", "D4"]), (10.08, ["A3", "C#4", "E4"])]:
        ev += chord_events(t, "vibraphone", ch, 2.2, 0.4)
    ev += ostinato(6.5, 11.4, ["D4", "A4", "F#4", "A4"], vel=0.3, step=B / 2)
    ev += [(round(12.0 + k * 0.17, 3), "glockenspiel", n, 0.6, 0.45, 0.1) for k, n in enumerate(["D6", "B5", "A5", "F#5", "E5", "D5", "A4"])]
    ev += chord_events(13.2, "vibraphone", ["D4", "F#4", "A4", "D5"], 4.2, 0.5)
    ev.append((13.2, "frame_drum", "large", None, 0.7, 0.0)); ev.append((13.2, "glockenspiel", "A6", 2.5, 0.5, 0.0))
    return ev, D


def score_q(D=14.8):
    # chaos: notes with no grid. On the snap everything locks to the beat; one chord per shape
    ev = [(round(0.07 * k * (1 + 0.37 * ((k * 7) % 5)) % 2.05, 3), "marimba",
           ["E4", "A#4", "C5", "F#3", "D#5", "G4", "B3", "F5"][k % 8], 0.3, 0.38, 0.6 * ((k % 5) / 2 - 1)) for k in range(26)]
    ev.append((2.16, "frame_drum", "large", None, 0.85, 0.0))
    ev += ostinato(2.16, 9.4, ["E4", "B4", "G4", "B4"], vel=0.42)
    ev += hits(3.2, 9.4, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(5.09, 9.4, "frame_drum", "large", B * 2, 0.5)
    for t, ch in [(2.16, ["E3", "G3", "B3"]), (4.33, ["C4", "E4", "G4"]), (5.09, ["G3", "B3", "D4"]), (6.69, ["A3", "C4", "E4"]), (8.19, ["B3", "D#4", "F#4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.6, 0.38)
    for t, n in [(3.2, "E5"), (3.71, "G5")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.45, 0.1))
    for t, n in [(9.95, "E5"), (10.4, "G5"), (10.67, "B5"), (10.95, "D6"), (11.2, "E6")]:   # one note per step
        ev.append((t, "glockenspiel", n, 0.9, 0.5, 0.1))
    ev += chord_events(11.72, "vibraphone", ["E4", "G#4", "B4", "E5"], 3.6, 0.5)
    ev.append((11.72, "frame_drum", "large", None, 0.7, 0.0)); ev.append((11.72, "glockenspiel", "B6", 2.3, 0.5, 0.0))
    return ev, D


def score_r(D=25.6):
    """Reel R (Mr Sayed's blueprint review): ostinato under the speech, a glockenspiel note as each video's row is solved,
    one chord per phrase, a hard stop before the knife, the resolve on the end card."""
    ev = []
    ev += ostinato(0.0, 19.95, ["A3", "E4", "C4", "E4"], vel=0.4)
    ev += hits(3.9, 19.95, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(6.33, 19.95, "frame_drum", "large", B, 0.5)
    ev.append((3.9, "frame_drum", "large", None, 0.8, 0.0))
    for t, n in [(6.33 + 7 * 0.115, "A5"), (6.33 + 15 * 0.115, "C6"), (6.33 + 19 * 0.115, "E6"), (6.33 + 25 * 0.115, "A6")]:  # one note per finished video
        ev.append((round(t, 3), "glockenspiel", n, 1.2, 0.5, 0.1))
    for t, ch in [(3.93, ["A3", "C4", "E4"]), (10.3, ["F3", "A3", "C4"]), (14.07, ["C4", "E4", "G4"]), (16.98, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.8, 0.36)
    # 19.95 -> 20.5: a near-silent bar, then the resolve
    ev += chord_events(20.5, "vibraphone", ["C4", "E4", "G4", "C5"], 5.0, 0.45)
    ev += ostinato(20.5, 23.0, ["C5", "G4", "E4", "C4"], vel=0.33, step=B / 2)
    ev.append((21.6, "glockenspiel", "E6", 2.5, 0.5, 0.0))
    return ev, D


def score_s(D=28.6):
    """Reel S (the hyped course ad): a driving marimba and hi-hat under the voice, a drum on each cut,
    a glockenspiel run while the 26 questions are solved, a near-silent bar before the end card."""
    ev = []
    ev += ostinato(0.0, 22.5, ["A3", "E4", "C5", "E4"], vel=0.42)
    ev += hits(0.0, 22.5, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(2.47, 22.5, "frame_drum", "large", B, 0.45)
    for t in [2.47, 5.12, 5.74, 7.52, 9.35, 13.57, 16.05, 19.21]:
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
    for t, ch in [(0.0, ["A3", "C4", "E4"]), (2.47, ["F3", "A3", "C4"]), (5.74, ["C4", "E4", "G4"]), (7.52, ["G3", "B3", "D4"]),
                  (9.35, ["A3", "C4", "E4"]), (13.57, ["F3", "A3", "C4"]), (16.05, ["C4", "E4", "G4"]), (19.21, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.8, 0.34)
    run = ["A4", "C5", "E5", "A5", "C6", "E6"]
    for i in range(26):                                   # one glockenspiel note per solved question
        ev.append((round(11.08 + i * 0.088, 3), "glockenspiel", run[i % 6], 0.5, 0.32, 0.1))
    ev += chord_events(24.15, "vibraphone", ["C4", "E4", "G4", "C5"], 4.4, 0.45)
    ev += ostinato(24.15, 26.6, ["C5", "G4", "E4", "C4"], vel=0.33, step=B / 2)
    ev.append((24.42, "glockenspiel", "E6", 2.5, 0.5, 0.0))
    return ev, D


def score_t(D=17.0):
    """Reel T (the search bar): a sparse late-night marimba while he types, a drum and a bright chord on "found it",
    then a driving pulse with a glockenspiel note on every result line and sitelink, a near-silent bar, the resolve."""
    ev = []
    ev += ostinato(0.0, 4.0, ["A3", "E4", "A3", "C4"], vel=0.3, step=B)
    ev += chord_events(0.0, "vibraphone", ["A3", "C4", "E4"], 3.8, 0.25)
    ev.append((4.12, "frame_drum", "large", None, 0.9, 0.0))
    ev += chord_events(4.12, "vibraphone", ["C4", "E4", "G4", "C5"], 1.6, 0.42)
    ev += ostinato(4.62, 12.3, ["C4", "G4", "E4", "G4"], vel=0.42)
    ev += hits(4.62, 12.3, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(8.82, 12.3, "frame_drum", "large", B, 0.5)
    for t, n in [(4.69, "C5"), (5.58, "E5"), (6.62, "G5"), (7.90, "A5"), (8.82, "C6"), (10.84, "D6"), (11.38, "E6")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.45, 0.1))
    for t, ch in [(5.58, ["A3", "C4", "E4"]), (7.90, ["F3", "A3", "C4"]), (8.82, ["C4", "E4", "G4"]), (10.84, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.6, 0.34)
    # 12.3 -> 12.6: the near-silent bar
    ev += chord_events(12.6, "vibraphone", ["C4", "E4", "G4", "C5"], 4.2, 0.48)
    ev.append((12.6, "frame_drum", "large", None, 0.7, 0.0)); ev.append((12.62, "glockenspiel", "G6", 2.5, 0.5, 0.0))
    ev += ostinato(12.6, 14.6, ["C5", "G4", "E4", "C4"], vel=0.3, step=B / 2)
    return ev, D


def score_u(D=20.2):
    """Reel U (the departures board): a travelling pulse, one chord and one glockenspiel note as each station lands,
    a lift on "Dhirwa", a near-silent bar before the end card. The flap clicks are added from the board's own SCHED."""
    ev = []
    ev += ostinato(0.0, 2.6, ["D3", "A3", "D4", "A3"], vel=0.32, step=B / 2)
    ev += ostinato(2.6, 14.4, ["D4", "A4", "F#4", "A4"], vel=0.4)
    ev += hits(2.6, 14.4, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(2.6, 14.4, "frame_drum", "large", B * 2, 0.45)
    for t, n, ch in [(4.20, "D5", ["D3", "F#3", "A3"]), (6.04, "F#5", ["G3", "B3", "D4"]), (8.15, "A5", ["A3", "C#4", "E4"]),
                     (9.85, "D6", ["D4", "F#4", "A4"]), (10.74, "E6", ["B3", "D4", "F#4"]), (12.15, "F#6", ["G3", "B3", "D4"]), (13.43, "A6", ["A3", "C#4", "E4"])]:
        ev.append((t, "glockenspiel", n, 1.2, 0.48, 0.1))
        ev += chord_events(t, "vibraphone", ch, 1.6, 0.36)
    ev.append((9.85, "frame_drum", "large", None, 0.85, 0.0))
    # 14.4 -> 14.9: the near-silent bar
    ev += chord_events(14.9, "vibraphone", ["D4", "F#4", "A4", "D5"], 4.6, 0.5)
    ev.append((14.9, "frame_drum", "large", None, 0.7, 0.0)); ev.append((14.92, "glockenspiel", "A6", 2.5, 0.5, 0.0))
    ev += ostinato(14.9, 17.2, ["D5", "A4", "F#4", "D4"], vel=0.3, step=B / 2)
    return ev, D


def flap_clicks(D, html="u/index.html", gap=0.075):
    """One dry click per flip of the board, read from SCHED in the composition so sound and picture cannot drift."""
    import re
    sched = json.loads(re.search(r"const SCHED = (\[.*?\n\]);", open(html, encoding="utf-8").read(), re.S).group(1))
    out = np.zeros((int(D * SR), 2), np.float32)
    for i, (cell, t_end, _, n) in enumerate(sched):
        for k in range(n):
            t = t_end - (n - 1 - k) * gap
            last = k == n - 1
            add(out, clack(0.32 if last else 0.18), t, 1.0, 0.35 if cell[0] == "n" else -0.15)
    return out


def score_v(D=19.9):
    """Reel V (the level map): a bouncy pentatonic marimba, a level-up arpeggio on every cleared stage, a ticking timer,
    a rising run under the odometer, a big chord on the peak, a near-silent bar before the end card."""
    ev = []
    ev += ostinato(0.0, 6.85, ["C4", "E4", "G4", "A4", "G4", "E4"], vel=0.4)
    ev += hits(2.0, 6.85, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(2.0, 6.85, "frame_drum", "large", B, 0.45)
    for t in (2.82, 3.99, 6.69):                                                   # level up
        ev += [(round(t + k * 0.06, 3), "glockenspiel", n, 0.6, 0.45, 0.1) for k, n in enumerate(["C5", "E5", "G5", "C6"])]
    ev.append((5.45, "glockenspiel", "G5", 0.8, 0.45, 0.1))
    ev += hits(5.5, 6.65, "hihat", "closed", B / 4, 0.3, 0.3)                       # the timer
    ev += [(round(7.0 + k * 0.11, 3), "marimba", n, 0.3, 0.42, 0.0) for k, n in enumerate(["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5", "G5", "A5", "C6"])]
    ev += chord_events(8.63, "vibraphone", ["A3", "C4", "E4", "G4"], 0.8, 0.4)
    ev += chord_events(9.6, "vibraphone", ["C4", "E4", "G4", "C5"], 1.2, 0.5)
    ev.append((9.6, "frame_drum", "large", None, 0.9, 0.0)); ev.append((9.6, "glockenspiel", "C7", 1.6, 0.5, 0.0))
    ev += ostinato(10.7, 14.4, ["A3", "E4", "C4", "E4"], vel=0.38)
    ev += hits(10.7, 14.4, "hihat", "closed", B / 2, 0.2, 0.3)
    for t, ch in [(10.81, ["A3", "C4", "E4"]), (11.85, ["F3", "A3", "C4"]), (13.21, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 1.4, 0.36)
    ev += chord_events(14.9, "vibraphone", ["C4", "E4", "G4", "C5"], 4.4, 0.5)
    ev.append((14.9, "frame_drum", "large", None, 0.7, 0.0)); ev.append((14.92, "glockenspiel", "E6", 2.5, 0.5, 0.0))
    ev += ostinato(14.9, 17.0, ["C5", "G4", "E4", "C4"], vel=0.3, step=B / 2)
    return ev, D


def end_card(ev, t, D):
    """The shared close: a near-silent bar before `t`, then the resolve chord, the gold point's note and a soft run."""
    ev += chord_events(t, "vibraphone", ["C4", "E4", "G4", "C5"], D - t, 0.5)
    ev.append((t, "frame_drum", "large", None, 0.7, 0.0)); ev.append((t + 0.02, "glockenspiel", "G6", 2.5, 0.5, 0.0))
    ev += ostinato(t, min(D - 1.0, t + 2.3), ["C5", "G4", "E4", "C4"], vel=0.3, step=B / 2)


def score_w(D=21.6):
    """Reel W (the class chat at midnight): a low, tense marimba while the chat panics, a lift when the link lands, a pulse
    under what Dhirwa is and the replies, then the music drops out when the group goes quiet."""
    ev = []
    ev += ostinato(0.0, 7.8, ["A2", "E3", "A2", "C3"], vel=0.32, step=B)
    ev += hits(3.27, 7.8, "hihat", "closed", B / 2, 0.2, 0.3)
    ev.append((4.16, "frame_drum", "large", None, 0.8, 0.0))
    ev += chord_events(0.0, "vibraphone", ["A3", "C4", "E4"], 4.0, 0.22)
    ev += chord_events(7.85, "vibraphone", ["C4", "E4", "G4", "C5"], 1.4, 0.42); ev.append((7.85, "glockenspiel", "E6", 1.2, 0.45, 0.1))
    ev += ostinato(8.95, 16.8, ["C4", "G4", "E4", "G4"], vel=0.4)
    ev += hits(8.95, 16.8, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(13.15, 16.8, "frame_drum", "large", B, 0.45)
    for t, n in [(9.48, "C5"), (10.98, "E5"), (12.36, "G5"), (13.15, "A5"), (14.18, "C6"), (15.67, "E6")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.45, 0.1))
    ev += chord_events(16.96, "vibraphone", ["F3", "A3", "C4"], 0.9, 0.18)   # the quiet
    end_card(ev, 17.95, D)
    return ev, D


def score_x(D=25.2):
    """Reel X (the study GPS): a calm, steady drive; every instruction gets the navigation chime, the reroute a lower
    pair, the arrival an arpeggio on the peak; a pulse under what Dhirwa is, a near-silent bar, the resolve."""
    ev = []
    ev += ostinato(0.0, 15.6, ["C4", "G4", "D4", "G4"], vel=0.3, step=B / 2)
    ev += hits(0.0, 15.6, "hihat", "closed", B, 0.16, 0.3)
    for t, ch in [(0.0, ["C3", "G3", "E4"]), (4.64, ["A2", "E3", "C4"]), (7.24, ["F3", "C4", "A4"]), (10.91, ["G3", "D4", "B4"])]:
        ev += chord_events(t, "vibraphone", ch, 3.0, 0.3)
    ev += ostinato(15.78, 21.0, ["C4", "G4", "E4", "G4"], vel=0.42)
    ev += hits(15.78, 21.0, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(15.78, 21.0, "frame_drum", "large", B, 0.45)
    for t, n in [(16.8, "E5"), (18.33, "G5"), (19.64, "C6")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.45, 0.1))
    # the navigation chime on every instruction, read from the composition: lower for the reroute, an arpeggio on arrival
    for t in sched("x/index.html", "CHIME"):
        chime(t, ["A5", "F5"] if abs(t - 4.64) < 0.01 else ["C6", "E6", "G6", "C7"] if abs(t - 14.27) < 0.01 else ["E6", "C6"], ev)
    end_card(ev, 21.3, D)
    return ev, D


def score_y(D=20.4):
    """Reel Y (the week's receipt): a playful question-and-answer marimba with a comic hit on "everything!", then a
    steady pulse while the printer runs, a thud for the stamp, the tear, a near-silent bar, the resolve."""
    ev = []
    ev += ostinato(0.0, 3.5, ["D4", "F4", "A4", "F4"], vel=0.35)
    ev.append((1.53, "glockenspiel", "A5", 0.8, 0.4, 0.1))
    ev.append((3.59, "frame_drum", "large", None, 0.85, 0.0)); ev += chord_events(3.59, "vibraphone", ["D4", "F4", "B4"], 1.0, 0.4)
    ev += chord_events(4.85, "vibraphone", ["C4", "E4", "G4"], 2.0, 0.32)
    ev += ostinato(6.69, 15.6, ["C4", "G4", "E4", "G4"], vel=0.38)
    ev += hits(6.69, 15.6, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(8.05, 15.6, "frame_drum", "large", B, 0.4)
    for t, n in [(8.05, "C5"), (8.87, "E5"), (10.29, "G5"), (11.93, "A5"), (12.7, "C6"), (14.76, "E6")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.42, 0.1))
    end_card(ev, 16.1, D)
    return ev, D


def score_z(D=31.5):
    """Reel Z (the calculus trick): a focused, sparse marimba while the pen writes, a bright hit when the answer is boxed
    and on "one line!", a pulse under "every lesson" and what Dhirwa is, a near-silent bar, the resolve."""
    ev = []
    ev += ostinato(0.0, 15.3, ["A3", "E4", "C4", "E4"], vel=0.28, step=B)
    ev += hits(1.5, 15.3, "hihat", "closed", B, 0.14, 0.3)
    for t, ch in [(0.0, ["A3", "C4", "E4"]), (4.29, ["F3", "A3", "C4"]), (7.4, ["C4", "E4", "G4"]), (11.75, ["G3", "B3", "D4"])]:
        ev += chord_events(t, "vibraphone", ch, 3.5, 0.26)
    ev.append((15.45, "glockenspiel", "E6", 1.4, 0.5, 0.1))
    ev.append((15.98, "frame_drum", "large", None, 0.9, 0.0)); ev += chord_events(15.98, "vibraphone", ["C4", "E4", "G4", "C5"], 1.2, 0.45)
    ev += ostinato(17.24, 27.0, ["C4", "G4", "E4", "G4"], vel=0.42)
    ev += hits(17.24, 27.0, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += hits(17.24, 27.0, "frame_drum", "large", B, 0.42)
    for t, n in [(18.8, "E5"), (20.56, "G5"), (22.29, "C6"), (23.05, "C5"), (24.44, "E5"), (26.04, "G5")]:
        ev.append((t, "glockenspiel", n, 1.0, 0.42, 0.1))
    end_card(ev, 27.2, D)
    return ev, D


def sched(html, name):
    """A schedule the composition declares on one line (`const NAME = [...];`), so foley follows the picture."""
    import re
    return json.loads(re.search(r"const %s = (\[.*?\]);" % name, open(html, encoding="utf-8").read()).group(1))


def buzz(d=0.3, v=1.0):
    tt = t_(d)
    return norm(lp(np.sign(np.sin(2 * np.pi * 160 * tt)) * (np.sin(2 * np.pi * 14 * tt) > 0), 900)) * v


def printer(d, v=1.0):
    tt = t_(d)
    x = bp(noise(d), 900, 4000) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 48 * tt))) * np.minimum(1, tt / 0.02) * np.minimum(1, (d - tt) / 0.03)
    return norm(x) * v


def pen(d, v=1.0):
    tt = t_(d)
    flutter = 0.45 + 0.55 * np.abs(np.sin(2 * np.pi * 6.5 * tt + 1.3 * np.sin(2 * np.pi * 2.1 * tt)))
    return norm(bp(noise(d), 1500, 6000) * flutter * np.minimum(1, tt / 0.03) * np.minimum(1, (d - tt) / 0.04)) * v


def chime(t, notes, ev, vel=0.5):
    for k, n in enumerate(notes):
        ev.append((round(t + k * 0.16, 3), "glockenspiel", n, 0.9, vel, 0.0))


def foley_w(D):
    out = np.zeros((int(D * SR), 2), np.float32)
    for t in (0.05, 1.0, 2.0):
        add(out, buzz(0.28, 0.22), t, 1.0, 0.0)
    for _, t in sched("w/index.html", "MSG"):
        add(out, sfx.pop(0.5), t, 1.0, 0.2)
    for k in range(11):                                  # someone is typing
        add(out, sfx.click(1.0 + 0.1 * (k % 3), 0.18), 5.2 + k * 0.09, 1.0, -0.2)
    add(out, sfx.whoosh(0.35, 0.4), 8.95, 1.0, 0.0); add(out, sfx.whoosh(0.35, 0.35), 17.95, 1.0, 0.0)
    return out


def foley_y(D):
    out = np.zeros((int(D * SR), 2), np.float32)
    for _, h, t in sched("y/index.html", "ROWS"):
        add(out, printer(max(0.18, h / 260), 0.32), t, 1.0, 0.1)
    add(out, thunk(0.6), 15.05, 1.0, 0.0)
    add(out, knife(0.45, 0.28), 15.66, 1.0, 0.0)
    add(out, sfx.whoosh(0.35, 0.35), 4.85, 1.0, 0.0)
    return out


def foley_z(D):
    out = np.zeros((int(D * SR), 2), np.float32)
    for _, t, d in sched("z/index.html", "PEN"):
        add(out, pen(d, 0.2), t, 1.0, 0.15)
    add(out, paper_slide(0.25, 0.5), 15.4, 1.0, 0.0)
    add(out, sfx.whoosh(0.35, 0.35), 17.24, 1.0, 0.0)
    return out


def render(ev, D, room=0.18):
    mix = S.render(ev, dur=D + 1.0)
    mix = S.room(mix, size=0.35, mix=room)
    n = int(D * SR); mix = mix[:n]
    fade = int(1.2 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return mix


def voice(path, D):
    v, sr = sf.read(path, dtype="float32")
    if v.ndim > 1: v = v.mean(1)
    assert sr == SR, sr
    v = compress(v, thr=0.25, ratio=3.5)
    out = np.zeros(int(D * SR), np.float32); out[: min(len(v), len(out))] = v[: len(out)]
    return out


def duck(music, vox, depth_db=10.0):
    # gain follows the voice envelope (50 ms), music drops depth_db under speech
    env = np.convolve(np.abs(vox), np.ones(int(0.05 * SR)) / int(0.05 * SR), mode="same")
    g = 1 - (1 - 10 ** (-depth_db / 20)) * np.clip(env / (env.max() * 0.25 + 1e-9), 0, 1)
    return music * g[:, None]


def paper_slide(v=1.0, d=0.18):
    return norm(bp(noise(d), 700, 5000) * np.sin(np.pi * t_(d) / d) ** 1.5) * v


def clack(v=1.0):
    d = 0.07; tt = t_(d)
    x = hp(noise(d), 2500) * env_exp(d, 0.0012) * 0.9 + np.sin(2 * np.pi * 3300 * tt) * env_exp(d, 0.01) * 0.45 + np.sin(2 * np.pi * 420 * tt) * env_exp(d, 0.012) * 0.35
    return norm(x) * v


def thunk(v=1.0):
    d = 0.12; tt = t_(d)
    return norm(np.sin(2 * np.pi * 95 * tt) * env_exp(d, 0.025) + bp(noise(d), 300, 1500) * env_exp(d, 0.006) * 0.6) * v


def knife(v=1.0, d=0.3):
    x = bp(noise(d), 1800, 7000) * np.minimum(1, t_(d) / (d * 0.7)) ** 1.5
    return norm(x) * v


def mix_i(D=14.9, key="i", score=None):
    m = render((score or score_i)(D)[0], D)
    vox = voice(f"{key}/voice.wav", D)
    m = duck(m, vox, 10)
    fol = np.zeros((int(D * SR), 2), np.float32)
    ev = json.load(open(f"{key}/events.json"))["ev"]
    for e in ev:
        if e["type"] == "clack": add(fol, clack(0.22), e["t"], 1.0, 0.6 - 0.2 * e["k"])
        elif e["type"] == "thunk": add(fol, thunk(0.5), e["t"], 1.0, 0)
        elif e["type"] == "slide": add(fol, paper_slide(0.18), e["t"] - 0.15, 1.0, 0.2)
        elif e["type"] == "knife": add(fol, knife(0.3), e["t"], 1.0, 0)
        elif e["type"] == "land": add(fol, thunk(0.3), e["t"], 1.0, 0)
    out = m * 0.55 + fol + vox[:, None] * 1.0
    return out


def mix_j(D=15.0, key="j", score=None):
    m = render((score or score_j)(D)[0], D, room=0.25)
    vox = voice(f"{key}/voice.wav", D)
    m = duck(m, vox, 5)
    ev = json.load(open(f"{key}/events.json"))["ev"]
    # pen on paper: band-passed noise, brighter and louder when the nib is fast
    pen = np.zeros(int(D * SR), np.float32); hop = int(SR / 30)
    base_lo, base_hi = bp(noise(D + 0.1), 400, 2500)[: len(pen)], bp(noise(D + 0.1), 1500, 6000)[: len(pen)]
    amp = np.zeros(len(pen), np.float32); bright = np.zeros(len(pen), np.float32)
    for e in ev:
        if e["type"] != "pen": continue
        i = int(e["t"] * SR); v = e["v"]
        amp[i: i + hop] = np.sqrt(min(v, 2500) / 2500); bright[i: i + hop] = min(v, 1500) / 1500
    k = int(0.03 * SR); amp = np.convolve(amp, np.ones(k) / k, "same"); bright = np.convolve(bright, np.ones(k) / k, "same")
    pen = (base_lo * (1 - bright) + base_hi * bright) * amp
    pen = norm(pen) * 0.12
    env = np.convolve(np.abs(vox), np.ones(int(0.05 * SR)) / int(0.05 * SR), mode="same")
    pen *= 1 - 0.37 * np.clip(env / (env.max() * 0.25 + 1e-9), 0, 1)        # pen ducks ~4 dB under the voice
    out = m * 0.6 + np.stack([pen, pen], 1) + vox[:, None]
    # the stop: literal silence on the music bus
    for e in ev:
        if e["type"] == "stop":
            a, b = int(e["t"] * SR), int((e["t"] + 0.5) * SR)
            out[a:b] = vox[a:b, None]
    return out


def score_5(hits_at, D=5.0, te=2.9, ticks=()):
    """The 5-second ads (a5, b5, c5): a drive from frame 0 (no quiet intro in a 5 s ad), a glockenspiel on every slam,
    a short breath before the end card, then the shared resolve."""
    ev = []
    ev += ostinato(0.0, te - 0.15, ["A3", "E4", "C4", "E4"], vel=0.42, step=B / 2)
    ev += hits(0.0, te - 0.15, "frame_drum", "large", B, 0.55)
    ev += hits(0.0, te - 0.15, "hihat", "closed", B / 4, 0.2, 0.3)
    ev += chord_events(0.0, "vibraphone", ["A3", "C4", "E4"], 1.0, 0.35)
    notes = ["C5", "E5", "G5", "A5", "C6", "D6"]
    for i, t in enumerate(hits_at):
        ev.append((t, "glockenspiel", notes[i % len(notes)], 0.9, 0.45, 0.1))
    for t in ticks:
        ev.append((t, "woodblock", "a", None, 0.6, 0.0))
    end_card(ev, te, D)
    return ev, D


def score_live(D=9.4, v0=2.45, v1=7.1, te=7.15):
    """The live-brand quick reel (marketing/ads-live/reel): a drive from frame 0 with a glockenspiel on every hard cut,
    a quieter bed under Sultan's line so the words stay clear, then the shared resolve on the end card."""
    ev = []
    ev += ostinato(0.0, v0, ["A3", "E4", "C4", "E4"], vel=0.45, step=B / 2)
    ev += hits(0.0, v0, "frame_drum", "large", B, 0.6)
    ev += hits(0.0, v0, "hihat", "closed", B / 4, 0.2, 0.3)
    for t, n in [(0.0, "C5"), (0.8, "E5"), (1.35, "G5"), (1.9, "C6")]:
        ev.append((t, "glockenspiel", n, 0.9, 0.45, 0.1))
    ev += chord_events(v0, "vibraphone", ["F3", "A3", "C4"], 2.2, 0.26)
    ev += chord_events(v0 + 2.3, "vibraphone", ["G3", "B3", "D4"], 2.2, 0.26)
    ev += ostinato(v0, v1 - 0.2, ["C4", "G4"], vel=0.22, step=B)
    end_card(ev, te, D)
    return ev, D


def score_pl(D=23.8, te=19.6):
    """Reel PL (the free live stream): a broadcast pulse from frame 0 (frame drum on the beat, like the tag's dot), a
    glockenspiel sting on «مجاني», a drum and a chord on each cut, a ticking hi-hat under the clock, a near-silent bar
    before the end card, then the shared resolve as the live dot turns gold."""
    ev = []
    ev += hits(0.0, te - 0.6, "frame_drum", "large", B, 0.5)
    ev += hits(0.0, te - 0.6, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += ostinato(0.0, 14.5, ["A3", "E4", "C5", "E4"], vel=0.38)
    ev.append((1.78, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((1.78, "glockenspiel", "A5", 1.2, 0.4, 0.1))
    cuts = [(2.47, ["F3", "A3", "C4"]), (5.89, ["C4", "E4", "G4"]), (8.29, ["G3", "B3", "D4"]), (10.76, ["A3", "C4", "E4"]),
            (12.58, ["F3", "A3", "C4"]), (14.55, ["C4", "E4", "G4"])]
    for t, ch in cuts:
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
        ev += chord_events(t, "vibraphone", ch, 1.8, 0.32)
    ev.append((13.55, "glockenspiel", "C6", 0.8, 0.45, 0.0))           # the reminder button says «تم»
    ev += ostinato(14.55, te - 0.6, ["C4", "G4"], vel=0.22, step=B)    # quieter bed under "what Dhirwa is"
    end_card(ev, te + 0.5, D)                                          # the gold point lands on the peak
    return ev, D


def score_pl2(D=35.0, te=30.8):
    """Reel PL2 (Part 2 of the free live stream): PL's broadcast pulse on PL2's cuts, a glockenspiel sting on the giant
    «2», a tick on «تسعة» (the time) and on the reminder button, a bright sting on the attendee «5%», then the shared resolve."""
    ev = []
    ev += hits(0.0, te - 0.6, "frame_drum", "large", B, 0.5)
    ev += hits(0.0, te - 0.6, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += ostinato(0.0, 24.6, ["A3", "E4", "C5", "E4"], vel=0.38)
    ev.append((2.62, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((2.62, "glockenspiel", "A5", 1.2, 0.4, 0.1))
    chords = [["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"]]
    for i, t in enumerate([2.43, 3.45, 5.38, 8.87, 11.66, 14.47, 16.58, 18.69, 24.62]):
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
        ev += chord_events(t, "vibraphone", chords[i % 4], 1.8, 0.32)
    ev.append((10.72, "glockenspiel", "G5", 0.8, 0.4, 0.0))            # «تسعة»: the time lands
    ev.append((17.85, "glockenspiel", "C6", 0.8, 0.45, 0.0))           # the reminder button says «تم»
    ev.append((21.85, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((21.85, "glockenspiel", "C6", 1.2, 0.4, 0.08))  # «5%»
    ev += ostinato(24.62, te - 0.6, ["C4", "G4"], vel=0.22, step=B)    # quieter bed under "what Dhirwa is"
    end_card(ev, te + 0.5, D)
    return ev, D


def score_pl2s(D=25.0, te=21.9):
    """Reel PL2S (PL2 cut short): the same pulse and stings on the short cut's beats."""
    ev = []
    ev += hits(0.0, te - 0.6, "frame_drum", "large", B, 0.5)
    ev += hits(0.0, te - 0.6, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += ostinato(0.0, 17.64, ["A3", "E4", "C5", "E4"], vel=0.38)
    ev.append((2.06, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((2.06, "glockenspiel", "A5", 1.2, 0.4, 0.1))
    chords = [["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"]]
    for i, t in enumerate([1.84, 2.86, 4.30, 6.59, 8.75, 10.85, 15.57, 17.64]):
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
        ev += chord_events(t, "vibraphone", chords[i % 4], 1.8, 0.32)
    ev.append((10.01, "glockenspiel", "G5", 0.8, 0.4, 0.0))            # «تسعة»
    ev.append((13.21, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((13.21, "glockenspiel", "C6", 1.2, 0.4, 0.08))  # «5%»
    ev += ostinato(17.64, te - 0.6, ["C4", "G4"], vel=0.22, step=B)    # quieter bed under "what Dhirwa is"
    end_card(ev, te + 0.5, D)
    return ev, D


def score_bl(D=25.2, te=20.95):
    """Reel BL (the biology live stream): PL's score on BL's cuts."""
    ev = []
    ev += hits(0.0, te - 0.6, "frame_drum", "large", B, 0.5)
    ev += hits(0.0, te - 0.6, "hihat", "closed", B / 2, 0.2, 0.3)
    ev += ostinato(0.0, 15.16, ["A3", "E4", "C5", "E4"], vel=0.38)
    ev.append((1.86, "glockenspiel", "E6", 1.2, 0.55, 0.0)); ev.append((1.86, "glockenspiel", "A5", 1.2, 0.4, 0.1))
    chords = [["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"]]
    for i, t in enumerate([2.75, 5.72, 8.98, 10.87, 13.02, 15.16]):
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
        ev += chord_events(t, "vibraphone", chords[i % 4], 1.8, 0.32)
    ev.append((14.35, "glockenspiel", "C6", 0.8, 0.45, 0.0))           # the reminder button says «تم»
    ev += ostinato(15.16, te - 0.6, ["C4", "G4"], vel=0.22, step=B)    # quieter bed under "what Dhirwa is"
    end_card(ev, te + 0.5, D)
    return ev, D


def score_bs(D=33.4, te=28.8):
    """Reel BS (the biology course ad, v2 voice): score_s on BS's cuts; one glockenspiel note per ticked topic."""
    cuts = [2.64, 5.98, 6.64, 8.81, 10.99, 16.08, 19.17, 23.08]
    calm = 5.98                                           # «لا تقلق!»: a drum, no chord
    ev = []
    ev += ostinato(0.0, te - 1.6, ["A3", "E4", "C5", "E4"], vel=0.42)
    ev += hits(0.0, te - 1.6, "hihat", "closed", B / 2, 0.22, 0.3)
    ev += hits(cuts[0], te - 1.6, "frame_drum", "large", B, 0.45)
    chords = [["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"]]
    ev += chord_events(0.0, "vibraphone", ["A3", "C4", "E4"], 1.8, 0.34)
    for i, t in enumerate(cuts):
        ev.append((t, "frame_drum", "large", None, 0.85, 0.0))
        if t != calm:
            ev += chord_events(t, "vibraphone", chords[i % 4], 1.8, 0.34)
    run = ["A4", "C5", "E5", "A5", "C6", "E6"]
    for i in range(6):                                    # one note per ticked topic
        ev.append((round(13.49 + i * 0.3, 2), "glockenspiel", run[i], 0.5, 0.32, 0.1))
    ev += chord_events(te, "vibraphone", ["C4", "E4", "G4", "C5"], 4.4, 0.45)
    ev += ostinato(te, te + 2.45, ["C5", "G4", "E4", "C4"], vel=0.33, step=B / 2)
    ev.append((te + 0.27, "glockenspiel", "E6", 2.5, 0.5, 0.0))
    return ev, D


for key in sys.argv[1:]:
    if key in ("pl2", "pl2s", "bl", "bs"):
        ev, D = {"pl2": score_pl2, "pl2s": score_pl2s, "bl": score_bl, "bs": score_bs}[key]()
        sf.write(f"{key}/assets/music.wav", render(ev, D), SR)
        print(key, "music.wav", D)
        continue
    five = {"a5": lambda: score_5([0.35, 1.3, 1.75, 2.2]), "b5": lambda: score_5([0.3, 1.4, 1.75]),
            "c5": lambda: score_5([0.9, 1.5, 2.1], ticks=[0.0, 1.0, 2.0])}
    if key == "pl":
        ev, D = score_pl()
        sf.write("pl/assets/music.wav", render(ev, D), SR)
        print(key, "music.wav", D)
    elif key == "live":
        ev, D = score_live()
        sf.write("../ads-live/reel/assets/music.wav", render(ev, D), SR)
        print(key, "music.wav", D)
    elif key in five:
        ev, D = five[key]()
        sf.write(f"{key}/assets/music.wav", render(ev, D), SR)
        print(key, "music.wav", D)
    elif key in "ghopqstuvwxyz":
        ev, D = {"s": score_s, "g": score_g, "h": score_h, "o": score_o, "p": score_p, "q": score_q, "t": score_t, "u": score_u, "v": score_v,
                 "w": score_w, "x": score_x, "y": score_y, "z": score_z}[key]()
        m = render(ev, D)
        extra = {"u": flap_clicks, "w": foley_w, "y": foley_y, "z": foley_z}.get(key)
        if extra:
            m = m + extra(D)
            m = m / max(1.0, np.abs(m).max() / 0.95)
        sf.write(f"{key}/assets/music.wav", m, SR)
        print(key, "music.wav", D)
    else:
        out = {"i": lambda: mix_i(), "j": lambda: mix_j(),
               "k": lambda: mix_i(14.6, "k", score_k), "l": lambda: mix_i(15.9, "l", score_l),
               "m": lambda: mix_j(16.0, "m", score_m), "r": lambda: mix_i(25.6, "r", score_r), "n": lambda: mix_j(15.0, "n", score_n)}[key]()
        out = out / max(1.0, np.abs(out).max() / 0.95)
        sf.write(f"{key}/out/mix.wav", out.astype(np.float32), SR)
        print(key, "mix.wav", len(out) / SR)
