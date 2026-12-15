// Opens (or closes) a booted iPhone Duo simulator: sends it the hinge-slider event that
// Device Hub sends. Private, unsupported interface: an Xcode update can break it.
// Method as published by developers (e.g. github.com/tosbaha/duo-fold-control, MIT).
//   duo_unfold <udid> <from-degrees> <to-degrees> <developer-dir>
#import <Foundation/Foundation.h>
#import <IOKit/IOCFSerialize.h>
#import <objc/message.h>
#import <dlfcn.h>
#import <xpc/xpc.h>

extern xpc_endpoint_t xpc_endpoint_create_mach_port_4sim(mach_port_t port);
extern void xpc_connection_enable_sim2host_4sim(xpc_connection_t connection);
static NSString *const kService = @"com.apple.coredevice.feature.remote.hid.vendordefined";

typedef id (*Msg1)(id, SEL, id, NSError **);
typedef id (*Msg0)(id, SEL, NSError **);
typedef mach_port_t (*Look)(id, SEL, id, NSError **);

int main(int argc, char **argv) {
  @autoreleasepool {
    if (argc < 5) return 2;
    NSString *udid = @(argv[1]);
    double from = atof(argv[2]), to = atof(argv[3]);
    if (!dlopen("/Library/Developer/PrivateFrameworks/CoreSimulator.framework/CoreSimulator", RTLD_NOW)) return 3;
    NSError *err = nil;
    id context = ((Msg1)objc_msgSend)(NSClassFromString(@"SimServiceContext"),
        NSSelectorFromString(@"sharedServiceContextForDeveloperDir:error:"), @(argv[4]), &err);
    id set = ((Msg0)objc_msgSend)(context, NSSelectorFromString(@"defaultDeviceSetWithError:"), &err);
    id device = nil;
    for (id d in [set valueForKey:@"devices"])
      if ([[[d valueForKey:@"UDID"] UUIDString] isEqualToString:udid]) device = d;
    if (!device) { fprintf(stderr, "no such simulator: %s\n", err.description.UTF8String); return 4; }
    mach_port_t port = ((Look)objc_msgSend)(device, NSSelectorFromString(@"lookup:error:"), kService, &err);
    if (!port) { fprintf(stderr, "no hinge service: %s\n", err.description.UTF8String); return 5; }
    xpc_connection_t conn = xpc_connection_create_from_endpoint(xpc_endpoint_create_mach_port_4sim(port));
    xpc_connection_enable_sim2host_4sim(conn);
    xpc_connection_set_event_handler(conn, ^(xpc_object_t event) {});
    xpc_connection_resume(conn);

    // Sweep rather than jump: an instant jump can leave the simulator unable to switch screens.
    for (int i = 0; i <= 45; i++) {
      double angle = from + (to - from) * i / 45.0;
      NSDictionary *event = @{@"type" : @"range", @"value" : @(angle), @"source" : @"hinge-slider-control",
                              @"provider" : @"com.apple.Virtualization.VirtualMachines"};
      NSData *data = CFBridgingRelease(IOCFSerialize((__bridge CFTypeRef)event, kIOCFSerializeToBinary));
      xpc_object_t payload = xpc_dictionary_create(NULL, NULL, 0);
      xpc_dictionary_set_uint64(payload, "usagePage", 0xFF61);
      xpc_dictionary_set_uint64(payload, "usage", 0x5B);
      xpc_dictionary_set_uint64(payload, "version", 0);
      xpc_dictionary_set_data(payload, "data", data.bytes, data.length);
      xpc_object_t message = xpc_dictionary_create(NULL, NULL, 0);
      xpc_dictionary_set_string(message, "messageType", "IndigoVendorDefinedEvent");
      xpc_dictionary_set_string(message, "featureIdentifier", kService.UTF8String);
      xpc_dictionary_set_value(message, "payload", payload);
      xpc_connection_send_message(conn, message);
      usleep(20000);
    }
    xpc_object_t barrier = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_bool(barrier, "isBarrier", true);
    xpc_connection_send_message_with_reply_sync(conn, barrier);
    sleep(2);
    printf("hinge moved to %.0f degrees\n", to);
  }
  return 0;
}