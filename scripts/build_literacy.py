"""Compile offline English words, Chinese questions and the speech catalog. No network or third-party packages."""
import argparse
import csv
import io
import json
import re
import subprocess
from pathlib import Path

if __package__:
    from .speech_assets import ROOT, ZH, VOICES, load, require, voice_path, digest, check_frames, english_rows
else:
    from speech_assets import ROOT, ZH, VOICES, load, require, voice_path, digest, check_frames, english_rows


def compile_bank(db, legacy, audio, root=ROOT, verify_audio=True, prepare=False):
    require(db['schemaVersion'] == 1 and db['subject'] == 'zh' and
            type(db['revision']) is int and db['revision'] > 0, '题库版本无效')
    topics, names, texts, items, examples = {}, set(), set(), {}, {}
    for topic in db['topics']:
        tid, name = topic['id'], topic['name']
        require(re.fullmatch('t[0-9]+', tid) and tid not in topics and name not in names and
                re.fullmatch('[一-龥]+', name), f'主题重复或无效 {topic}')
        topics[tid] = name
        names.add(name)
    svg = (root/'shared/guard-illustrations.js').read_text(encoding='utf8')
    for row in db['items']:
        uid, text, kind, d, pics = (row[k] for k in ('id','text','kind','difficulty','pictures'))
        require(re.fullmatch('zh[0-9]{6}',uid) and uid not in items, f'题目 ID 重复或无效 {uid}')
        require(text not in texts and re.fullmatch('[一-龥]{1,2}',text), f'字词重复或无效 {text}')
        require(row['topicId'] in topics, f'未知主题 {uid}')
        single = len(text) == 1
        require(kind == ('character' if single else 'word') and type(d) is int and
                d in ((0,1) if single else (2,3)), f'题型或评级无效 {uid}')
        require(type(row.get('starter',False)) is bool and (not row.get('starter') or d == 0), f'起步标记无效 {uid}')
        require(isinstance(pics,list) and pics and
                len(set(pics)) == len(pics), f'缺少题图或重复 {uid}')
        for pic in pics:
            require(re.fullmatch(r'emoji:[^\s<>]+',pic) or
                    (pic == 'svg:'+text and f"case '{text}':" in svg), f'图片无效 {uid} {pic}')
        if single:
            example = row.get('example','')
            require(re.fullmatch('[一-龥]{2}',example) and text in example, f'例词无效 {uid}')
            if verify_audio:
                info = audio.get(uid, {})
                require(info.get('spoken') == text+'，'+example+'。', f'缺组词录音登记 {uid} {text}')
                path = root/'cells/starGuard/audio/examples'/f'{ord(text):x}.mp3'
                require(path.is_file(), f'组词录音文件集合不一致 {uid} {text}')
                data = path.read_bytes()
                check_frames(data,path)
                require(info['sha256']==digest(data) and info['ms']==len(data)//6, f'组词录音时长或摘要不符 {uid}')
                examples[text] = dict(word=example,ms=info['ms'],sha256=info['sha256'])
        else:
            require('example' not in row, f'词条不得填写例词 {uid}')
        if verify_audio and not prepare:
            require((root/voice_path(ZH,text)).is_file(), f'录音清单缺字词录音 {uid} {text}')
        texts.add(text)
        items[uid] = row
    require(sum(bool(r.get('starter')) for r in items.values()) >= 2, '起步池至少两个字')
    conflicts = set()
    for a,b in db['conflicts']:
        require(a in items and b in items and a != b, f'冲突引用错误 {a} {b}')
        conflicts.add(tuple(sorted((a,b))))
    for a,x in items.items():
        for b,y in items.items():
            if a < b and set(x['pictures']).intersection(y['pictures']):
                conflicts.add((a,b))
    for a,x in items.items():
        if 'choiceGroup' in x:
            group = x['choiceGroup']
            require(isinstance(group,str) and group.strip() and 'contrastId' not in x,
                    f'同类选项组无效 {a}')
        if 'contrastId' in x:
            b = x['contrastId']
            y = items.get(b) if isinstance(b, str) else None
            require(y and a != b and y.get('contrastId') == a and
                    x['kind'] == y['kind'] == 'character' and x['topicId'] == y['topicId'] and
                    tuple(sorted((a,b))) not in conflicts, f'对比字配对无效 {a} {b}')
            continue
        require(any('contrastId' not in y and y.get('choiceGroup') == x.get('choiceGroup') and
                    y['topicId']==x['topicId'] and y['kind']==x['kind'] and a!=b and
                    tuple(sorted((a,b))) not in conflicts for b,y in items.items()),
                f'不足两个无歧义选项 {a} {x["text"]}')
    counts = {tid:sum(r['topicId']==tid for r in items.values()) for tid in topics}
    require(counts and min(counts.values()) >= 2, '主题题量不足')
    stats = dict(items=len(items),characters=len(set(''.join(texts))),topics=counts,
                 starters=sum(bool(r.get('starter')) for r in items.values()))
    return {**db,'conflicts':sorted(conflicts),'stats':stats,'legacy':legacy,'examples':examples}


def policy_script(source, root=ROOT):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            require(key not in result, f'重复场景配置键 {key}')
            result[key] = value
        return result

    config = json.loads(source, object_pairs_hook=unique)
    payload = json.dumps(config, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    # 构建与浏览器共用校验器。只执行仓库脚本，配置作为纯 JSON 从标准输入传入。
    validator = (root/'shared/literacy-policy.js').read_text(encoding='utf8')
    validator += """
try { GuardScenario.validate(JSON.parse(require('node:fs').readFileSync(0,'utf8'))); }
catch (error) { console.error(error.message); process.exitCode=1; }
"""
    try:
        result = subprocess.run(['node', '-e', validator], input=payload, text=True, capture_output=True)
    except FileNotFoundError as exc:
        raise ValueError('构建时需要 Node.js 来校验场景策略') from exc
    require(result.returncode == 0, '场景配置验证失败 '+result.stderr.strip())
    return ('const GuardPolicyConfig = '+payload+';\n').encode()


def compile_english(db):
    items = db.get('items') if isinstance(db, dict) else None
    require(isinstance(items, list) and items, '英文词库为空')
    names, prompts, conflicts = {}, set(), set()
    for index, row in enumerate(items, 1):
        require(isinstance(row, dict) and all(isinstance(row.get(k), str) and
                row[k].strip() == row[k] and row[k] for k in ('word','icon','meaning','category')),
                f'英文词条格式错误，第 {index} 条')
        word = row['word']
        require(re.fullmatch('[a-z]+', word) and word not in names, f'英文词键无效或重复 {word}')
        require(re.fullmatch('[a-z]+', row['category']) and type(row.get('difficulty')) is int
                and row['difficulty'] in (0,1), f'词类或评级无效 {word}')
        kinds = row.get('availableTypes')
        require(kinds in (['meaning'], ['meaning','spelling']), f'英文题型无效 {word}')
        if 'spelling' in kinds:
            prompt = row['icon'], row['meaning']
            require(3 <= len(word) <= 5 and prompt not in prompts, f'拼写题面冲突或长度无效 {word}')
            prompts.add(prompt)
        names[word] = row
    require(isinstance(db.get('ambiguous'), list), '缺易混词组')
    for group in db['ambiguous']:
        require(isinstance(group,list) and len(group)>=2 and all(isinstance(w,str) and w in names for w in group)
                and len(group)==len(set(group)), f'易混词引用错误 {group}')
        conflicts.update((a,b) for a in group for b in group if a<b)
    for a,x in names.items():
        for b,y in names.items():
            if a<b and (x['icon']==y['icon'] or x['meaning']==y['meaning']):
                conflicts.add((a,b))

    # 与游戏相同的约束。各档至少有一个可行组合，任何两项都不能冲突。
    def possible(chosen, level):
        if len(chosen)==4:
            return True
        same = level==1 and len(chosen)==1
        category = names[chosen[0]]['category']
        for word, row in names.items():
            if (row['category']==category)!=same or word in chosen:
                continue
            if all(tuple(sorted((word,w))) not in conflicts for w in chosen) and possible(chosen+[word],level):
                return True
        return False
    for word in names:
        for level in (0,1):
            require(possible([word],level), f'无法组成四选一 {word} 档位 {level}')
    payload = json.dumps(dict(items=items,conflicts=sorted(conflicts)),ensure_ascii=False,separators=(',', ':'))
    return ('const GuardEnglishWords = '+payload+';\n').encode()


def compile_qa(rows, groups):
    require(isinstance(rows, list) and rows, '问答题库不能为空')
    require(isinstance(groups, dict) and groups, '问答分组无效')
    advanced = {}
    for group, prefixes in groups.items():
        require(re.fullmatch('[a-z]+', group) and isinstance(prefixes, list) and
                all(isinstance(p, str) and re.fullmatch('adv[A-Za-z]+', p) for p in prefixes)
                and len(prefixes) == len(set(prefixes)), f'问答分组无效 {group}')
        for prefix in prefixes:
            require(advanced.setdefault(prefix, set(prefixes)) == set(prefixes),
                    f'问答进阶题池只允许完全共享 {group}')
    ids = set()
    for i, row in enumerate(rows, 1):
        require(isinstance(row, list) and len(row) == 7, f'问答第 {i} 行需要七列')
        uid, picture, count, question, answer, distractor, solution = row
        require(all(isinstance(x, str) and x.strip() for x in
                    (uid, picture, question, answer, distractor, solution)), f'问答第 {i} 行文本无效')
        require(re.fullmatch(r'[A-Za-z]+[0-9]+', uid) and uid not in ids, f'问答 ID 重复或无效 {uid}')
        ids.add(uid)
        require(type(count) is int and count > 0, f'问答图示数量无效 {uid}')
        require(answer.strip() != distractor.strip(), f'问答选项重复 {uid}')
    payload = json.dumps(rows, ensure_ascii=False, separators=(',', ':'))
    prefixes = {re.sub('[0-9]+$', '', uid) for uid in ids}
    basic = {'prep' if p.startswith('prep') else p for p in prefixes if not p.startswith('adv')}
    require(basic == set(groups) and set(advanced) == {p for p in prefixes if p.startswith('adv')},
            '问答能力组或进阶题未配对')
    return (f'const GuardEnglishQa = {payload};\nconst GuardQaGroups = {json.dumps(groups)};\n').encode()


def generate(root=ROOT, check=True, prepare=False):
    words = load(root/'data/english/words.json')
    english = compile_english(words)
    source = root/'data/literacy'
    db = load(source/'zh.json')
    legacy = load(source/'legacy-v1.json')
    bank = compile_bank(db,legacy,load(source/'example-audio.json'),root,prepare=prepare)
    manifest = {'revision':db['revision'], **bank['stats'],
                'starterIds':sorted(r['id'] for r in db['items'] if r.get('starter')),
                'ids':sorted(r['id'] for r in db['items'])}
    script = 'const GuardZhData = '+json.dumps(bank,ensure_ascii=False,separators=(',',':'))+';\n'
    target = root/'shared/generated/zh-bank.js'
    csv_path = root/'scripts/expected-speech.csv'
    buf = io.StringIO()
    writer = csv.writer(buf,quoting=csv.QUOTE_ALL)
    writer.writerow(['语言','朗读文本','英文释义或中文主题','题型或主题内分组','音色','预期相对路径'])
    writer.writerows(english_rows(words['items']))
    names = {t['id']:t['name'] for t in db['topics']}
    # 保持旧清单的基础词与增补字顺序，分组由评级字段给出。
    for item in sorted(db['items'], key=lambda r: legacy['items'].get(r['id'],{}).get('supplement',False)):
        text = item['text']
        writer.writerow([ZH,text,names[item['topicId']],f"看图识字词・组{item['difficulty']+1}",VOICES[ZH],voice_path(ZH,text)])
    policy = policy_script((source/"policy-config.json").read_text(encoding="utf8"), root)
    outputs = {root/'shared/generated/en-words.js':english,
               root/'shared/generated/en-qa.js':compile_qa(load(root/'data/english/qa.json'),
                                                          load(root/'data/english/qa-groups.json')),
               root/'shared/generated/policy-config.js':policy, target:script.encode(), csv_path:buf.getvalue().encode('utf-8-sig'),
               source/'manifest.json':(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n').encode()}
    for path,data in outputs.items():
        if check:
            require(path.is_file() and path.read_bytes()==data, f'请运行 python3 -B scripts/build_literacy.py 更新 {path.name}')
        else:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
    return bank['stats']


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--prepare',action='store_true',help='为生成字词语音准备清单，仍须先登记单字组词录音')
    args=parser.parse_args()
    print(generate(check=args.check, prepare=args.prepare))
