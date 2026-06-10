import geoLocationManager from '@ohos.geoLocationManager';
import camera from '@ohos.multimedia.camera';
import photoAccessHelper from '@ohos.file.photoAccessHelper';
import audio from '@ohos.multimedia.audio';

@Entry
@Component
struct Index {
  build() {
    Column() {
      Button('Use permission-backed APIs').onClick(async () => {
        const location = await geoLocationManager.getCurrentLocation();
        const cameraManager = camera.getCameraManager(getContext(this));
        const photoHelper = photoAccessHelper.getPhotoAccessHelper(getContext(this));
        const audioManager = audio.getAudioManager();
        console.info(JSON.stringify({ location, cameraManager, photoHelper, audioManager }));
      });
    }
  }
}
