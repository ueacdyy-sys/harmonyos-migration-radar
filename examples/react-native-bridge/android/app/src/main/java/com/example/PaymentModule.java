package com.example;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class PaymentModule extends ReactContextBaseJavaModule {
  public PaymentModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @Override
  public String getName() {
    return "PaymentModule";
  }

  @ReactMethod
  public void startPayment(String orderId) {
  }
}
