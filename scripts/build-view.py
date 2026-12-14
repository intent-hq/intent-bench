"""Build the Bench release asset with stable file metadata."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
source = root / "standalone"
manifest = json.loads((source / "intent-view.json").read_text(encoding="utf-8"))
if (manifest["sdkVersion"], manifest["id"], manifest["desktopShell"]) != (1, "intent-bench", "bench"):
    raise ValueError("The release must register the official Bench layout and Navigator")
if set(manifest["permissions"]) != {"workspaces.read", "workspaces.open", "workspaces.remote"}:
    raise ValueError("Unexpected Navigator permissions")

parser = argparse.ArgumentParser()
parser.add_argument("--release-number", type=int)
args = parser.parse_args()
if args.release_number is not None:
    if not 1 <= args.release_number <= 999999999:
        parser.error("Invalid release number")
    major, minor, _ = manifest["version"].split(".")
    manifest["version"] = f"{major}.{minor}.{args.release_number}"

out = root / "dist"
out.mkdir(exist_ok=True)
with ZipFile(out / "intent-view.zip", "w") as bundle:
    for name in ("intent-view.json", "view.js", "view.css"):
        entry = ZipInfo(name)
        entry.compress_type = ZIP_DEFLATED
        entry.external_attr = 0o100644 << 16
        data = (json.dumps(manifest, indent=2) + "\n").encode() if name == "intent-view.json" else (source / name).read_bytes()
        bundle.writestr(entry, data)
print(out / "intent-view.zip")
