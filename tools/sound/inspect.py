#!/usr/bin/env python3
# inspect.py: look at the Halden soundtrack without ears.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/sound/inspect.py                    # everything: spectrograms of the mix and of each stem, zooms, tables
#   $PY tools/sound/inspect.py --only tables      # just the numbers        (--only overview | stems | zooms | tables, comma-separated)
#   $PY tools/sound/inspect.py --only zooms --names memo,thunder     # only some of the standard close-ups
#   $PY tools/sound/inspect.py --zoom 96,108 --stems thunder,rain   # one extra close-up of any stretch (mix on top, then the stems)
#   $PY tools/sound/inspect.py --zoom 100,150 --stems score --no-mix --fmin 230 --fmax 420 --nfft 16384   # a narrow band, fine pitch
#   $PY tools/sound/inspect.py --zoom 60,62 --stems crowd,rain --no-mix --nfft 512                          # two seconds, single clicks
#   $PY tools/sound/inspect.py --dir some/other/folder               # a render made with make_sound.py --out
#
# Reads out/audio/halden_mix.wav and out/audio/stem_*.wav and the cue file they were made from; writes PNGs and report.txt to
# out/audio/inspect/. The work is done in hs_inspect.py (numpy STFT, drawn with PIL); this file only starts it.
#
# Why the odd shape: this file is called inspect.py, and Python puts a script's own folder first on its import path, so any
# library that does `import inspect` while a script in this folder runs (numpy does) would get this file instead of the
# standard library's module. The branch below makes that harmless: when this file is imported under the name "inspect" it loads
# the real module from the standard library and puts it in its own place.
if __name__ == '__main__':
    import hs_inspect
    hs_inspect.main()
else:
    import os as _os, sys as _sys, importlib.util as _ilu
    _spec = _ilu.spec_from_file_location(__name__, _os.path.join(_os.path.dirname(_os.__file__), 'inspect.py'))
    _real = _ilu.module_from_spec(_spec)
    _sys.modules[__name__] = _real
    _spec.loader.exec_module(_real)
