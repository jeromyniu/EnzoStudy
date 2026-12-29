"""Run with python3 tests/test_pages.py. Uses a temporary site and browser profile."""

import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PageRegressionTests(unittest.TestCase):
    def test_pages(self):
        chrome = (os.environ.get("CHROME_BIN") or shutil.which("chromium")
                  or shutil.which("google-chrome") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        with tempfile.TemporaryDirectory() as folder:
            index = subprocess.check_output(
                [sys.executable, str(ROOT / "scripts/build_release.py"), "--output", folder],
                text=True,
            )
            site = Path(index.strip()).parent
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
    unittest.main()
