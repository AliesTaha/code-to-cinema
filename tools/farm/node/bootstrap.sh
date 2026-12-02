#!/bin/bash
# bootstrap.sh: runs ON the farm node (tools/farm/up.sh pipes it over ssh). Idempotent: every step is skipped when its result is already there.
# Everything the farm owns lives under /b10/workspace/halden_farm/ ; the only thing written outside it is system packages (apt) inside this job's own container.
# No secret is needed and none is written.
#   1 system packages: what Chrome needs to start, rsync, curl, unzip, xz, python, ffmpeg, the Vulkan tools and Mesa's device-select layer
#   2 node (the Mac's exact version), 3 Chrome for Testing (the Mac's major version), 4 python with Pillow and numpy (the Mac's versions)
#   5 NVIDIA's graphics libraries (EGL, GLES, GLX, Vulkan) of EXACTLY the host driver's version, taken from NVIDIA's own driver package into a private folder
#     (these nodes mount the compute libraries only: no libEGL_nvidia, no Vulkan driver file; found 29 Nov 2026)
#   6 env.sh: what a shell must source before it starts Chrome
F=/b10/workspace/halden_farm
CHROME_VER=${CHROME_VER:-158.0.8127.36}      # the Mac runs 158.0.8127.37; Chrome for Testing has .36 for Linux
NODE_VER=${NODE_VER:-v26.13.0}
NODE_SHA=${NODE_SHA:-d28a96af6c38596f6d9d97c0ee531c13d238d757742387d1928de822d959e997}      # nodejs.org SHASUMS256.txt, node-v26.13.0-linux-x64.tar.xz
PY_VER=${PY_VER:-3.14}; PILLOW_VER=${PILLOW_VER:-13.0.0}; NUMPY_VER=${NUMPY_VER:-2.5.4}
mkdir -p $F/dl $F/logs $F/proj || { echo "cannot write $F"; exit 1; }
step() { echo "== $* $(date +%H:%M:%S)"; }
fail() { echo "BOOTSTRAP FAILED: $*"; exit 1; }

step "1 system packages"
PK="ca-certificates curl wget rsync unzip xz-utils bc python3 python3-venv python3-pip ffmpeg fontconfig vulkan-tools mesa-vulkan-drivers libvulkan1 pciutils procps psmisc libatomic1
 libasound2 libatk-bridge2.0-0 libatk1.0-0 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0
 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 libxtst6 libxkbcommon0 libdrm2 libatspi2.0-0"
# (the image carries some 32-bit libraries: a package counts only if its 64-bit or arch-independent build is installed)
miss=""; for p in $PK; do dpkg-query -W -f='${Architecture} ${Status}\n' "$p" 2>/dev/null | grep -q -E "^(amd64|all) install ok installed" || miss="$miss $p"; done
if [ -n "$miss" ]; then
  echo "installing:$miss"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq > $F/logs/apt.log 2>&1 || { tail -5 $F/logs/apt.log; fail "apt-get update"; }
  apt-get install -y -qq --no-install-recommends $miss >> $F/logs/apt.log 2>&1 || { tail -15 $F/logs/apt.log; fail "apt-get install"; }
fi
echo "packages ok"

step "2 node $NODE_VER"
ND=$F/node/node-$NODE_VER-linux-x64
if [ ! -x $ND/bin/node ]; then
  cd $F/dl && curl -fsSL -o node.tar.xz "https://nodejs.org/dist/$NODE_VER/node-$NODE_VER-linux-x64.tar.xz" || fail "node download"
  echo "$NODE_SHA  node.tar.xz" | sha256sum -c - >/dev/null || fail "node checksum"
  mkdir -p $F/node && tar -xJf node.tar.xz -C $F/node || fail "node unpack"
fi
$ND/bin/node --version || fail "node does not run"

step "3 Chrome for Testing $CHROME_VER"
CD=$F/chrome/$CHROME_VER
if [ ! -x $CD/chrome-linux64/chrome ]; then
  cd $F/dl && curl -fsSL -o chrome-$CHROME_VER.zip "https://storage.googleapis.com/chrome-for-testing-public/$CHROME_VER/linux64/chrome-linux64.zip" || fail "chrome download"
  mkdir -p $CD && unzip -q -o chrome-$CHROME_VER.zip -d $CD || fail "chrome unpack"
fi
$CD/chrome-linux64/chrome --version || fail "chrome does not start (a shared library is missing?): $(ldd $CD/chrome-linux64/chrome | grep 'not found' | tr '\n' ' ')"

