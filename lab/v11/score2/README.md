# score2: the film's two pieces, written by Claude, played on sampled strings (1 Dec 2026, 00:35 Toronto)

**Nobody has listened to this, and I cannot.** Everything below is measurement or a reading of the notes. The owner's ear is the first real test.

## What is here
| | |
|---|---|
| `out/score2_body.wav` | "The Examination": G minor, 123.8 s, 48 kHz stereo 24 bit, -15.3 LUFS (slot: film 0 to 117 s). **Sampled strings** |
| `out/score2_end.wav` | "The White": D minor to D major, 248.3 s, -12.9 LUFS; everything stops at 228.6 s; the D major chord is at **232.0 s = the white**. **Sampled strings** |
| `out/halden_mix_with_score2_r2z_dmajor.wav` | the whole film's sound (effects, the owner's voice, our music) on cut r2z's timing, **ending A: the motif comes home in D major on the white**. 349.2 s, 16 bit, -14.4 LUFS, -1.47 dBTP. Goes under the picture as it is |
| `out/halden_mix_with_score2_r2z_silentwhite.flac` | the same, **ending B: the white in silence, as the film is today** (-97 dBFS at 340 s). 16-bit FLAC, lossless (a second WAV would not fit the disk limit): `ffmpeg -i x.flac x.wav` |
| `out/excerpt_body.m4a`, `out/excerpt_end.m4a` | 60 s each, sampled (body 54 to 114 s; end 186 to 246 s: the climb, the fall, the stop, the white in D major) |
| `out/score2_body_synth.wav`, `score2_end_synth.wav`, `excerpt_*_synth.m4a` | round 1, pure synthesis (no samples), kept to compare; 16 bit |
| `two_pieces_ours.sh <mix.wav> <white s> <out>` | a copy of `tools/music/two_pieces.sh` with our pieces, same slots and backwards placement. `HALDEN_NO_RESOLVE=1`: silent white. `HALDEN_SPEED=a:b:k`: takes the un-sped mix and speeds it inside (no file in between). `.flac` or `.wav` by extension; `HALDEN_BITS=16` |
| `score.json` (4142 notes), `compose.py`, `COMPOSITION.md` | the score as data, the code that writes it, what it means |
| `sampler.py`, `synth.py`, `mix.py`, `render_s.sh`, `render.sh` | `./render_s.sh s3 pno=0.35 clip_db=9 width=0.8 -- width=0.7 clip_db=9` rebuilds the sampled WAVs in about a minute; `render.sh` is the pure-synthesis path |
| `samples/vsco2/` (686 MB), `ASSETS.md` | VSCO 2 Community Edition strings, CC0, fetched by the director on the owner's own word; data only |
| `ANALYSIS.md`, `measure.py`, `compare.py`, `plots/` | the yardstick and our renders measured by the same lines |

## How it is played now
`sampler.py` replaces the oscillator. Every file's pitch was MEASURED (the library names its section notes an octave low; `work/samples_index.json`), and its
tuning error is corrected. A line is played by 5 desks (first and second violins), 4 (violas, cellos, basses), 3 for a divisi part. Each desk plays
each note from a DIFFERENT recording (the nearest sampled pitch, the next above, the next below), shifted to pitch, from the left or the right
microphone, with its own tuning (5.5 cents), timing (7 to 8 ms) and start point. Long notes: the recorded sustain with its real vibrato, extended by cross-faded
joins when needed. Slurs: the next note enters past its attack, cross-faded over 70 to 90 ms with a short glide. Short bows (the wave): spiccato
samples, two round-robins and two dynamics from several neighbouring pitches. Dynamics: two recorded layers cross-faded, plus gain. Tremolo: the tremolo
samples. The motif: the library's SOLO violin (its own vibrato) with one quiet desk behind it. Violins above D6: the solo violin, stacked (the section
is not sampled that high). Basses: the solo contrabass, four desks (there is no bass section). Then the same 54-seat stage, hall and mix as round 1. The piano is still computed; it is now 9 dB lower.

