"""Read Android accessibility nodes for the fixture-only GoWay pilot."""
import os
import re
import subprocess
import time
from xml.etree import ElementTree

APP = "dev.goway.pilot"
REMOTE_XML = "/sdcard/goway-smoke.xml"
BOUNDS = re.compile(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]")
WIDTH, HEIGHT = 720, 1280


def adb(*args):
    return subprocess.check_output(["adb", *args], text=True, timeout=25)


def visible_point(bounds):
    matched = BOUNDS.fullmatch(bounds or "")
    if not matched:
        return None
    left, top, right, bottom = map(int, matched.groups())
    x, y = (left + right) // 2, (top + bottom) // 2
    if left < right and top < bottom and 12 < x < WIDTH - 12 and 65 < y < HEIGHT - 70:
        return x, y
    return None


def find_point(root, pattern):
    for node in root.iter("node"):
        if node.get("package") == APP and any(
            re.search(pattern, node.get(field, "")) for field in ("text", "content-desc")
        ):
            point = visible_point(node.get("bounds"))
            if point:
                return point
    return None


def snapshot():
    # Remove prior hierarchy so a system dialog cannot give stale evidence.
    adb("shell", "rm", "-f", REMOTE_XML)
    adb("shell", "uiautomator", "dump", REMOTE_XML)
    return ElementTree.fromstring(adb("shell", "cat", REMOTE_XML))


def swipe(direction):
    start, end = (1050, 350) if direction == "down" else (350, 1050)
    adb("shell", "input", "swipe", "360", str(start), "360", str(end), "380")
    time.sleep(0.25)


def locate(pattern, *, direction=None, attempts=6, fail=True):
    last_error = None
    for attempt in range(attempts):
        try:
            point = find_point(snapshot(), pattern)
            if point:
                return point
        except (subprocess.SubprocessError, ElementTree.ParseError) as error:
            last_error = type(error).__name__
        if direction and attempt < attempts - 1:
            swipe(direction)
        time.sleep(0.35)
    if fail:
        raise AssertionError(f"Missing visible GoWay element: {pattern} ({last_error or 'no match'})")
    return None


def tap(pattern, *, direction=None):
    x, y = locate(pattern, direction=direction)
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(0.35)


def main():
    if os.environ.get("ANDROID_SERIAL") != "emulator-5554" or adb(
        "shell", "getprop", "ro.kernel.qemu"
    ).strip() != "1":
        raise SystemExit("Use only the disposable Android emulator.")
    locate(r"SIMULATED PILOT", attempts=10)
    tap(r"^Getting started$", direction="down")
    locate(r"Getting started with GoWay", direction="down")
    tap(r"^Close guide$", direction="up")
    tap(r"^Show sample route$", direction="down")
    locate(r"7\.4 km · 22 min", direction="down")
    tap(r"^Walking$", direction="up")
    locate(r"No route selected yet\.", direction="down")
    tap(r"^Show sample route$", direction="up")
    locate(r"No sample route for that combination", direction="down")
    tap(r"^Business$", direction="up")
    locate(r"Business trip ledger", direction="down")
    locate(r"GW-204 · Service pickup", direction="down")
    locate(r"Actual: 75 min", direction="down")
    locate(r"GW-309 · City courier", direction="down")
    locate(r"Actual window: 2026-12-19 23:55 EAT to 2026-12-20 00:10 EAT", direction="down")
    locate(r"Actual: 15 min", direction="down")
    tap(r"^Commercial$", direction="up")
    locate(r"Vehicle movement", direction="down")
    locate(r"Efficiency: 10\.0 L/100 km", direction="down")
    locate(r"Cost per kilometer: 18\.00 KSh/km", direction="down")
    locate(r"Last seen 2026-12-19 23:55 EAT", direction="up")
    tap(r"GW-309 · City courier · Offline", direction="up")
    locate(r"GW-309 · Trip detail", direction="down")
    locate(r"Efficiency: Unavailable", direction="down")
    locate(r"Cost per kilometer: Unavailable", direction="down")
    locate(r"Sample fuel and cost coverage", direction="down")
    locate(r"Fuel coverage: 1/3 rows", direction="down")
    locate(r"Matched fuel efficiency: 10\.0 L/100 km", direction="down")
    locate(r"Cost coverage: 1/3 rows", direction="down")
    locate(r"Matched fuel cost per km: 18\.00 KSh/km", direction="down")
    print("Passed: simulated banner, Getting started guide, Personal mode reset, Business timing and overnight dates, Commercial matched fuel/cost coverage and dated offline vehicle.")


if __name__ == "__main__":
    main()
