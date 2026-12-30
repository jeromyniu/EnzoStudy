"""Run with python3 tests/test_pages.py. Uses a temporary site and browser profile."""

import os
import argparse
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


sys.path.insert(0, str(ROOT/'scripts'))
from build_release import SITE_ENTRIES, validate_site, stage_site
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


class PageRegressionTests(unittest.TestCase):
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

    def run_browser_checks(self, site, folder):
        chrome = (os.environ.get("CHROME_BIN") or shutil.which("chromium")
                  or shutil.which("google-chrome") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        main = (site / "main.html").read_text(encoding="utf-8")
        shutil.copyfile(Path(__file__).with_name("pages.js"), site / "pages.js")
        runner = site / "test.html"
        runner.write_text(main.replace("</body>", '<script src="pages.js"></script></body>'), encoding="utf-8")
        page = subprocess.run([
            chrome, "--headless", "--no-first-run", "--disable-background-networking",
            f"--user-data-dir={folder}/profile", "--virtual-time-budget=160000",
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
