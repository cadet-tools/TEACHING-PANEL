"""WriteVibe dūmu tests: lietotne ielādējas, visas lapas atveras bez JS kļūdām,
darba fails tiek analizēts, “Aizstāvēšana” un “Avotu pārbaude” strādā.
Lietošana:  python tests/run.py      (izeja 1, ja kāda pārbaude neizdodas)
"""
import asyncio, os, sys, threading, functools, http.server, socketserver, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'tests', 'fixtures', 'WriteVibe_testa_darbs.pdf')
PORT = 8798
LOCAL = {'pdf.min.js': '/tmp/libs/node_modules/pdfjs-dist/build/pdf.min.js', 'pdf.worker.min.js': '/tmp/libs/node_modules/pdfjs-dist/build/pdf.worker.min.js'}


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


async def route(r):
    u = r.request.url
    if '127.0.0.1' in u: return await r.continue_()
    n = u.split('/')[-1].split('?')[0]
    if 'cdnjs.cloudflare.com' in u:
        if n in LOCAL and os.path.exists(LOCAL[n]): return await r.fulfill(path=LOCAL[n], content_type='application/javascript')
        return await r.continue_()  # CI vidē — no interneta
    return await r.abort()  # Google, analītika u.c. testā nav vajadzīgi


async def run():
    from playwright.async_api import async_playwright
    fails = []
    async with async_playwright() as p:
        exe = os.environ.get('CHROME')
        b = await p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}); await ctx.route('**/*', route)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{PORT}/privacy.html')
        await pg.evaluate("localStorage.clear();localStorage.setItem('terminalis_v5',JSON.stringify({localMode:true,hintsSeen:{}}))")
        await pg.goto(f'http://127.0.0.1:{PORT}/#darbs'); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.getElementById('gate')?.remove()")
        await pg.set_input_files('#file-work', PDF); await pg.wait_for_timeout(9000)
        units = await pg.evaluate("WORK && WORK.units ? WORK.units.length : 0")
        if not units: fails.append('darba fails netika analizēts')
        pages = await pg.evaluate("Object.keys(PAGES)")
        for pid in pages:
            await pg.evaluate(f"location.hash='#{pid}'"); await pg.wait_for_timeout(350)
            ok = await pg.evaluate(f"current === '{pid}' && document.querySelector('#main').innerText.length > 40")
            if not ok: fails.append('lapa neatveras: ' + pid)
        await pg.evaluate("location.hash='#aizstavesana'"); await pg.wait_for_timeout(500)
        q = await pg.evaluate("document.querySelectorAll('.def-q').length")
        if q < 3: fails.append(f'Aizstāvēšana: tikai {q} jautājumi')
        await pg.evaluate("location.hash='#parbaude'"); await pg.wait_for_timeout(500)
        if not await pg.evaluate("!!document.querySelector('#rc-host .rc-run')"): fails.append('Avotu pārbaude: nav pogas “Vai avoti eksistē”')
        await b.close()
    if errs: fails += ['JS kļūda: ' + e for e in errs[:10]]
    return fails, units, len(pages)


def main():
    srv = serve()
    try:
        fails, units, n = asyncio.run(run())
    finally:
        srv.shutdown()
    print(f'Darba vienības: {units}, lapas: {n}')
    for f in fails: print('KĻŪDA:', f)
    print('OK' if not fails else f'{len(fails)} kļūdas')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
