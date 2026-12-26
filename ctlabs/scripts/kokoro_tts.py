#!/opt/kokoro-tts/venv/bin/python
"""
CTLABS Local Kokoro-82M Neural TTS CLI & Warm Unix-Socket Worker.
- Keeps the 24 kHz Kokoro ONNX model warm in memory across requests (~0.4-1.5s/clip)
  via /tmp/ctlabs-kokoro.sock, and exits cleanly after IDLE_TIMEOUT_SEC of inactivity.
- Stitches multi-line & multi-paragraph narrations with natural silence pauses
  and splits long paragraphs cleanly so Kokoro's phoneme limit is never exceeded.
"""

import argparse
import json
import os
import re
import signal
import socket
import subprocess
import sys
import time
import wave

import numpy as np

MODEL_PATH = os.environ.get("KOKORO_MODEL", "/opt/kokoro-tts/models/kokoro-v1.0.onnx")
VOICES_PATH = os.environ.get("KOKORO_VOICES", "/opt/kokoro-tts/models/voices-v1.0.bin")
SOCK_PATH = os.environ.get("KOKORO_SOCK", "/tmp/ctlabs-kokoro.sock")
IDLE_TIMEOUT_SEC = int(os.environ.get("KOKORO_IDLE_SEC", "600"))
MAX_CHUNK_CHARS = 360


def split_into_chunks(text: str):
    """Split text into (chunk_text, trailing_pause_sec) tuples preserving paragraph & line stops."""
    raw = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not raw:
        return []

    paragraphs = [p.strip() for p in re.split(r"\n{2,}", raw) if p.strip()]
    out = []

    for p_idx, para in enumerate(paragraphs):
        lines = [ln.strip() for ln in para.split("\n") if ln.strip()]
        for l_idx, line in enumerate(lines):
            # Split very long lines along sentence boundaries so Kokoro stays well below phoneme cap
            if len(line) <= MAX_CHUNK_CHARS:
                sub_parts = [line]
            else:
                sents = [s.strip() for s in re.split(r"(?<=[.!?;:])\s+", line) if s.strip()]
                sub_parts = []
                buf = ""
                for s in sents:
                    if buf and len(buf) + 1 + len(s) > MAX_CHUNK_CHARS:
                        sub_parts.append(buf)
                        buf = s
                    else:
                        buf = f"{buf} {s}".strip() if buf else s
                if buf:
                    sub_parts.append(buf)

            for s_idx, part in enumerate(sub_parts):
                is_last_in_line = (s_idx == len(sub_parts) - 1)
                is_last_line = (l_idx == len(lines) - 1)
                is_last_para = (p_idx == len(paragraphs) - 1)

                if is_last_in_line and is_last_line and is_last_para:
                    pause = 0.0
                elif is_last_in_line and is_last_line:
                    pause = 0.62
                elif is_last_in_line:
                    pause = 0.36
                else:
                    pause = 0.28
                out.append((part, pause))
    return out


def synthesize_to_wav(kokoro, text: str, voice: str, speed: float, lang: str, out_file: str):
    chunks = split_into_chunks(text)
    if not chunks:
        raise ValueError("Narration text is empty")

    speed_clamped = max(0.6, min(1.8, float(speed)))
    segments = []
    sr = 24000

    for part, pause_sec in chunks:
        samples, sample_rate = kokoro.create(part, voice=voice, speed=speed_clamped, lang=lang)
        sr = int(sample_rate)
        if samples is not None and len(samples) > 0:
            segments.append(np.asarray(samples, dtype=np.float32))
            if pause_sec > 0:
                pause_samples = int(round((pause_sec / speed_clamped) * sr))
                if pause_samples > 0:
                    segments.append(np.zeros(pause_samples, dtype=np.float32))

    if not segments:
        raise RuntimeError("Kokoro produced empty audio")

    audio = np.concatenate(segments)
    audio = np.clip(audio, -1.0, 1.0)
    pcm16 = (audio * 32767.0).astype(np.int16)

    with wave.open(out_file, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())


