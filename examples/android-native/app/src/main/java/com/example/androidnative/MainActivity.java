package com.example.androidnative;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.ComponentActivity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageCapture;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.FileProvider;
import androidx.exifinterface.media.ExifInterface;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.OutOfQuotaPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.Geofence;
import com.google.android.gms.location.GeofencingClient;
import com.google.android.gms.location.GeofencingRequest;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.android.gms.maps.CameraUpdateFactory;
import com.google.android.gms.maps.GoogleMap;
import com.google.android.gms.maps.MapView;
import com.google.android.gms.maps.model.LatLng;
import com.google.android.gms.maps.model.LatLngBounds;
import com.google.android.gms.maps.model.MarkerOptions;
import com.google.android.gms.maps.model.PolylineOptions;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.crashlytics.FirebaseCrashlytics;

import java.io.File;
import java.util.Collections;
import java.util.concurrent.TimeUnit;

public class MainActivity extends ComponentActivity {
    public void configureStoreMap(MapView mapView) {
        mapView.getMapAsync(this::onStoreMapReady);
    }

    private void onStoreMapReady(GoogleMap googleMap) {
        LatLng store = new LatLng(39.9042, 116.4074);
        googleMap.addMarker(new MarkerOptions().position(store).title("Flagship store"));
        googleMap.addPolyline(new PolylineOptions().add(store, new LatLng(39.9142, 116.4174)));
        googleMap.moveCamera(CameraUpdateFactory.newLatLngZoom(store, 13f));
        googleMap.animateCamera(CameraUpdateFactory.newLatLngBounds(
            new LatLngBounds.Builder()
                .include(store)
                .include(new LatLng(39.9142, 116.4174))
                .build(),
            48
        ));
        googleMap.getUiSettings().setZoomControlsEnabled(true);
        googleMap.setMyLocationEnabled(true);
        googleMap.setOnMarkerClickListener(marker -> false);
    }

