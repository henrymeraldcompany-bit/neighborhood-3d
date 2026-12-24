package com.henrymeraldcompany.palmcourt;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class MainActivity extends Activity {
    private static final String HOME = "https://henry3d.pages.dev/";
    private static final String HOST = "henry3d.pages.dev";
    private WebView webView;
    private LinearLayout errorPanel;
    private boolean loadFailed;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        getWindow().setNavigationBarColor(Color.rgb(20,39,30));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(20,39,30));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(20,39,30));
        WebView.setWebContentsDebuggingEnabled(false);
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));

        errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setPadding(32, 32, 32, 32);
        errorPanel.setBackgroundColor(Color.rgb(20,39,30));
        TextView errorText = new TextView(this);
        errorText.setText("Couldn't connect to Palm Court. Check your internet connection.");
        errorText.setTextColor(Color.WHITE);
        errorText.setGravity(Gravity.CENTER);
        errorText.setTextSize(18);
        errorPanel.addView(errorText, new LinearLayout.LayoutParams(-1, -2));
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View view) { loadHome(); }
        });
        errorPanel.addView(retry, new LinearLayout.LayoutParams(-2, -2));
        root.addView(errorPanel, new FrameLayout.LayoutParams(-1, -1));
        errorPanel.setVisibility(View.GONE);
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setUserAgentString(settings.getUserAgentString() + " PalmCourtAndroid/1.0");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            private boolean block(Uri uri) {
                return !"https".equalsIgnoreCase(uri.getScheme()) || !HOST.equalsIgnoreCase(uri.getHost());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return block(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return block(Uri.parse(url));
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                loadFailed = false;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showFailure();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) showFailure();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!loadFailed) errorPanel.setVisibility(View.GONE);
            }
        });
        loadHome();
    }

    private void showFailure() {
        loadFailed = true;
        errorPanel.setVisibility(View.VISIBLE);
    }

    private void loadHome() {
        loadFailed = false;
        errorPanel.setVisibility(View.GONE);
        webView.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        if (errorPanel.getVisibility() == View.VISIBLE) { finish(); return; }
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
        }
        super.onDestroy();
    }
}
