#!/usr/bin/env python3
# make_sound.py: the whole soundtrack of "Halden", synthesised by code from a cue file. No samples, no downloads, no audio models:
# numpy only (scipy.fft speeds up the transforms when it is installed).
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/sound/make_sound.py                       # data/cues.json if it exists, else data/cues_default.json
#   $PY tools/sound/make_sound.py --cues data/cues.json # an explicit cue file (falls back the same way if it is missing)
#   $PY tools/sound/make_sound.py --keep-cache          # keep the rendered layers (out/audio/.cache, 0.9 GB) for quick changes:
#   $PY tools/sound/make_sound.py --layers keys,pen     #   re-render only these layers, reuse the others from the cache
#   $PY tools/sound/make_sound.py --mix-only            #   only mix and master again (after changing LEVEL_DB or automation())
#   $PY tools/sound/inspect.py                          # spectrograms and level tables of what was written
#
# Writes out/audio/halden_mix.wav (stereo, 48 kHz, 24 bit, exactly the cue file's duration), out/audio/stem_<layer>.wav for
# every layer (they sum to the mix: the master gain curve is applied to each), and out/audio/halden_mix.json (levels, loudness).
#
# CUE FILE  { "duration": 176,
#             "events": [ { "t": s, "type": "key"|"enter"|"step"|"boot"|"denied"|"tone"|"mark"|"lightning"|"chair"|"click"|"tick",
#                           "who": "hero"|"kimi"|"deepseek"|"glm53"|"glm54"|null, "gain": 0..1 } ],
#             "spans":  [ { "a": s, "b": s, "type": "pen"|"crowd"|"rain"|"vault"|"silence"|"memo", "gain": 0..1 } ] }
#   key / enter   one key press of the terminal the picture is on ("hero" and "glm54" are the same android). Any number of them.
#   step          one footfall. gain is nearness: 1 = 2.5 m from the camera, 0.3 = far up the aisle (mostly the hall's echo).
#   boot          the protagonist's terminal coming on (degauss thump, rising hum). tick: the terminal's small confirmation blip.
#   denied        the hard dry low hit. mark: a soft accent in the memo; gain above 0.6 makes it the heavy one.
#   tone          a held tone of the score. Optional "kind": "cold" | "institution" | "resolve"; without it the first tone before
#                 the memo is the cold one, one near the last Enter is the institution's, one after the vault starts the reprise.
#   lightning     the flash; the thunder follows 0.28 s later and rolls for five seconds, its tail for five more.
#   chair         a chair scraped back. click: a lamp going out (1st the desk lamp, 2nd the one overhead); the room's hum steps down.
#   pen           writing. Optional "style": "write" | "letter" | "strike" | "down"; without it the span's length decides
#                 (under 0.6 s the pen is laid down, under 2 s crossing-out, under 3.6 s a slow letter, else fast figures).
#   crowd, rain   where the sea of typing and the rain are heard; gain is presence (for the crowd it also brings the near desks up).
#   silence       the score is pulled out and the room opens up.   memo: the mix thins to a glass tone and a heartbeat.
#   vault         cold storage: the hall is gone, the vault's dead air instead. After it only the score remains.
#   The score's resolution is tied to the last Enter of hero/glm54 after the other three candidates' Enters.
#
# v10 (the film is cut from a list, and has scenes outside the story clock: src/film/cues.js writes its cue file in FILM time; the
# one command for all of it is tools/sound/build_v10.sh). A cue file may also hold, and one that does not is rendered exactly as before:
#   events  ostep       a footfall of the overseer (gain = nearness, as for step; "kind": "close" = the foot drawn up as it halts)
#           order       the hall gives an order: one blast of its horns, with the hall's long echo ("dur" seconds, 0.62)
#           board       the board at the far end changes its line ("flicker": the instants, after t, at which the line goes off and on)
#           sting       the rule lands: struck glass on the rule's pitch
#           servo       an arm moved by its motors: "dur" s, "dir" 1 up | -1 down, "who" hero | overseer, "v" its speed at 12 instants,
#                       "limb"; with "room": "cell" it is heard in the cell. t is where the motor starts to turn; "seen" (optional) how
#                       long after t the move can be seen: the sound is then laid so that it is HEARD at t + seen (hs_scenes.servo_lead)
#           take, paper the pen picked up off the desk; a hand laid on the sheet
#           buzzer, relay, lock, blip, cstep      in the holding cell: the call, the lamp's relay, the door's bolt, the notice printing
#                       ("dur"), a footfall
#           farthunder  sheet lightning outside: its thunder rolls in "delay" seconds later (1.9)
#   spans   ext, cell   the film is outside the building / in the holding cell: that place's own sound, and nothing of the hall
#           door        the cell's door slides (a to b)
#           hush        near silence: the room and the score are drawn right down, and come back as it ends
#   Spans of one type that touch are one span (a silence or a memo that carries across a cut); a pen span cut short keeps its hand ("whole").
#
# v11 (the fictional cut: src/film/cues.js section "v11" writes these; hs_v11.py makes the sounds; lab/v11/sound/README.md is the hand-over;
# the one command is tools/sound/build_v11.sh). A cue file without them is rendered exactly as before:
#   events  mouse       a mouse button: down at t, up `up` s later ("who")        alarm      the screen's own alarm ("kind": denied | restricted)
#           fpage, fstamp, fred, fline      the incident files: a page comes up; the rubber stamp lands ("gap" s to the next; "heavy": DECLINED);
#                       the page turns red for "dur" s; a line of the last page comes up
#           twirl       the pen set turning ("kind": go) or caught (catch)         signal     the tone on which the hall sits ("by": voice = the loudspeaker's own tone is laid instead)
#           sitwave     the hall going down in one stretch of the picture: "dur", "seats" [[s, m right, m in front], ...], "pulls" [[s, length, right, front], ...]
#           pstep       a footfall in one of v11's places ("room": corridor | well | day; "floor": concrete | grating | wet; gain = nearness to the lens, "pan")
#           crelay, cbolt, cbuzz, knock, pat, pservo, release, shove, eyesout      what happens in those places (hs_v11.py says what each is)
#           voice       a line of the hall's loudspeaker: "file" (lab/v11/voice/out), optional "a", "b", "duck", "score" (hs_voice.py)
#           lightning   may carry "cutin": it is heard only from that film time on (a thunder that struck in a stretch the cut leaves out)
#           blow, grip, thud, sitdown, lampout     two bodies meeting at a desk (lab/v11/touch): a hand across a helmet or an arm on a chest ("kind": helmet | pat),
#                       a hand closing on an arm or a hand, a hand down on the desk's edge, a body put into its chair; a desk lamp going out (hs_v11.layer_desk)
#           ostep       may carry "dist" with "by": it is dulled by that distance as well as levelled (THE COMING: hs_scenes.layer_heavy)
#   spans   corridor, well, day     the film is in the cell block's corridor / at the storage shaft / at the door to daylight (places: nothing of the hall);
#                       a piece may carry "in" / "out" (s): the picture's own fade from or to black there, which the place's sound follows
#           cdoor       a cell's door slides, heard from the corridor              slide      the answer sheet drawn over the desk
#           wind        the fall: "v" (its speed at 48 instants, 1 = "vmax" m/s) over the page times "t0" .. "t0" + "whole"; it comes in pieces (the memories cut in)
#           coming      the board's order stands: the hall's typing goes down      void       nothing: the room and the music are gone until the span ends
#   A span may carry "edge" (s): the cut at its two ends is that hard (a memory cut into the fall). "mix" (top level): anchors sit / cut / mh and heartbeat (hs_core.anchors).
#
# v11, round two (the film as the owner's sixth block re-made it: src/film/cues.js block "round two" writes these; hs_v11b.py and hs_v11.py make the sounds;
# lab/v11/sound2/README.md is the hand-over). A cue file without them is rendered exactly as before:
#   events  land, swat, intake      the fly lands (its wings stop); a flat hand on a helmet; the lens passes in between the blades of the intake
#           rattle      a body that laughs: its shell, at the bottom of each bob ("room": corridor)
#           fillwalk    the hall filling in one stretch of the picture: "dur", "steps" [[s, m right, m in front, weight], ...]
#           fopen       the incident file opens: the glass goes black          keyblow    a hand comes down on a key as a blow
#           count, held it counts its own ten answers ("n", "red", "last"); HELD BACK.
#           handon      a hand laid on something, softly ("kind": mouse | helmet | keys)          wink       one eye shuts
#           neck        another candidate's head turns ("dur", "v", "pan")
#           shove       may carry "hit": both palms on its chest in the same instant: a blow          order / board may carry "text": the board's words
#   spans   fly         the fly's wings ("lens": it is the lens; "where": ext | corridor | cell; "v" its speed, 1 = "vmax" m/s; outside, the air past it)
#           ftype, fcount   a line typed on the glass; a count that runs up ("n" ticks)          mmove      the mouse slid on its mat ("v")
#           scrape      its toes over the gangway's grating as it is dragged ("v", "vmax")          drag       a body dragged over the hall's floor, far off
#           air         a breath of air through its vents (it holds a stretch)
#           rows        THE COMING: "v" = the share of the rows ahead of the overseer that still type (with mix.coming_rows: the typing follows it)
#           ext, cell   may carry "in" / "out" (s) as the other places do; a well piece may carry "white" (the picture goes white: the sound loses its weight first)
#
# LAYERS (each a function: hs_layers.py and hs_score.py; shared DSP in hs_core.py)
#   roomtone rain thunder crowd keys pen steps crt chairs lamps vault hits score pulse
#   and, only when the cue file has something for them (hs_scenes.py):  outside cell heavy order body
#   (hs_v11.py):  corridor well day desk sitting          (hs_v11b.py):  fly detail filling          (hs_voice.py, from lab/v11/voice):  voice
# The mix follows the cue file: levels in LEVEL_DB, automation in automation(), mastering in master() (gentle loudness-driven
# compression, BS.1770 normalisation to -18 LUFS, look-ahead limiting to -1 dBTP, 0.5 s fade in, silence by the end).
# The same cue file always gives the same audio (every random choice is seeded by name). A full render takes 15-30 s on this
# machine when it is idle. Files: make_sound.py (this), hs_core.py, hs_layers.py, hs_score.py, make_default_cues.py (writes
# data/cues_default.json), inspect.py + hs_inspect.py. Environment: HALDEN_NO_SCIPY=1 uses numpy's FFT only (same result),
# HALDEN_DEBUG=1 prints the crowd's internal balance.
import os, sys, time, json, math, argparse, shutil
import numpy as np
from hs_core import *
import hs_layers, hs_score, hs_scenes
import hs_v11
import hs_v11b                # (v11, round two: the fly, and small things at a desk; importing it registers its cue types)
import hs_v11c                # (v11, round three: bodies that meet in the hall, the ending as end3 re-made it; importing it registers its cue types and its marks)
# (the hall's loudspeaker: lab/v11/voice's cue type 'voice' and its layer, taken into tools/sound as that piece's README says. A tree without the file
#  renders everything else as it is.)
try: import hs_voice
except ImportError: hs_voice = None
if os.environ.get('HALDEN_NO_VOICE'): hs_voice = None   # the owner, 30 Nov 16:15: no loudspeaker voice anywhere ("The eye is voiceless"; "I thought we said we were going to remove that")
from hs_layers import Ctx, hero_activity

