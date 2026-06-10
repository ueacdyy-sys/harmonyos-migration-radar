import webview from '@ohos.web.webview';
import geoLocationManager from '@ohos.geoLocationManager';
import camera from '@ohos.multimedia.camera';
import photoAccessHelper from '@ohos.file.photoAccessHelper';
import audio from '@ohos.multimedia.audio';
import fs from '@ohos.file.fs';
import http from '@ohos.net.http';
import notificationManager from '@ohos.notificationManager';
import ble from '@ohos.bluetooth.ble';
import connection from '@ohos.bluetooth.connection';
import nfc from '@ohos.nfc.tag';
import { iap } from '@kit.IAPKit';
import { authentication } from '@kit.AccountKit';
import { scanBarcode } from '@kit.ScanKit';

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();

  build() {
    Column() {
      Web({ src: 'https://example.com/member/pay', controller: this.controller });
      Button('Use sensitive APIs').onClick(async () => {
        const location = await geoLocationManager.getCurrentLocation();
        const cameraManager = camera.getCameraManager(getContext(this));
        const photoHelper = photoAccessHelper.getPhotoAccessHelper(getContext(this));
        const audioManager = audio.getAudioManager();
        const file = fs.openSync('sandbox.txt', fs.OpenMode.READ_WRITE);
        const httpRequest = http.createHttp();
        const networkResponse = await httpRequest.request('https://api.example.com/profile');
        await notificationManager.requestEnableNotification();
        ble.startBLEScan([]);
        const gattClient = ble.createGattClientDevice('00:11:22:33:44:55');
        const bluetoothState = connection.getState();
        const nfcTag = nfc.getNfcTagInfo();
        const barcodeResult = await scanBarcode();
        await iap.createPurchase({ productId: 'vip_monthly' });
        const loginRequest = new authentication.HuaweiIDProvider().createLoginWithHuaweiIDRequest();
        const authController = new authentication.AuthenticationController(getContext(this));
        await authController.executeRequest(loginRequest);
        console.info(JSON.stringify({ location, cameraManager, photoHelper, audioManager, file, networkResponse, bluetoothState, gattClient, nfcTag, barcodeResult, loginRequest }));
      });
    }
  }
}
