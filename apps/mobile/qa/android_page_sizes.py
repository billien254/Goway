"""Verify ELF LOAD alignment in the APK's 64-bit native libraries.

Run the official zipalign separately to check page alignment in the APK itself.
"""
import argparse
import os
import re
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile

PAGE_BYTES = 16384
EXPECTED_MACHINE = {"arm64-v8a": "AArch64", "x86_64": "Advanced Micro Devices X86-64"}


def inspect_elf(text, abi):
    machine = re.search(r"^\s*Machine:\s*(.+)$", text, re.MULTILINE)
    if not machine or machine[1].strip() != EXPECTED_MACHINE[abi]:
        raise ValueError("unexpected ELF machine")
    if not re.search(r"^\s*Class:\s*ELF64\s*$", text, re.MULTILINE):
        raise ValueError("expected ELF64")
    segments = [line.split() for line in text.splitlines() if line.lstrip().startswith("LOAD ")]
    if not segments:
        raise ValueError("no ELF LOAD segments")
    for segment in segments:
        offset, address, alignment = (int(part, 16) for part in (segment[1], segment[2], segment[-1]))
        if alignment < PAGE_BYTES or alignment & (alignment - 1) or (offset - address) % PAGE_BYTES:
            raise ValueError(f"LOAD segment alignment is incompatible with 16 KB: {segment[-1]}")


def inspect_apk(path, abis, require_uncompressed):
    with ZipFile(path) as apk, tempfile.TemporaryDirectory(prefix="goway-elf-") as tmp:
        elf_path = Path(tmp, "library.so")
        for abi in abis:
            pattern = re.compile(r"lib/" + re.escape(abi) + r"/[^/]+\.so")
            paths = [name for name in apk.namelist() if pattern.fullmatch(name)]
            if not paths or len(set(paths)) != len(paths):
                raise SystemExit(f"{abi}: expected native libraries without duplicate ZIP entries")
            for name in paths:
                if require_uncompressed and apk.getinfo(name).compress_type != ZIP_STORED:
                    raise SystemExit(f"{name}: expected an uncompressed, directly mappable library")
                elf_path.write_bytes(apk.read(name))
                try:
                    result = subprocess.check_output(
                        ["readelf", "-h", "-l", "-W", str(elf_path)], text=True,
                        stderr=subprocess.STDOUT, timeout=15, env={**os.environ, "LC_ALL": "C"}
                    )
                    inspect_elf(result, abi)
                except (ValueError, OSError, subprocess.SubprocessError) as error:
                    raise SystemExit(f"{name}: {error}") from error
            print(f"{abi}: all {len(paths)} native libraries passed 16 KB ELF inspection.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--abi", action="append", choices=EXPECTED_MACHINE)
    parser.add_argument("--require-uncompressed", action="store_true")
    args = parser.parse_args()
    inspect_apk(args.apk, args.abi or tuple(EXPECTED_MACHINE), args.require_uncompressed)