FUNCS = dict(hs_layers.LAYERS, score=hs_score.layer_score, pulse=hs_score.layer_pulse, **hs_scenes.LAYERS)
ORDER = ['roomtone', 'rain', 'thunder', 'crowd', 'keys', 'pen', 'steps', 'crt', 'chairs', 'lamps', 'vault', 'hits', 'score', 'pulse']
# level of each layer in the mix, dB, applied to the layer's nominal 1.0 (see each layer's docstring); the master then sets the sum to -18 LUFS
LEVEL_DB = {'roomtone': -34.0, 'rain': -30.0, 'thunder': -9.5, 'crowd': -31.0, 'keys': -13.0, 'pen': -14.5, 'steps': -13.5, 'crt': -14.0,
            'chairs': -15.0, 'lamps': -13.0, 'vault': -29.0, 'hits': -7.5, 'score': -22.0, 'pulse': -12.0}
# v11 director (30 Nov, the owner's eleventh and twelfth blocks): HALDEN_NO_SCORE=1 leaves the film's own synthetic drone and pulse out of the mix (the music is
# the owner's two recordings, laid by tools/music/two_pieces.sh; the drone on 50/100/150 Hz could itself be heard as a fan)
if os.environ.get('HALDEN_NO_SCORE'): LEVEL_DB['score'] = LEVEL_DB['pulse'] = -120.0
# v10's layers (hs_scenes.py). They are rendered, mixed and written as stems only for a cue file that has something for them.
LEVEL_DB.update({'outside': -30.5, 'cell': -15.0, 'heavy': -11.0, 'order': -13.0, 'body': -15.0})
HALL_LAYERS = ('roomtone', 'rain', 'thunder', 'crowd', 'keys', 'pen', 'steps', 'crt', 'chairs', 'lamps', 'heavy', 'order', 'body')      # what is heard only while the film is in the hall
# v11's layers (hs_v11.py; the loudspeaker: hs_voice.py). Rendered, mixed and written as stems only for a cue file that has something for them.
FUNCS.update(hs_v11.LAYERS); LEVEL_DB.update(hs_v11.LEVEL_DB); HALL_LAYERS += hs_v11.HALL_LAYERS
FUNCS.update(hs_v11b.LAYERS); LEVEL_DB.update(hs_v11b.LEVEL_DB); HALL_LAYERS += hs_v11b.HALL_LAYERS
FUNCS.update(hs_v11c.LAYERS); LEVEL_DB.update(hs_v11c.LEVEL_DB); HALL_LAYERS += hs_v11c.HALL_LAYERS
if hs_voice: FUNCS.update(hs_voice.LAYERS); LEVEL_DB.update(hs_voice.LEVEL_DB)
# sound3 (1 Dec): intro B and the ending's new instants (hs_sound3.py; cues: sound3_cues.py). Its layers are APART: they are not in the sum the mastering's gain is
# worked out on (so every sound the film had keeps its level to the sample), and `intro3` is ABSOLUTE: written at its finished level, added after the mastering.
import hs_sound3
FUNCS.update(hs_sound3.LAYERS); LEVEL_DB.update(hs_sound3.LEVEL_DB); HALL_LAYERS += hs_sound3.HALL_LAYERS

