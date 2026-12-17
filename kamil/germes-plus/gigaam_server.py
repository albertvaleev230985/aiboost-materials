#!/usr/bin/env python3
"""Демон GigaAM: держит модель в памяти и отвечает по unix-сокету.

Нужен на сервере Гермеса: там старый Xeon, и загрузка модели стоит 3–4 секунды на каждое
голосовое. Демон грузит модель один раз, команда `gigaam` сама находит сокет и ходит к нему,
а если демона нет, распознаёт сама (как на маке).

Протокол: одна строка JSON туда, одна строка JSON обратно.
  -> {"input": "/path/a.ogg", "format": "txt", "split": "auto", "gap": 2.0, "min_silence": 500}
  <- {"ok": true, "text": "...", "segments": [{"start":0,"end":1.2,"text":"..."}], "duration": 19.0, "elapsed": 3.4}
  <- {"ok": false, "error": "..."}
"""
from __future__ import annotations

import argparse
import json
import os
import socket
import socketserver
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gigaam_transcribe as gt  # noqa: E402

DEFAULT_SOCKET = gt.DEFAULT_SOCKET


def handle_request(req: dict, transcribe=gt.transcribe) -> dict:
    """Один запрос: конвертация, распознавание, склейка абзацев. transcribe подменяется в тестах."""
    src = Path(req["input"])
    if not src.exists():
        return {"ok": False, "error": f"нет файла: {src}"}
    fmt = req.get("format", "txt")
    split = req.get("split", "auto")
    gap = float(req.get("gap", gt.PARAGRAPH_GAP_S))
    min_silence = int(req.get("min_silence", gt.DEFAULT_MIN_SILENCE_MS))
    t0 = time.time()
    with tempfile.TemporaryDirectory(prefix="gigaam-srv-") as tmp:
        wav = gt.to_wav16k(src, Path(tmp))
        duration = gt.ffprobe_duration(wav)
        segs = transcribe(wav, duration, model_name=gt.DEFAULT_MODEL, quant=gt.DEFAULT_QUANT, split=split,
                          min_silence_ms=min_silence, log=lambda *a: None)
    paras = gt.group_segments(segs, gap=gap) if fmt != "srt" else [s for s in segs if s.text.strip()]
    return {
        "ok": True,
        "text": gt.render(paras, fmt),
        "segments": [{"start": s.start, "end": s.end, "text": s.text} for s in segs],
        "duration": duration,
        "elapsed": round(time.time() - t0, 2),
    }


class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        line = self.rfile.readline()
        if not line:
            return
        try:
            req = json.loads(line.decode("utf-8"))
            with self.server.lock:  # одна расшифровка за раз, иначе старый CPU захлебнётся
                resp = self.server.handle_request(req)
        except Exception as e:  # noqa: BLE001
            resp = {"ok": False, "error": f"{type(e).__name__}: {e}"}
        self.wfile.write((json.dumps(resp, ensure_ascii=False) + "\n").encode("utf-8"))


class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, sock_path: str, handle_request_fn):
        p = Path(sock_path)
        if p.exists():
            p.unlink()
        p.parent.mkdir(parents=True, exist_ok=True)
        super().__init__(sock_path, Handler)
        os.chmod(sock_path, 0o600)
        self.lock = threading.Lock()
        self.handle_request = handle_request_fn


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="gigaam-server", description="Демон GigaAM v3: модель в памяти, unix-сокет.")
    ap.add_argument("--socket", default=DEFAULT_SOCKET)
    args = ap.parse_args(argv)
    t0 = time.time()
    gt.load_asr(gt.DEFAULT_MODEL, gt.DEFAULT_QUANT)  # прогрев: модель грузится один раз
    print(f"модель {gt.DEFAULT_MODEL} {gt.DEFAULT_QUANT} загружена за {time.time() - t0:.1f} с, сокет {args.socket}", flush=True)
    with Server(args.socket, handle_request) as srv:
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
