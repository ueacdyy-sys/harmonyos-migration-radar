package com.example.androidnative;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;

public class SyncForegroundService extends Service {
    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
