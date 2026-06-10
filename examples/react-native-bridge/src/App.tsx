import React from "react";
import {
  NativeEventEmitter,
  NativeModules,
  requireNativeComponent,
  TurboModuleRegistry
} from "react-native";

const PaymentView = requireNativeComponent("RNPaymentView");
const PaymentModule = NativeModules.PaymentModule;
const PaymentTurbo = TurboModuleRegistry.get("PaymentTurboModule");
const paymentEvents = new NativeEventEmitter(PaymentModule);

export function App() {
  PaymentModule.startPayment({ orderId: "demo" });
  paymentEvents.addListener("paymentResult", () => {});
  return <PaymentView orderId="demo" />;
}
