#!/usr/bin/env python3
"""Package a static site under a URL that changes with its contents."""

import argparse
import errno
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

if __package__:
    from .speech_assets import BASE, check_tree, validate_speech
else:
    from speech_assets import BASE, check_tree, validate_speech

ROOT = Path(__file__).resolve().parents[1]
SITE_ENTRIES = ("index.html", "main.html", "config", "cells", "shared")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"重复的配置键 {key}")
        result[key] = value
    return result


def read_config(site, name, variable):
    source = (site / "config" / name).read_text(encoding="utf-8")
    match = re.search(rf"^const\s+{variable}\s*=\s*(.*?);?\s*\Z", source, re.M | re.S)
    if not match:
        raise ValueError(f"{name} 缺少 {variable}")
    return json.loads(match[1], object_pairs_hook=unique_keys)


def validate_content(folder, cell_id, config, entry):
    if not re.search(rf"\bcellContent\.{re.escape(cell_id)}\s*=", entry):
        raise ValueError(f"业务注册键不匹配 {cell_id}")
    if (folder / "template.js").exists() or any(folder.glob("*.css")):
        raise ValueError(f"标准页 {cell_id} 的模板和样式应放入 shared/pages")
    # 只检查明确的界面依赖，允许题目内容和纯规则函数。
    ui_code = re.compile(
        r"\b(?:document|window|shadowRoot|cellTemplates|pageTypes|mountExercise\w*|mountDragMove)\b"
        r"|\.(?:querySelector(?:All)?|getElementById|addEventListener|innerHTML|classList)\b"
        r"|<\s*(?:div|button|span|input|style|svg)\b|\.css\b"
    )
    for name in ["index.js", *config.get("dependencies", [])]:
        source = (folder / name).read_text(encoding="utf-8")
        if ui_code.search(source):
            raise ValueError(f"标准页 {cell_id}/{name} 包含界面代码，请移到 shared/pages")


def validate_site(site):
    cells = read_config(site, "cells.js", "CELL_CONFIG")
    sections = read_config(site, "sections.js", "SECTIONS")
    section_ids = set()
    listed = set()
    for section in sections:
        if section["id"] in section_ids:
            raise ValueError(f"重复栏目 {section['id']}")
        section_ids.add(section["id"])
        for cell_id in section["cellIds"]:
            if cell_id not in cells or cell_id in listed:
                raise ValueError(f"目录中未知或重复的页卡 {cell_id}")
            listed.add(cell_id)
    if listed != cells.keys():
        raise ValueError(f"未归入栏目的页卡 {sorted(cells.keys() - listed)}")

    main = (site / "main.html").read_text(encoding="utf-8")
    assets = re.findall(r'(?:src|href)="([^"]+\.(?:js|css))"', main)
    for cell_id, config in cells.items():
        folder = site / "cells" / cell_id
        entry = (folder / "index.js").read_text(encoding="utf-8")
        key = re.escape(cell_id)
        page = config.get("page")
        if page:
            if not re.fullmatch(r"[a-z][a-z0-9-]*", page):
                raise ValueError(f"无效页面类型 {page}")
            validate_content(folder, cell_id, config, entry)
            renderer = site / "shared" / "pages" / f"{page}.js"
            source = renderer.read_text(encoding="utf-8")
            assets.extend(re.findall(r"""['"]([^'"]+\.css)['"]""", source))
        else:
            if config.get("template") is not False:
                template = (folder / "template.js").read_text(encoding="utf-8")
                if not re.search(rf"\bcellTemplates\.{key}\s*=", template):
                    raise ValueError(f"模板注册键不匹配 {cell_id}")
            if not re.search(rf"""\bcells\.{key}\s*=|\bregisterSlides\(\s*['"]{key}['"]\s*,""", entry):
                raise ValueError(f"页卡注册键不匹配 {cell_id}")
        for dependency in config.get("dependencies", []):
            assets.append(f"cells/{cell_id}/{dependency}")
        assets.extend(re.findall(r"""['"]([^'"]+\.css)['"]""", entry))
    for asset in assets:
        if not (site / asset).is_file():
            raise ValueError(f"缺少资源 {asset}")


def site_digest(directory):
    digest = hashlib.sha256()
    for path in sorted(directory.rglob("*")):
        if path.is_file():
            name = path.relative_to(directory).as_posix().encode()
            digest.update(name + b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()[:20]


def stage_site(staged):
    """Copy the website for local regression or release, without publishing it."""
    staged.mkdir()
    check_tree(ROOT / BASE)
    for name in SITE_ENTRIES:
        source = ROOT / name
        if source.is_dir():
            shutil.copytree(source, staged / name,
                            ignore=shutil.ignore_patterns(".DS_Store", "._*"))
        else:
            shutil.copy2(source, staged / name)
    validate_site(staged)


def build_release(output):
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".enzostudy-", dir=output) as temp:
        staged = Path(temp) / "site"
        stage_site(staged)
        validate_speech(staged, ROOT)
        version = site_digest(staged)
        release = output / ("enzostudy-" + version)
        try:
            staged.rename(release)
        except OSError as error:
            if error.errno not in (errno.EEXIST, errno.ENOTEMPTY):
                raise
            if not release.is_dir() or site_digest(release) != version:
                raise
        return release / "index.html"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist",
                        help="directory in which to create the release folder")
    args = parser.parse_args()
    print(build_release(args.output.resolve()))
