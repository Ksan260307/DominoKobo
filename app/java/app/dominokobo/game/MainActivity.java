package app.dominokobo.game;

import android.app.Activity;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Collections;
import java.util.List;

/** 画面いっぱいの WebView 1枚で、アプリに同梱したゲームを開くだけ。通信はしない。 */
public class MainActivity extends Activity {
    private WebView web;
    private int top, bottom;
    private boolean ready;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 28) {           // カメラ穴のまわりまで画面を使う
            try {
                WindowManager.LayoutParams p = w.getAttributes();
                WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
                w.setAttributes(p);
            } catch (ReflectiveOperationException e) { /* 古い端末では不要 */ }
        }
        web = new WebView(this);
        web.setBackgroundColor(0xff1b2145);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(false);
        web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override @SuppressWarnings("deprecation") public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith("file:///android_asset/"); }
            @Override public void onPageFinished(WebView v, String url) { ready = true; sendInsets(); }
        });
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                top = in.getSystemWindowInsetTop();
                bottom = in.getSystemWindowInsetBottom();
                if (Build.VERSION.SDK_INT >= 28) {
                    try {
                        Object c = WindowInsets.class.getMethod("getDisplayCutout").invoke(in);
                        if (c != null) {
                            top = Math.max(top, (Integer) c.getClass().getMethod("getSafeInsetTop").invoke(c));
                            bottom = Math.max(bottom, (Integer) c.getClass().getMethod("getSafeInsetBottom").invoke(c));
                        }
                    } catch (ReflectiveOperationException e) { /* そのまま */ }
                }
                sendInsets();
                return in.consumeSystemWindowInsets();
            }
        });
        if (Build.VERSION.SDK_INT >= 29) web.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) { keepEdges(v, r - l, b - t); }
        });
        setContentView(web);
        immersive();
        web.loadUrl("file:///android_asset/index.html");
    }

    private void sendInsets() {
        if (!ready) return;
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.setInset&&setInset(" + Math.round(top / d) + "," + Math.round(bottom / d) + ")", null);
    }

    /** 盤の端をなぞったときに、スマホの「戻る」と取り合わないようにする（Android 10以上） */
    private static void keepEdges(View v, int w, int h) {
        try { View.class.getMethod("setSystemGestureExclusionRects", List.class).invoke(v, Collections.singletonList(new Rect(0, 0, w, h))); }
        catch (ReflectiveOperationException e) { /* なくても遊べる */ }
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.goBack&&goBack())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }
}