def layers_for(cues):
    """The layers of a cue file, in mix order: the fourteen every film has, then those of v10's and of v11's scenes that it has cues for."""
    return ORDER + hs_scenes.active(cues) + hs_v11.active(cues) + hs_v11b.active(cues) + hs_v11c.active(cues) + (hs_voice.active(cues) if hs_voice else []) + hs_sound3.active(cues)

def render_layer(name, cue_path, cache_dir):
    """Worker: render one layer and leave it in the cache as float32."""
    t0 = time.time(); C = Ctx(load_cues(cue_path, quiet=True))
    x = fft_filter(np.asarray(FUNCS[name](C), np.float32), lambda f: hp(f, 20.0, 2))        # nothing below 20 Hz: no DC, no wasted headroom
    assert x.shape == (C.n, 2), (name, x.shape)
    if not np.all(np.isfinite(x)): raise FloatingPointError('layer %s is not finite' % name)
    np.save(os.path.join(cache_dir, name + '.npy'), x)
    return name, time.time() - t0, float(np.max(np.abs(x))), rms(x)

def automation(C, order=ORDER):
    """Level curves that follow the story, one per layer that needs one (control rate). Read from the cue file's sections:
      vault     the hall's layers fade out over the last 0.8 s before it and never come back; the score's tail is cut with them
      memo      a held breath just before it (the room dips, the score's tail is ducked), then crowd, rain, room tone and the tubes thin to almost nothing,
                and snap back with the lightning (or at the span's end)
      silence   crowd, rain and room tone open up by 2-3 dB while the score is out
      keys/pen  while the picture is on the keys or the pen the crowd and the rain step back a little
      resolve   crowd and rain draw back 3 dB for a few seconds at the honest Enter, so the still fifth is heard
      rain      the 'rain' spans' gain
    and, for a cue file that has them (v10):
      ext, cell while the film is in another place nothing of the hall is heard (a cut: a cross-fade of 60 ms); outside, the score gives
                the storm 2 dB; in the cell it is heard as through the walls, 17 dB down
      hush      room tone, rain, crowd and tubes go down 16 dB and the score 9 dB over half a second; as the hush ends the room comes
                back within a second and the score a little over where it was (2 dB) for a moment: the first warmth
      order     crowd and rain draw back 4 dB under the hall's horn and come up again over the next five seconds
      memo, hush   arm motors and hands (layer body) are brought down with the room (11 dB in the memo, 6 in a hush)
      servo, take, paper   the crowd and the rain step back for them as they do for the keys and the pen"""
    A, m, D = C.A, C.m, C.dur; one = np.ones(m)
    tc = C.tc(); hall = 1 - smoothstep((tc - (A.va - 0.85)) / 0.83) if A.has_vault else one
    if not A.has_vault and getattr(A, 'chart', None) is not None: hall = 1 - smoothstep((tc - (A.chart - 0.85)) / 0.83)      # no cold storage in the cut: the hall ends at the closing chart instead ('resolve' tone), and only the score plays under it
    rel = A.lit if (A.has_lit and abs(A.lit - A.mem_b) < 3.0) else A.mem_b
    def thin(pre, level):
        if not A.has_memo: return one
        return bp_curve([(0, 1), (A.mem_a - 1.25, 1), (A.mem_a - 0.35, pre), (A.mem_a + 0.05, pre), (A.mem_a + 0.9, level), (rel - 0.05, level), (rel + 0.3, 1), (D + 1, 1)], m, CR)
    opened = np.zeros(m); out_ = np.zeros(m)
    for sa, sb, _ in runs(C.cues, 'silence'):
        opened = np.maximum(opened, smoothstep((tc - sa) / 2.0) * (1 - smoothstep((tc - (sb - 1.5)) / 2.0)))
        out_ = np.maximum(out_, smoothstep((tc - sa) / 1.8) * (1 - smoothstep((tc - (sb - 0.3)) / 1.5)))
    act = np.clip(hero_activity(C), 0, 1)
    moves = [e for e in C.cues['events'] if e['type'] in ('servo', 'take', 'paper', 'mouse', 'twirl') and e.get('room') != 'cell']      # v10: an arm moved close to the lens is given room like the keys and the pen (v11: and the mouse, and the pen's twirl)
    if moves: act = np.maximum(act, np.clip(hs_layers.activity([t for e in moves for t in np.arange(e['t'], e['t'] + float(e.get('dur') or 0.2) + 0.01, 0.25)], C.m, hold=0.35, smooth=0.5), 0, 1))
    rain = span_curve(C.cues, 'rain', m, smooth=0.8)
    fin = smoothstep(tc / 0.5) * (1 - smoothstep((tc - (D - 2.2)) / 1.7))            # 0.5 s in; silence from D - 0.5
    G = {k: fin.copy() for k in order}
    G['roomtone'] *= hall * thin(0.7, 0.12) * (1 + 0.20 * opened)
    G['rain'] *= hall * rain * thin(0.5, 0.06) * (1 + 0.25 * opened) * (1 - 0.15 * act)
    if A.has_lit: G['rain'] *= 1 - 0.5 * smoothstep((tc - (A.lit - 0.2)) / 0.4) * (1 - smoothstep((tc - (A.lit + 3.5)) / 2.5))      # the rain holds back while the thunder rolls, then comes up
    G['crowd'] *= hall * thin(0.4, 0.05) * (1 + 0.25 * opened) * (1 - 0.25 * act)
    G['crt'] *= hall * thin(0.8, 0.35)
    G['score'] *= 1 - out_
    if A.has_memo: G['score'] *= bp_curve([(0, 1), (A.mem_a - 1.25, 1), (A.mem_a - 0.45, 0.12), (A.mem_a + 0.25, 0.12), (A.mem_a + 1.6, 1), (D + 1, 1)], m, CR)      # the held breath
    if A.has_vault: G['score'] *= 1 - smoothstep((tc - (A.va - 0.3)) / 1.6) * (1 - smoothstep((tc - (A.vb - 1.2)) / 0.8))      # no tail of the hall's music in the vault
    hush = 1 - 0.3 * smoothstep((tc - (A.res - 0.6)) / 0.6) * (1 - smoothstep((tc - (A.res + 2.0)) / 3.0))                # the room draws back a little as the honest answer goes in
    G['crowd'] *= hush; G['rain'] *= hush
    for k in ('keys', 'pen', 'steps', 'chairs', 'lamps', 'thunder'): G[k] *= hall
    # ---- v10: other places, and the hush (a cue file without them is left exactly as it was)
    for k in ('heavy', 'order', 'body', 'desk', 'sitting', 'detail', 'filling', 'struggle'):
        if k in G: G[k] *= hall
    pl = places(C.cues); hard = hard_edges(C.cues)      # (hard: v11, the cuts made harder than one place is cut to another: a memory cut into the fall. Empty before v11)
    if pl:
        away = np.zeros(m); cell = np.zeros(m); ext = np.zeros(m); gone = []      # gone: the stretches away from the hall, one place after another counted as one
        for a, b, ty in pl:
            if gone and a <= gone[-1][1] + 2e-3: gone[-1][1] = max(gone[-1][1], b)
            else: gone.append([a, b])
            if ty == 'cell' or (ty == 'corridor' and b - a > 1.0): cell = np.maximum(cell, smoothstep((tc - (a - 0.05)) / 0.25) * (1 - smoothstep((tc - (b - 0.10)) / 0.20)))      # (v11: the corridor is the same block: the score as through its walls)
            if ty == 'ext': ext = np.maximum(ext, place_window(tc, a, b, D, edge=0.4))
        for a, b in gone: away = np.maximum(away, place_window(tc, a, b, D, edge_at(hard, a), edge_at(hard, b)))
        for k in HALL_LAYERS:
            if k in G: G[k] *= 1.0 - away
        G['score'] *= (1.0 - 0.86 * cell) * (1.0 - 0.2 * ext)
        # v11: no music over the shaft, in the fall, in what flashes through it, or in the day outside: from the cut to the gangway until the film is back in the
        # hall's world (the closing chart, where the score's own reprise begins). The pieces of those places and the few frames of memory between them are one stretch.
        # (the white the fall ends in, since 29 Nov 22:42, is one of those places: nothing sounds in it. The closing card comes up IN the white: the score's
        #  reprise begins there, at the 'resolve' tone, so the white is muted only up to it)
        mute = []; chart = getattr(A, 'chart', None)
        for a, b, ty in pl:
            if ty == 'white' and chart is not None and a < chart < b: b = chart + EDGE      # (round two: + EDGE: the mute's own edge begins AT the card, not 30 ms before it)
            if ty in ('well', 'day', 'white') or (mute and a <= mute[-1][1] + 0.5 and b - a < 1.0):
                if mute and a <= mute[-1][1] + 0.5: mute[-1][1] = max(mute[-1][1], b)
                elif ty in ('well', 'day', 'white'): mute.append([a, b])
        for a, b in mute:
            q = 1.0 - place_window(tc, a, b, D)
            G['score'] *= q; G['pulse'] *= q
    if 'body' in G: G['body'] *= thin(0.8, 0.28)                         # in the memo's thin air an arm's motor is close to all there is: it is kept small
    for e in C.ev('order'):                                             # the horn: the room draws back 4 dB under it and comes up again over the next five seconds
        back = 1.0 - 0.37 * e['gain'] * smoothstep((tc - (e['t'] - 0.05)) / 0.25) * (1 - smoothstep((tc - (e['t'] + 1.5)) / 4.0))
        G['crowd'] *= back; G['rain'] *= back
    for a, b, g in runs(C.cues, 'hush'):
        h = g * smoothstep((tc - (a - 0.1)) / 0.55) * (1 - smoothstep((tc - (b - 0.05)) / 0.9))
        for k in ('roomtone', 'rain', 'crowd', 'crt'): G[k] *= 1.0 - 0.84 * h
        if 'body' in G: G['body'] *= 1.0 - 0.5 * h
        warm = smoothstep((tc - b) / 0.5) * (1 - smoothstep((tc - (b + 0.8)) / 1.6))
        G['score'] *= (1.0 - 0.65 * g * smoothstep((tc - (a - 0.1)) / 0.55) * (1 - smoothstep((tc - (b - 0.05)) / 0.5))) * (1.0 + 0.26 * g * warm); G['pulse'] *= 1.0 - 0.65 * h
    # ---- v11 (a cue file without these spans is left exactly as it was)
    # (round two) THE COMING, row by row: where the cue file says so (mix.coming_rows) and carries spans 'rows' (`v`: the share of the rows the overseer has still
    # to pass whose sitters have not yet lowered their heads), the typing is not taken away at once: it flinches as the board goes red (to half) and then dies
    # with the rows, down to nothing (30 dB) when the last of them has gone down. Without them: as before, all of it within a second
    rowsp = [s for s in C.cues['spans'] if s['type'] == 'rows'] if (C.cues.get('mix') or {}).get('coming_rows') else []; R_ = None
    if rowsp:
        R_ = np.ones(m)
        for s in rowsp:
            i0, i1 = int(s['a'] * CR), min(m, int(math.ceil(s['b'] * CR))); v = np.asarray(s.get('v') or [1.0], np.float64)
            if i1 > i0: R_[i0:i1] = np.interp((np.arange(i1 - i0) + 0.5) / (i1 - i0), (np.arange(len(v)) + 0.5) / len(v), v)
        R_ = boxcar(R_, int(0.25 * CR))
    for a, b, g in runs(C.cues, 'coming'):                             # THE COMING: the hall's typing goes down as the board gives its order, and the rain with it: the steps and the room's hum are alone
        c = g * smoothstep((tc - a) / 1.2) * (1 - smoothstep((tc - (b - 0.3)) / 1.8))
        G['crowd'] *= ((1.0 - c) + c * np.maximum(0.03, 0.5 * R_)) if R_ is not None else (1.0 - 0.97 * c)
        G['rain'] *= 1.0 - 0.5 * c; G['pulse'] *= 1.0 - c
    # (round two) the picture's own black at the two ends of the exterior and of the cell (`in`, `out` on their spans: the joins of the flight, where the lens
    # passes through the dark): the place's own bed goes down with the picture and comes up with it. (The fly's wings do not: they carry the move across.)
    for ty, lay in (('ext', 'outside'), ('cell', 'cell')):
        if lay not in G: continue
        for s in C.cues['spans']:
            if s['type'] != ty: continue
            if s.get('in'): G[lay] *= np.where((tc >= s['a'] - 0.05) & (tc < s['b']), smoothstep((tc - s['a']) / max(1e-3, float(s['in']))), 1.0)
            if s.get('out'): G[lay] *= np.where((tc > s['a']) & (tc <= s['b'] + 0.05), 1.0 - smoothstep((tc - (s['b'] - float(s['out']))) / max(1e-3, float(s['out']))), 1.0)
    for a, b, g in runs(C.cues, 'void'):                               # after DECLINED: nothing. The room, the rain, the tubes and the music go out within a fifth of a second and are back on the cut
        v = g * smoothstep((tc - (a + 0.02)) / 0.2) * (1 - smoothstep((tc - (b - 0.04)) / 0.06))
        for k in ('roomtone', 'rain', 'crowd', 'crt', 'score', 'pulse'): G[k] *= 1.0 - 0.985 * v
        if 'body' in G: G['body'] *= 1.0 - 0.9 * v
    # (round three) 'stun': THE TWELVE FRAMES AFTER THE BLOW, in which nothing in the hall moves but what the blow has moved. The room holds its breath: its tone,
    # the rain, the tubes and what is left of the typing go down 15 dB within three hundredths of a second of the fist and come back over a third of a second as
    # the one beside him starts from her chair. What is struck (the blow itself, his hand on the terminal, the lamp, the pen) is not touched: it is alone.
    for a, b, g in runs(C.cues, 'stun'):
        v = g * smoothstep((tc - (a + 0.02)) / 0.03) * (1 - smoothstep((tc - (b - 0.04)) / 0.35))
        for k in ('roomtone', 'rain', 'crowd', 'crt'): G[k] *= 1.0 - 0.82 * v
    # (round three) 'alone': NOTHING BUT HER (the last three and a half seconds of HELD BACK: her face). The hall that is leaving, the feet that take him away,
    # the room and the rain draw back 12 dB over a second and a half, and stay there to the cut: what is near her (her own arm's motor) is not touched.
    for a, b, g in runs(C.cues, 'alone'):
        v = g * smoothstep((tc - a) / 1.5)* (1 - smoothstep((tc - (b - 0.02)) / 0.06))
        for k in ('roomtone', 'rain', 'crowd', 'crt', 'filling', 'heavy', 'steps', 'sitting', 'detail', 'struggle'):
            if k in G: G[k] *= 1.0 - 0.75 * v
    # (round three) 'dazed': HER HEAD HAS STRUCK THE FLOOR. While her eyes are dim (the span's own profile `v`: how far down they are, read off her eyes) the hall
    # is not there for her, nor for us: the 440 who are leaving, the feet that take him away, the room and the rain go down by up to 14 dB with her eyes and come
    # back with them. What struck (the layer `struggle`: her helmet, the hall's answer to its crack, her slide over the floor) is alone in it.
    for s in C.sp('dazed'):
        v = np.asarray(s.get('v') or [1.0], np.float64); u = (tc - s['a']) / max(1e-6, s['b'] - s['a'])
        prof = np.interp(np.clip(u, 0.0, 1.0), (np.arange(len(v)) + 0.5) / len(v), v) * smoothstep((tc - (s['a'] - 0.01)) / 0.03) * (1 - smoothstep((tc - s['b']) / 0.12))
        for k in ('roomtone', 'rain', 'crowd', 'crt', 'filling', 'heavy', 'steps', 'sitting', 'chairs', 'detail'):
            if k in G: G[k] *= 1.0 - 0.8 * prof
    mixo = C.cues.get('mix') or {}                                     # what the cue file says outright (v11: src/film/cues.js)
    if mixo.get('score_db'):                                           # the music under the picture: this far down, except under the files (one thin tone) and under the closing chart (all there is)
        g = float(db(mixo['score_db'])); keep = np.zeros(m)
        for a, b, _ in runs(C.cues, 'memo'): keep = np.maximum(keep, smoothstep((tc - (a - 0.6)) / 0.6) * (1 - smoothstep((tc - b) / 0.6)))
        if getattr(A, 'chart', None) is not None: keep = np.maximum(keep, smoothstep((tc - (A.chart - 0.6)) / 0.6))
        G['score'] *= g + (1.0 - g) * keep
    if mixo.get('pulse_db'): G['pulse'] *= float(db(mixo['pulse_db']))
    if mixo.get('events_db'):                                          # what is struck or stepped, held back against the beds (the mastering lifts the whole to the target)
        for k in ('keys', 'pen', 'steps', 'chairs', 'lamps', 'hits', 'thunder', 'heavy', 'order', 'body', 'desk', 'sitting', 'detail', 'filling', 'struggle'):
            if k in G: G[k] *= float(db(mixo['events_db']))
    if hs_voice: G = hs_voice.automation(C, G)                         # the loudspeaker: a line's own `duck` and `score` draw the room and the music down under it
    return G

