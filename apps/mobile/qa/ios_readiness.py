"""Bounded, phase-separated checks for a selected disposable CI iPhone.

This helper never selects a second device, erases, reboots on failure, or installs
until boot readiness was verified. Only selected-device state is logged.
"""
import json
import subprocess
import sys
import time
import uuid

BUNDLE = "dev.goway.pilot"
LIST_TIMEOUT = 20
BOOT_TIMEOUT = 60
BOOT_READY_TIMEOUT = 360
RECHECK_TIMEOUT = 90
INSTALL_TIMEOUT = 120
LAUNCH_TIMEOUT = 60
SHUTDOWN_TIMEOUT = 45


class ReadinessError(RuntimeError):
    pass


def validate_udid(value):
    try:
        if str(uuid.UUID(value)) != value.lower():
            raise ValueError("not canonical")
    except (TypeError, ValueError, AttributeError):
        raise ReadinessError("Expected one canonical simulator UUID.") from None
    return value


def device_state(udid, run=subprocess.run):
    """Read simctl JSON; not a dump of device logs or runner environment."""
    result = run(["xcrun", "simctl", "list", "-j", "devices"],
                 check=True, timeout=LIST_TIMEOUT, capture_output=True, text=True)
    data = json.loads(result.stdout)
    choices = [d for group in data["devices"].values() for d in group
               if d.get("udid", "").upper() == udid.upper()]
    if len(choices) != 1:
        raise ReadinessError("Selected simulator not found uniquely.")
    state = choices[0].get("state")
    if not isinstance(state, str) or not state:
        raise ReadinessError("Selected simulator has no state.")
    if choices[0].get("isAvailable") is not True:
        raise ReadinessError("Selected simulator is unavailable.")
    return state


def require_state(udid, expected, run=subprocess.run):
    state = device_state(udid, run)
    print(f"Selected simulator state: {state}", flush=True)
    if state != expected:
        raise ReadinessError(f"Expected {expected}, observed {state}; no automatic recovery.")


def phase(label, args, seconds, run=subprocess.run):
    start = time.monotonic()
    print(f"iOS phase {label}: starting (timeout {seconds}s)", flush=True)
    try:
        run(["xcrun", "simctl", *args], check=True, timeout=seconds)
    except subprocess.TimeoutExpired:
        raise ReadinessError(f"{label}: timed out after configured {seconds}s") from None
    except subprocess.CalledProcessError as error:
        raise ReadinessError(f"{label}: simctl exited {error.returncode}") from None
    print(f"iOS phase {label}: completed in {time.monotonic()-start:.1f}s", flush=True)


def preboot(udid, run=subprocess.run):
    # Before dependency install and compilation, not competing with xcodebuild.
    require_state(udid, "Shutdown", run)
    phase("boot", ["boot", udid], BOOT_TIMEOUT, run)
    # Boot already requested: do not pass an option that could initiate a second boot.
    phase("initial-readiness", ["bootstatus", udid], BOOT_READY_TIMEOUT, run)
    require_state(udid, "Booted", run)


def ready(udid, run=subprocess.run):
    # Check after the build; a lost simulator is an infrastructure failure.
    require_state(udid, "Booted", run)
    phase("post-build-readiness", ["bootstatus", udid], RECHECK_TIMEOUT, run)
    require_state(udid, "Booted", run)


def install_launch(udid, app, run=subprocess.run):
    ready(udid, run)
    phase("install", ["install", udid, app], INSTALL_TIMEOUT, run)
    phase("cold-launch", ["launch", udid, BUNDLE], LAUNCH_TIMEOUT, run)


def shutdown(udid, run=subprocess.run):
    # A failed inventory should not prevent an attempt to stop the *selected*
    # disposable device. Never use the all/booted aliases.
    try:
        state = device_state(udid, run)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError, ReadinessError):
        state = "Unknown"
    if state == "Shutdown":
        print("Selected simulator already shut down.", flush=True)
        return
    phase("shutdown", ["shutdown", udid], SHUTDOWN_TIMEOUT, run)


def main(args):
    if len(args) not in (2,3) or args[0] not in ("preboot","install-launch","shutdown"):
        raise SystemExit("Usage: ios_readiness.py preboot|shutdown UUID; install-launch UUID APP")
    action, udid = args[:2]
    try:
        validate_udid(udid)
        if action == "preboot" and len(args)==2:
            preboot(udid)
        elif action == "install-launch" and len(args)==3:
            install_launch(udid,args[2])
        elif action == "shutdown" and len(args)==2:
            shutdown(udid)
        else:
            raise ReadinessError("Invalid arguments.")
    except (ReadinessError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        # No raw environment, logs or device inventory. Distinguish readiness,
        # install and launch errors; optionally re-query the selected state.
        print(f"iOS {action} failed: {type(error).__name__}" +
              (f": {error}" if isinstance(error,ReadinessError) else ""),file=sys.stderr,flush=True)
        try:
            validate_udid(udid)
            print(f"Selected simulator after failure: {device_state(udid)}",file=sys.stderr,flush=True)
        except (ReadinessError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
            print("Selected simulator state unavailable after failure.",file=sys.stderr,flush=True)
        raise SystemExit(1)


if __name__=="__main__":
    main(sys.argv[1:])
