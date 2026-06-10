<template>
  <web-view src="https://example.com/upload"></web-view>
</template>

<script>
export default {
  onLoad() {
    uni.chooseLocation();
    uni.chooseFile({
      count: 1,
      success(result) {
        uni.uploadFile({
          url: 'https://example.com/upload',
          filePath: result.tempFiles[0].path,
          name: 'file'
        });
      }
    });
  }
}
</script>