def run_server():
    from kokoro_onnx import Kokoro

    def _shutdown(_signum, _frame):
        try:
            if os.path.exists(SOCK_PATH):
                os.unlink(SOCK_PATH)
        except OSError:
            pass
        os._exit(0)

    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)

    kokoro = Kokoro(MODEL_PATH, VOICES_PATH)

    try:
        if os.path.exists(SOCK_PATH):
            os.unlink(SOCK_PATH)
    except OSError:
        pass

    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(SOCK_PATH)
    os.chmod(SOCK_PATH, 0o600)
    srv.listen(8)
    srv.settimeout(15.0)

    last_active = time.monotonic()

    try:
        while True:
            try:
                conn, _ = srv.accept()
            except socket.timeout:
                if time.monotonic() - last_active >= IDLE_TIMEOUT_SEC:
                    break
                continue

            last_active = time.monotonic()
            with conn:
                conn.settimeout(30.0)
                data = bytearray()
                while True:
                    buf = conn.recv(65536)
                    if not buf:
                        break
                    data.extend(buf)
                    if b"\n" in buf:
                        break
                try:
                    req = json.loads(data.decode("utf-8").strip())
                    synthesize_to_wav(
                        kokoro,
                        text=req.get("text", ""),
                        voice=req.get("voice", "am_michael"),
                        speed=float(req.get("speed", 1.0)),
                        lang=req.get("lang", "en-us"),
                        out_file=req["out_file"],
                    )
                    resp = {"ok": True}
                except Exception as exc:
                    resp = {"ok": False, "error": str(exc)}
                try:
                    conn.sendall((json.dumps(resp) + "\n").encode("utf-8"))
                except OSError:
                    pass
    finally:
        try:
            srv.close()
        except OSError:
            pass
        try:
            if os.path.exists(SOCK_PATH):
                os.unlink(SOCK_PATH)
        except OSError:
            pass


def send_to_worker(payload: dict) -> dict:
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.settimeout(35.0)
    try:
        s.connect(SOCK_PATH)
        s.sendall((json.dumps(payload) + "\n").encode("utf-8"))
        s.shutdown(socket.SHUT_WR)
        chunks = []
        while True:
            b = s.recv(65536)
            if not b:
                break
            chunks.append(b)
        raw = b"".join(chunks).decode("utf-8").strip()
        return json.loads(raw) if raw else {"ok": False, "error": "Empty worker response"}
    finally:
        s.close()


def ensure_worker_and_synth(payload: dict) -> bool:
    try:
        resp = send_to_worker(payload)
        if resp.get("ok"):
            return True
        sys.stderr.write(resp.get("error", "Kokoro worker error") + "\n")
        return False
    except OSError:
        pass

    # Spawn background warm worker cleanly detached from CLI stdio
    try:
        subprocess.Popen(
            [sys.executable, os.path.abspath(__file__), "--serve"],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
            close_fds=True,
        )
    except OSError:
        return False

    deadline = time.monotonic() + 18.0
    while time.monotonic() < deadline:
        if os.path.exists(SOCK_PATH):
            try:
                resp = send_to_worker(payload)
                if resp.get("ok"):
                    return True
                sys.stderr.write(resp.get("error", "Kokoro worker error") + "\n")
                return False
            except OSError:
                pass
        time.sleep(0.15)
    return False


def main():
    parser = argparse.ArgumentParser(description="CTLABS Kokoro-82M TTS")
    parser.add_argument("--serve", action="store_true", help="Run warm Unix-socket worker")
    parser.add_argument("--voice", default="am_michael")
    parser.add_argument("--speed", type=float, default=1.0)
    parser.add_argument("--lang", default="en-us")
    parser.add_argument("--output", dest="out_file", default="")
    parser.add_argument("--direct", action="store_true", help="Skip worker and run in-process")
    args = parser.parse_args()

    if args.serve:
        run_server()
        return

    text = sys.stdin.read()
    if not text.strip():
        sys.stderr.write("Narration text is empty\n")
        sys.exit(1)
    if not args.out_file:
        sys.stderr.write("--output is required\n")
        sys.exit(1)

    payload = {
        "text": text,
        "voice": args.voice,
        "speed": args.speed,
        "lang": args.lang,
        "out_file": args.out_file,
    }

    if not args.direct and ensure_worker_and_synth(payload):
        return

    # Direct in-process fallback
    from kokoro_onnx import Kokoro
    kokoro = Kokoro(MODEL_PATH, VOICES_PATH)
    synthesize_to_wav(kokoro, text, args.voice, args.speed, args.lang, args.out_file)


if __name__ == "__main__":
    main()
