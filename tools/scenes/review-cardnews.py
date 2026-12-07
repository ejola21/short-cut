"""Create review sheets from Electron output and compare against ReelyCut's local PIL renderer."""
import json
import shutil
import sys
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

manifest, reelycut, output = map(Path, sys.argv[1:4])
sys.dont_write_bytecode = True
sys.path.insert(0, str(reelycut / "scripts"))
from cn_draw import render_slide

font_path = Path(__file__).resolve().parents[2] / "packages/scenes/_fonts/pretendard/Pretendard-SemiBold.otf"
family = ImageFont.truetype(str(font_path), 17)
entries = json.loads(manifest.read_text(encoding="utf-8"))
output.mkdir(exist_ok=True, parents=True)
comparisons = output / "원본 비교"
comparisons.mkdir(exist_ok=True)
deck_output = output / "전체 카드뉴스"
deck_output.mkdir(exist_ok=True)


def sheet(tiles, path, columns=5, tile_width=200):
    tile_height = round(tile_width * 1.25)
    cell = (tile_width + 16, tile_height + 38)
    rows = (len(tiles) + columns - 1) // columns
    image = Image.new("RGB", (columns * cell[0], rows * cell[1]), "#ECEEF2")
    draw = ImageDraw.Draw(image)
    for index, (source, label) in enumerate(tiles):
        x, y = index % columns * cell[0] + 8, index // columns * cell[1] + 8
        image.paste(source.resize((tile_width, tile_height), Image.Resampling.LANCZOS), (x, y))
        while draw.textlength(label, font=family) > tile_width:
            label = label[:-2].rstrip("…") + "…"
        draw.text((x, y + tile_height + 3), label, font=family, fill="#152033")
    image.save(path)


groups = defaultdict(list)
rows = []
for entry in entries["templates"]:
    number = entry["legacyId"]
    files = [Path(file) for file in entry["files"]]
    group = entry["group"]
    cover = Image.open(files[0]).convert("RGB").resize((200, 250), Image.Resampling.LANCZOS)
    groups[group].append((cover, f"{number} {entry['name']}"))
    if number in entries["full"]:
        folder = deck_output / number
        folder.mkdir(exist_ok=True)
        for file in [*files, files[0].with_name("캡션.txt")]:
            shutil.copyfile(file, folder / file.name)
        sheet([(Image.open(file).convert("RGB"), f"{i:02}장") for i, file in enumerate(files, 1)],
              folder / "한눈에보기.png")
    if number in entries["review"]:
        original = json.loads((reelycut / "templates/gallery" / (number[1:] + ".json")).read_text(encoding="utf-8"))
        assert len(files) == len(original["slides"]), number
        tiles = []
        differences = []
        for index, (slide, file) in enumerate(zip(original["slides"], files), 1):
            source = render_slide(original, slide, index - 1, len(files))
            updated = Image.open(file).convert("RGB")
            differences.append(sum(ImageStat.Stat(ImageChops.difference(source, updated)).mean) / 3 / 255 * 100)
            tiles.extend([(source, f"{index:02}장 릴리컷"), (updated, f"{index:02}장 쇼트컷")])
        sheet(tiles, comparisons / (number + ".png"), columns=2, tile_width=320)
        rows.append((number, original["layout"], len(files), sum(differences) / len(differences), differences[0]))

for index, (group, tiles) in enumerate(groups.items(), 1):
    sheet(tiles, output / f"{index:02d} {group}.png")

print("| 번호 | 원본 틀 | 장수 | 전체 장 평균 차이 | 표지 차이 |")
print("|---|---|---:|---:|---:|")
for number, layout, size, mean, cover in rows:
    print(f"| {number} | {layout} | {size} | {mean:.2f}% | {cover:.2f}% |")
pages = sum(row[2] for row in rows)
print(f"전체 {pages}장 평균 {sum(row[2] * row[3] for row in rows) / pages:.2f}%")
print(f"표지 {len(rows)}장 평균 {sum(row[4] for row in rows) / len(rows):.2f}%")
