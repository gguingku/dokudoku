package com.gguingku.dokudoku;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;

import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.ActivityResult;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;

// 새 버전 안내: 구글 플레이에 새 버전이 있는지 묻고, 화면(www/js/update.js)에 알려 준다.
// 받기는 플레이의 앱 안 업데이트로 하고, 그게 안 되면 스토어 페이지를 연다.
// 플레이에서 설치한 앱이 아니면(시험 앱 등) 확인이 실패하므로 아무 안내도 나오지 않는다.
class UpdateNotice {
    interface Screen {
        // state: none(새 버전 없음) · available(새 버전 있음) · downloading(받는 중) · ready(다 받음) · failed(받다가 실패)
        void show(String state, int versionCode);
    }

    static final int REQUEST_CODE = 4201;
    static final String STORE_ID = "com.gguingku.dokudoku";

    private final Activity activity;
    private final AppUpdateManager manager;
    private final Screen screen;
    private final InstallStateUpdatedListener listener;
    private int versionCode;

    UpdateNotice(Activity activity, AppUpdateManager manager, Screen screen) {
        this.activity = activity;
        this.manager = manager;
        this.screen = screen;
        this.listener = state -> tell(state.installStatus());
        manager.registerListener(listener);
    }

    // 앱을 켤 때와 다시 돌아올 때마다 부른다. 지난번에 다 받아 두고 설치하지 않은 것도 여기서 찾는다
    void check() {
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            versionCode = info.availableVersionCode();
            if (tell(info.installStatus())) return;
            screen.show(info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
                    ? "available" : "none", versionCode);
        });
    }

    private boolean tell(int installStatus) {
        String state;
        switch (installStatus) {
            case InstallStatus.DOWNLOADED: state = "ready"; break;
            case InstallStatus.PENDING:
            case InstallStatus.DOWNLOADING: state = "downloading"; break;
            case InstallStatus.FAILED: state = "failed"; break;
            case InstallStatus.CANCELED: state = "available"; break;
            default: return false;
        }
        screen.show(state, versionCode);
        return true;
    }

    // "업데이트" 단추. 플레이가 준 정보는 한 번만 쓸 수 있어서 누를 때마다 새로 받는다
    void start() {
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.installStatus() == InstallStatus.DOWNLOADED) {
                install();
            } else if (!launch(info)) {
                openStore();
            }
        }).addOnFailureListener(e -> openStore());
    }

    private boolean launch(AppUpdateInfo info) {
        if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE
                || !info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) return false;
        try {
            return manager.startUpdateFlowForResult(info, activity,
                    AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build(), REQUEST_CODE);
        } catch (Throwable e) {
            return false;
        }
    }

    // "다시 시작" 단추: 받아 둔 새 버전을 설치하고 앱을 다시 켠다
    void install() {
        manager.completeUpdate().addOnFailureListener(e -> openStore());
    }

    // 플레이 창에서 취소하면 그대로 두고, 오류로 못 열었을 때만 스토어로 보낸다
    void onResult(int requestCode, int resultCode) {
        if (requestCode == REQUEST_CODE && resultCode == ActivityResult.RESULT_IN_APP_UPDATE_FAILED) openStore();
    }

    void openStore() {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + STORE_ID))
                    .setPackage("com.android.vending"));
        } catch (ActivityNotFoundException e) {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + STORE_ID)));
            } catch (ActivityNotFoundException ignored) {
                // 스토어도 브라우저도 없는 기기
            }
        }
    }

    void close() {
        manager.unregisterListener(listener);
    }
}
