"""Bounded, phase-separated checks for a selected disposable CI iPhone.

This helper never selects a second device, erases, reboots on failure, or installs
until boot readiness was verified. Only selected-device state is logged.
"""
import json
import os
import subprocess
import sys
import time
import uuid

BUNDLE = "dev.goway.pilot"
LIST_TIMEOUT = 20
LIST_RETRY_TIMEOUT = 30
BOOT_TIMEOUT = 60
BOOT_READY_TIMEOUT = 360
RECHECK_TIMEOUT = 90
INSTALL_TIMEOUT = 120
LAUNCH_TIMEOUT = 60
SHUTDOWN_TIMEOUT = 45
VERIFIED = "verified"
DEFERRED_TIMEOUT = "deferred_timeout"


class ReadinessError(RuntimeError):
    pass


def validate_udid(value):
    try:
        if str(uuid.UUID(value)) != value.lower():
            raise ValueError("not canonical")
    except (TypeError, ValueError, AttributeError):
        raise ReadinessError("Expected one canonical simulator UUID.") from None
    return value


class InventoryTimeout(ReadinessError):
    """Only this failure permits one bounded read-only re-query."""


def device_state(udid, run=subprocess.run, *, label="selected-inventory", seconds=LIST_TIMEOUT):
    """Read selected state; never log raw simctl inventory or stderr."""
    validate_udid(udid)
    start = time.monotonic()
    print(f"iOS phase {label}: starting (timeout {seconds}s)", flush=True)
    try:
        result = run(["xcrun", "simctl", "list", "-j", "devices"],
                     check=True, timeout=seconds, capture_output=True, text=True)
    except subprocess.TimeoutExpired:
        raise InventoryTimeout(f"{label}: timed out after {seconds}s") from None
    except subprocess.CalledProcessError as error:
        raise ReadinessError(f"{label}: simctl exited {error.returncode}") from None
    except OSError:
        raise ReadinessError(f"{label}: could not invoke simctl") from None
    try:
        data = json.loads(result.stdout)
        groups = data["devices"]
        if not isinstance(groups, dict) or not all(isinstance(g, list) for g in groups.values()):
            raise TypeError
        devices = [d for g in groups.values() for d in g]
        if not all(isinstance(d, dict) and isinstance(d.get("udid"), str) for d in devices):
            raise TypeError
        choices = [d for d in devices if d["udid"].upper() == udid.upper()]
    except (ValueError, KeyError, TypeError):
        raise ReadinessError(f"{label}: malformed inventory") from None
    if len(choices) != 1:
        raise ReadinessError(f"{label}: selected simulator not found uniquely.")
    state = choices[0].get("state")
    if state not in ("Shutdown", "Booted", "Booting", "Shutting Down", "Creating"):
        raise ReadinessError(f"{label}: invalid selected simulator state.")
    if choices[0].get("isAvailable") is not True:
        raise ReadinessError(f"{label}: selected simulator is unavailable.")
    print(f"iOS phase {label}: completed in {time.monotonic()-start:.1f}s (selected state {state})", flush=True)
    return state


def require_state(udid, expected, run=subprocess.run, *, label="selected-inventory", retry_timeout=False):
    try:
        state = device_state(udid, run, label=label)
    except InventoryTimeout as error:
        if not retry_timeout:
            raise
        print(f"{error}; retrying selected inventory once, without boot/recovery.", flush=True)
        state = device_state(udid, run, label=label+"-retry", seconds=LIST_RETRY_TIMEOUT)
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


def preboot(udid, run=subprocess.run, *, allow_deferred=False):
    # Before dependency install and compilation, not competing with xcodebuild.
    require_state(udid, "Shutdown", run, label="before-boot-inventory")
    phase("boot", ["boot", udid], BOOT_TIMEOUT, run)
    # Boot already requested: do not pass an option that could initiate a second boot.
    phase("initial-readiness", ["bootstatus", udid], BOOT_READY_TIMEOUT, run)
    try:
        require_state(udid, "Booted", run, label="after-initial-readiness-inventory", retry_timeout=True)
    except InventoryTimeout:
        # Only the second inventory timeout after successful boot AND bootstatus
        # may defer. A fresh post-build positive proof is still mandatory.
        if not allow_deferred:
            raise
        print("Initial selected inventory deferred after two timeouts; no readiness proof yet.", flush=True)
        return DEFERRED_TIMEOUT
    return VERIFIED


def write_checkpoint(udid, result, output):
    validate_udid(udid)
    if result not in (VERIFIED, DEFERRED_TIMEOUT) or not output:
        raise ReadinessError("Invalid preboot checkpoint output.")
    with open(output, "a", encoding="utf-8") as stream:
        stream.write(f"readiness={result}\nselected_udid={udid}\n")



def ready(udid, run=subprocess.run):
    # Check after the build; a lost simulator is an infrastructure failure.
    require_state(udid, "Booted", run, label="before-install-inventory")
    phase("post-build-readiness", ["bootstatus", udid], RECHECK_TIMEOUT, run)
    require_state(udid, "Booted", run, label="after-post-build-readiness-inventory", retry_timeout=True)


def install_launch(udid, app, run=subprocess.run):
    ready(udid, run)
    phase("install", ["install", udid, app], INSTALL_TIMEOUT, run)
    phase("cold-launch", ["launch", udid, BUNDLE], LAUNCH_TIMEOUT, run)


def shutdown(udid, run=subprocess.run):
    # A failed inventory should not prevent an attempt to stop the *selected*
    # disposable device. Never use the all/booted aliases.
    try:
        state = device_state(udid, run, label="shutdown-inventory")
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError, ReadinessError):
        state = "Unknown"
    if state == "Shutdown":
        print("Selected simulator already shut down.", flush=True)
        return
    phase("shutdown", ["shutdown", udid], SHUTDOWN_TIMEOUT, run)


def main(args):
    if len(args) not in (2,3) or args[0] not in ("preboot","preboot-checkpoint","install-launch","shutdown"):
        raise SystemExit("Usage: ios_readiness.py preboot|preboot-checkpoint|shutdown UUID; install-launch UUID APP")
    action, udid = args[:2]
    try:
        validate_udid(udid)
        if action == "preboot" and len(args)==2:
            preboot(udid)
        elif action == "preboot-checkpoint" and len(args)==2:
            output = os.environ.get("GITHUB_OUTPUT")
            if not output:
                raise ReadinessError("Preboot checkpoint requires a GitHub step output file.")
            write_checkpoint(udid, preboot(udid, allow_deferred=True), output)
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
            print(f"Selected simulator after failure: {device_state(udid, label='failure-diagnostic-inventory')}",file=sys.stderr,flush=True)
        except (ReadinessError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
            print("Selected simulator state unavailable after failure.",file=sys.stderr,flush=True)
        raise SystemExit(1)


if __name__=="__main__":
    main(sys.argv[1:])
