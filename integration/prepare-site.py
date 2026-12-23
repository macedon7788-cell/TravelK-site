"""Create a separate opt-in staging copy of the already-generated static site."""
import argparse
import hashlib
import html
import re
import shutil
from collections import Counter
import json
from pathlib import Path

def main():
    p=argparse.ArgumentParser()
    p.add_argument('generated',type=Path); p.add_argument('preview',type=Path)
    p.add_argument('--origin',required=True);p.add_argument('--policy',required=True);p.add_argument('--qa-local',action='store_true')
    a=p.parse_args()
    src=a.generated.resolve();dst=a.preview.resolve()
    if dst==src or dst.is_relative_to(src) or dst.exists():
        raise SystemExit('Preview must be a new separate directory.')
    if not (re.fullmatch(r'https://[a-z0-9-]+\.travelk\.shop',a.origin) or (a.qa_local and re.fullmatch(r'http://127\.0\.0\.1:[0-9]{4,5}',a.origin))) or not re.fullmatch(r'[a-zA-Z0-9._-]{1,48}',a.policy):
        raise SystemExit('Specify an approved TravelK HTTPS subdomain and policy revision.')
    app=src/'assets/app.js'
    if not app.is_file() or not (src/'index.html').is_file():
        raise SystemExit('First run build.py from the original repo.')
    base_js=app.read_text(encoding='utf8')
    anchor='n.addEventListener("submit",function(a){'
    if base_js.count(anchor)!=1:raise SystemExit('Unexpected submit handler, review source first.')
    # A missing or failed intake script can never fall through to Telegram when the marker exists.
    lead='''if(e('meta[name="travelk-intake-origin"]')){a.preventDefault();if(window.TK_LEAD_INTAKE){window.TK_LEAD_INTAKE.handle(n,a);return}if(!e("[data-intake-status]",n)){var x=document.createElement("p");x.dataset.intakeStatus="";x.setAttribute("role","status");x.textContent="Приём заявок недоступен. Ничего не отправлено.";n.append(x)}return;}'''
    forms=re.compile(r'<form\b[^>]*class="form"')
    tracking=re.compile(r'<!-- Yandex.Metrika counter -->.*?<!-- /Yandex.Metrika counter -->',re.S)
    px=re.compile(r'<noscript\b[^>]*>(?:(?!</noscript>).)*?(?:mc\.yandex\.(?:ru|com))(?:(?!</noscript>).)*?</noscript>',re.S|re.I)
    adapter=Path(__file__).with_name('site-intake.js')
    cache=hashlib.sha256(adapter.read_bytes()).hexdigest()[:9]
    changes={}
    catalog={}
    allowed={'Экскурсия','Общая заявка','Главная','Обратная связь','Трансфер','Виза','Визовые услуги'}
    for f in src.rglob('*.html'):
        if f.relative_to(src).parts[0]=='admin':continue
        raw=f.read_text(encoding='utf8')
        allowed.update(html.unescape(x).strip() for x in re.findall(r'data-open="([^"]+)"',raw) if x.strip())
        hidden=re.findall(r'<input type="hidden" name="tour" value="([^"]+)">',raw)
        allowed.update(html.unescape(x).strip() for x in hidden)
        if hidden:catalog['/'+str(f.relative_to(src)).removesuffix('index.html')]=html.unescape(hidden[0])
    allowed=sorted(x for x in allowed if 0<len(x)<=160)
    catalog['allowed']=allowed
    def rewrite_form(m):
        form=m.group()
        form=re.sub(r'<label>[^<]*<(?:input|textarea)\b[^>]*name="(?:name|contact|hotel|comment|promo)"[^>]*>(?:[^<]*</textarea>)?</label>','',form)
        form=re.sub(r'<div class="row">\s*</div>','',form)
        def selection(x):
            preset=html.unescape(re.search(r'value="([^"]*)"',x.group()).group(1)) if re.search(r'value="([^"]*)"',x.group()) else ''
            return '<label>Выберите услугу<select name="tour">'+''.join('<option value="'+html.escape(v)+'"'+(' selected' if v==(preset or 'Общая заявка') else '')+'>'+html.escape(v)+'</option>' for v in allowed)+'</select></label>'
        form=re.sub(r'<label>[^<]*<input\b[^>]*name="tour"[^>]*></label>',selection,form)
        form=re.sub(r'<small>.*?</small>','',form,flags=re.S)
        form=re.sub(r'<button\b[^>]*type="submit"[^>]*>.*?</button>','<label><input type="checkbox" name="intake_consent" required> Согласен(на) сохранить заявку и код для учёта гида на 90 дней. Контакт передаю сам в мессенджере.</label><button class="btn wide" type="submit" value="wa">Связаться в WhatsApp</button><button class="btn wide" type="submit" value="tg">Связаться в Telegram</button>',form,flags=re.S)
        form=re.sub(r'<div class="ok">.*?</div>','<div class="ok"></div>',form,flags=re.S)
        if re.search(r'name="(?:name|contact|hotel|comment|promo)"',form):raise SystemExit('Personal data field remains')
        return form

    stats=Counter()
    for f in src.rglob('*.html'):
        rel=f.relative_to(src)
        if rel.parts[0]=='admin':continue
        source=f.read_text(encoding='utf8')
        if not forms.search(source): continue
        if source.count('</head>')!=1 or not re.search(r'<script src="[^"]*assets/app\.js[^"]*" defer>',source):
            raise SystemExit(f'Unrecognized generated page: {rel}')
        page=px.sub('',tracking.sub('',source))
        page=re.sub(r'<form\b[^>]*class="form".*?</form>',rewrite_form,page,flags=re.S)
        if re.search(r'mc\.yandex\.(?:ru|com)|\bwebvisor\s*:',page,re.I):
            raise SystemExit(f'Unexpected analytics literal in {rel}; stopping before write.')
        settings=f'<meta name="travelk-intake-origin" content="{html.escape(a.origin)}"><meta name="travelk-intake-policy" content="{html.escape(a.policy)}">'
        page=page.replace('</head>',settings+'</head>',1)
        page=re.sub(r'(<script src="([^"]*)assets/app\.js[^"]*" defer>)',
                    lambda m:f'<script src="{m[2]}assets/site-intake.js?v={cache}" defer></script>' + f'<script src="{m[2]}assets/app.js?v={cache}" defer>',page,count=1)
        stats['pages']+=1;stats['forms']+=len(forms.findall(source));changes[rel]=page
    if not changes:raise SystemExit('No public forms found.')
    shutil.copytree(src,dst,ignore=shutil.ignore_patterns('admin'))
    # A preview is not a production Pages deployment; don't bind the custom domain.
    (dst/'CNAME').unlink(missing_ok=True)
    (dst/'robots.txt').write_text('User-agent: *\nDisallow: /\n',encoding='utf8')
    (dst/'assets/app.js').write_text(base_js.replace(anchor,anchor+lead,1),encoding='utf8')
    shutil.copyfile(adapter,dst/'assets/site-intake.js')
    for path,s in changes.items():(dst/path).write_text(s,encoding='utf8')
    (dst/'catalog-allowlist.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2))
    print(f"Preview only: {stats['pages']} pages, {stats['forms']} forms.")
if __name__=='__main__':main()
