"""Build dist/cartoon-3d-video.skill (a zip) for uploading to Claude.ai or Claude desktop.

    python build_skill.py
"""
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent
SKILL = ROOT / "skills" / "cartoon-3d-video"
OUT = ROOT / "dist" / "cartoon-3d-video.skill"
SKIP = {"node_modules", ".deps", ".browser", "out", "__pycache__"}

OUT.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(SKILL.rglob("*")):
        rel = f.relative_to(SKILL.parent)
        if f.is_file() and not SKIP.intersection(rel.parts):
            z.write(f, rel.as_posix())
print(f"{OUT} ({OUT.stat().st_size // 1024} KB)")