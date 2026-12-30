"""Produce a standalone, offline listening sheet. No production assets changed."""
import argparse
import base64
import json
from pathlib import Path
from test_pages import WORK, prepare_preview
from speech_assets import load, validate_speech

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--full',action='store_true',help='生成全量核听页，不能用于发布')
parser.add_argument('--site',type=Path,help='另建本地预览站点，目标目录必须不存在')
args = parser.parse_args()
folder = WORK/('full' if args.full else 'pilot')
manifest = folder/'speech-build.json'
validate_speech(folder,pilot=not args.full,manifest_path=manifest)
rows = []
for key, entry in load(manifest)['entries'].items():
    data = (folder/entry['path']).read_bytes()
    rows.append(dict(key=key, **entry, audio=base64.b64encode(data).decode()))
template = Path(__file__).with_name('preview_speech.html').read_text(encoding='utf8')
target = WORK/f'EnzoStudy-{len(rows)}词试听.html'
target.write_text(template.replace('20 词试听',f'{len(rows)} 词试听').replace('/*DATA*/[]',json.dumps(rows).replace('<','\\u003c')),encoding='utf8')
print(target)
if args.site:
    prepare_preview(args.site, 'full' if args.full else 'pilot')
    print(args.site/'main.html')