    public void configureLocationTracking() {
        FusedLocationProviderClient fusedClient = LocationServices.getFusedLocationProviderClient(this);
        LocationRequest locationRequest = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10000L)
            .setMinUpdateIntervalMillis(5000L)
            .build();
        LocationCallback callback = new LocationCallback();
        fusedClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null);
        fusedClient.getLastLocation();
        fusedClient.requestLocationUpdates(locationRequest, callback, getMainLooper());

        LocationManager locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);

        GeofencingClient geofencingClient = LocationServices.getGeofencingClient(this);
        geofencingClient.addGeofences(
            new GeofencingRequest.Builder()
                .addGeofences(Collections.<Geofence>emptyList())
                .build(),
            null
        );
    }

    public void configureCheckoutWebView(WebView webView) {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setAllowFileAccess(true);

        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        webView.addJavascriptInterface(new Object(), "AndroidBridge");
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                return false;
            }
        });
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {});
        webView.loadUrl("https://pay.example.com/checkout");
        webView.evaluateJavascript("window.bridgeReady()", null);
    }

    public Intent buildShareIntent(File exportedImage) {
        Uri imageUri = FileProvider.getUriForFile(
            this,
            "com.example.androidnative.files",
            exportedImage
        );
        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType("image/png");
        sendIntent.putExtra(Intent.EXTRA_STREAM, imageUri);
        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return Intent.createChooser(sendIntent, "Share exported image");
    }

    public void configureMediaCaptureAndPicker(PreviewView previewView, File outputFile) throws Exception {
        Intent captureImage = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        Intent captureVideo = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
        Intent pickLegacy = new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
        Intent getContent = new Intent(Intent.ACTION_GET_CONTENT);
        getContent.setType("image/*");
        Intent openDocument = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        openDocument.setType("video/*");

        ActivityResultLauncher<PickVisualMediaRequest> pickerLauncher = registerForActivityResult(
            new ActivityResultContracts.PickVisualMedia(),
            uri -> {}
        );
        ActivityResultLauncher<Uri> takePictureLauncher = registerForActivityResult(
            new ActivityResultContracts.TakePicture(),
            success -> {}
        );
        pickerLauncher.launch(
            new PickVisualMediaRequest.Builder()
                .setMediaType(ActivityResultContracts.PickVisualMedia.ImageAndVideo.INSTANCE)
                .build()
        );
        Uri outputUri = Uri.fromFile(outputFile);
        takePictureLauncher.launch(outputUri);

        ProcessCameraProvider cameraProvider = ProcessCameraProvider.getInstance(this).get();
        ImageCapture imageCapture = new ImageCapture.Builder().build();
        ImageAnalysis imageAnalysis = new ImageAnalysis.Builder().build();
        CameraSelector selector = CameraSelector.DEFAULT_BACK_CAMERA;
        cameraProvider.bindToLifecycle(this, selector, imageCapture, imageAnalysis);

        ExifInterface exif = new ExifInterface(outputFile.getAbsolutePath());
        exif.getLatLong();
    }

    public void scheduleBackgroundSync(Context context) {
        WorkManager workManager = WorkManager.getInstance(context);
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true)
            .setRequiresCharging(false)
            .build();
        OneTimeWorkRequest uploadRequest = new OneTimeWorkRequest.Builder(SyncWorker.class)
            .setConstraints(constraints)
            .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            .build();
        PeriodicWorkRequest periodicRequest = new PeriodicWorkRequest.Builder(SyncWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build();
        workManager.enqueueUniqueWork("sync-now", ExistingWorkPolicy.REPLACE, uploadRequest);
        workManager.enqueueUniquePeriodicWork("sync-periodic", ExistingPeriodicWorkPolicy.UPDATE, periodicRequest);

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent alarmIntent = PendingIntent.getBroadcast(
            context,
            1001,
            new Intent(context, BootRescheduleReceiver.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        if (alarmManager != null && alarmManager.canScheduleExactAlarms()) {
            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis() + 60000L,
                alarmIntent
            );
        }
        startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM));

        JobScheduler jobScheduler = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        JobInfo jobInfo = new JobInfo.Builder(42, new ComponentName(context, DailySyncJobService.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED)
            .setRequiresCharging(true)
            .setPeriodic(60 * 60 * 1000L)
            .build();
        if (jobScheduler != null) {
            jobScheduler.schedule(jobInfo);
        }

        PowerManager powerManager = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (powerManager != null) {
            powerManager.isIgnoringBatteryOptimizations(context.getPackageName());
        }
        startForegroundService(new Intent(context, SyncForegroundService.class));
    }

    public void configureOperationalSdks(Context context, AdView bannerAd) {
        FirebaseAnalytics analytics = FirebaseAnalytics.getInstance(context);
        Bundle event = new Bundle();
        event.putString("screen", "checkout");
        analytics.setConsent(Collections.emptyMap());
        analytics.logEvent("checkout_start", event);
        analytics.setUserProperty("account_tier", "vip");
        analytics.setUserId("masked-user-id");
        analytics.setAnalyticsCollectionEnabled(true);
        analytics.setDefaultEventParameters(event);

        FirebaseCrashlytics crashlytics = FirebaseCrashlytics.getInstance();
        crashlytics.setCrashlyticsCollectionEnabled(true);
        crashlytics.checkForUnsentReports();
        crashlytics.sendUnsentReports();
        crashlytics.setCustomKey("checkout_flow", "standard");
        crashlytics.setUserId("masked-user-id");
        crashlytics.log("checkout screen opened");
        crashlytics.recordException(new IllegalStateException("sample validation exception"));

        MobileAds.initialize(context);
        RequestConfiguration requestConfiguration = new RequestConfiguration.Builder()
            .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_T)
            .setTagForChildDirectedTreatment(RequestConfiguration.TAG_FOR_CHILD_DIRECTED_TREATMENT_FALSE)
            .setTagForUnderAgeOfConsent(RequestConfiguration.TAG_FOR_UNDER_AGE_OF_CONSENT_FALSE)
            .build();
        MobileAds.setRequestConfiguration(requestConfiguration);
        AdRequest adRequest = new AdRequest.Builder().build();
        bannerAd.loadAd(adRequest);
    }
}
