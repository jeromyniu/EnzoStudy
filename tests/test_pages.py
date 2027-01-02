"""Run with python3 tests/test_pages.py. Uses a temporary site and browser profile."""

import os
import json
import argparse
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


sys.path.insert(0, str(ROOT/'scripts'))
from build_literacy import policy_script
from build_release import SITE_ENTRIES, validate_site, stage_site, read_config
from speech_assets import BASE, WORK, validate_speech

PREVIEW = None


def prepare_pilot(site):
    prepare_preview(site, 'pilot')


def prepare_preview(site, scope):
    if scope not in ('pilot', 'full'):
        raise ValueError(scope)
    source = WORK / scope
    manifest = source / 'speech-build.json'
    # This is a disposable test site. The production build still requires reviews.
    options = dict(pilot=scope=='pilot', manifest_path=manifest)
    validate_speech(source, **options)
    site.mkdir()
    for name in SITE_ENTRIES:
        src = ROOT / name
        if src.is_dir():
            def ignore(folder, names):
                return [n for n in names if n == '.DS_Store' or Path(folder)/n == ROOT/BASE]
            shutil.copytree(src, site/name, ignore=ignore)
        else:
            shutil.copy2(src,site/name)
    shutil.copytree(source/BASE,site/BASE)
    validate_site(site)
    validate_speech(site, **options)


class SpeechPolicyTests(unittest.TestCase):
    def test_shared_voice_sources(self):
        """检查常见绕过路径。音乐和音效仍可使用自己的媒体通道。"""
        cells = read_config(ROOT, "cells.js", "CELL_CONFIG")
        for cell_id, config in cells.items():
            scripts = list((ROOT / 'cells' / cell_id).rglob('*.js'))
            if config.get('page'):
                scripts.append(ROOT / 'shared/pages' / (config['page'] + '.js'))
            deps = [file.removeprefix('shared/') for file in config.get('sharedDependencies', [])]
            for script in scripts:
                source = script.read_text(encoding='utf-8')
                with self.subTest(cell=cell_id, file=script.name):
                    self.assertNotRegex(source, r'\b(?:speechSynthesis|SpeechSynthesisUtterance|createBrowserSpeechEngine)\b',
                                        '朗读先查 VoiceAssets，不在页卡直接调用系统语音')
                    self.assertNotIn('shared/audio/tts/', source, '用 VoiceAssets.path 统一查找录音')
                    if re.search(r'\b(?:createSpeechPlayer\s*\(|VoiceAssets\s*\.)', source):
                        self.assertIn('voice-assets.js', deps, '请声明共享音频库依赖')
                    if 'VoiceAssets.decodeDigit' in source:
                        self.assertIn('audio/digits/zh-CN.js', deps, '数字录音应按需从共享库加载')
                    if script != ROOT / 'cells/starGuard/voice.js':
                        self.assertNotIn('createSpeechFallbackEngine(', source,
                                         '新系统朗读兜底请注明适用条件并补测试')


class PageRegressionTests(unittest.TestCase):
    def test_literacy_contract(self):
        subprocess.run([sys.executable, '-B', str(ROOT / 'tests/test_literacy.py')], check=True)

    def test_guard_rotation(self):
        subprocess.run(['node', str(ROOT / 'tests/guard_rotation.js')], check=True)

    def test_pages(self):
        with tempfile.TemporaryDirectory() as folder:
            if PREVIEW == 'installed':
                site = Path(folder)/'installed'
                stage_site(site)
                validate_speech(site)
            elif PREVIEW:
                site = Path(folder)/PREVIEW
                prepare_preview(site, PREVIEW)
            else:
                index = subprocess.check_output(
                    [sys.executable, str(ROOT / "scripts/build_release.py"), "--output", folder],
                    text=True,
                )
                site = Path(index.strip()).parent
            self.run_browser_checks(site, folder)
            self.run_browser_checks(site, folder, 'literacy_upgrade')
            self.run_browser_checks(site, folder, 'literacy_deadlines')
            self.run_browser_checks(site, folder, 'literacy_pilot')
            config=json.loads((ROOT/'data/literacy/policy-config.json').read_text())
            config['subjects']['zh']['scenarios'].update(topic='reviewFocus',mixed='default')
            config['subjects']['en']['scenarios'].update(meaning='reviewFocus',english='default',mixed='default')
            script=site/'shared/generated/policy-config.js'
            script.write_bytes(policy_script(json.dumps(config)))
            self.run_browser_checks(site, folder, 'meaning_scenarios')
            self.run_browser_checks(site, folder, 'meaning_recovery')
            self.run_browser_checks(site, folder, 'literacy_scenarios')
            self.run_browser_checks(site, folder, 'literacy_upgrade', '-focus')
            script.write_text('const GuardPolicyConfig = {configVersion:999};')
            self.run_browser_checks(site, folder, 'literacy_scenarios', '-invalid')
            self.run_browser_checks(site, folder, 'literacy_upgrade', '-invalid')

    def run_browser_checks(self, site, folder, script='pages', suffix=''):
        chrome = (os.environ.get("CHROME_BIN") or shutil.which("chromium")
                  or shutil.which("google-chrome") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        main = (site / "main.html").read_text(encoding="utf-8")
        shutil.copyfile(Path(__file__).with_name(script+".js"), site / "pages.js")
        runner = site / "test.html"
        runner.write_text(main.replace("</body>", '<script src="pages.js"></script></body>'), encoding="utf-8")
        page = subprocess.run([
            chrome, "--headless", "--no-first-run", "--disable-background-networking",
            f"--user-data-dir={folder}/{script}{suffix}-profile", "--virtual-time-budget=220000",
            "--dump-dom", runner.as_uri(),
        ], check=True, timeout=60, capture_output=True, text=True)
        self.assertIn('data-tests="passed"', page.stdout, page.stdout[-800:])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    preview = parser.add_mutually_exclusive_group()
    preview.add_argument('--pilot', action='store_true')
    preview.add_argument('--full-preview', action='store_true')
    preview.add_argument('--installed', action='store_true')
    args, rest = parser.parse_known_args()
    PREVIEW = 'pilot' if args.pilot else 'full' if args.full_preview else None
    if args.installed:
        PREVIEW = 'installed'
    print('scope:', PREVIEW + ' preview' if PREVIEW else 'release')
    unittest.main(argv=[sys.argv[0],*rest])
