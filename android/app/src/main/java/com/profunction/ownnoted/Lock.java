package com.profunction.ownnoted;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.hardware.biometrics.BiometricManager.Authenticators;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;

/** Asks for the fingerprint, face or screen lock that the phone already knows. */
class Lock {
    static final int REQUEST = 6;

    interface Result { void end(boolean passed); }

    private final Activity app;
    private Result waiting;

    Lock(Activity app) {
        this.app = app;
    }

    static boolean possible(Context context) {
        return context.getSystemService(KeyguardManager.class).isDeviceSecure();
    }

    /** Without a screen lock nobody could open the notes again, so the app then stays open. */
    static boolean on(Context context) {
        return context.getSharedPreferences("lock", Context.MODE_PRIVATE).getBoolean("on", false) && possible(context);
    }

    /** Written before anyone is told that the lock is on, so that it holds even if the app is closed at once. */
    @SuppressLint("ApplySharedPref")
    static void set(Context context, boolean on) {
        context.getSharedPreferences("lock", Context.MODE_PRIVATE).edit().putBoolean("on", on).commit();
    }

    boolean busy() {
        return waiting != null;
    }

    void ask(Result result) {
        if (waiting != null) {
            result.end(false);
            return;
        }
        waiting = result;
        String title = "OwnNoted";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            new BiometricPrompt.Builder(app).setTitle(title)
                    .setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK | Authenticators.DEVICE_CREDENTIAL).build()
                    .authenticate(new CancellationSignal(), app.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult passed) { end(true); }
                        @Override public void onAuthenticationError(int code, CharSequence message) { end(false); }
                    });
            return;
        }
        Intent screen = app.getSystemService(KeyguardManager.class).createConfirmDeviceCredentialIntent(title, null);
        if (screen == null) end(!possible(app));
        else app.startActivityForResult(screen, REQUEST);
    }

    void end(boolean passed) {
        Result result = waiting;
        waiting = null;
        if (result != null) result.end(passed);
    }
}
