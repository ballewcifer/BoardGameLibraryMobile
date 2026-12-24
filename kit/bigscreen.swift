// Switches the build machine's display to its largest mode before capturing.
import CoreGraphics
let display = CGMainDisplayID()
let modes = (CGDisplayCopyAllDisplayModes(display, nil) as? [CGDisplayMode]) ?? []
print("modes:", modes.map { "\($0.width)x\($0.height)" }.joined(separator: " "))
if let best = modes.filter({ $0.width <= 2560 }).max(by: { $0.width * $0.height < $1.width * $1.height }) {
    var config: CGDisplayConfigRef?
    CGBeginDisplayConfiguration(&config)
    CGConfigureDisplayWithDisplayMode(config, display, best, nil)
    CGCompleteDisplayConfiguration(config, .permanently)
    print("using \(best.width)x\(best.height)")
}
