"""Downloads a video's audio with yt-dlp, transcribes it with Groq's free Whisper API,
and sends the text back to the Personal Watchlist app.

Always reports back (with an error message if something fails) so the app can still
write a report from the title and description."""
import glob
import os
import subprocess
import sys
import tempfile

import requests

VIDEO_ID = os.environ["VIDEO_ID"]
VIDEO_URL = os.environ["VIDEO_URL"]
APP_URL = os.environ["APP_URL"].rstrip("/")
WORKER_SECRET = os.environ["WORKER_SECRET"]
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
COOKIES_TXT = os.environ.get("COOKIES_TXT", "")
CHUNK_SECONDS = 900  # 15 minutes per piece keeps every file far below Groq's 25 MB limit


def report(transcript: str = "", error: str = "") -> None:
    r = requests.post(
        f"{APP_URL}/api/worker/transcript",
        json={"id": VIDEO_ID, "transcript": transcript, "error": error},
        headers={"authorization": f"Bearer {WORKER_SECRET}"},
        timeout=60,
    )
    print("Reported back to app:", r.status_code)


def run(cmd: list[str]) -> None:
    print("$", " ".join(cmd[:4]), "...")
    subprocess.run(cmd, check=True)


def download_audio(workdir: str) -> str:
    out = os.path.join(workdir, "audio.%(ext)s")
    cmd = [
        "yt-dlp", "--no-playlist", "-f", "bestaudio/best", "-x", "--audio-format", "mp3",
        "--postprocessor-args", "ffmpeg:-ac 1 -ar 16000 -b:a 32k",
        "-o", out, VIDEO_URL,
    ]
    if COOKIES_TXT.strip():
        cookie_path = os.path.join(workdir, "cookies.txt")
        with open(cookie_path, "w") as f:
            f.write(COOKIES_TXT)
        cmd[1:1] = ["--cookies", cookie_path]
    run(cmd)
    return os.path.join(workdir, "audio.mp3")


def split(audio: str, workdir: str) -> list[str]:
    pattern = os.path.join(workdir, "part%03d.mp3")
    run(["ffmpeg", "-loglevel", "error", "-i", audio, "-f", "segment",
         "-segment_time", str(CHUNK_SECONDS), "-c", "copy", pattern])
    return sorted(glob.glob(os.path.join(workdir, "part*.mp3")))


def transcribe(path: str) -> str:
    for attempt in range(3):
        with open(path, "rb") as f:
            r = requests.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"authorization": f"Bearer {GROQ_API_KEY}"},
                files={"file": (os.path.basename(path), f, "audio/mpeg")},
                data={"model": "whisper-large-v3-turbo", "response_format": "json"},
                timeout=300,
            )
        if r.status_code == 429:  # free-tier rate limit: wait and retry
            import time
            time.sleep(20 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.json().get("text", "").strip()
    raise RuntimeError("Groq rate limit: try again in a few minutes")


def main() -> None:
    if not GROQ_API_KEY:
        report(error="GROQ_API_KEY secret is missing")
        return
    try:
        with tempfile.TemporaryDirectory() as workdir:
            audio = download_audio(workdir)
            parts = split(audio, workdir)
            if not parts:
                raise RuntimeError("No audio was produced")
            texts = [transcribe(p) for p in parts]
        text = " ".join(t for t in texts if t).strip()
        if not text:
            raise RuntimeError("The transcript was empty (no speech detected)")
        report(transcript=text)
    except Exception as e:  # noqa: BLE001 - always report back
        print("FAILED:", e, file=sys.stderr)
        report(error=str(e)[:400])


if __name__ == "__main__":
    main()
