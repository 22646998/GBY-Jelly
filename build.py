"""Build the Sketch bundle, a reproducible Release attachment and the Sketch update feed."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import re

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
FILES = {
    "Sketch": ("manifest.json", "main.js"),
    "Resources": ("icon.png", "panel.html", "panel.js", "jelly.js", "catalog.js", "Jelly-LICENSE.txt", "THIRD-PARTY.txt", "octicons-LICENSE"),
}

def build():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    name = manifest["name"]
    version = manifest["version"]
    assert re.fullmatch(r"\d+\.\d+\.\d+", version)
    package = name + ".sketchplugin"
    archive = name.replace(" ", "-") + "-" + version + ".zip"
    DIST.mkdir(exist_ok=True)
    with ZipFile(DIST / archive, "w") as z:
        for folder, files in FILES.items():
            for filename in files:
                relative = f"{package}/Contents/{folder}/{filename}"
                content = (ROOT / filename).read_bytes()
                target = DIST / relative
                target.parent.mkdir(exist_ok=True, parents=True)
                target.write_bytes(content)
                info = ZipInfo(relative, (2026, 1, 1, 0, 0, 0))
                info.external_attr = 0o100644 << 16
                z.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    update = {
        "itemName": name,
        "versionID": version,
        "downloadURL": f"{manifest['homepage']}/releases/download/v{version}/{archive}",
        "downloadFileSize": (DIST / archive).stat().st_size,
    }
    (DIST / "appcast.json").write_text(json.dumps(update, indent=2) + "\n", encoding="utf-8")
    print(f"{archive} · {update['downloadFileSize']} bytes")

if __name__ == "__main__":
    build()
