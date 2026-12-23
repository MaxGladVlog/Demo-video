"""Render the film: python tools/render.py [--frames 0,90,600] [--scale 1|2] [--workers N] [--keep]

Every frame is the average of several sub-frame samples (180-degree shutter), which gives real motion blur.
"""
import argparse
import asyncio
import functools
import http.server
import json
import os
import shutil
import subprocess
import threading
import time

import cv2
import numpy as np
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BUILD = f"{ROOT}/build"
FPS = 60
SHUTTER = 0.5
WINDOWS = os.name == "nt"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256

    def handle_error(self, *a):
        pass


def find_chrome():
    options = [os.environ.get("CHROME"), shutil.which("google-chrome"), shutil.which("chromium"),
               r"C:\Program Files\Google\Chrome\Application\chrome.exe"]
    return next(p for p in options if p and os.path.exists(p))


def find_ffmpeg():
    if shutil.which("ffmpeg"):
        return "ffmpeg"
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def merge(shots, path):
    acc = None
    for s in shots:
        im = cv2.imdecode(np.frombuffer(s, np.uint8), cv2.IMREAD_COLOR)
        acc = im.astype(np.uint16) if acc is None else cv2.add(acc, im, dtype=cv2.CV_16U)
    out = cv2.convertScaleAbs(acc, alpha=1 / len(shots)) if len(shots) > 1 else im
    ok, data = cv2.imencode(".jpg", out, [cv2.IMWRITE_JPEG_QUALITY, 96])
    with open(path + ".tmp", "wb") as f:
        f.write(data)
    os.replace(path + ".tmp", path)


async def worker(pw, url, queue, a, out, state):
    args = ["--force-color-profile=srgb", "--disable-lcd-text"]
    if WINDOWS:
        args += ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--force_high_performance_gpu"]
    br = await pw.chromium.launch(executable_path=find_chrome(), args=args)
    pg = await br.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=a.scale)
    pg.on("pageerror", lambda e: print("PAGE ERROR", e, flush=True))
    await pg.goto(url)
    await pg.evaluate("window.ready")
    while not queue.empty():
        f = queue.get_nowait()
        path = f"{out}/{f:05d}.jpg"
        if not os.path.exists(path):
            n = 1 if a.still else await pg.evaluate("f => window.samples(f)", f)
            shots = []
            for i in range(n):
                await pg.evaluate("f => window.seek(f)", f + SHUTTER * i / n)
                shots.append(await pg.screenshot(type="jpeg", quality=98))
            await asyncio.to_thread(merge, shots, path)
        state["done"] += 1
        if state["done"] % 50 == 0:
            print(f"{state['done']}/{state['total']} frames, {time.time() - state['t0']:.0f} s", flush=True)
    await br.close()


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames")
    ap.add_argument("--scale", type=float, default=2)
    ap.add_argument("--workers", type=int, default=2)
    ap.add_argument("--still", action="store_true", help="skip motion blur")
    ap.add_argument("--keep", action="store_true", help="resume an interrupted render")
    a = ap.parse_args()
    os.makedirs(BUILD, exist_ok=True)
    out = f"{BUILD}/stills" if a.frames else f"{BUILD}/frames"
    if not a.keep:
        shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out, exist_ok=True)
    srv = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/comp/index.html"
    async with async_playwright() as pw:
        br = await pw.chromium.launch(executable_path=find_chrome())
        pg = await br.new_page()
        await pg.goto(url)
        ev = await pg.evaluate("window.EVENTS")
        await br.close()
        with open(f"{BUILD}/events.json", "w") as f:
            json.dump(ev, f)
        frames = [int(x) for x in a.frames.split(",")] if a.frames else range(round(ev["duration"] * FPS))
        q = asyncio.Queue()
        for f in frames:
            q.put_nowait(f)
        state = {"done": 0, "total": len(frames), "t0": time.time()}
        await asyncio.gather(*[worker(pw, url, q, a, out, state) for _ in range(min(a.workers, len(frames)))])
    if a.frames:
        return
    os.makedirs(f"{ROOT}/dist", exist_ok=True)
    name = "film_4k60.mp4" if a.scale == 2 else "film_1080p60.mp4"
    subprocess.run([find_ffmpeg(), "-y", "-v", "error", "-framerate", str(FPS), "-i", f"{out}/%05d.jpg", "-i", f"{ROOT}/audio/soundtrack.wav",
                    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium",
                    "-crf", "16", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", f"{ROOT}/dist/{name}"], check=True)


asyncio.run(main())