## Sampled against synthesised against the recordings, by measurement
| | body: sampled / synth / Andante | end: sampled / synth / November |
|---|---|---|
| loudness, range | -15.3 LUFS, 12.5 LU / -15.3, 10.6 / -15.1, 10.7 | -12.9, 12.6 / -12.7, 10.8 / -12.0, 12.3 |
| tilt 250 Hz to 8 kHz, after the mix's correction | -5.9 dB per octave / -5.9 / -6.1 | -3.3 / -3.6 / -3.7 |
| what the correction had to do | +4 low, -8 top / within 2, +6 top | **within 4 dB everywhere** / -6 at 200 Hz, +9 top (its limit) |
| L/R correlation | 0.35 / 0.18 / 0.19 | 0.41 / 0.42 / 0.32 |
| hall RT60 at 500 Hz, 1 k, 2 k | | 2.15, 2.14, 1.86 s / 1.99, 2.18, 1.99 / 1.96, 1.79, 1.78 |
| median swell of a note | 126 ms / 112 to 123 / 138 | 108 ms / 81 to 112 / 107 to 156 |
| partials over the floor between them, 1 to 4 kHz | 25 to 26 dB / 21 / 19.5 | 25 to 28 / 18.5 to 22 / 18 to 20 |
| the same, 4 to 10 kHz | 25 to 26 / 14 to 16 / 18 to 19 | 26 to 31 / 15 to 17 / 19 to 21 |
| the film mix on r2z | | -14.4 LUFS, 9.4 LU, -1.47 dBTP (silent white: -14.3, 7.9) / playlist: -14.2, 6.4, -1.43 |

What the samples changed: the end piece now needs almost no spectral correction (real bows have the right balance by themselves; the synthesis needed 9 dB of
lift at the top), and the top octave is harmonics, not hiss. What they did NOT fix, and it is the most telling line in the table: **our partials stand 6 to 10 dB
clearer of the floor than November's.** A few close recordings layered on themselves are cleaner, thinner and nearer than sixty players in a big hall.

## What is still a giveaway (sampled version)
1. **The high violins at the climax** (above D6): one sampled solo violin stacked five times is one player copied, not a section: the same vibrato on every desk. This is the weakest minute, and it is the loudest one.
2. **Slurs.** There are no recorded legato transitions in this library: every slur is a cross-fade with a computed glide. In the motif (solo violin) this is exposed.
3. **Short bows.** Two round-robins of a BOUNCED stroke; November's are on the string. Ours will sound lighter and more separate, and a careful ear hears the same two bows alternate.
4. **Two dynamics only**, sampled every minor third: crescendos are mostly a fader, and a note three semitones from its sample has a shifted body.
5. **Basses:** one solo contrabass, stacked, lowest sampled note F sharp 1. The ground has weight (third-octaves under 100 Hz matched) but not a section's bloom.
6. **No harmonics, no sul tasto, no senza vibrato** in the set: the thin high lines at the Eye and the white's chord are soft vibrato sustains. I wanted the white without vibrato.
7. **Two rooms:** the samples carry their own small hall under ours. **The piano** is still decaying sinusoids, kept deep under.
8. The film's level dips where I scored it thin (the dilemma, -23.5 against the playlist's -18.6; the storage door, -22.3 against -14.2): deliberate, but November never lets go, and the owner loves that it never lets go.

## Verdict (round 2)
The notes are ours and they hold: two pieces, a motif that hangs until the white, every beat of r2z hit. With samples the SOUND moved from "computed" to "a
composer's demo made with a free library": real bows, real vibrato, a believable hall. It is not the sound of Mari Samuelsen and a full orchestra in a
real room, and the owner loves those recordings "exactly the way they sound". **Honest expectation: the owner will hear the difference in the first ten
seconds of the end piece, and would not take this INSTEAD of November tonight; they might take it as "ours" if being theirs matters more than polish, most
likely for the body piece (darker, lower, piano under) before the end piece (high, exposed, long).** The ending is the owner's choice and both are
delivered: today's cut reaches the white in silence after the stop on the dominant; ours can do the same, or let the motif come home in D major.

## What would close the gap most now
Nothing free that I can vouch for from memory closes items 1 to 3 (they need recorded legato, a violin section sampled to the top, on-the-string
short bows with many round-robins). The honest answer is a person: **one violinist recording the motif's lines and the top line of the last two cycles**
(about four minutes of playing) over this bed would remove the two most exposed giveaways. Short of that, a deeper string library with true legato;
I name none because I cannot verify a licence from here.
