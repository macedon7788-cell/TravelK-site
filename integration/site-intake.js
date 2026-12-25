/* Production release candidate. No customer contacts in website fields or API payload. */
(() => {
 "use strict";
 const tag=document.querySelector('meta[name="travelk-intake-origin"]'),rule=document.querySelector('meta[name="travelk-intake-policy"]');
 if(!tag||!rule)return;
 const host=tag.content,policy=rule.content;
 const valid=host==="same-origin"&&location.origin==="https://travelk.shop"&&policy==="release-cart-v1";
 const pending=new WeakMap(),refPattern=/^[a-zA-Z0-9_-]{1,48}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 let ref="",medium="";
 try{
  const p=new URLSearchParams(location.search),candidate=p.get("ref")||"",entry=JSON.parse(localStorage.getItem("travelkCartOriginV1")||"null"),saved=entry&&entry.expires>Date.now()?entry.ref:"";
  ref=refPattern.test(saved)?saved:refPattern.test(candidate)?candidate:"";
  if(ref&&!refPattern.test(saved))localStorage.setItem("travelkCartOriginV1",JSON.stringify({ref,expires:Date.now()+90*86400000}));
  const m=sessionStorage.getItem("travelk_medium")||p.get("utm_medium")||"";
  if(["cpc","ppc","paid","paid_social","cpm","social","organic_social","affiliate","referral","partner","organic"].includes(m)){medium=m;sessionStorage.setItem("travelk_medium",m)}
 }catch(_){}
 let memoryToken;
 function token(){
  if(memoryToken)return memoryToken;
  let entry;try{entry=JSON.parse(localStorage.getItem("travelk_customer_key")||"null")}catch(_){}
  if(entry&&uuid.test(entry.key)&&entry.expires>Date.now())return memoryToken=entry.key;
  memoryToken=crypto.randomUUID();
  try{localStorage.setItem("travelk_customer_key",JSON.stringify({key:memoryToken,expires:Date.now()+90*86400000}))}catch(_){}
  return memoryToken;
 }
 const val=(f,k)=>f.elements.namedItem(k)?.value?.trim()||"";
 const page=()=>location.pathname.replace(/\/index\.html$/,"/");
 function kind(f){if(f.closest("#modal"))return "modal";if(f.closest("aside.book"))return "tour";return {"/":"home","/kontakty":"contact","/transfer":"transfer","/vizy":"visa"}[page().replace(/\/$/,"")||"/"]||"modal";}
 function notice(f,message){let n=f.querySelector("[data-intake-status]");if(!n){n=document.createElement("p");n.dataset.intakeStatus="";n.setAttribute("role","status");n.setAttribute("aria-live","polite");f.append(n)}n.textContent=message;return n;}
 function link(channel,receipt,label){
  return window.TK_MESSENGER_LINK?.(channel,"Здравствуйте! Заявка "+receipt+" — "+label+".")||null;
 }
 function showLinks(f,data){
  const msg="Здравствуйте! Заявка "+data.receipt+" — "+data.service_label+".";
  const n=notice(f,"Заявка сохранена. Чтобы мы могли ответить, нажмите «Отправить» в мессенджере. "+msg+" Это ещё не подтверждение брони.");
  const fallback=document.createElement("textarea");fallback.value=msg;fallback.readOnly=true;fallback.setAttribute("aria-label","Текст заявки для копирования");n.append(fallback);
  const copy=document.createElement("button");copy.type="button";copy.textContent="Скопировать заявку";copy.className="btn ghost";copy.onclick=async()=>{try{await navigator.clipboard.writeText(msg);copy.textContent="Скопировано"}catch(_){fallback.focus();fallback.select();copy.textContent="Текст выделен, скопируйте его"}};n.append(copy);
  for(const [channel,title] of [["wa","Открыть WhatsApp"],["tg","Открыть Telegram"]]){
   const a=document.createElement("a");const href=link(channel,data.receipt,data.service_label);if(!href)continue;a.href=href;a.textContent=title;a.className="btn";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";n.append(" ",a);
  }
 }
 async function send(f,event){
  if(!valid)return notice(f,"Приём заявок не настроен. Ничего не отправлено.");
  const check=f.elements.namedItem("intake_consent"),buttons=Array.from(f.querySelectorAll('button[type="submit"]'));
  if(!check||!check.checked||!f.reportValidity())return notice(f,"Проверьте данные и согласие.");
  const channel=event.submitter?.value==="wa"?"wa":"tg";
  if(!window.TK_MESSENGER_LINK?.(channel,""))return notice(f,"Контакт менеджера не настроен.");
  if(!window.confirm("Travel&K консультирует по экскурсиям. Экскурсию проводит тайский организатор, оплату получает он. Данные для бронирования передаются организатору. Отправка заявки не подтверждает бронирование. Продолжить?"))return;
  let s=pending.get(f);if(!s){try{const old=JSON.parse(localStorage.getItem("travelkSingleLastV1")||"null");s=old?.expires>Date.now()&&typeof old.body==="string"&&uuid.test(old.key)?old:{}}catch(_){s={}}pending.set(f,s)}
  if(s.pending)return;
  const p={client_token:token(),page:page(),form_kind:kind(f),tour:val(f,"tour"),date:val(f,"date"),adults:val(f,"adults")||"2",kids:val(f,"kids")||"0",ref,guide_code:"",consent:true,policy,utm:medium?{utm_medium:medium}:{},website:val(f,"website")};
  const body=JSON.stringify(p);
  if(s.done&&s.body===body&&/^TK-[A-F0-9]{12}$/.test(s.done.receipt)&&typeof s.done.service_label==="string"&&s.done.service_label.length<=160){showLinks(f,s.done);location.assign(link(channel,s.done.receipt,s.done.service_label));return;}
  if(s.body!==body){s.body=body;s.key=crypto.randomUUID();s.done=null;s.expires=Date.now()+30*86400000;}
  const remember=()=>{try{localStorage.setItem("travelkSingleLastV1",JSON.stringify({body:s.body,key:s.key,done:s.done,expires:s.expires}))}catch(_){}};
  remember();
  s.pending=true;buttons.forEach(b=>b.disabled=true);
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),12000);
  notice(f,"Сохраняем заявку…");
  try{
   const r=await fetch("/v1/leads",{method:"POST",redirect:"error",credentials:"same-origin",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json","Idempotency-Key":s.key},signal:ac.signal,body});
   const data=await r.json();
   if(!r.ok||data?.ok!==true||!/^TK-[A-F0-9]{12}$/.test(data.receipt)||typeof data.service_label!=="string"||!data.service_label||data.service_label.length>160)return notice(f,"Сохранение не подтверждено. Повторите без изменений.");
   s.done={receipt:data.receipt,service_label:data.service_label};remember();showLinks(f,s.done);location.assign(link(channel,data.receipt,data.service_label));
  }catch(_){if(!s.done)notice(f,"Сохранение не подтверждено. Повторите без изменений.");}
  finally{clearTimeout(timer);s.pending=false;buttons.forEach(b=>b.disabled=false);}
 }
 window.TK_LEAD_INTAKE=Object.freeze({handle(form,event){event.preventDefault();send(form,event).catch(()=>notice(form,"Сохранение не подтверждено."));}});
})();
