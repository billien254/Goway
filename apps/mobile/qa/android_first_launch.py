"""Refuse any first-launch Android permission prompts in the disposable fixture test."""
import os
import re
import subprocess
import time
from xml.etree import ElementTree

from android_smoke import APP, adb, find_point, snapshot, visible_point

CONTROLLERS = {"com.google.android.permissioncontroller", "com.android.permissioncontroller"}
# Prefer ordinary Deny, with permanent denial as a safe fallback on this throwaway device.
DENY_IDS = ("permission_deny_button", "permission_deny_and_dont_ask_again_button")


def deny_button(root):
    for suffix in DENY_IDS:
        for node in root.iter("node"):
            pkg = node.get("package")
            if (pkg in CONTROLLERS and node.get("enabled") == "true" and
                node.get("resource-id") == f"{pkg}:id/{suffix}"):
                point = visible_point(node.get("bounds"))
                if point:
                    return point
    return None


def main():
    if os.environ.get("ANDROID_SERIAL") != "emulator-5554" or adb(
        "shell", "getprop", "ro.kernel.qemu"
    ).strip() != "1":
        raise SystemExit("Use only the disposable Android emulator.")
    for _ in range(8):
        try:
            root = snapshot()
        except (subprocess.SubprocessError, ElementTree.ParseError):
            time.sleep(1)
            continue
        point = deny_button(root)
        if point:
            adb("shell", "input", "tap", *map(str, point))
            print("Declined an Android permission prompt in the disposable emulator.")
        elif find_point(root, r"SIMULATED PILOT"):
            return
        time.sleep(0.75)
    focused = adb("shell", "dumpsys", "activity", "activities")
    matches = [line.strip() for line in focused.splitlines()
               if re.search(r"topResumedActivity|mResumedActivity", line)]
    # Print only whether GoWay or the permission controller was resumed,
    # not the complete hierarchy or logs from other packages.
    print(f"GoWay resumed: {any(APP in line for line in matches)}; "
          f"permission controller resumed: {any(pkg in line for pkg in CONTROLLERS for line in matches)}")
    raise SystemExit("The fixture screen did not become visible after declining optional permissions.")


if __name__ == "__main__":
    main()
