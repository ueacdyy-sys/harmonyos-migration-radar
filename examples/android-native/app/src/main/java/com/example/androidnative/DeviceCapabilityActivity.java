package com.example.androidnative;

import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.nfc.NdefMessage;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.IsoDep;

import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.journeyapps.barcodescanner.IntentIntegrator;

import java.io.IOException;
import java.util.Collections;
import java.util.UUID;

public class DeviceCapabilityActivity extends Activity {
    private final ScanCallback bleScanCallback = new ScanCallback() {};
    private final BluetoothGattCallback gattCallback = new BluetoothGattCallback() {};

    public void scanBleDevices(Context context) {
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = manager.getAdapter();
        BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
        ScanFilter filter = new ScanFilter.Builder()
            .setDeviceName("demo-sensor")
            .build();
        ScanSettings settings = new ScanSettings.Builder()
            .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
            .build();
        scanner.startScan(Collections.singletonList(filter), settings, bleScanCallback);
    }

    public void connectGatt(BluetoothDevice device) {
        BluetoothGatt gatt = device.connectGatt(this, false, gattCallback);
        gatt.discoverServices();
    }

    public BluetoothSocket openClassicBluetooth(BluetoothDevice device) throws IOException {
        BluetoothServerSocket serverSocket = BluetoothAdapter.getDefaultAdapter()
            .listenUsingRfcommWithServiceRecord("demo", UUID.randomUUID());
        serverSocket.close();
        return device.createRfcommSocketToServiceRecord(UUID.randomUUID());
    }

    public void readNfcTag(NfcAdapter adapter, Tag tag) throws IOException {
        adapter.enableReaderMode(this, discoveredTag -> {
            IsoDep isoDep = IsoDep.get(discoveredTag);
            NdefMessage message = null;
            if (isoDep != null) {
                try {
                    isoDep.connect();
                    isoDep.transceive(new byte[] { 0x00, (byte) 0xA4 });
                } catch (IOException ignored) {
                    // Sample-only static signal for migration scanning.
                }
            }
            if (message != null) {
                message.getRecords();
            }
        }, NfcAdapter.FLAG_READER_NFC_A, null);
    }

    public void startBarcodeScanning() {
        BarcodeScanner scanner = BarcodeScanning.getClient();
        IntentIntegrator integrator = new IntentIntegrator(this);
        integrator.setDesiredBarcodeFormats(IntentIntegrator.QR_CODE_TYPES);
        integrator.initiateScan();
        scanner.close();
    }
}
