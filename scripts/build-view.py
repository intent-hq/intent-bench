"""Build the dependency-free sandbox bundle from standalone sources."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root = Path(__file__).resolve().parent.parent
source = root / "standalone"
manifest = json.loads((source / "intent-view.json").read_text())
assert manifest["sdkVersion"] == 1
out = root / "dist"
out.mkdir(exist_ok=True)
with ZipFile(out / "intent-view.zip", "w", ZIP_DEFLATED) as bundle:
    for name in ("intent-view.json", "view.js", "view.css"):
        bundle.write(source / name, name)
print(out / "intent-view.zip")
