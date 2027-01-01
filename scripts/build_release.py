#!/usr/bin/env python3
"""Validate the site or write a versioned copy with --output."""

import argparse
import errno
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

if __package__:
    from .build_literacy import generate
    from .speech_assets import literacy_data, english_data, BASE, check_tree, check_frames, validate_speech
else:
    from build_literacy import generate
    from speech_assets import literacy_data, english_data, BASE, check_tree, check_frames, validate_speech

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
        if config.get("idleEntry"):
            assets.append(f"cells/{cell_id}/{config['idleEntry']}")
        for files in config.get("preload", {}).values():
            for asset in files:
                assets.append(asset if asset.startswith("shared/") else f"cells/{cell_id}/{asset}")
        for dependency in config.get("dependencies", []):
            assets.append(f"cells/{cell_id}/{dependency}")
        for shared in config.get("sharedDependencies", []):
            path = shared if shared.startswith("shared/") else f"shared/{shared}"
            if not re.fullmatch(r"shared/[A-Za-z0-9][A-Za-z0-9._/-]*\.js", path) or ".." in path:
                raise ValueError(f"无效共享依赖 {shared}")
            assets.append(path)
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


def validate_guard_audio(site):
    base = site / "cells/starGuard"
    folder = base / "audio/qa"
    check_tree(base / "audio")
    def table(path, name):
        code = path.read_text(encoding="utf-8")
        data = code.split("const " + name + " = ", 1)[1]
        return json.JSONDecoder(object_pairs_hook=unique_keys).raw_decode(data)[0]
    bank = literacy_data(site)
    examples = bank['examples']
    characters = {row['text'] for row in bank['items'] if row['kind']=='character'}
    if not characters or set(examples) != characters:
        raise ValueError("组词录音与单字不一致")
    directory = base / "audio/examples"
    if set(directory.iterdir()) != {directory / f"{ord(c):x}.mp3" for c in characters}:
        raise ValueError("组词录音文件集合不一致")
    for c, clip in examples.items():
        if not re.fullmatch("[一-龥]{2}", clip["word"]) or c not in clip["word"]:
            raise ValueError(f"组词与单字不符 {c}")
        path = directory / f"{ord(c):x}.mp3"
        data = path.read_bytes()
        check_frames(data, path)
        if len(data)//6 != clip["ms"] or hashlib.sha256(data).hexdigest() != clip["sha256"]:
            raise ValueError(f"组词录音时长或摘要不符 {c}")
    rows = table(site / "shared/generated/en-qa.js", "GuardEnglishQa")
    words = {w['word'] for w in english_data(site)['items'] if w['icon']}
    for uid, picture, *_ in rows:
        if picture.startswith('@') or uid.startswith('prep') or picture in ('inside','on','under'):
            continue
        if not set(picture.split()) <= words:
            raise ValueError(f'问答缺词图 {uid} {picture}')
    clips = table(base / "qaAudio.js", "guardQaAudio")
    expected = {text for row in rows for text in (row[3], row[6])}
    if len(expected) != len(clips) or expected != {c["text"] for c in clips}:
        raise ValueError("听问答音频与题库不一致")
    paths = set()
    for clip in clips:
        key = clip["id"]
        if not re.fullmatch(r"qa[0-9]+", key) or clip["voice"] != "en-US-AriaNeural" or clip["rate"] != "-12%":
            raise ValueError(f"听问答音频配置异常 {key}")
        path = folder / (key + ".mp3")
        paths.add(path)
        data = path.read_bytes()
        check_frames(data, path)
        if len(data)//144*24 != clip["ms"] or hashlib.sha256(data).hexdigest() != clip["sha256"]:
            raise ValueError(f"听问答音频时长或摘要不符 {key}")
    if len(paths) != len(clips) or paths != set(folder.iterdir()):
        raise ValueError("听问答音频编号重复或文件集合不一致")


def stage_site(staged):
    """Copy the website for local regression or release, without publishing it."""
    staged.mkdir()
    check_tree(ROOT / BASE)
    generate(ROOT,check=True)
    validate_guard_audio(ROOT)
    for name in SITE_ENTRIES:
        source = ROOT / name
        if source.is_dir():
            shutil.copytree(source, staged / name,
                            ignore=shutil.ignore_patterns(".DS_Store", "._*"))
        else:
            shutil.copy2(source, staged / name)
    validate_site(staged)
    validate_guard_audio(staged)


def check_site():
    """Check source files in place without staging or writing a snapshot."""
    for name in ("index.html", "main.html"):
        if not (ROOT / name).is_file():
            raise ValueError(f"缺少入口 {name}")
    validate_site(ROOT)
    generate(ROOT,check=True)
    validate_guard_audio(ROOT)
    validate_speech(ROOT, ROOT)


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
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true",
                      help="validate source files without creating a snapshot (default)")
    mode.add_argument("--output", type=Path,
                      help="build a versioned snapshot in this directory")
    args = parser.parse_args()
    if args.output is None:
        check_site()
        print("体检通过")
    else:
        print(build_release(args.output.resolve()))
