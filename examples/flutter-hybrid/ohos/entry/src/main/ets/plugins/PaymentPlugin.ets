import { MethodChannel, MethodCall, MethodResult } from '@ohos/flutter_ohos';

export class PaymentPlugin {
  static registerWith(registrar) {
    const channel = new MethodChannel(registrar.messenger(), 'samples.payment/channel');
    channel.setMethodCallHandler((call: MethodCall, result: MethodResult) => {
      if (call.method === 'startPayment') {
        result.success({ status: 'stubbed' });
        return;
      }
      result.notImplemented();
    });
  }
}