step "4 python $PY_VER with Pillow $PILLOW_VER and numpy $NUMPY_VER"
if ! $F/venv/bin/python -c "import PIL, numpy" 2>/dev/null; then
  [ -x $F/uvenv/bin/uv ] || { python3 -m venv $F/uvenv && $F/uvenv/bin/pip -q install uv >> $F/logs/pip.log 2>&1; }
  export UV_PYTHON_INSTALL_DIR=$F/python UV_CACHE_DIR=$F/dl/uvcache
  if $F/uvenv/bin/uv venv -q --python $PY_VER $F/venv >> $F/logs/pip.log 2>&1 && $F/uvenv/bin/uv pip install -q --python $F/venv/bin/python "pillow==$PILLOW_VER" "numpy==$NUMPY_VER" >> $F/logs/pip.log 2>&1; then :
  else echo "  NOTE: could not get python $PY_VER with the Mac's Pillow and numpy; using the system python with what pip gives"; tail -3 $F/logs/pip.log
    rm -rf $F/venv; python3 -m venv $F/venv && $F/venv/bin/pip -q install pillow numpy >> $F/logs/pip.log 2>&1 || fail "python packages"; fi
fi
$F/venv/bin/python -c "import sys, PIL, numpy; print('python', sys.version.split()[0], 'Pillow', PIL.__version__, 'numpy', numpy.__version__)" || fail "python"

step "5 NVIDIA graphics libraries"
V=$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | head -1 | tr -d ' ')
[ -n "$V" ] || fail "nvidia-smi gives no driver version"
NG=$F/nvgl/$V
if ldconfig -p | grep -q "libEGL_nvidia.so.0" && { [ -f /etc/vulkan/icd.d/nvidia_icd.json ] || [ -f /usr/share/vulkan/icd.d/nvidia_icd.json ]; }; then
  echo "the container runtime mounted the graphics libraries of driver $V: nothing to fetch"; SYSGL=1
else
  SYSGL=0
  if [ ! -f $NG/lib/libEGL_nvidia.so.$V ] || [ ! -f $NG/lib/libGLX_nvidia.so.$V ] || [ ! -f $NG/nvidia_icd.json ]; then
    echo "not mounted by the runtime: fetching NVIDIA's driver package $V and taking its graphics libraries (no kernel module, nothing installed system-wide)"
    cd $F/dl; R=NVIDIA-Linux-x86_64-$V.run
    [ -s $R ] || curl -fsSL -o $R "https://us.download.nvidia.com/tesla/$V/$R" || curl -fsSL -o $R "https://download.nvidia.com/XFree86/Linux-x86_64/$V/$R" || fail "driver package $V is not on NVIDIA's servers"
    rm -rf $F/dl/nv-$V && sh $R --extract-only --target $F/dl/nv-$V > $F/logs/nvextract.log 2>&1 || { tail -5 $F/logs/nvextract.log; fail "driver package does not unpack"; }
    mkdir -p $NG/lib && cd $F/dl/nv-$V || fail "no unpacked driver"
    for g in 'libEGL_nvidia.so*' 'libGLESv2_nvidia.so*' 'libGLESv1_CM_nvidia.so*' 'libGLX_nvidia.so*' 'libnvidia-glcore.so*' 'libnvidia-eglcore.so*' 'libnvidia-glsi.so*' 'libnvidia-tls.so*' \
             'libnvidia-glvkspirv.so*' 'libnvidia-gpucomp.so*' 'libnvidia-rtcore.so*' 'libnvidia-allocator.so*' 'libnvidia-egl-gbm.so*' 'libnvidia-api.so*'; do
      for f in $g; do [ -f "$f" ] && cp -f "$f" $NG/lib/; done; done
    ldconfig -n $NG/lib
    for j in nvidia_icd.json nvidia_layers.json 10_nvidia.json 15_nvidia_gbm.json; do [ -f $j ] && cp -f $j $NG/; done
    cp -f nvidia-application-profiles-$V-rc nvidia-application-profiles-$V-key-documentation $NG/ 2>/dev/null
    [ -f $NG/lib/libEGL_nvidia.so.$V ] && [ -f $NG/nvidia_icd.json ] || fail "the driver package did not have the graphics libraries"
    rm -rf $F/dl/nv-$V
  fi
  echo "graphics libraries of driver $V in $NG/lib: $(ls $NG/lib | wc -l) files"
fi

