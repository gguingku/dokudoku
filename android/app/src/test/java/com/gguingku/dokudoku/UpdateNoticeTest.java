package com.gguingku.dokudoku;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.os.Looper;

import com.google.android.play.core.appupdate.testing.FakeAppUpdateManager;
import com.google.android.play.core.install.model.ActivityResult;
import com.google.android.play.core.install.model.AppUpdateType;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

// 구글이 준 가짜 플레이로 새 버전 안내의 흐름을 확인한다: gradle :app:testDebugUnitTest
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, manifest = Config.NONE)
public class UpdateNoticeTest {
    private Activity activity;
    private FakeAppUpdateManager play;
    private UpdateNotice notice;
    private String seen = "";

    @Before
    public void setUp() {
        activity = Robolectric.buildActivity(Activity.class).setup().get();
        play = new FakeAppUpdateManager(activity);
        notice = new UpdateNotice(activity, play, (state, code) -> seen = state + ":" + code);
    }

    private void idle() {
        shadowOf(Looper.getMainLooper()).idle();
    }

    private String opened() {
        Intent i = shadowOf(activity).getNextStartedActivity();
        return i == null ? null : i.getDataString();
    }

    @Test
    public void quietWhenUpToDate() {
        notice.check();
        idle();
        assertTrue(seen, seen.startsWith("none:"));
    }

    @Test
    public void downloadsThenInstalls() {
        play.setUpdateAvailable(99, AppUpdateType.FLEXIBLE);
        notice.check();
        idle();
        assertEquals("available:99", seen);

        notice.start();
        idle();
        assertTrue(play.isConfirmationDialogVisible());
        play.userAcceptsUpdate();
        play.downloadStarts();
        idle();
        assertEquals("downloading:99", seen);
        play.downloadCompletes();
        idle();
        assertEquals("ready:99", seen);

        // 설치하지 않고 나갔다 와도 다시 알려 준다
        seen = "";
        notice.check();
        idle();
        assertEquals("ready:99", seen);

        notice.install();
        idle();
        assertTrue(play.isInstallSplashScreenVisible());
        assertNull(opened());
    }

    @Test
    public void failedDownloadIsReported() {
        play.setUpdateAvailable(99, AppUpdateType.FLEXIBLE);
        notice.check();
        notice.start();
        idle();
        play.userAcceptsUpdate();
        play.downloadStarts();
        play.downloadFails();
        idle();
        assertEquals("failed:99", seen);
    }

    @Test
    public void opensStoreWhenInAppUpdateNotAllowed() {
        play.setUpdateAvailable(99, AppUpdateType.IMMEDIATE);
        notice.check();
        idle();
        assertEquals("available:99", seen);
        notice.start();
        idle();
        assertFalse(play.isConfirmationDialogVisible());
        assertEquals("market://details?id=com.gguingku.dokudoku", opened());
    }

    @Test
    public void opensStoreOnlyOnErrorNotOnCancel() {
        notice.onResult(UpdateNotice.REQUEST_CODE, Activity.RESULT_CANCELED);
        assertNull(opened());
        notice.onResult(UpdateNotice.REQUEST_CODE, ActivityResult.RESULT_IN_APP_UPDATE_FAILED);
        assertEquals("market://details?id=com.gguingku.dokudoku", opened());
    }
}
