"""Dev server without caching: python3 scripts/serve.py [port]
If the port is busy, the next free one is used. Prints the URL to open."""
import errno
import http.server
import os
import sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


LEVEL_FOLDERS = ("/intermediate/", "/advanced/")


class NoCache(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # Same page the Pages build puts in these folders: index.html with <base href="../">.
        path = self.path.split("?", 1)[0]
        if path + "/" in LEVEL_FOLDERS:
            self.send_response(301)
            self.send_header("Location", path + "/" + self.path[len(path):])
            self.end_headers()
            return
        if path in LEVEL_FOLDERS:
            with open("index.html", "rb") as f:
                body = f.read().replace(b"<head>", b'<head>\n<base href="../">', 1)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        rng = self.headers.get("Range", "")
        if rng.startswith("bytes=") and path.endswith(".mp4"):
            return self.send_range(path, rng)
        super().do_GET()

    def send_range(self, path, rng):
        # Videos need byte ranges to seek (GitHub Pages answers them too).
        file = self.translate_path(path)
        if not os.path.isfile(file):
            return self.send_error(404)
        size = os.path.getsize(file)
        a, _, b = rng[6:].split(",")[0].partition("-")
        start = int(a) if a else max(0, size - int(b))
        end = min(int(b), size - 1) if a and b else size - 1
        if start >= size:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return
        self.send_response(206)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        with open(file, "rb") as f:
            f.seek(start)
            self.wfile.write(f.read(end - start + 1))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # keep the terminal quiet


start = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
for port in range(start, start + 20):
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCache)
        break
    except OSError as e:
        if e.errno != errno.EADDRINUSE:
            raise
        print(f"Port {port} is busy, trying {port + 1}…")
else:
    sys.exit(f"No free port between {start} and {start + 19}.")

print(f"Calendar running: http://localhost:{port}/?teacher=1   (Ctrl+C to stop)", flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nStopped.")
