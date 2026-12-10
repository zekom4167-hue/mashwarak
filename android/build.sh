#!/usr/bin/env bash
# بناء APK لمشوارك من غير Gradle — aapt2 + javac + d8 + zipalign + apksigner
set -euo pipefail

export JAVA_HOME=/home/sandbox/jdk
export PATH=/home/sandbox/jdk/bin:$PATH
SDK=/home/sandbox/sdk
BT=$SDK/build-tools/33.0.2
PLAT=$SDK/platforms/android-33/android.jar
KS=/home/sandbox/keys/mashwarak.jks
KSPASS=mashwarak2026
VERSION=${1:-1.1.0}
VCODE=${2:-2}
OUT=${3:-/home/sandbox/work/mashwarak-android/out}

cd "$(dirname "$0")"
rm -rf build && mkdir -p build/compiled build/gen build/classes build/dex "$OUT"

"$BT/aapt2" compile --dir res -o build/compiled/res.zip

"$BT/aapt2" link \
  -o build/app-unsigned.apk \
  -I "$PLAT" \
  --manifest AndroidManifest.xml \
  -R build/compiled/res.zip \
  --java build/gen \
  --min-sdk-version 23 \
  --target-sdk-version 33 \
  --version-code "$VCODE" \
  --version-name "$VERSION" \
  --auto-add-overlay

javac -source 1.8 -target 1.8 -bootclasspath "$PLAT" -encoding UTF-8 \
  -d build/classes \
  build/gen/eg/mashwarak/app/R.java \
  java/eg/mashwarak/app/MainActivity.java 2>&1 | grep -v "bootstrap class path" || true

"$BT/d8" --lib "$PLAT" --min-api 23 --output build/dex $(find build/classes -name '*.class')

cp build/app-unsigned.apk build/app.apk
(cd build/dex && zip -q -X ../app.apk classes.dex)

"$BT/zipalign" -f -p 4 build/app.apk build/app-aligned.apk

"$BT/apksigner" sign \
  --ks "$KS" --ks-pass "pass:$KSPASS" --key-pass "pass:$KSPASS" --ks-key-alias mashwarak \
  --min-sdk-version 23 \
  --out "$OUT/Mashwarak-$VERSION.apk" \
  build/app-aligned.apk

"$BT/apksigner" verify --print-certs "$OUT/Mashwarak-$VERSION.apk" | head -4
ls -la "$OUT"
