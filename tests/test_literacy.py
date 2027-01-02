"""Offline bank and migration gate. All experiments operate on copies."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_literacy import compile_bank, compile_english, compile_qa, generate, load, policy_script

class BankTest(unittest.TestCase):
    def setUp(self):
        self.db=load(ROOT/'data/literacy/zh.json')
        self.legacy=load(ROOT/'data/literacy/legacy-v1.json')
        self.audio=load(ROOT/'data/literacy/example-audio.json')

    def build(self,db,check=False):
        return compile_bank(db,self.legacy,self.audio,verify_audio=check)

    def test_qa(self):
        rows=load(ROOT/'data/english/qa.json')
        groups=load(ROOT/'data/english/qa-groups.json')
        self.assertEqual(compile_qa(rows,groups),(ROOT/'shared/generated/en-qa.js').read_bytes())
        for bad, message in [
            ({**groups,'obj':[]},'未配对'),
            ({**groups,'num':['advCount','advCount']},'分组无效'),
            ({**groups,'prep':['advOrder','advLogic']},'完全共享'),
            ({k:v for k,v in groups.items() if k!='noun'},'未配对'),
        ]:
            with self.subTest(groups=bad), self.assertRaisesRegex(ValueError,message):
                compile_qa(rows,bad)
        subprocess.run(['node',str(ROOT/'tests/qa_rotation.js')],check=True)

    def test_bank(self):
        generate()
        data=self.build(self.db,True)
        self.assertEqual(data['stats']['starters'],13)
        ids={r['text']:r['id'] for r in data['items']}
        self.assertIn(tuple(sorted((ids['羊'],ids['绵羊']))),data['conflicts'])
        self.assertIn(tuple(sorted((ids['木'],ids['树']))),data['conflicts'])

    def test_contrast_pairs(self):
        items = {x['text']: x for x in self.db['items']}
        for a,b in ['站坐','大小','开关','内外','多少','长短','进出','读写']:
            self.assertEqual(items[a]['contrastId'], items[b]['id'])
            self.assertEqual(items[b]['contrastId'], items[a]['id'])
        for bad in ['unknown',items['站']['id'],items['大']['id']]:
            items['站']['contrastId'] = bad
            with self.assertRaisesRegex(ValueError,'对比字配对无效'): self.build(self.db)

    def test_choice_groups(self):
        items = {x['text']:x for x in self.db['items']}
        for chars in ['一二三四五六七八九十','上下左右']:
            self.assertEqual(len({items[c]['choiceGroup'] for c in chars}),1)
        items['一']['choiceGroup'] = 'isolated'
        with self.assertRaisesRegex(ValueError,'不足两个'): self.build(self.db)
        items['二']['choiceGroup'] = 'isolated'
        self.build(self.db)
        self.db['conflicts'].append([items[c]['id'] for c in '一二'])
        with self.assertRaisesRegex(ValueError,'不足两个'): self.build(self.db)

    def test_reject(self):
        for patch in [{'difficulty':-1},{'pictures':[]},{'topicId':'missing'},
                      {'id':self.db['items'][1]['id']},{'text':'月'},{'kind':'word'}]:
            bad=copy.deepcopy(self.db)
            bad['items'][0].update(patch)
            with self.assertRaises(ValueError): self.build(bad)
        word=next(r for r in self.db['items'] if r['kind']=='word')
        word['example']='例子'
        with self.assertRaisesRegex(ValueError,'不得填写'): self.build(self.db)

    def test_extend(self):
        new=dict(id='zh999999',text='灯',kind='character',difficulty=1,topicId='t010',pictures=['emoji:💡'],example='电灯')
        self.db['items'].append(new)
        with self.assertRaisesRegex(ValueError,'灯'): self.build(self.db,True)
        data=self.build(self.db)
        # 仅替换内存题库。正式发布仍必须通过录音检查。
        subprocess.run(['node',str(ROOT/'tests/literacy_extend.js')],
                       input=json.dumps(data,ensure_ascii=False).encode(),check=True)
        new['topicId']='t999'
        self.db['topics'].append(dict(id='t999',name='新主题'))
        with self.assertRaisesRegex(ValueError,'不足两个'): self.build(self.db)

    def test_english_words(self):
        words=load(ROOT/'data/english/words.json')
        self.assertEqual(compile_english(words),(ROOT/'shared/generated/en-words.js').read_bytes())
        items=words['items']
        self.assertEqual(len(items),442)
        self.assertEqual({w['difficulty'] for w in items},{0,1})
        self.assertEqual(sum('spelling' in w['availableTypes'] for w in items),350)
        self.assertEqual(len({w['category'] for w in items}),18)
        self.assertEqual(len(words['ambiguous']),31)
        for patch in [{},{'word':'Cat'},{'word':'abc','icon':''},{'word':'abc'},
                      {'word':'abc','category':'','icon':'X'},{'difficulty':2},{'availableTypes':['other']}]:
            bad={**words,'items':items+[{**items[0],**patch}]}
            with self.assertRaises(ValueError): compile_english(bad)
        with self.assertRaisesRegex(ValueError,'易混词引用错误'):
            compile_english({**words,'ambiguous':[['cat','missing']]})
        with self.assertRaisesRegex(ValueError,'四选一'):
            compile_english({'items':items[:5],'ambiguous':[]})

    def test_meaning(self):
        test=['node',str(ROOT/'tests/meaning_rotation.js')]
        subprocess.run(test,check=True)
        db=load(ROOT/'data/english/words.json')
        db['items'].append(dict(word='lynx',icon='🐾',meaning='猞猁',category='animals',
                                difficulty=1,availableTypes=['meaning']))
        subprocess.run(test+['--stdin'],input=compile_english(db),check=True)

        db['items'][-1]['availableTypes'].append('spelling')
        subprocess.run(test+['--stdin','--spelling'],input=compile_english(db),check=True)

    def test_policy(self):
        config=load(ROOT/'data/literacy/policy-config.json')
        zh=config['subjects']['zh']
        zh['scenarios'].update(topic='reviewFocus',mixed='default')
        self.assertIn(b'reviewFocus',policy_script(json.dumps(config)))
        with self.assertRaisesRegex(ValueError,'重复'):
            policy_script('{"configVersion":1,"configVersion":1}')
        for patch in [{'configVersion':2},{'extra':True},{'subjects':{'other':zh}},
                      {'subjects':{'zh':{'scenarios':zh['scenarios']}}}]:
            with self.assertRaises(ValueError): policy_script(json.dumps({**config,**patch}))
        for cases in [{'topic':'default'},dict(topic='wrong',mixed='default'),
                      dict(topic='default',mixed='default',all='default')]:
            zh['scenarios']=cases
            with self.assertRaises(ValueError): policy_script(json.dumps(config))

    def test_contract(self):
        subprocess.run(['node',str(ROOT/'tests/literacy_contract.js')],check=True)

if __name__=='__main__':
    unittest.main()
