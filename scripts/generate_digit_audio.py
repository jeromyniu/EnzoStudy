"""Build the offline Mandarin digit bank from native Edge TTS MP3s."""
import argparse
import asyncio
import base64
import textwrap
from pathlib import Path

from generate_star_guard_audio import prepare, save
from speech_assets import ROOT, VOICES, ZH, require

OUTPUT = ROOT / 'shared/audio/digits/zh-CN.js'


async def build(folder):
    import edge_tts
    voice = VOICES[ZH]
    lines = [f'// 1–9 普通话，Edge TTS {edge_tts.__version__}，{voice}，默认语速。',
             '// 由 scripts/generate_digit_audio.py 生成。保留原生 MP3 整帧，兼容本地直接打开。',
             "VoiceAssets.registerDigits('zh-CN', ["]
    seen = set()
    for n, word in enumerate('一二三四五六七八九', 1):
        source = folder / f'{n}.mp3'
        if not source.exists():
            speech = edge_tts.Communicate(word, voice=voice, rate='+0%')
            raw = b''.join([part['data'] async for part in speech.stream() if part['type'] == 'audio'])
        else:
            raw = source.read_bytes()
        # 只裁尾部静音。以 24 ms 为一帧，标准档的 735 ms 最多容纳 30 帧。
        data = prepare(raw, word, 156, {})
        if len(data) > 30 * 144:
            data = prepare(raw, word, 132, {})
        require(len(data) <= 30 * 144, f'{word} 超出报数间隔，请复核原音')
        require(data not in seen, f'{word} 录音重复')
        seen.add(data)
        if not source.exists():
            save(source, raw)
        lines.append(f'  // {n} {word}，{len(data) // 144 * 24} ms')
        lines.append('  `\n' + textwrap.fill(base64.b64encode(data).decode(), 96) + '\n  `,')
    lines.append("], 'audio/mpeg');")
    save(OUTPUT, ('\n'.join(lines) + '\n').encode())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='工程外原音缓存目录，重新合成时使用新目录')
    args = parser.parse_args()
    asyncio.run(build(args.folder))
