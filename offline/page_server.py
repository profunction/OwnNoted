"""Serves the built page on this computer. Handing a file this large to the browser through Playwright takes half a minute."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def serve():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()
    return f"http://localhost:{server.server_port}/OwnNoted.html"
