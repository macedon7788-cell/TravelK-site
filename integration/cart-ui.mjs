import {createCart} from './cart-model.mjs';
import catalog from './cart-catalog.mjs';
const stage=false;
const allowedOrigin=location.origin==='https://travelk.shop';
const path=location.pathname.replace(/\/index\.html$/,'/');
const realCatalog=Object.fromEntries(Object.entries(catalog).filter(([k])=>k.startsWith('/ekskursii/')&&k!=='/ekskursii/kvay/'));
const cart=createCart(localStorage,realCatalog);
const params=new URLSearchParams(location.search);cart.captureRef(params.get('ref'));
let medium='';try{const known=['cpc','ppc','paid','paid_social','cpm','social','organic_social','affiliate','referral','partner','organic'];const first=sessionStorage.getItem('travelk_medium')||'';const incoming=params.get('utm_medium')||'';medium=known.includes(first)?first:known.includes(incoming)?incoming:'';if(medium)sessionStorage.setItem('travelk_medium',medium)}catch(_){}
const el=(tag,text,cls)=>{let x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const header=document.querySelector('.hdr .wrap.in');
const openBtn=el('button','Корзина','tk-cart-open');openBtn.type='button';openBtn.setAttribute('aria-label','Моя корзина экскурсий');
if(header){const burger=header.querySelector('.burger');if(burger)burger.before(openBtn);else header.append(openBtn)}else document.body.prepend(openBtn);
const pageButton=el('button','＋ В корзину','btn wide tk-cart-add');pageButton.type='button';
const book=document.querySelector('aside.book form');
let dialog=el('dialog',undefined,'tk-cart-dialog');dialog.setAttribute('aria-labelledby','tkCartTitle');document.body.append(dialog);
let activeReceipt=null;
function count(){const items=cart.entries(),n=items.length;openBtn.textContent='Корзина'+(n?' · '+n:'');for(const b of document.querySelectorAll('[data-cart-page]'))b.textContent=items.some(x=>x.page===b.dataset.cartPage)?'✓ В корзине':'＋ В корзину';}
function addPage(page,form){const amount=k=>form?.elements.namedItem(k)?.value||'';if(!cart.add({page,date:amount('date'),adults:amount('adults')||2,kids:amount('kids')||0})){pageButton.textContent='Корзина заполнена';return}activeReceipt=null;count();pageButton.textContent='✓ В корзине';render();dialog.showModal();}
if(book&&Object.hasOwn(realCatalog,path)){pageButton.dataset.cartPage=path;book.querySelector('button[type=submit]')?.before(pageButton);pageButton.onclick=()=>addPage(path,book);book.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();addPage(path,book);},true);}
// Separate buttons alongside clickable cards (never nest an interactive button inside a link).
for(const card of [...document.querySelectorAll('.cards > a.card[href]')]){
 let u;try{u=new URL(card.href);}catch(_){continue}
 if(u.origin!==location.origin||!Object.hasOwn(realCatalog,u.pathname))continue;
 const wrap=el('div',undefined,'tk-card-wrap');if(card.dataset.p)wrap.dataset.p=card.dataset.p;
 card.before(wrap);wrap.append(card);
 const b=el('button',cart.entries().some(x=>x.page===u.pathname)?'✓ В корзине':'＋ В корзину','btn ghost tk-card-add');b.type='button';b.dataset.cartPage=u.pathname;
 b.onclick=()=>{if(cart.entries().some(x=>x.page===u.pathname)){render();dialog.showModal();return;}if(cart.add({page:u.pathname,date:'',adults:2,kids:0})){activeReceipt=null;count();b.textContent='✓ В корзине';}else{b.textContent='Корзина заполнена';}};
 wrap.append(b);
}

