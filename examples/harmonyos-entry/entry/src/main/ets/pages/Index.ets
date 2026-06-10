import webview from '@ohos.web.webview';

@Entry
@Component
struct Index {
  build() {
    Column() {
      Web({ src: 'https://example.com/pay', controller: new webview.WebviewController() })
      Button('Pay').onClick(() => {
        const paymentRequest = 'alipay order';
        console.info(paymentRequest);
      })
    }
  }
}
