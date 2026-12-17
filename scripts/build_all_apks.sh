#!/usr/bin/env bash
set -euo pipefail

BASE_URL="https://ais-pre-jnxy3ehp6ckfzu2yqoyznb-715256137836.europe-west3.run.app"
SDK_BUILD="/opt/android-sdk/build-tools/34.0.0"
ANDROID_JAR="/opt/android-sdk/platforms/android-34/android.jar"
ASSETS_DIR="/app/applet/android_apk_assets"
KEYSTORE="$ASSETS_DIR/debug.keystore"
WORK_ROOT="/tmp/bramble_multi_apk_build"

mkdir -p /app/applet/public /app/applet/dist

build_variant() {
  local VARIANT="$1"
  local PKG="$2"
  local APP_LABEL="$3"
  local QUERY_PARAM="$4"
  local UA_TAG="$5"
  local OUT_NAME="$6"

  local PKG_PATH="${PKG//./\/}"
  local TPL_DIR="$ASSETS_DIR/templates/$VARIANT"
  local BUILD_DIR="$WORK_ROOT/$VARIANT"

  rm -rf "$BUILD_DIR"
  mkdir -p "$BUILD_DIR/src/$PKG_PATH" "$BUILD_DIR/res/values" "$BUILD_DIR/build/obj" "$BUILD_DIR/build/dex"
  mkdir -p "$TPL_DIR/res/values"

  cp -r "$ASSETS_DIR/res/mipmap-"* "$BUILD_DIR/res/"
  cp -r "$ASSETS_DIR/res/mipmap-"* "$TPL_DIR/res/"

  cat > "$BUILD_DIR/AndroidManifest.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="$PKG"
    android:versionCode="2"
    android:versionName="2.0.0">
    <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="34" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <application
        android:label="@string/app_name"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:theme="@android:style/Theme.NoTitleBar"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden|screenLayout|smallestScreenSize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
EOF
  cp "$BUILD_DIR/AndroidManifest.xml" "$TPL_DIR/AndroidManifest.xml"

  cat > "$BUILD_DIR/res/values/strings.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">$APP_LABEL</string>
    <string name="app_url">${BASE_URL}/?app=${QUERY_PARAM}</string>
    <string name="bramble_ua_tag">$UA_TAG</string>
</resources>
EOF

  cat > "$BUILD_DIR/src/$PKG_PATH/MainActivity.java" <<EOF
package $PKG;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    private WebView webView;
    private WebView popupWebView;
    private FrameLayout rootLayout;
    private FrameLayout customViewContainer;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private View customView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#132E22"));

        webView = new WebView(this);
        rootLayout.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        customViewContainer = new FrameLayout(this);
        customViewContainer.setVisibility(View.GONE);
        customViewContainer.setBackgroundColor(Color.BLACK);
        rootLayout.addView(customViewContainer, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(rootLayout);

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);

        String baseUa = settings.getUserAgentString().replace("; wv)", ")");
        settings.setUserAgentString(baseUa + " " + getString(R.string.bramble_ua_tag));

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                popupWebView = new WebView(MainActivity.this);
                WebSettings pSettings = popupWebView.getSettings();
                pSettings.setJavaScriptEnabled(true);
                pSettings.setDomStorageEnabled(true);
                pSettings.setJavaScriptCanOpenWindowsAutomatically(true);
                String pUa = pSettings.getUserAgentString().replace("; wv)", ")");
                pSettings.setUserAgentString(pUa + " " + getString(R.string.bramble_ua_tag));
                CookieManager.getInstance().setAcceptThirdPartyCookies(popupWebView, true);

                popupWebView.setWebViewClient(new WebViewClient());
                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        if (popupWebView != null) {
                            rootLayout.removeView(popupWebView);
                            popupWebView.destroy();
                            popupWebView = null;
                        }
                    }
                });

                rootLayout.addView(popupWebView, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT));

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();
                return true;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = view;
                customViewCallback = callback;
                webView.setVisibility(View.GONE);
                customViewContainer.setVisibility(View.VISIBLE);
                customViewContainer.addView(view);
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                webView.setVisibility(View.VISIBLE);
                customViewContainer.setVisibility(View.GONE);
                customViewContainer.removeView(customView);
                customViewCallback.onCustomViewHidden();
                customView = null;
                customViewCallback = null;
            }
        });

        webView.loadUrl(getString(R.string.app_url));
    }

    @Override
    public void onBackPressed() {
        if (popupWebView != null) {
            rootLayout.removeView(popupWebView);
            popupWebView.destroy();
            popupWebView = null;
        } else if (customView != null) {
            webView.getWebChromeClient().onHideCustomView();
        } else if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onDestroy() {
        if (popupWebView != null) popupWebView.destroy();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
EOF

  "$SDK_BUILD/aapt2" compile --dir "$BUILD_DIR/res" -o "$BUILD_DIR/build/res.zip"
  "$SDK_BUILD/aapt2" link \
    -I "$ANDROID_JAR" \
    --manifest "$BUILD_DIR/AndroidManifest.xml" \
    --java "$BUILD_DIR/src" \
    -o "$BUILD_DIR/build/unaligned.apk" \
    "$BUILD_DIR/build/res.zip"

  javac -encoding UTF-8 \
    -cp "$ANDROID_JAR" \
    -d "$BUILD_DIR/build/obj" \
    "$BUILD_DIR/src/$PKG_PATH/R.java" \
    "$BUILD_DIR/src/$PKG_PATH/MainActivity.java"

  "$SDK_BUILD/d8" \
    --output "$BUILD_DIR/build/dex" \
    --lib "$ANDROID_JAR" \
    --min-api 26 \
    "$BUILD_DIR/build/obj/$PKG_PATH"/*.class

  # Cache pre-compiled classes.dex so dynamic paired APK generation takes <400ms
  cp "$BUILD_DIR/build/dex/classes.dex" "$TPL_DIR/classes.dex"

  (cd "$BUILD_DIR/build/dex" && jar -uf "$BUILD_DIR/build/unaligned.apk" classes.dex)

  "$SDK_BUILD/zipalign" -f -p 4 "$BUILD_DIR/build/unaligned.apk" "$BUILD_DIR/build/aligned.apk"

  "$SDK_BUILD/apksigner" sign \
    --ks "$KEYSTORE" \
    --ks-pass pass:android \
    --key-pass pass:android \
    --ks-key-alias androiddebugkey \
    --out "$BUILD_DIR/build/$OUT_NAME" \
    "$BUILD_DIR/build/aligned.apk"

  cp "$BUILD_DIR/build/$OUT_NAME" "/app/applet/public/$OUT_NAME"
  if [ -d "/app/applet/dist" ]; then
    cp "$BUILD_DIR/build/$OUT_NAME" "/app/applet/dist/$OUT_NAME"
  fi
  echo "Built /app/applet/public/$OUT_NAME ($PKG)"
}

build_variant "kids"   "com.bramble.kidsafe" "Bramble"        "kids"   "BrambleKidsApp/2.0"   "Bramble.apk"
build_variant "teen"   "com.bramble.teen"    "Bramble Teen"   "teen"   "BrambleTeenApp/2.0"   "BrambleTeen.apk"
build_variant "parent" "com.bramble.parent"  "Bramble Parent" "parent" "BrambleParentApp/2.0" "BrambleParent.apk"