step "6 env.sh"
{
  echo "# written by tools/farm/node/bootstrap.sh $(date -u +%FT%TZ): source this before starting Chrome on the farm node"
  echo "export HALDEN_FARM=$F"
  echo "export PATH=$ND/bin:$F/venv/bin:\$PATH"
  echo "export FARM_CHROME=$CD/chrome-linux64/chrome"
  echo "export FARM_DRIVER=$V"
  if [ "$SYSGL" = 0 ]; then
    echo "export LD_LIBRARY_PATH=$NG/lib\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}"
    echo "export __EGL_VENDOR_LIBRARY_FILENAMES=$NG/10_nvidia.json"
    echo "export VK_DRIVER_FILES=$NG/nvidia_icd.json"
    echo "export VK_ICD_FILENAMES=$NG/nvidia_icd.json"
  fi
  echo "export FONTCONFIG_FILE=$F/fonts.conf"
  # everything a browser leaves behind stays under the farm's folder: its temporary profile, and the NVIDIA driver's cache of compiled shaders. That cache is
  # what makes a second session fast: a scene drawn for the first time on a fresh node costs about ten seconds of shader compiling, afterwards nothing.
  echo "export TMPDIR=$F/tmp XDG_CACHE_HOME=$F/cache XDG_CONFIG_HOME=$F/config"
  echo "export __GL_SHADER_DISK_CACHE=1 __GL_SHADER_DISK_CACHE_PATH=$F/shadercache __GL_SHADER_DISK_CACHE_SIZE=17179869184 __GL_SHADER_DISK_CACHE_SKIP_CLEANUP=1"
} > $F/env.sh
mkdir -p $F/tmp $F/cache $F/config $F/shadercache $F/profiles
# Fonts. The film brings its own type (assets/fonts, loaded by the page), with ONE exception found on 29 Nov 2026: the stencil marks on the androids
# (src/char/androidlook.js) ask for "DIN Condensed", a font that ships with macOS and exists nowhere else. The node therefore has a font configuration of its own
# with exactly one face in it: whatever tools/farm/push.sh puts in $F/fonts (the film's own Barlow Condensed Bold), presented under the name "DIN Condensed".
# So nothing depends on the fonts an image happens to carry, and the one stand-in is deliberate and written down. (Put the real DIN Condensed Bold.ttf in
# $F/fonts instead and the marks are the Mac's: the rule below only renames Barlow.)
cat > $F/fonts.conf <<'EOF'
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>/b10/workspace/halden_farm/fonts</dir><cachedir>/b10/workspace/halden_farm/fontcache</cachedir>
  <match target="scan"><test name="family"><string>Barlow Condensed</string></test>
    <edit name="family" mode="assign" binding="same"><string>DIN Condensed</string></edit><edit name="fullname" mode="assign" binding="same"><string>DIN Condensed Bold</string></edit></match>
  <!-- no hinting, as on the Mac. Linux Chrome hints fully by default, which snaps every letter's width to whole pixels: a line of text then ends several pixels
       away from where the Mac ends it (measured 29 Nov 2026 on the closing card; Chrome's own font-render-hinting switch does nothing in the new headless mode, this does).
       NOTE for whoever edits this: two hyphens in a row are not allowed inside an XML comment. One such pair made fontconfig reject this whole file on 29 Nov. -->
  <match target="pattern"><edit name="hinting" mode="assign"><bool>false</bool></edit><edit name="hintstyle" mode="assign"><const>hintnone</const></edit><edit name="autohint" mode="assign"><bool>false</bool></edit><edit name="antialias" mode="assign"><bool>true</bool></edit><edit name="rgba" mode="assign"><const>none</const></edit><edit name="lcdfilter" mode="assign"><const>lcdnone</const></edit></match>
  <match target="font"><edit name="hinting" mode="assign"><bool>false</bool></edit><edit name="hintstyle" mode="assign"><const>hintnone</const></edit><edit name="autohint" mode="assign"><bool>false</bool></edit><edit name="antialias" mode="assign"><bool>true</bool></edit><edit name="rgba" mode="assign"><const>none</const></edit><edit name="lcdfilter" mode="assign"><const>lcdnone</const></edit></match>
</fontconfig>
EOF
# fontconfig keeps what it found when it last scanned the fonts: after the file above changes, an old cache goes on answering with the old names (seen 29 Nov:
# the rename to "DIN Condensed" did nothing until the cache was rebuilt). The cache is the farm's own folder: start it afresh every time.
rm -rf $F/fontcache; mkdir -p $F/fonts $F/fontcache
# the file is only worth something if fontconfig itself accepts it: a file it cannot parse is dropped WHOLE and without a word to the browser
FCERR=$(FONTCONFIG_FILE=$F/fonts.conf fc-list 2>&1 >/dev/null | grep -i "error" | head -3)
[ -z "$FCERR" ] || fail "fontconfig rejects $F/fonts.conf: $FCERR"
if ls $F/fonts/*.ttf >/dev/null 2>&1; then      # (empty until the first tools/farm/push.sh)
  FONTCONFIG_FILE=$F/fonts.conf fc-list : family | grep -q "DIN Condensed" || fail "the stand-in face is not offered as DIN Condensed: $(FONTCONFIG_FILE=$F/fonts.conf fc-list : family | head -3 | tr '\n' ' ')"
  echo "font configuration accepted by fontconfig; the one face on the node answers to: $(FONTCONFIG_FILE=$F/fonts.conf fc-list : family | sort -u | tr '\n' ' ')"
else echo "font configuration accepted by fontconfig (no face yet: tools/farm/push.sh brings it)"; fi
cat $F/env.sh | sed 's/^/   /'
step "bootstrap done"
