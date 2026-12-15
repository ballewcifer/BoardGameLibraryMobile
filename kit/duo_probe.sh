DEV=$(xcode-select -p); mkdir -p out/probe
echo "=== apps"; ls "$DEV/Applications" "$DEV/../Applications"
echo "=== devicectl"; xcrun devicectl help device 2>&1
for c in orientation hinge posture fold; do echo "--- $c"; xcrun devicectl help device $c 2>&1 | head -30; done
echo "=== words in the tools"
for f in "$(xcrun -f devicectl)" "$(xcrun -f simctl)"; do echo "-- $f"; strings "$f" | grep -iE "hinge|posture|unfold" | head -20; done
grep -rliE "hingeAngle|setHinge|DevicePosture" "$DEV/../Applications/DeviceHub.app/Contents" "$DEV/Applications/DeviceHub.app/Contents" /Library/Developer/PrivateFrameworks 2>/dev/null | head -20
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;print(next(r['identifier'] for r in json.load(sys.stdin)['runtimes'] if r['platform']=='iOS' and r['version'].startswith('27.1')))")
ID=$(xcrun simctl create probe "iPhone Duo" "$RT")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b >/dev/null
echo "=== screens"; xcrun simctl io "$ID" enumerate | grep -iE "Screen ID|Name:|Screen Type|Default width|Default height|Power state"
xcrun simctl launch "$ID" com.apple.Preferences; sleep 15
echo "=== devicectl devices"; xcrun devicectl list devices 2>&1 | head
echo "=== info"; xcrun devicectl device info displays --device "$ID" 2>&1 | head -40
IDS=$(xcrun simctl io "$ID" enumerate | grep -oE "Screen ID: [0-9]+" | grep -oE "[0-9]+" | sort -u)
for s in $IDS; do xcrun simctl io "$ID" screenshot --display=$s out/probe/before-$s.png; done
echo "=== power off the outer screen"
for s in $IDS; do xcrun simctl io "$ID" screenConfig --display=$s 2>&1 | head -12; done