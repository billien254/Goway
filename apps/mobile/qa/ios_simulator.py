"""Inspect a GoWay simulator build and choose an installed iPhone runtime."""
import json
import plistlib
import re
import sys
from pathlib import Path

BUNDLE_ID = "dev.goway.pilot"


def ios_version(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+){0,2}", value):
        return (0, 0, 0)
    parts = tuple(map(int, value.split(".")))
    return parts + (0,) * (3 - len(parts))


def select(available):
    for runtime in sorted(available["runtimes"], key=lambda r: ios_version(r.get("version")), reverse=True):
        identifier = runtime.get("identifier", "")
        if (not identifier.startswith("com.apple.CoreSimulator.SimRuntime.iOS-") or
            not runtime.get("isAvailable") or ios_version(runtime.get("version")) < (27, 0, 0)):
            continue
        choices = [device for device in available["devices"].get(identifier, [])
                   if device.get("isAvailable") and device.get("state") == "Shutdown"
                   and device.get("name", "").startswith("iPhone")
                   and re.fullmatch(r"[0-9a-fA-F-]{36}", device.get("udid", ""))]
        if choices:
            return min(choices, key=lambda d: ("Max" in d["name"], "Pro" in d["name"], d["name"]))["udid"]
    raise SystemExit("No available, shutdown iPhone simulator on iOS 27 or newer.")


def inspect(products):
    candidates = []
    for app in sorted(products.glob("*.app")):
        with (app / "Info.plist").open("rb") as file:
            info = plistlib.load(file)
        if info.get("CFBundleIdentifier") == BUNDLE_ID:
            candidates.append((app, info))
    if len(candidates) != 1:
        raise SystemExit("Expected exactly one GoWay pilot .app.")
    app, info = candidates[0]
    sdk = info.get("DTSDKName", "")
    if not isinstance(sdk, str) or not sdk.startswith("iphonesimulator") or ios_version(
        sdk.removeprefix("iphonesimulator")
    ) < (27, 0, 0):
        raise SystemExit("The built app is not an iOS 27+ Simulator app.")
    if ios_version(info.get("MinimumOSVersion")) < (15, 0, 0):
        raise SystemExit("The built app must target iOS 15 or newer for the upcoming upload gate.")
    bundle = app / "main.jsbundle"
    if not bundle.is_file() or bundle.stat().st_size == 0:
        raise SystemExit("No bundled main.jsbundle.")
    storyboard = info.get("UILaunchStoryboardName", "")
    if not isinstance(storyboard, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", storyboard):
        raise SystemExit("Expected the Expo native launch storyboard in built Info.plist.")
    candidates = [app / (storyboard + ".storyboardc"),
                  *app.glob("*.lproj/" + storyboard + ".storyboardc")]
    if not any(p.is_dir() and (p / "Info.plist").is_file() and any(p.glob("*.nib")) for p in candidates):
        raise SystemExit("The named launch storyboard resource was not compiled into the app.")
    print(f"Verified {sdk}, bundled JS and native storyboard {storyboard}", file=sys.stderr)
    return str(app.resolve())


if __name__ == "__main__":
    if sys.argv[1:] == ["select"]:
        print(select(json.load(sys.stdin)))
    elif len(sys.argv) == 3 and sys.argv[1] == "inspect":
        print(inspect(Path(sys.argv[2])))
    else:
        raise SystemExit("Use: ios_simulator.py select | inspect <products>")
