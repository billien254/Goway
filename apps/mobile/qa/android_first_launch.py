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


def controller_summary(root):
    """Return only bounded framework resource IDs and state; no text or raw hierarchy."""
    rows = []
    for node in root.iter("node"):
        package = node.get("package")
        resource = node.get("resource-id", "")
        if package not in CONTROLLERS:
            continue
        prefix = package + ":id/"
        if not resource.startswith(prefix):
            continue
        suffix = resource[len(prefix):]
        if not re.fullmatch(r"[A-Za-z0-9_]{1,80}", suffix):
            continue
        row = (resource, node.get("enabled") == "true", node.get("clickable") == "true",
               visible_point(node.get("bounds")) is not None)
        if row not in rows:
            rows.append(row)
        if len(rows) >= 40:
            break
    return rows


def report_prompt():
    try:
        root = snapshot()
        rows = controller_summary(root)
        print(f"Permission controller resource controls: {len(rows)} (capped at 40)")
        for resource, enabled, clickable, in_viewport in rows:
            print(f"  {resource}; enabled={enabled}; clickable={clickable}; in_viewport={in_viewport}")
    except (subprocess.SubprocessError, ElementTree.ParseError) as error:
        print(f"No fresh permission hierarchy: {type(error).__name__}")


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
    report_prompt()
    raise SystemExit("The fixture screen did not become visible after declining optional permissions.")


if __name__ == "__main__":
    main()
