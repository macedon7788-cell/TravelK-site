#!/usr/bin/env python3
"""Rebuild site preview from current owner-editable data. Never copy credential files."""
from pathlib import Path
import html,importlib.util,json,re,shutil,subprocess,sys,tempfile
ROOT=Path(__file__).resolve().parent.parent
HERE=Path(__file__).resolve().parent
OUT=ROOT/'_preview'
if OUT.exists(): shutil.rmtree(OUT)
with tempfile.TemporaryDirectory(prefix='travelk-build-') as tmp:
 generated=Path(tmp)/'generated'
 spec=importlib.util.spec_from_file_location('original_build',ROOT/'build.py')
 mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
 mod.OUT=str(generated)
 mod.STATIC=[name for name in mod.STATIC if name!='admin']
 # data/site.json is the single owner-editable contact source.
 site=json.loads((ROOT/'data'/'site.json').read_text())
 raw_wa=str(site.get('wa','')).strip()
 if not re.fullmatch(r'\+?[0-9 ()-]+',raw_wa):raise SystemExit('Invalid WhatsApp setting')
 wa=re.sub(r'[^0-9]','',raw_wa)
 tg=str(site.get('tg','')).strip().removeprefix('@')
 if not re.fullmatch(r'[1-9][0-9]{7,14}',wa):raise SystemExit('WhatsApp must be international digits')
 if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{4,31}',tg):raise SystemExit('Invalid Telegram username')
 original_swap=mod.contacts_swap
 def normalized_swap(text,settings):
  return original_swap(text,{**settings,'wa':wa,'tg':tg})
 mod.contacts_swap=normalized_swap
 mod.main()
 subprocess.run([sys.executable,str(HERE/'prepare-site.py'),str(generated),str(OUT),'--origin','https://preview.travelk.shop','--policy','release-cart-v1'],check=True)
for name in ('cart-model.mjs','cart-ui.mjs','cart-ui.css','site-intake.js','messenger-link.js'):
 shutil.copyfile(HERE/name, OUT/'assets'/name)
catalog=json.loads((OUT/'catalog-allowlist.json').read_text())
# Rebuild catalog names from current content, not copied HTML.
(OUT/'assets'/'cart-catalog.mjs').write_text('export default '+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n')
for f in OUT.rglob('*.html'):
 s=f.read_text()
 s=s.replace('content="https://preview.travelk.shop"','content="same-origin"')
 s=s.replace('</head>',f'<meta name="travelk-whatsapp" content="{html.escape(wa,quote=True)}"><meta name="travelk-telegram" content="{html.escape(tg,quote=True)}"><script src="/assets/messenger-link.js" defer></script><link rel="stylesheet" href="/assets/cart-ui.css"></head>',1)
 s=s.replace('</body>','<script type="module" src="/assets/cart-ui.mjs"></script></body>',1)
 f.write_text(s)
(OUT/'admin').mkdir();shutil.copyfile(ROOT/'admin'/'index.html',OUT/'admin'/'index.html')
(OUT/'crm').mkdir();(OUT/'crm'/'index.html').write_text('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Travel&K CRM</title><h1>CRM</h1><p>Тестовая копия. Реальные заявки отключены.</p><a href="https://travelk-crm.vercel.app">Действующая CRM</a></html>')
(OUT/'politika'/'index.html').write_text('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Travel&K</title><h1>Политика на проверке</h1><p>Реальные заявки на тестовой копии отключены.</p><a href="/">На главную</a></html>')
assert not list(OUT.rglob('vault.json'))
print('Private candidate built,',len(list(OUT.rglob('*.html'))),'pages')