const title=el('h2','Моя корзина');title.id='tkCartTitle';const close=el('button','Закрыть','tk-cart-close');close.type='button';close.onclick=()=>dialog.close();
function render(){
 dialog.replaceChildren();const heading=el('div',undefined,'tk-cart-heading');heading.append(title,close);dialog.append(heading);
 const items=cart.entries();if(!items.length){dialog.append(el('p','Пока пусто. Откройте экскурсию и нажмите «В корзину».'));let a=el('a','Выбрать экскурсии','btn');a.href='/ekskursii/';dialog.append(a);return;}
 dialog.append(el('p','Выбранные поездки сохраняются на этом устройстве.'));
 for(const item of items){const card=el('article',undefined,'tk-cart-row'),name=el('a',item.service_label);name.href=item.page;card.append(name);
  const fields=el('div',undefined,'tk-cart-fields');
  for(const [key,label,type,min,max] of [['date','Желаемая дата','date'],['adults','Взрослых','number',1,30],['kids','Детей','number',0,20]]){
   let l=el('label',label),input=el('input');input.type=type;input.value=item[key]??'';if(min!==undefined){input.min=min;input.max=max}
   input.onchange=()=>{cart.add({...item,[key]:input.value});activeReceipt=null;render()};l.append(input);fields.append(l);
  }
  const rm=el('button','Убрать','tk-cart-remove');rm.type='button';rm.onclick=()=>{cart.remove(item.page);activeReceipt=null;count();render()};
  card.append(fields,rm);dialog.append(card);
 }
 const back=el('button','Продолжить выбор','btn ghost');back.type='button';back.onclick=()=>dialog.close();dialog.append(back);const clear=el('button','Очистить корзину','tk-cart-remove');clear.type='button';clear.onclick=()=>{cart.clear();activeReceipt=null;count();render()};dialog.append(clear);
 const c=el('label',undefined,'tk-cart-consent'),check=el('input');check.type='checkbox';c.append(check,document.createTextNode(' Согласен(на) сохранить выбранные услуги и код гида. Контакты сообщаю самостоятельно в мессенджере.'));
 if(stage)dialog.append(el('p','Закрытая копия. Тестовая заявка с фиктивным клиентским кодом; мессенджеры не открываются.','tk-cart-warning'));
 const actions=el('div',undefined,'tk-cart-actions'),wa=el('button','Связаться в WhatsApp','btn'),tg=el('button','Связаться в Telegram','btn ghost'),status=el('p','','tk-cart-status');
 status.setAttribute('role','status');actions.append(wa,tg);dialog.append(actions,status);
 function showSaved(receipt,msg){
  activeReceipt=receipt;status.replaceChildren(el('p','Заявка сохранена. Чтобы мы могли ответить, нажмите «Отправить» в WhatsApp или Telegram.'),el('p',msg));
  const fallback=el('textarea',undefined,'tk-cart-message');fallback.value=msg;fallback.readOnly=true;fallback.setAttribute('aria-label','Текст заявки для копирования');status.append(fallback);
  const copy=el('button','Скопировать заявку','btn ghost');copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(msg);copy.textContent='Скопировано'}catch(_){fallback.focus();fallback.select();copy.textContent='Текст выделен, скопируйте его'}};status.append(copy);
  for(const [c,label] of [['wa','Открыть WhatsApp'],['tg','Открыть Telegram']]){const href=window.TK_MESSENGER_LINK?.(c,msg);if(href){const a=el('a',label,'btn');a.href=href;a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';status.append(a)}}
 }
 const prior=allowedOrigin?cart.saved('release-cart-v1'):null;if(prior)showSaved(prior.receipt,prior.message);
 let pending=false;
 async function submit(channel){
  if(!check.checked){noticeStatus.textContent='Подтвердите сохранение заявки.';return}if(pending)return;
  if(!allowedOrigin){noticeStatus.textContent='Приём заявок закрыт до запуска.';return;}
  const messenger=window.TK_MESSENGER_LINK;if(!messenger?.(channel,'')){noticeStatus.textContent='Контакт менеджера не настроен.';return;}
  const previouslySaved=cart.saved('release-cart-v1');if(previouslySaved){restoreCart();showSaved(previouslySaved.receipt,previouslySaved.message);location.assign(messenger(channel,previouslySaved.message));return;}
  const req=cart.request('release-cart-v1',medium);const body=req.body;
  pending=true;wa.disabled=tg.disabled=confirmSend.disabled=cancelNotice.disabled=true;noticeStatus.textContent='Сохраняем корзину…';
  try{
   const res=await fetch('/v1/cart',{method:'POST',headers:{'content-type':'application/json','idempotency-key':req.idem},body:JSON.stringify(body),credentials:'same-origin',referrerPolicy:'no-referrer'});
   const x=await res.json();if(!res.ok||x.ok!==true)throw Error();
   const msg=cart.remember(req,x.receipt,x.items);restoreCart();showSaved(x.receipt,msg);location.assign(messenger(channel,msg));
  }catch(_){noticeStatus.textContent='Сохранение не подтверждено. Повторите без изменений.'}
  finally{pending=false;wa.disabled=tg.disabled=confirmSend.disabled=cancelNotice.disabled=false}
 }
 let cartNodes=[],selectedChannel='wa';
 const noticeHeading=el('h2','Перед отправкой заявки');noticeHeading.id='tkCartNotice';
 const noticeCopy=el('div',undefined,'tk-cart-notice');
 noticeCopy.append(
  el('p','Travel&K помогает выбрать экскурсии и консультирует по предложениям тайских компаний.'),
  el('p','Экскурсии проводит тайский организатор. Оплата производится напрямую ему. Данные, необходимые для бронирования, передаются соответствующему организатору.'),
  el('p','Отправка корзины не является подтверждением бронирования или оплатой.')
 );
 const confirmSend=el('button','Продолжить','btn'),cancelNotice=el('button','Вернуться в корзину','btn ghost'),noticeStatus=el('p','','tk-cart-status');
 confirmSend.type=cancelNotice.type='button';noticeStatus.setAttribute('role','status');
 const noticeActions=el('div',undefined,'tk-cart-actions');noticeActions.append(confirmSend,cancelNotice);
 function restoreCart(){dialog.replaceChildren(...cartNodes);dialog.setAttribute('aria-labelledby','tkCartTitle');}
 function showNotice(channel){
  if(pending)return;
  selectedChannel=channel;cartNodes=Array.from(dialog.childNodes);check.checked=false;noticeStatus.textContent='';
  confirmSend.textContent='Понятно, продолжить в '+(channel==='wa'?'WhatsApp':'Telegram');
  dialog.setAttribute('aria-labelledby','tkCartNotice');dialog.replaceChildren(noticeHeading,noticeCopy,c);
  if(stage)dialog.append(el('p','Закрытая копия. Тестовая отправка; мессенджер не откроется.','tk-cart-warning'));
  dialog.append(noticeActions,noticeStatus);dialog.scrollTop=0;noticeHeading.tabIndex=-1;noticeHeading.focus();
 }
 cancelNotice.onclick=()=>{if(!pending){restoreCart();(selectedChannel==='wa'?wa:tg).focus()}};
 confirmSend.onclick=()=>submit(selectedChannel);
 wa.onclick=()=>showNotice('wa');tg.onclick=()=>showNotice('tg');
}
openBtn.onclick=()=>{render();dialog.showModal()};count();
