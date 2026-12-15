DEV=$(xcode-select -p)
echo "=== simulate"; xcrun devicectl help device simulate 2>&1 | sed -n '/SUBCOMMANDS/,$p'
for s in $(xcrun devicectl help device simulate 2>&1 | sed -n '/SUBCOMMANDS/,$p' | awk '/^  [a-zA-Z]/{print $1}'); do echo "--- $s"; xcrun devicectl help device simulate $s 2>&1 | grep -vE "^ {20,}|OUTPUT|json|--verbose|--quiet|--timeout|--log-output|^$" | head -40; done
echo "=== words"
for f in /Library/Developer/PrivateFrameworks/CoreDevice.framework/Versions/A/CoreDevice /Library/Developer/PrivateFrameworks/CoreDeviceUtilities.framework/CoreDeviceUtilities /Library/Developer/PrivateFrameworks/CoreDevice.framework/Versions/A/PlugIns/CoreDevicePopCoreDeviceExtension.coredeviceplugin/Contents/MacOS/CoreDevicePopCoreDeviceExtension; do echo "-- $f"; strings "$f" | grep -iE "hingeangle|hinge angle|folded|unfold" | sort -u | head -25; done
HUB="$DEV/../Applications/DeviceHub.app"
echo "=== hub"; find "$HUB" -type f \( -perm -u+x -o -name "*.strings" -o -name "*.loctable" \) | head -40
find "$HUB" -type f -perm -u+x -exec sh -c 'strings "$1" | grep -iE "hinge|unfold|fold device" | sort -u | head -25' _ {} \;