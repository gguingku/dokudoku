package com.gguingku.dokudoku;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.NonNull;
import androidx.webkit.WebViewAssetLoader;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

import java.util.Locale;

public class MainActivity extends Activity {
    // 광고 단위 ID는 android/gradle.properties에서 채운다 (비어 있으면 구글 테스트 광고)
    private static final String BANNER_AD_UNIT_ID = BuildConfig.AD_BANNER;
    private static final String INTERSTITIAL_AD_UNIT_ID = BuildConfig.AD_INTERSTITIAL;
    private static final String REWARDED_AD_UNIT_ID = BuildConfig.AD_REWARDED;

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private AdView bannerAdView;
    private InterstitialAd interstitialAd;
    private RewardedAd rewardedAd;
    private UpdateNotice updateNotice;
    private volatile String updateState = "none:0";
    private long lastBackMs;
    private ConsentInformation consentInfo;
    private boolean adsStarted;
    private volatile boolean privacyOptionsRequired;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#3A2C20"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#3A2C20"));
        LinearLayout.LayoutParams webParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1.0f
        );
        root.addView(webView, webParams);

        FrameLayout bannerHolder = new FrameLayout(this);
        bannerHolder.setBackgroundColor(Color.parseColor("#3A2C20"));
        LinearLayout.LayoutParams bannerParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        root.addView(bannerHolder, bannerParams);

        setContentView(root);
        applyImmersiveMode();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new HapticsBridge(), "AndroidHaptics");
        webView.addJavascriptInterface(new AdsBridge(), "AndroidAds");
        webView.addJavascriptInterface(new UpdateBridge(), "AndroidUpdate");

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                if ("appassets.androidplatform.net".equals(host)) {
                    return assetLoader.shouldInterceptRequest(request.getUrl());
                }
                return super.shouldInterceptRequest(view, request);
            }

            // 개인정보처리방침 같은 바깥 주소는 게임 화면 대신 브라우저에서 연다
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("appassets.androidplatform.net".equals(url.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Throwable ignored) {
                }
                return true;
            }
        });

        // 시험 앱(.test)은 모든 단계를 골라 볼 수 있게 연다
        String testFlag = (getPackageName().endsWith(".test") || getPackageName().endsWith(".taste")) ? "?all=1" : "";
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html" + testFlag);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        gatherConsentThenStartAds(bannerHolder);
        startUpdateNotice();
    }

    // 안드로이드 12 이하의 뒤로 가기 (13 이상은 위에서 등록한 콜백이 받는다)
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }

    // 게임 안에 열린 창이 있으면 그 창만 닫고, 없으면 두 번 눌러야 앱을 나간다
    private void handleBack() {
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
                "!!(window.__doku && window.__doku.closeTopLayer && window.__doku.closeTopLayer())",
                closed -> {
                    if ("true".equals(closed)) return;
                    long now = SystemClock.elapsedRealtime();
                    if (lastBackMs != 0 && now - lastBackMs < 2000) {
                        finish();
                        return;
                    }
                    lastBackMs = now;
                    boolean ko = "ko".equals(Locale.getDefault().getLanguage());
                    Toast.makeText(this, ko ? "한 번 더 누르면 게임을 나가요" : "Press back again to exit",
                            Toast.LENGTH_SHORT).show();
                });
    }

    // 유럽 등 동의가 필요한 곳에서는 동의 창을 먼저 보여 주고, 구글이 허락한 뒤에만 광고를 부른다.
    // 한국처럼 필요 없는 곳에서는 창 없이 바로 시작한다. 창의 내용은 AdMob의 "개인 정보 보호 및 메시지"에서 만든다.
    private void gatherConsentThenStartAds(FrameLayout bannerHolder) {
        try {
            consentInfo = UserMessagingPlatform.getConsentInformation(this);
            consentInfo.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(),
                    () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, formError -> {
                        applyImmersiveMode();
                        startAdsIfAllowed(bannerHolder);
                    }),
                    requestError -> startAdsIfAllowed(bannerHolder));
            // 지난번에 이미 답한 사람은 새 확인을 기다리지 않는다
            startAdsIfAllowed(bannerHolder);
        } catch (Throwable ignored) {
            // 동의 확인에 실패하면 광고 없이 게임만 진행한다
        }
    }

    private void startAdsIfAllowed(FrameLayout bannerHolder) {
        privacyOptionsRequired = consentInfo.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
        if (adsStarted || !consentInfo.canRequestAds()) return;
        adsStarted = true;
        initMobileAds(bannerHolder);
    }

    private void initMobileAds(FrameLayout bannerHolder) {
        try {
            MobileAds.initialize(this, status -> runOnUiThread(() -> {
                bannerAdView = new AdView(this);
                bannerAdView.setAdUnitId(BANNER_AD_UNIT_ID);
                bannerAdView.setAdSize(AdSize.BANNER);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        Gravity.CENTER
                );
                bannerHolder.removeAllViews();
                bannerHolder.addView(bannerAdView, lp);
                bannerAdView.loadAd(new AdRequest.Builder().build());
                loadInterstitialAd();
                loadRewardedAd();
            }));
        } catch (Throwable ignored) {
            // 광고 초기화 실패 시 게임 진행 방해 없음
        }
    }

    private void loadInterstitialAd() {
        if (!adsStarted) return;
        InterstitialAd.load(this, INTERSTITIAL_AD_UNIT_ID, new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull InterstitialAd ad) {
                        interstitialAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        interstitialAd = null;
                    }
                });
    }

    private void loadRewardedAd() {
        if (!adsStarted) return;
        RewardedAd.load(this, REWARDED_AD_UNIT_ID, new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull RewardedAd ad) {
                        rewardedAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        rewardedAd = null;
                    }
                });
    }

    // 새 버전 안내. 첫 확인은 바로 뒤에 불리는 onResume에서 한다
    private void startUpdateNotice() {
        try {
            updateNotice = new UpdateNotice(this, AppUpdateManagerFactory.create(this), (state, versionCode) -> {
                updateState = state + ":" + versionCode;
                if (webView != null) {
                    webView.evaluateJavascript("if (window.__onAppUpdate) { window.__onAppUpdate(); }", null);
                }
            });
        } catch (Throwable ignored) {
            // 플레이가 없는 기기에서는 안내 없이 게임만 진행한다
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (updateNotice != null) updateNotice.onResult(requestCode, resultCode);
    }

    private class UpdateBridge {
        // "상태:버전 코드". 상태의 뜻은 UpdateNotice.Screen에 적어 두었다
        @JavascriptInterface
        public String state() {
            return updateState;
        }

        @JavascriptInterface
        public void start() {
            runOnUiThread(() -> { if (updateNotice != null) updateNotice.start(); });
        }

        @JavascriptInterface
        public void install() {
            runOnUiThread(() -> { if (updateNotice != null) updateNotice.install(); });
        }
    }

    private class HapticsBridge {
        @JavascriptInterface
        public void pulse(String kind) {
            try {
                Vibrator vibrator;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    vibrator = vm != null ? vm.getDefaultVibrator() : null;
                } else {
                    vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (vibrator == null || !vibrator.hasVibrator()) return;

                if ("place".equals(kind)) {
                    vibrator.vibrate(VibrationEffect.createOneShot(22, 180));
                } else if ("error".equals(kind)) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 35, 45, 55}, -1));
                } else if ("clear".equals(kind)) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 25, 40, 25, 40, 60}, -1));
                } else {
                    vibrator.vibrate(VibrationEffect.createOneShot(10, 110));
                }
            } catch (Throwable ignored) {
            }
        }
    }

    private class AdsBridge {
        @JavascriptInterface
        public boolean privacyOptionsRequired() {
            return privacyOptionsRequired;
        }

        @JavascriptInterface
        public void showPrivacyOptions() {
            runOnUiThread(() -> UserMessagingPlatform.showPrivacyOptionsForm(
                    MainActivity.this, formError -> applyImmersiveMode()));
        }

        @JavascriptInterface
        public void showInterstitial() {
            runOnUiThread(() -> {
                if (interstitialAd != null) {
                    interstitialAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            interstitialAd = null;
                            applyImmersiveMode();
                            loadInterstitialAd();
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            interstitialAd = null;
                            applyImmersiveMode();
                            loadInterstitialAd();
                        }
                    });
                    interstitialAd.show(MainActivity.this);
                } else {
                    loadInterstitialAd();
                }
            });
        }

        @JavascriptInterface
        public void showRewarded(String tag) {
            runOnUiThread(() -> {
                if (rewardedAd != null) {
                    rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            rewardedAd = null;
                            applyImmersiveMode();
                            loadRewardedAd();
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                            rewardedAd = null;
                            applyImmersiveMode();
                            loadRewardedAd();
                        }
                    });
                    rewardedAd.show(MainActivity.this, rewardItem -> {
                        if (webView != null) {
                            webView.evaluateJavascript(
                                    "if (window.__onAdReward) { window.__onAdReward(); }", null);
                        }
                    });
                } else {
                    loadRewardedAd();
                    if (webView != null) {
                        webView.evaluateJavascript(
                                "if (window.__onAdReward) { window.__onAdReward(); }", null);
                    }
                }
            });
        }
    }

    private void applyImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController ctrl = getWindow().getInsetsController();
            if (ctrl != null) {
                ctrl.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                ctrl.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    @Override
    protected void onPause() {
        if (bannerAdView != null) bannerAdView.pause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bannerAdView != null) bannerAdView.resume();
        if (updateNotice != null) updateNotice.check();
        applyImmersiveMode();
    }

    @Override
    protected void onDestroy() {
        if (updateNotice != null) updateNotice.close();
        if (bannerAdView != null) {
            bannerAdView.destroy();
            bannerAdView = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