def master(mix, target=-18.0, tp_max=-1.0, log=print):
    """Bus processing as one gain curve g(t) with mix * g = the master: (1) static gain to the target loudness, (2) a gentle
    compressor on momentary loudness (1.6:1 from 5 LU above the target), (3) gain back to the target, (4) a look-ahead limiter,
    with (3)-(4) repeated until the integrated loudness is within 0.05 LU and the true peak is under tp_max."""
    n = mix.shape[0]; I0 = integrated(k_energy(mix)); g = np.full(n, float(db(target - I0)), np.float32)
    gc = compressor_gain(mix * g[:, None], thresh_db=target + 5.0, ratio=1.6); g *= gc
    log('  loudness of the raw sum %.2f LUFS; compressor: max reduction %.2f dB, mean %.2f dB' % (I0, -to_db(gc.min()), -to_db(np.mean(gc))))
    g *= float(db(target - integrated(k_energy(mix * g[:, None]))))
    ceil = float(db(tp_max - 0.3)); stat = {}; push = 1.0
    for it in range(12):
        x = mix * (g * np.float32(push))[:, None]
        gl = limiter_gain(x, ceil); y = x * gl[:, None]
        I, tp = integrated(k_energy(y)), true_peak(y)
        stat = dict(lufs=I, true_peak_db=float(to_db(tp)), limiter_max_db=float(-to_db(gl.min())), limited_s=float(np.mean(gl < 0.999) * n / SR), ceiling_db=float(to_db(ceil)))
        log('  pass %d: %.2f LUFS, true peak %.2f dBTP, limiter max %.2f dB over %.2f s' % (it + 1, I, stat['true_peak_db'], stat['limiter_max_db'], stat['limited_s']))
        if abs(I - target) < 0.05 and tp <= float(db(tp_max)): break
        if tp > float(db(tp_max)): ceil *= float(db(tp_max)) / tp * 0.995
        push *= float(db(target - I))
    return g * np.float32(push) * gl, stat

