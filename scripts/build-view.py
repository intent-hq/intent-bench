"""Build the Bench release asset with stable file metadata."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
source = root / "standalone"
manifest = json.loads((source / "intent-view.json").read_text(encoding="utf-8"))
if (manifest["sdkVersion"], manifest["id"], manifest["desktopShell"]) != (1, "intent-bench", "bench"):
    raise ValueError("The release must register the official Bench layout and Navigator")
if set(manifest["permissions"]) != {"workspaces.read", "workspaces.open"}:
    raise ValueError("Unexpected Navigator permissions")

out = root / "dist"
out.mkdir(exist_ok=True)
with ZipFile(out / "intent-view.zip", "w") as bundle:
    for name in ("intent-view.json", "view.js", "view.css"):
        entry = ZipInfo(name)
        entry.compress_type = ZIP_DEFLATED
        entry.external_attr = 0o100644 << 16
        bundle.writestr(entry, (source / name).read_bytes())
print(out / "intent-view.zip")
