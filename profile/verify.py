"""Verify generated cards, theme references, and refresh output."""
import json
from pathlib import Path
from xml.etree import ElementTree

profile = Path(__file__).resolve().parent
config = json.loads((profile / "config.json").read_text(encoding="utf-8"))
data = json.loads((profile / "data/github.json").read_text(encoding="utf-8"))
days = data["days"]
assert len(days) == 365
assert data["total"] == sum(day["count"] for day in days)
assert 0 <= data["currentStreak"] <= data["longestStreak"] <= data["activeDays"] <= len(days)

names = ["header", "about", "stack", "stats", "languages", "streak", "footer"]
names += [f"project-{i}" for i in range(1, len(config["projects"]) + 1)]
names += [f"link-{i}" for i in range(1, len(config["links"]) + 1)]
expected = {f"{name}-{theme}.svg" for name in names for theme in ("dark", "light")}
assert {file.name for file in (profile / "cards").glob("*.svg")} == expected

readme = (profile.parent / "README.md").read_text(encoding="utf-8")
preview = (profile / "preview.html").read_text(encoding="utf-8")
size = 0
namespace = "{http://www.w3.org/2000/svg}"
for name in sorted(expected):
    path = profile / "cards" / name
    body = path.read_bytes()
    size += len(body)
    svg = ElementTree.fromstring(body)
    assert svg.tag == namespace + "svg" and svg.findtext(namespace + "title"), name
    assert svg.get("viewBox") == f"0 0 {svg.get('width')} {svg.get('height')}", name
    assert len(body) <= 20_000, name
    assert "profile/cards/" + name in readme and "cards/" + name in preview, name

for project in config["projects"]:
    if "url" in project:
        assert f'href="{project["url"]}"' in readme and f'href="{project["url"]}"' in preview

print(f"Verified {len(expected)} SVG cards ({size:,} bytes), both themes, and live data.")