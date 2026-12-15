"""Contact sheets retain the complete real browser captures for visual review."""

import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

directory = Path("docs/design/audit") / (sys.argv[1] if len(sys.argv) > 1 else "after")
manifest = json.loads((directory / "manifest.json").read_text())
routes = list(dict.fromkeys(row["route"] for row in manifest))
for offset in range(0, len(routes), 2):
    sheet = Image.new("RGB", (1800, 2200), "#dce2ef")
    draw = ImageDraw.Draw(sheet)
    for row, route in enumerate(routes[offset : offset + 2]):
        for column, width in enumerate([1440, 768, 390]):
            capture = next(
                item
                for item in manifest
                if item["route"] == route and item["width"] == width
            )
            image = Image.open(directory / capture["file"]).convert("RGB")
            image.thumbnail((590, 1040))
            x, y = column * 600 + (600 - image.width) // 2, row * 1100 + 40
            sheet.paste(image, (x, y))
            draw.text(
                (column * 600 + 12, row * 1100 + 12),
                f"{route} | {width}px",
                fill="#20243b",
            )
    sheet.save(directory / f"review-{offset // 2 + 1:02}.png")
