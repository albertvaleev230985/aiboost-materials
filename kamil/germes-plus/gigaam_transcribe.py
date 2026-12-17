#!/usr/bin/env python3
"""gigaam: распознавание русской речи моделью GigaAM v3 (Сбер) локально, через onnx-asr.

Один скрипт для мака (Клод, Кодекс, Plaud) и для сервера Гермеса (stt local_command).

Примеры:
  gigaam запись.mp3                      # текст в stdout
  gigaam запись.m4a -o запись.md -f md   # абзацы с таймкодами
  gigaam голос.ogg --output-dir /tmp/x   # контракт Гермеса: /tmp/x/голос.txt
  gigaam видео.mp4 -f srt -o субтитры.srt

Модель по умолчанию: gigaam-v3-e2e-rnnt, int8 (пунктуация, числа цифрами).
Куски длиннее 25 секунд модель не берёт, поэтому длинные файлы режутся на окна
до 20 секунд с разрезом в самой тихой точке (--split energy, по умолчанию).
Детектор речи Silero (--split vad) отбрасывает тихую дальнюю речь: на встрече
10.09.2026 он потерял «Кто пользуется?» и «домашнее задание нужно выполнять»,
а окна по тихой точке нашли всё и в тишине выдают пустоту, а не выдумки.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Optional

# e2e-rnnt, а не e2e-ctc: на живой записи встречи (Эльвира, 10.09.2026) ctc-версия теряет буквы
# («моожно», «которыйы», «д2д0ать»), rnnt даёт чистый текст при той же скорости. Проверено и на int8, и на fp32.
DEFAULT_MODEL = "gigaam-v3-e2e-rnnt"
DEFAULT_QUANT = "int8"
DIRECT_LIMIT_S = 24.0          # до этой длины распознаём одним куском
MAX_SEGMENT_S = 20.0           # предел окна (лимит модели 25 с)
SEARCH_S = 6.0                 # в последних N секундах окна ищем самую тихую точку для разреза
DEFAULT_MIN_SILENCE_MS = 500   # пауза, по которой VAD режет речь (режим --split vad)
PARAGRAPH_GAP_S = 2.0          # пауза, по которой склеенные сегменты делятся на абзацы
PARAGRAPH_MAX_S = 60.0         # абзац не длиннее минуты, иначе окна встык слипаются в простыню
BATCH = 8                      # окон за один проход модели
# Демон (gigaam_server.py) держит модель в памяти; если сокет есть, команда ходит к нему.
DEFAULT_SOCKET = os.environ.get("GIGAAM_SOCKET", str(Path.home() / ".gigaam" / "gigaam.sock"))


@dataclass
class Segment:
    start: float
    end: float
    text: str


# ---------------------------------------------------------------- чистые функции

def group_segments(segments: Iterable[Segment], gap: float = PARAGRAPH_GAP_S,
                   max_para: float = PARAGRAPH_MAX_S) -> list[Segment]:
    """Склеивает соседние сегменты в абзацы; новый абзац, когда пауза больше gap или абзац перерос max_para."""
    paras: list[Segment] = []
    for s in segments:
        text = (s.text or "").strip()
        if not text:
            continue
        if paras and s.start - paras[-1].end <= gap and s.end - paras[-1].start <= max_para:
            last = paras[-1]
            last.text = f"{last.text} {text}"
            last.end = s.end
        else:
            paras.append(Segment(s.start, s.end, text))
    return paras


def fmt_ts(seconds: float) -> str:
    """0 -> 00:00, 65.4 -> 01:05, 3725 -> 1:02:05."""
    total = int(seconds)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"


def _srt_ts(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h, rem = divmod(ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def to_srt(segments: Iterable[Segment]) -> str:
    blocks = []
    for i, s in enumerate(segments, 1):
        blocks.append(f"{i}\n{_srt_ts(s.start)} --> {_srt_ts(s.end)}\n{s.text.strip()}\n")
    return "\n".join(blocks)


def render(paras: list[Segment], fmt: str) -> str:
    if fmt == "txt":
        return "\n\n".join(p.text for p in paras)
    if fmt == "md":
        return "\n\n".join(f"[{fmt_ts(p.start)}] {p.text}" for p in paras)
    if fmt == "srt":
        return to_srt(paras)
    if fmt == "json":
        return json.dumps([{"start": p.start, "end": p.end, "text": p.text} for p in paras], ensure_ascii=False, indent=2)
    raise ValueError(f"неизвестный формат: {fmt}")


def output_path(src: Path, out: Optional[Path], output_dir: Optional[Path], fmt: str) -> Optional[Path]:
    """Куда писать результат. --output-dir это контракт Гермеса: <stem>.txt в папке."""
    if out is not None:
        return out
    if output_dir is not None:
        return output_dir / f"{src.stem}.{fmt}"
    return None


# ---------------------------------------------------------------- аудио

def ffprobe_duration(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True,
    )
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def to_wav16k(src: Path, work: Path) -> Path:
    """Любой аудио/видео файл -> 16 кГц, моно, PCM16 wav (то, что ест onnx-asr)."""
    dst = work / f"{src.stem}.16k.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(dst)],
        check=True,
    )
    return dst


# ---------------------------------------------------------------- модель

_MODEL_CACHE: dict[tuple[str, Optional[str]], object] = {}


# Только CPU: на Apple Silicon onnxruntime сам хватает CoreML, режет граф на сотни кусков
# и работает медленнее, чем чистый CPU (замер 13.09.2026: CPU 138 с аудио за 3,1 с).
PROVIDERS = ["CPUExecutionProvider"]


def load_asr(model_name: str, quant: Optional[str]):
    key = (model_name, quant)
    if key not in _MODEL_CACHE:
        import onnx_asr  # импорт здесь, чтобы тесты чистых функций не тянули onnxruntime
        import onnxruntime as rt
        rt.set_default_logger_severity(3)  # без предупреждений в stderr
        _MODEL_CACHE[key] = onnx_asr.load_model(model_name, quantization=quant, providers=PROVIDERS)
    return _MODEL_CACHE[key]


def read_wav16k(wav: Path):
    """PCM16 моно 16 кГц -> float32 массив [-1, 1]."""
    import wave
    import numpy as np
    with wave.open(str(wav)) as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1, "ожидается 16 кГц моно"
        pcm = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return pcm.astype(np.float32) / 32768.0, 16000


def energy_cuts(pcm, sr: int, max_len: float = MAX_SEGMENT_S, search: float = SEARCH_S, frame_s: float = 0.05) -> list[int]:
    """Границы окон: не длиннее max_len, разрез в самой тихой точке последних search секунд окна."""
    import numpy as np
    n = len(pcm)
    fl = max(int(frame_s * sr), 1)
    rms = np.sqrt(np.convolve(pcm.astype(np.float64) ** 2, np.ones(fl) / fl, mode="same") + 1e-12)
    cuts = [0]
    pos = 0
    while n - pos > max_len * sr:
        lo = pos + int((max_len - search) * sr)
        hi = pos + int(max_len * sr)
        cut = lo + int(np.argmin(rms[lo:hi]))
        cuts.append(cut)
        pos = cut
    cuts.append(n)
    return cuts


def transcribe(wav: Path, duration: float, *, model_name: str, quant: Optional[str], split: str,
               min_silence_ms: int, log) -> list[Segment]:
    asr = load_asr(model_name, quant)
    if split == "auto":
        split = "none" if duration <= DIRECT_LIMIT_S else "energy"
    if split == "none":
        text = asr.recognize(str(wav))
        return [Segment(0.0, duration, text)]

    if split == "vad":
        import onnx_asr
        vad = onnx_asr.load_vad("silero", providers=PROVIDERS)
        asr_vad = asr.with_vad(vad, min_silence_duration_ms=min_silence_ms, max_speech_duration_s=MAX_SEGMENT_S)
        segs = [Segment(float(r.start), float(r.end), r.text) for r in asr_vad.recognize(str(wav))]
        log(f"нарезка VAD: {len(segs)} сегментов")
        return segs

    pcm, sr = read_wav16k(wav)
    cuts = energy_cuts(pcm, sr)
    windows = [(cuts[i], cuts[i + 1]) for i in range(len(cuts) - 1)]
    segs: list[Segment] = []
    for i in range(0, len(windows), BATCH):
        batch = windows[i:i + BATCH]
        texts = asr.recognize([pcm[a:b] for a, b in batch], sample_rate=sr)
        segs.extend(Segment(a / sr, b / sr, t) for (a, b), t in zip(batch, texts))
    log(f"нарезка по тихой точке: {len(segs)} сегментов")
    return segs


# ---------------------------------------------------------------- демон

def via_daemon(sock_path: str, request: dict, timeout: float = 1800.0) -> Optional[dict]:
    """Отправить запрос демону. None, если демона нет (тогда работаем сами)."""
    import socket
    if not sock_path or not Path(sock_path).exists():
        return None
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as c:
            c.settimeout(timeout)
            c.connect(sock_path)
            c.sendall((json.dumps(request, ensure_ascii=False) + "\n").encode("utf-8"))
            buf = b""
            while not buf.endswith(b"\n"):
                chunk = c.recv(1 << 16)
                if not chunk:
                    break
                buf += chunk
        return json.loads(buf.decode("utf-8")) if buf.strip() else None
    except (OSError, ValueError):
        return None


# ---------------------------------------------------------------- CLI

def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="gigaam", description="Локальное распознавание русской речи GigaAM v3 (Сбер).")
    p.add_argument("inputs", nargs="+", type=Path, help="аудио или видео файлы (любой формат, конвертирует ffmpeg)")
    p.add_argument("-o", "--out", type=Path, help="файл результата (для одного входа)")
    p.add_argument("--output-dir", type=Path, help="папка результата: <имя>.<формат>; так зовёт Гермес")
    p.add_argument("-f", "--format", choices=["txt", "md", "srt", "json"], default="txt")
    p.add_argument("--model", default=DEFAULT_MODEL, help=f"имя модели onnx-asr (по умолчанию {DEFAULT_MODEL}); "
                   "значения whisper вроде base/small игнорируются")
    p.add_argument("--quant", default=DEFAULT_QUANT, help="квантование: int8 (по умолчанию) или none")
    p.add_argument("--split", choices=["auto", "energy", "vad", "none"], default="auto",
                   help="нарезка длинного аудио: auto (по умолчанию: до 24 с целиком, дальше energy), "
                        "energy (окна 20 с по тихой точке), vad (детектор речи Silero), none (одним куском)")
    p.add_argument("--min-silence", type=int, default=DEFAULT_MIN_SILENCE_MS, help="пауза для нарезки VAD, мс")
    p.add_argument("--gap", type=float, default=PARAGRAPH_GAP_S, help="пауза для деления на абзацы, с")
    p.add_argument("--language", default="ru", help="принимается для совместимости с шаблоном Гермеса")
    p.add_argument("--quiet", action="store_true", help="без служебных сообщений в stderr")
    p.add_argument("--socket", default=DEFAULT_SOCKET, help="сокет демона gigaam_server.py (если есть, считает он)")
    p.add_argument("--no-daemon", action="store_true", help="не ходить к демону, считать самому")
    return p


def main(argv: Optional[list[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    log = (lambda *a: None) if args.quiet else (lambda *a: print(*a, file=sys.stderr, flush=True))

    model_name = args.model if args.model.startswith("gigaam") else DEFAULT_MODEL
    quant = None if str(args.quant).lower() in ("none", "fp32", "") else args.quant
    if len(args.inputs) > 1 and args.out is not None:
        print("-o работает только с одним входным файлом, для нескольких используйте --output-dir", file=sys.stderr)
        return 2

    for src in args.inputs:
        if not src.exists():
            print(f"нет файла: {src}", file=sys.stderr)
            return 1
        t0 = time.time()
        resp = None if args.no_daemon else via_daemon(args.socket, {
            "input": str(src.resolve()), "format": args.format, "split": args.split,
            "gap": args.gap, "min_silence": args.min_silence,
        })
        if resp is not None:
            if not resp.get("ok"):
                print(f"демон вернул ошибку: {resp.get('error')}", file=sys.stderr)
                return 1
            text, duration = resp["text"], float(resp.get("duration") or 0)
            log(f"{src.name}: {fmt_ts(duration)} аудио, через демон {args.socket}")
        else:
            with tempfile.TemporaryDirectory(prefix="gigaam-") as tmp:
                work = Path(tmp)
                wav = to_wav16k(src, work)
                duration = ffprobe_duration(wav)
                log(f"{src.name}: {fmt_ts(duration)} аудио, модель {model_name} {quant or 'fp32'}")
                segs = transcribe(wav, duration, model_name=model_name, quant=quant, split=args.split,
                                  min_silence_ms=args.min_silence, log=log)
            paras = group_segments(segs, gap=args.gap) if args.format != "srt" else [s for s in segs if s.text.strip()]
            text = render(paras, args.format)
        elapsed = time.time() - t0
        rtf = (elapsed / duration) if duration else 0
        log(f"готово за {elapsed:.1f} с (RTF {rtf:.3f}, x{(1 / rtf) if rtf else 0:.0f} быстрее реального времени)")

        dst = output_path(src, args.out, args.output_dir, args.format)
        if dst is None:
            print(text)
        else:
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_text(text + "\n", encoding="utf-8")
            log(f"записано: {dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
