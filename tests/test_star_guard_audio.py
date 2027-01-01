"""Offline pilot checks. All destructive fixtures live under TemporaryDirectory."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
import build_release
from speech_assets import BASE, catalog, inputs, validate_speech, load, REQUIRED, digest, signature


class CardTests(unittest.TestCase):
    def test_guard_cards(self):
        subprocess.run(['node',ROOT/'tests/check_guard_cards.js','--stdin'],
                       input=json.dumps(list(catalog().values())).encode(),check=True)


class SpeechTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)/'project'
        build_release.stage_site(self.root)
        shutil.copytree(ROOT/'scripts', self.root/'scripts')
        shutil.copytree(ROOT/'data', self.root/'data')
        (self.root/'tests').mkdir()
        shutil.copy(ROOT/'tests/pilot-speech.json', self.root/'tests')
        self.manifest = self.root/'scripts/speech-build.json'
        doc = load(self.manifest)
        items, _ = inputs(self.root, True)
        doc['scope'] = 'pilot'
        doc['sources'] = signature(self.root,pilot=True)
        for key in list(doc['entries']):
            if key not in items:
                (self.root/doc['entries'].pop(key)['path']).unlink()
        self.manifest.write_text(json.dumps(doc))
        self.apple = self.root/BASE/'en-US/apple.mp3'

    def verify(self):
        validate_speech(self.root,self.root,pilot=True)

    def test_english_source_and_audio(self):
        from build_literacy import generate
        source=self.root/'data/english/words.json'
        words=load(source)
        before=signature(self.root)
        (self.root/'cells/starGuard/questions.js').write_text('// 游戏代码不提供语音数据')
        self.assertEqual(before,signature(self.root))
        words['items'].append(dict(word='lynx',icon='🐾',meaning='猞猁',category='animals',difficulty=1,availableTypes=['meaning']))
        words['items'].append(dict(word='sloth',icon='🦥',meaning='树懒',category='animals',difficulty=0,availableTypes=['meaning','spelling']))
        source.write_text(json.dumps(words))
        with self.assertRaisesRegex(ValueError,'en-words.js'):
            generate(self.root,prepare=True)
        csv_file=self.root/'scripts/expected-speech.csv'
        old_csv=csv_file.read_bytes()
        generate(self.root,check=False,prepare=True)
        updated=csv_file.read_bytes()
        csv_file.write_bytes(old_csv)
        with self.assertRaisesRegex(ValueError,'expected-speech.csv'):
            generate(self.root,prepare=True)
        csv_file.write_bytes(updated)
        self.assertNotEqual(before,signature(self.root))
        self.assertEqual(catalog(self.root)['en-US:lynx'][3],'单词含义')
        self.assertEqual(catalog(self.root)['en-US:sloth'][3],'单词含义、拼写')
        with self.assertRaisesRegex(ValueError,'语音来源已变化'):
            self.verify()

    def test_missing_new_spelling_audio_blocks_release(self):
        from build_literacy import generate
        # 还原临时站点的完整录音，只缺新词。同步清单键与签名，验证实际文件检查。
        shutil.copytree(ROOT/BASE,self.root/BASE,dirs_exist_ok=True)
        source=self.root/'data/english/words.json'
        words=load(source)
        words['items'].append(dict(word='lynx',icon='🐾',meaning='猞猁',category='animals',
                                   difficulty=1,availableTypes=['meaning','spelling']))
        source.write_text(json.dumps(words))
        generate(self.root,check=False,prepare=True)
        manifest=load(ROOT/'scripts/speech-build.json')
        manifest['sources']=signature(self.root)
        manifest['entries']['en-US:lynx']={'path':catalog(self.root)['en-US:lynx'][-1]}
        self.manifest.write_text(json.dumps(manifest))
        target=self.root/'dist'
        with patch.object(build_release,'ROOT',self.root):
            with self.assertRaisesRegex(ValueError,'缺失.*lynx.mp3'):
                build_release.build_release(target)
        self.assertFalse(list(target.iterdir()))

    def test_example_audio(self):
        path = self.root/'cells/starGuard/audio/examples/5c71.mp3'
        data = path.read_bytes()
        path.write_bytes(data[:-1] + bytes([data[-1]^1]))
        with self.assertRaisesRegex(ValueError, '组词录音时长或摘要'):
            build_release.validate_guard_audio(self.root)
        path.unlink()
        with self.assertRaisesRegex(ValueError, '组词录音文件集合'):
            build_release.validate_guard_audio(self.root)

    def test_extend_qa(self):
        source = self.root/'data/english/qa.json'
        rows = load(source)
        def rebuild():
            source.write_text(json.dumps(rows), encoding='utf8')
            build_release.generate(self.root, check=False, prepare=True)
        rows.append(['obj99', 'apple', 1, 'What is it?', 'apple', 'dog', "It's an apple."])
        rebuild()
        build_release.validate_guard_audio(self.root)
        subprocess.run(['node', ROOT/'tests/qa_extend.js'], cwd=self.root, check=True)
        rows[-1][3] = 'Missing recording?'
        rebuild()
        with self.assertRaisesRegex(ValueError, '听问答音频'):
            build_release.validate_guard_audio(self.root)
        rows[-1][0] = rows[0][0]
        with self.assertRaisesRegex(ValueError, '问答 ID'):
            rebuild()

    def test_qa_audio(self):
        folder = self.root/'cells/starGuard/audio/qa'
        clip = folder/'qa00.mp3'
        original = clip.read_bytes()
        check = lambda: build_release.validate_guard_audio(self.root)
        check()
        clip.unlink()
        with self.assertRaises(FileNotFoundError):
            check()
        clip.write_bytes(original[:-1] + bytes([original[-1]^1]))
        with self.assertRaisesRegex(ValueError, '摘要'):
            check()
        clip.write_bytes(original)
        extra = folder/'extra.mp3'
        extra.write_bytes(original)
        with self.assertRaises(ValueError):
            check()
        extra.unlink()
        extra.symlink_to(clip)
        with self.assertRaisesRegex(ValueError, '符号链接'):
            check()

    def test_missing_extra_corrupt(self):
        data = self.apple.read_bytes()
        self.apple.unlink()
        with self.assertRaisesRegex(ValueError,'apple.mp3'):
            self.verify()
        self.apple.write_bytes(data[:-1]+bytes([data[-1]^1]))
        with self.assertRaisesRegex(ValueError,'摘要'):
            self.verify()
        self.apple.write_bytes(data)
        for suffix in ['.wav','.part','.mp3']:
            extra = self.apple.with_name('orphan'+suffix)
            extra.write_bytes(data)
            with self.assertRaisesRegex(ValueError,'orphan'):
                self.verify()
            extra.unlink()
        self.verify()

    def test_formal_build_rejects_pilot(self):
        target = self.root/'dist'
        with patch.object(build_release,'ROOT',self.root):
            for scope in ['pilot','full']:
                manifest = load(self.manifest)
                manifest['scope'] = scope
                if scope == 'full':
                    # Even forging the full source signature cannot hide missing entries.
                    manifest['sources'] = signature(self.root)
                self.manifest.write_text(json.dumps(manifest))
                with self.assertRaisesRegex(ValueError,'范围|清单'):
                    build_release.build_release(target)
                self.assertFalse(list(target.iterdir()))

    def test_readings(self):
        path = self.root/'scripts/readings.json'
        for key in REQUIRED:
            doc = load(ROOT/'scripts/readings.json')
            del doc['entries'][key]
            path.write_text(json.dumps(doc))
            with self.assertRaisesRegex(ValueError,key):
                inputs(self.root,True)

    def replace_sample(self,key,data):
        doc = load(self.manifest)
        row = doc['entries'][key]
        (self.root/row['path']).write_bytes(data)
        row.update(bytes=len(data),ms=len(data)//144*24,sha256=digest(data))
        self.manifest.write_text(json.dumps(doc))

    def test_reject_32kbps(self):
        frame = bytearray(self.apple.read_bytes()[:96])
        frame[2] = 0x44
        self.replace_sample('en-US:apple',frame*30)
        with self.assertRaisesRegex(ValueError,'48 kbps'):
            self.verify()

    def test_zh_budget(self):
        data = (self.root/BASE/'zh-CN/5c71.mp3').read_bytes()
        self.replace_sample('zh-CN:山',(data*4)[:42*144])
        with self.assertRaisesRegex(ValueError,'1100 ms'):
            self.verify()

    def test_duplicate(self):
        self.replace_sample('en-US:fish', self.apple.read_bytes())
        with self.assertRaisesRegex(ValueError,'重复录音'):
            self.verify()

    def test_homophone_registration(self):
        path = self.root/'scripts/readings.json'
        rules = load(path)
        self.replace_sample('en-US:fish',self.apple.read_bytes())
        sha = digest(self.apple.read_bytes())
        rules['homophones'][sha] = ['en-US:apple','en-US:fish']
        path.write_text(json.dumps(rules))
        self.verify()
        self.replace_sample('en-US:frog',self.apple.read_bytes())
        with self.assertRaisesRegex(ValueError,'重复录音'):
            self.verify()

    def test_nonpilot_rule(self):
        path = self.root/'scripts/readings.json'
        rules = load(path)
        full = signature(self.root)
        rules['entries']['en-US:key'] = dict(spoken='key',reason='钥匙')
        path.write_text(json.dumps(rules))
        self.verify()
        self.assertNotEqual(full,signature(self.root))
        rules['entries']['en-US:unknownword'] = rules['entries']['en-US:key']
        path.write_text(json.dumps(rules))
        with self.assertRaisesRegex(ValueError,'unknownword'):
            self.verify()

    def test_input_signature(self):
        old = signature(self.root)
        (self.root/'cells/starGuard/index.js').write_text('// UI')
        path = self.root/'scripts/readings.json'
        rules = load(path)
        rules['reviews'] = {}
        path.write_text(json.dumps(rules))
        self.assertEqual(old,signature(self.root))
        rules['entries']['en-US:bow']['spoken'] = 'bow'
        path.write_text(json.dumps(rules))
        self.assertNotEqual(old,signature(self.root))

    def test_full_build_without_listening_records(self):
        build_release.stage_site(self.root/'full')
        project = self.root/'full'
        shutil.copytree(ROOT/'scripts',project/'scripts')
        shutil.copytree(ROOT/'data',project/'data')
        path = project/'scripts/readings.json'
        rules = load(path)
        rules.pop('reviews', None)
        path.write_text(json.dumps(rules))
        with patch.object(build_release,'ROOT',project):
            self.assertTrue(build_release.build_release(self.root/'dist').is_file())

    def test_ownership(self):
        doc = load(self.manifest)
        doc['entries']['en-US:apple']['owners'] = []
        self.manifest.write_text(json.dumps(doc))
        with self.assertRaisesRegex(ValueError,'apple'):
            self.verify()


if __name__ == '__main__':
    unittest.main()