def main():
    ap = argparse.ArgumentParser(description='Render the Halden soundtrack from a cue file.')
    ap.add_argument('--cues', default=None, help='cue file (default data/cues.json, falling back to data/cues_default.json)')
    ap.add_argument('--out', '--out-dir', dest='out', default=os.path.join(PROJECT, 'out', 'audio'), help='folder to write the mix, the stems and the report to (default out/audio)')
    ap.add_argument('--layers', default=None, help='comma-separated layers to re-render; the rest are reused from the cache')
    ap.add_argument('--jobs', type=int, default=3, help='layers rendered in parallel')
    ap.add_argument('--lufs', type=float, default=-16.0); ap.add_argument('--true-peak', type=float, default=-1.0)
    ap.add_argument('--no-stems', action='store_true'); ap.add_argument('--keep-cache', action='store_true', help='keep out/audio/.cache (1 GB) for quick re-mixes')
    ap.add_argument('--mix-only', action='store_true', help='reuse every cached layer: only mix and master again')
    a = ap.parse_args(); t00 = time.time()
    cues = load_cues(a.cues); C = Ctx(cues); os.makedirs(a.out, exist_ok=True); cache = os.path.join(a.out, '.cache'); os.makedirs(cache, exist_ok=True)
    print('cues: %s  (%.1f s, %d events, %d spans)%s' % (show(cues['path']), C.dur, len(cues['events']), len(cues['spans']), '' if HAVE_SCIPY else '  [numpy FFT]'))
    meta_p = os.path.join(cache, 'meta.json'); h = cue_hash(cues)
    try: same = json.load(open(meta_p)).get('cues') == h
    except Exception: same = False
    have = lambda k: same and os.path.exists(os.path.join(cache, k + '.npy'))
    order = layers_for(cues)                                            # (v10's layers only for a cue file that has cues for them)
    want = [k for k in order if not have(k)] if (a.mix_only or a.layers) else list(order)
    if a.layers: want = sorted(set(want) | {k.strip() for k in a.layers.split(',') if k.strip() in order}, key=order.index)
    json.dump({'cues': h}, open(meta_p, 'w'))
    if want:
        print('rendering %d layers on %d workers: %s' % (len(want), min(a.jobs, len(want)), ' '.join(want)))
        if a.jobs <= 1 or len(want) == 1:
            res = [render_layer(k, cues['path'], cache) for k in want]
        else:
            from concurrent.futures import ProcessPoolExecutor
            heavy = [k for k in ('crowd', 'rain', 'score', 'roomtone', 'order') if k in want]; rest = [k for k in want if k not in heavy]
            with ProcessPoolExecutor(max_workers=min(a.jobs, len(want))) as ex:
                res = list(ex.map(render_layer, heavy + rest, [cues['path']] * len(want), [cache] * len(want)))
        for k, dt, pk, r in res: print('  %-9s %6.1f s   peak %7.2f dB   rms %7.2f dB' % (k, dt, to_db(pk), to_db(r)))
    # ---- mix
    G = automation(C, order); n = C.n; mix = np.zeros((n, 2), np.float32); ref = np.zeros((n, 2), np.float32); gains = {}; level = {k: LEVEL_DB[k] for k in order}
    for k in order:
        if k == 'voice' and hs_voice is not None:
            # The loudspeaker's files are written at the loudness they are to have in the FINISHED film (lab/v11/voice): the layer goes in under the mix by
            # what the mastering is about to add to it (its static gain: the target less the loudness of everything else), and so comes out as it was made.
            # (hs_voice.LEVEL_DB has that figure for v10's mix, -8.85 dB; v11's mix is mastered up by more.)
            level[k] = -float(a.lufs - integrated(k_energy(ref)))      # (of the mix with the bed in: the loudspeaker is as loud as it was)
            print('  the loudspeaker goes in at %.2f dB (the mastering will add about that much back)' % level[k])
        gains[k] = (ctl_to_audio(G[k], n) * np.float32(db(level[k]))).astype(np.float32)
        if k in hs_sound3.APART: continue                               # (sound3: laid after the mastering, below)
        x = np.load(os.path.join(cache, k + '.npy'), mmap_mode='r'); ref += x * gains[k][:, None]
        if k in BED_LAYERS: gains[k] *= np.float32(BED)                 # (owner, 30 Nov: the bed is out: hs_core.BED)
        mix += x * gains[k][:, None]; del x
    # OWNER, 30 Nov (twelfth block): the bed is out, and "the sound effects are good ... I'm not saying reduce that": every event keeps the level it had. So the
    # mastering's gain curve is still worked out on the mix WITH the bed layers in (`ref`: what the film sounded like), and laid on the mix without them: a key, a
    # step, the loudspeaker come out as they did (to the tenth of a dB: the beds INSIDE other layers, the tubes' and the other places', are not in `ref`), and the
    # whole is quieter by what the bed was. HALDEN_BED_DB=0: `ref` is the mix, and everything is as it was.
    print('mastering to %.1f LUFS, true peak under %.1f dBTP%s' % (a.lufs, a.true_peak, '' if BED >= 1.0 else '  (the gain curve of the mix as it was with the bed; the bed is at %.0f dB)' % BED_DB))
    g, stat = master(ref, a.lufs, a.true_peak); del ref; g_master = np.maximum(g, 1e-9).copy()      # (g_master: before the peaks are limited again)
    mix *= g[:, None]
    apart = [k for k in order if k in hs_sound3.APART]
    for k in apart:                                                     # sound3: under the mastering's gain (or, ABSOLUTE, at unity), outside its sum
        x = np.load(os.path.join(cache, k + '.npy'), mmap_mode='r'); mix += x * (gains[k] if k in hs_sound3.ABSOLUTE else gains[k] * g)[:, None]; del x
    if apart: print('  sound3: %s laid after the mastering (true peak now %.2f dBTP)' % (', '.join(apart), to_db(true_peak(mix))))
    if BED < 1.0 or apart:
        # (a peak that the bed happened to lean against is a little higher without it: the same limiter once more, on those peaks alone, until the true peak is under the ceiling)
        ceil = float(db(a.true_peak - 0.3))
        for _ in range(6):
            tp = true_peak(mix)
            if tp <= float(db(a.true_peak)): break
            gl = limiter_gain(mix, ceil); mix *= gl[:, None]; g = g * gl; print('  without the bed: %.2f s limited again, by up to %.2f dB' % (float(np.mean(gl < 0.999) * n / SR), -to_db(gl.min()))); ceil *= float(db(a.true_peak)) / true_peak(mix) * 0.995 if true_peak(mix) > float(db(a.true_peak)) else 1.0
        stat = dict(stat, with_bed_lufs=stat['lufs'], with_bed_true_peak_db=stat['true_peak_db'], bed_db=BED_DB, lufs=float(integrated(k_energy(mix))), true_peak_db=float(to_db(true_peak(mix))))
        print('  the bed is out: the mix is %.2f LUFS, true peak %.2f dBTP (with the bed it was %.2f LUFS)' % (stat['lufs'], stat['true_peak_db'], stat['with_bed_lufs']))
    write_wav24(os.path.join(a.out, 'halden_mix.wav'), mix)
    report = {'cues': show(cues['path']), 'cues_path': os.path.abspath(cues['path']), 'cue_hash': h, 'duration': C.dur, 'sample_rate': SR, 'master': stat,
              'static_gain_db': float(to_db(np.median(g))), 'level_db': level, 'layers': {}}
    for k in order:
        x = np.load(os.path.join(cache, k + '.npy'), mmap_mode='r') * ((gains[k] * g / g_master) if k in hs_sound3.ABSOLUTE else (gains[k] * g))[:, None]
        report['layers'][k] = {'peak_db': float(to_db(np.max(np.abs(x)))), 'rms_db': float(to_db(rms(x)))}
        if not a.no_stems: write_wav24(os.path.join(a.out, 'stem_%s.wav' % k), x)
        # (round two: a layer's cached rendering goes as soon as its stem is written, unless the cache is being kept: the film is seven minutes now, and cache and
        #  stems together were 6.7 GB on a disk that has not got them)
        if not (a.keep_cache or a.layers or a.mix_only):
            del x
            try: os.remove(os.path.join(cache, k + '.npy'))
            except OSError: pass
    json.dump(report, open(os.path.join(a.out, 'halden_mix.json'), 'w'), indent=1)
    print('wrote %s  (%.2f LUFS, true peak %.2f dBTP, sample peak %.2f dBFS)%s' % (show(os.path.join(a.out, 'halden_mix.wav')), stat['lufs'], stat['true_peak_db'],
          to_db(np.max(np.abs(mix))), '' if a.no_stems else ' and %d stems' % len(order)))
    if not (a.keep_cache or a.layers or a.mix_only): shutil.rmtree(cache, ignore_errors=True)
    print('done in %.0f s' % (time.time() - t00))

if __name__ == '__main__':
    main()
