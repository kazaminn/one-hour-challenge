"""Shrink finished pictures into public/no-chimney/art and list them in the page.

Run from the repository root: python3 art-src/no-chimney/build.py
Only pictures named after a scene in ORDER.md are used.
"""
import re
from pathlib import Path
from PIL import Image, ImageOps

SRC = Path("art-src/no-chimney")
OUT = Path("public/no-chimney/art")
PAGE = Path("public/no-chimney/index.html")
# A 3:2 picture loses its top and bottom. These keep the top, where something matters.
KEEP_TOP = {
    "camera", "camera-cake", "camera-crawl", "camera-dog", "camera-wave",
    "chimney-climb", "chimney-door", "chimney-door-wired", "okihai-fold", "okihai-photo",
}
KNOWN = set(re.findall(r"\*\*`([\w-]+)`\*\*", (SRC / "ORDER.md").read_text()))

for path in sorted([*SRC.glob("*.png"), *SRC.glob("*.webp")]):
    name = path.stem
    if name == "characters":
        continue
    if name not in KNOWN and not name.endswith("-wired"):
        print("名前が分からない絵:", path.name)
        continue
    target = OUT / f"{name}.webp"
    if target.exists() and target.stat().st_mtime > path.stat().st_mtime:
        continue
    image = Image.open(path)
    if name.startswith("pal-"):
        image = image.convert("RGBA").resize((512, 512), Image.LANCZOS)
    else:
        size = (1536, 1024) if name == "title" else (1200, 630)
        image = ImageOps.fit(image.convert("RGB"), size, Image.LANCZOS, centering=(0.5, 0 if name in KEEP_TOP else 0.5))
    image.save(target, quality=82, method=6)
    print("入れた:", name)

names = sorted(p.stem for p in OUT.glob("*.webp") if not p.stem.startswith("icon-"))
listed = "".join(f'  "{n}",\n' for n in names)
page = PAGE.read_text()
page, count = re.subn(r"const ART=new Set\(\[\n.*?\]\);", lambda _: f"const ART=new Set([\n{listed}]);", page, flags=re.S)
assert count == 1, "ART の一覧が見つからない"
PAGE.write_text(page)
