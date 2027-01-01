"""Offline, standard-library validation of the Star Guard speech assets."""
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = 'shared/audio/tts'
EN, ZH = 'en-US', 'zh-CN'
VOICES = {EN:'en-US-AriaNeural', ZH:'zh-CN-XiaoxiaoNeural'}
REQUIRED = {'en-US:' + w for w in ('bow','wind','read','row','dove')}
WORK = Path.home() / 'Desktop/双语词库语音批量生成/EnzoStudy-build'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    def unique(pairs):
        obj = dict(pairs)
        require(len(pairs) == len(obj), f'重复键 {path}')
        return obj
    return json.loads(path.read_text(encoding='utf8'), object_pairs_hook=unique)


def voice_path(lang, text):
    if lang == EN and re.fullmatch('[a-z]+', text):
        name = text
    elif lang == ZH and re.fullmatch('[一-龥]{1,2}', text):
        name = '-'.join(format(ord(c), 'x') for c in text)
    else:
        raise ValueError(f'未知词面 {lang}:{text}')
    return f'{BASE}/{lang}/{name}.mp3'


def literacy_data(root):
    raw = (root/'shared/generated/zh-bank.js').read_text(encoding='utf8').strip()
    require(raw.startswith('const GuardZhData = ') and raw.endswith(';'), '题库脚本不完整')
    return json.loads(raw.split(' = ',1)[1][:-1])


def english_data(root):
    raw = (root/'shared/generated/en-words.js').read_text(encoding='utf8').strip()
    require(raw.startswith('const GuardEnglishWords = ') and raw.endswith(';'), '英文词库脚本不完整')
    return json.loads(raw.split(' = ',1)[1][:-1])


def english_rows(words):
    for row in words:
        word, meaning = row['word'], row['meaning']
        kind = '单词含义、拼写' if 'spelling' in row['availableTypes'] else '单词含义'
        yield [EN, word, meaning, kind, VOICES[EN], voice_path(EN, word)]


def catalog(root=ROOT):
    zh = literacy_data(root)
    items = {}
    def add(row):
        key = row[0] + ':' + row[1]
        require(key not in items, '重复词条 ' + key)
        items[key] = row
    for row in english_rows(english_data(root)['items']):
        add(row)
    names = {t['id']:t['name'] for t in zh['topics']}
    for row in zh['items']:
        add([ZH, row['text'], names[row['topicId']], f"看图识字词・组{row['difficulty']+1}",
             VOICES[ZH], voice_path(ZH, row['text'])])
    with (root/'scripts/expected-speech.csv').open(encoding='utf-8-sig') as f:
        rows = list(csv.reader(f))[1:]
    require(sorted(rows) == sorted(items.values()), '词库与 expected-speech.csv 不一致')
    return items


def inputs(root, pilot):
    items = catalog(root)
    readings = load(root/'scripts/readings.json')
    rules = readings['entries']
    require(set(readings.get('tailMs',{})) <= items.keys(), '未知裁剪词条')
    require(REQUIRED <= rules.keys(), '读音例外缺失 ' + str(REQUIRED - rules.keys()))
    require(rules.keys() <= items.keys(), '孤立读音例外 ' + str(rules.keys() - items.keys()))
    for key, rule in rules.items():
        require(rule['reason'].strip() and rule['spoken'].strip(), key)
    if pilot:
        selection = load(root/'tests/pilot-speech.json')
        keys = [lang + ':' + w for lang, words in selection.items() for w in words]
        require(set(selection)=={EN,ZH} and all(len(a)==10 for a in selection.values())
                and len(set(keys))==20 and REQUIRED <= set(keys) <= items.keys(), '试点名单错误')
        items = {k:items[k] for k in keys}
    return items, readings


def signature(root, *, pilot=False):
    files = ['shared/generated/en-words.js', 'shared/generated/zh-bank.js']
    files.append('scripts/expected-speech.csv')
    sources = {n:digest((root/n).read_bytes()) for n in files}
    # Feedback and duplicate-file policy are not synthesis inputs.
    rules = load(root/'scripts/readings.json')
    rules.pop('reviews', None)
    rules.pop('homophones', None)
    if pilot:
        selected, _ = inputs(root, True)
        for field in ('entries','tailMs'):
            subset = {k:v for k,v in rules.pop(field,{}).items() if k in selected}
            if subset:
                rules[field] = subset
    sources['readingRules'] = digest(json.dumps(rules, sort_keys=True).encode())
    return sources


def check_frames(data, path):
    # MPEG-2 Layer III, 48 kbps / 24 kHz, mono. 576 samples, 144 bytes per frame.
    require(data and len(data)%144 == 0 and all(
        data[i:i+3] == b'\xff\xf3\x64' and data[i+3] & 192 == 192
        for i in range(0,len(data),144)), f'需要无标签的原生 48 kbps 单声道 MP3: {path}')


def check_tree(folder):
    require(not folder.is_symlink(), str(folder))
    for path in folder.rglob('*'):
        require(not path.is_symlink(), f'不允许符号链接 {path}')


def validate_speech(site, root=ROOT, *, manifest_path=None, pilot=False):
    items, readings = inputs(root, pilot)
    manifest_path = manifest_path or root/'scripts/speech-build.json'
    require(manifest_path.is_file(), f'缺少语音清单 {manifest_path}。试点请运行 python3 tests/test_pages.py --pilot')
    manifest = load(manifest_path)
    require(manifest['scope'] == ('pilot' if pilot else 'full'), '错误的语音构建范围')
    require(manifest['sources'] == signature(root,pilot=pilot), '语音来源已变化，请重新核对')
    entries = manifest['entries']
    require(entries.keys() == items.keys(), '语音清单与来源词库不一致')
    folder = site/BASE
    check_tree(folder)
    paths = {r[-1] for r in items.values()}
    actual = {p.relative_to(site).as_posix() for p in folder.rglob('*') if p.is_file()}
    require(paths == actual, f'缺失 {sorted(paths-actual)[:5]} 多余 {sorted(actual-paths)[:5]}')
    seen = {}
    for key, (lang,word,meaning,_,voice,path) in items.items():
        rec = entries[key]
        spoken = readings['entries'].get(key,{}).get('spoken',word)
        require((rec['path'],rec['owners'],rec['text'],rec['spoken'],rec['voice']) ==
                (path,['starGuard'],word,spoken,voice), key)
        data = (site/path).read_bytes()
        check_frames(data,path)
        require(digest(data)==rec['sha256'] and len(data)==rec['bytes'], '摘要错误 '+path)
        ms = len(data)//144*24
        rate = .86 if lang == EN else .9
        require((rec['ms'],rec['rate'],rec['meaning']) == (ms,rate,meaning), '时长、倍率或释义错误 '+key)
        if lang == ZH:
            require(ms <= 1100*rate, '中文预计播放超过 1100 ms '+key)
        seen.setdefault(rec['sha256'],set()).add(key)

    # Compare exact groups, including the digest. A third file cannot inherit an exception.
    registered = readings.get('homophones',{})
    require(isinstance(registered,dict), '同音登记应按摘要分组')
    for sha,keys in registered.items():
        require(re.fullmatch('[0-9a-f]{64}',sha) and isinstance(keys,list)
                and all(isinstance(k,str) for k in keys) and len(keys)==len(set(keys))>=2,
                f'同音登记格式错误 {sha}')
        if not pilot:
            require(seen.get(sha)==set(keys), f'同音登记与成品不符 {keys}')
    for sha,group in seen.items():
        if len(group)>1:
            require(group == set(registered.get(sha,[])).intersection(items),
                    f'未登记的重复录音 {sorted(group)}')
