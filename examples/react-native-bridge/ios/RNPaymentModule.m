#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface RNPaymentModule : RCTEventEmitter <RCTBridgeModule>
@end

@implementation RNPaymentModule

RCT_EXPORT_MODULE(PaymentModule);

RCT_EXPORT_METHOD(startPayment:(NSString *)orderId)
{
}

@end
