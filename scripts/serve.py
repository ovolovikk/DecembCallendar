"""Dev server without caching: python3 scripts/serve.py [port]
If the port is busy, the next free one is used. Prints the URL to open."""
import errno
import http.server
import os
import sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


class NoCache(http.server.SimpleHTTPRequestHandler):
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
