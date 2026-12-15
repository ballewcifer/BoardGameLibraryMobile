set -x
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;print(next(r['identifier'] for r in json.load(sys.stdin)['runtimes'] if r['platform']=='iOS' and r['version'].startswith('27.1')))")
ID=$(xcrun simctl create probe com.apple.CoreSimulator.SimDeviceType.iPhone-Duo "$RT") || ID=$(xcrun simctl create probe "iPhone Duo" "$RT")
xcrun simctl boot "$ID"
xcrun simctl bootstatus "$ID" -b
xcrun simctl io "$ID" enumerate | grep -iE -B2 -A8 "screen|display|class" | head -80
xcrun simctl io help | head -60
DEV=$(xcode-select -p)
open -a "$DEV/Applications/Simulator.app" --args -CurrentDeviceUDID "$ID"
sleep 30
osascript -e 'tell application "Simulator" to activate' -e 'delay 3' -e 'tell application "System Events" to tell process "Simulator" to get name of menu items of menu 1 of menu bar item "Device" of menu bar 1'
osascript -e 'tell application "System Events" to tell process "Simulator" to get {name, description} of buttons of window 1'
osascript -e 'tell application "System Events" to tell process "Simulator" to get name of menu bar items of menu bar 1'
strings "$DEV/Applications/Simulator.app/Contents/MacOS/Simulator" | grep -iE "fold|posture|hinge" | head -40