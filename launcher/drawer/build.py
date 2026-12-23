#!/usr/bin/env python3
"""Put the drawer into one file (push/drawer/index.html), as Glasshouse's app installer takes it."""
import base64, os, re, shutil, sys
here = os.path.dirname(os.path.abspath(__file__)); home = os.path.join(here, '..', 'home'); out = os.path.join(here, '..', 'push', 'drawer')
read = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
html = read(here, 'drawer.html')
font = re.search(r'url\((\S+?\.woff2)\)', html).group(1)
html = html.replace(font, 'data:font/woff2;base64,' + base64.b64encode(open(os.path.join(home, font), 'rb').read()).decode())
html = html.replace('<script src="tiles.js"></script>', '<script>\n' + read(home, 'tiles.js') + '</script>')
html = html.replace('<script src="drawer.js"></script>', '<script>\n' + read(here, 'drawer.js') + '</script>')
info = read(here, 'appinfo.json'); own = re.search(r'"id": "([^"]+)"', info).group(1)
# Glasshouse lets a button open only an app that is listed. In LG's input picker's place (webOS 11) it needn't be.
if len(sys.argv) > 1: info = info.replace(own, sys.argv[1]).replace('"visible": true', '"visible": false')
shutil.rmtree(out, ignore_errors=True); os.makedirs(os.path.join(out, 'assets'))
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(out, 'appinfo.json'), 'w', encoding='utf-8').write(info)
open(os.path.join(out, 'packageinfo.json'), 'w', encoding='utf-8').write('{ "id": "%s", "version": "1.0.0", "app": "%s" }\n' % (own, own))
for name in ('icon80.png', 'icon130.png'): shutil.copy(os.path.join(home, 'icon.png'), os.path.join(out, 'assets', name))
