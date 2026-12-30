"""Generate native MP3s outside the project. Only remove trailing silent frames."""
import argparse
import array
import asyncio
import json
import os
import subprocess
import tempfile
from pathlib import Path

from speech_assets import (ROOT, WORK, EN, catalog, inputs, digest, check_frames,
                           require, signature, validate_speech)


def decode(data):
    try:
        import imageio_ffmpeg
    except ImportError:
        raise SystemExit('请在虚拟环境运行 python -m pip install -r scripts/speech-requirements.txt') from None
    cmd = [imageio_ffmpeg.get_ffmpeg_exe(), '-v','error','-xerror','-f','mp3',
           '-i','pipe:0','-f','s16le','pipe:1']
    return array.array('h',subprocess.check_output(cmd,input=data))


def prepare(data, key, tail_ms, rule):
    check_frames(data,key)
    samples = decode(data)
    require(samples and max(map(abs,samples))>100,key+' 无声')
    # Never cut the beginning: MP3 frames may depend on earlier frames.
    # Keep a safety margin after the last signal above the measured idle noise.
    end = len(samples)
    while end and abs(samples[end-1]) <= 40:
        end -= 1
    frames = (end+tail_ms*24+575)//576
    # Context-dependent pronunciations may have a reviewed first-word boundary.
    # Never apply a fixed boundary to a different synthesis of the same prompt.
    if 'firstFrames' in rule:
        require(digest(data)==rule['sourceSha256'],key+' 音源变化，需重新复核切点')
        frames = rule['firstFrames']
        require(0 < frames < len(data)//144 and
                max(map(abs,samples[frames*576-288:frames*576]))<150,key+' 切点不在停顿处')
        end = frames*576
    out = data[:frames*144]
    pcm = decode(out)
    require(pcm==samples[:len(pcm)] and len(pcm)>=end,key+' 裁剪影响发音')
    return out


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(data)
    os.chmod(f.name,0o644)
    os.replace(f.name,path)


async def generate(root, items, readings, workers, pilot):
    rules = readings['entries']
    import edge_tts
    sem = asyncio.Semaphore(workers)
    async def job(key,row):
        lang,word,meaning,_,voice,path = row
        rule = rules.get(key,{})
        spoken = rule.get('spoken',word)
        token = digest(json.dumps([spoken,voice,'+0%',edge_tts.__version__]).encode())
        raw = WORK/'originals'/(token+'.mp3')
        async with sem:
            for attempt in range(3):
                try:
                    if raw.exists():
                        data = raw.read_bytes()
                    else:
                        speech = edge_tts.Communicate(spoken,voice=voice,rate='+0%')
                        data = b''.join([part['data'] async for part in speech.stream() if part['type']=='audio'])
                    tail = readings.get('tailMs',{}).get(key,156)
                    require(100 <= tail <= 3000, key+' tailMs')
                    audio = prepare(data,key,tail,rule)
                    if not raw.exists():
                        save(raw,data)
                    target = root/path
                    if not target.exists() or target.read_bytes()!=audio:
                        save(target,audio)
                    return dict(text=word,spoken=spoken,meaning=meaning,voice=voice,path=path,
                                owners=['starGuard'],reason=rule.get('reason',''),bytes=len(audio),
                                sha256=digest(audio),sourceSha256=digest(data),tailMs=tail,
                                sourceKey=token,ms=len(audio)//144*24,rate=.86 if lang==EN else .9)
                except Exception:
                    if attempt==2 or raw.exists():
                        raise
                    await asyncio.sleep(2**attempt)
    results = await asyncio.gather(*(job(k,r) for k,r in items.items()),return_exceptions=True)
    failures = {k:str(v) for k,v in zip(items,results) if isinstance(v,Exception)}
    save(root/'failures.json',json.dumps(failures,ensure_ascii=False).encode())
    require(not failures,str(failures))
    report = dict(scope='pilot' if pilot else 'full',sources=signature(ROOT,pilot=pilot),entries=dict(zip(items,results)))
    save(root/'speech-build.json',json.dumps(report,indent=2,ensure_ascii=False).encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['plan','generate','verify','install'])
    parser.add_argument('--pilot',action='store_true')
    parser.add_argument('--local',action='store_true',help='兼容旧命令，与默认自动校验相同')
    parser.add_argument('--workers',type=int,choices=range(1,6),default=3)
    parser.add_argument('--site',type=Path)
    args = parser.parse_args()
    if args.local and (args.pilot or args.action not in ('verify','install')):
        parser.error('--local 仅适用于全量 verify 或 install')
    if args.site and (args.action!='verify' or args.pilot):
        parser.error('--site only for full verify')
    if args.pilot and args.action=='install':
        parser.error('pilot 不可安装到正式站点')
    subprocess.run(['node',ROOT/'tests/check_guard_cards.js','--stdin'],
                   input=json.dumps(list(catalog().values())).encode(),check=True)
    items,readings = inputs(ROOT,args.pilot)
    work = WORK/('pilot' if args.pilot else 'full')
    print(len(items),'条',args.site or work)
    if args.action=='plan':
        return
    if args.action=='generate' and not args.pilot:
        pilot = WORK/'pilot'
        validate_speech(pilot, pilot=True, manifest_path=pilot/'speech-build.json')
    if args.action=='generate':
        asyncio.run(generate(work,items,readings,args.workers,args.pilot))
    site = args.site or work
    manifest = work/'speech-build.json'
    validate_speech(site,manifest_path=None if args.site else manifest,pilot=args.pilot)
    for row in items.values():
        data = (site/row[-1]).read_bytes()
        require(max(map(abs,decode(data)))>100,row[-1])
    if args.action=='install':
        for row in items.values():
            save(ROOT/row[-1],(work/row[-1]).read_bytes())
        save(ROOT/'scripts/speech-build.json',manifest.read_bytes())
        validate_speech(ROOT)
    print(args.action, '自动校验通过',len(items),'条 48 kbps')


if __name__=='__main__':
    main()
