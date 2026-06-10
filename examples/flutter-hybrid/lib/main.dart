import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

void main() {
  runApp(const MaterialApp(home: RiskyPage()));
}

const MethodChannel paymentChannel = MethodChannel('samples.payment/channel');
const EventChannel pushEvents = EventChannel('samples.push/events');
const BasicMessageChannel<String> diagnosticsChannel =
    BasicMessageChannel<String>('samples.diagnostics/basic', StringCodec());

class RiskyPage extends StatelessWidget {
  const RiskyPage({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = WebViewController();
    FirebaseMessaging.instance.getToken();
    InAppPurchase.instance.queryProductDetails({'vip_month'});
    paymentChannel.invokeMethod('startPayment', {'sku': 'vip_month'});
    pushEvents.receiveBroadcastStream().listen((event) {});
    diagnosticsChannel.send('cold_start');
    return Column(
      children: [
        Expanded(child: WebViewWidget(controller: controller)),
        const SizedBox(
          height: 120,
          child: AndroidView(viewType: 'samples/native/webview'),
        ),
      ],
    );
  }
}
