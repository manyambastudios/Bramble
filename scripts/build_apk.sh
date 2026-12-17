#!/usr/bin/env bash
set -e

BUILD_DIR="/tmp/bramble_native_build"
mkdir -p "$BUILD_DIR/src/com/bramble/kidsafe"
mkdir -p "$BUILD_DIR/res/values"
mkdir -p "$BUILD_DIR/res/mipmap-hdpi"
mkdir -p "$BUILD_DIR/res/mipmap-xhdpi"
mkdir -p "$BUILD_DIR/res/mipmap-xxhdpi"
mkdir -p "$BUILD_DIR/build/obj"
mkdir -p "$BUILD_DIR/build/dex"

# 1. Compile resources
/opt/android-sdk/build-tools/34.0.0/aapt2 compile --dir "$BUILD_DIR/res" -o "$BUILD_DIR/build/res.zip"

# 2. Link resources & generate R.java
/opt/android-sdk/build-tools/34.0.0/aapt2 link \
    -I /opt/android-sdk/platforms/android-34/android.jar \
    --manifest "$BUILD_DIR/AndroidManifest.xml" \
    --java "$BUILD_DIR/src" \
    -o "$BUILD_DIR/build/unaligned.apk" \
    "$BUILD_DIR/build/res.zip"

# 3. Compile Java with javac
javac -encoding UTF-8 \
    -cp "/opt/android-sdk/platforms/android-34/android.jar" \
    -d "$BUILD_DIR/build/obj" \
    "$BUILD_DIR/src/com/bramble/kidsafe/R.java" \
    "$BUILD_DIR/src/com/bramble/kidsafe/MainActivity.java"

# 4. Dex bytecode with d8
/opt/android-sdk/build-tools/34.0.0/d8 \
    --output "$BUILD_DIR/build/dex" \
    --lib /opt/android-sdk/platforms/android-34/android.jar \
    --min-api 26 \
    "$BUILD_DIR/build/obj/com/bramble/kidsafe"/*.class

# 5. Pack dex
cd "$BUILD_DIR/build/dex"
jar -uf "$BUILD_DIR/build/unaligned.apk" classes.dex
cd - > /dev/null

# 6. Zipalign
/opt/android-sdk/build-tools/34.0.0/zipalign -f -p 4 \
    "$BUILD_DIR/build/unaligned.apk" \
    "$BUILD_DIR/build/aligned.apk"

# 7. Apksigner (v2 & v3 schemes)
/opt/android-sdk/build-tools/34.0.0/apksigner sign \
    --ks "$BUILD_DIR/debug.keystore" \
    --ks-pass pass:android \
    --key-pass pass:android \
    --ks-key-alias androiddebugkey \
    --out "$BUILD_DIR/build/Bramble.apk" \
    "$BUILD_DIR/build/aligned.apk"

# 8. Deploy to public and dist
mkdir -p /app/applet/public
mkdir -p /app/applet/dist
cp "$BUILD_DIR/build/Bramble.apk" /app/applet/public/Bramble.apk
cp "$BUILD_DIR/build/Bramble.apk" /app/applet/dist/Bramble.apk
