"""Sert l'export statique `out/` comme Cloudflare Pages : /page → page.html, sinon 404.html."""
import functools
import http.server
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'out'


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        file = super().translate_path(path).rstrip('/')
        return file + '.html' if os.path.isfile(file + '.html') else file

    def send_error(self, code, message=None, explain=None):
        if code != 404:
            return super().send_error(code, message, explain)
        body = (ROOT / '404.html').read_bytes()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # Le navigateur interrompt normalement des téléchargements en changeant de page.
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


if __name__ == '__main__':
    if not ROOT.is_dir():
        raise SystemExit('Dossier out/ absent : lance d’abord « npm run build ».')
    port = int(os.environ.get('PORT', 3000))
    print(f'http://localhost:{port}')
    Server(('127.0.0.1', port), functools.partial(Handler, directory=str(ROOT))).serve_forever()
