const guid=/^[A-Za-z0-9_-]{1,48}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function createCart(storage,catalog,now=()=>Date.now(),random=()=>crypto.randomUUID()){
 const day=86400000, safeGet=k=>{try{return JSON.parse(storage.getItem(k)||'null')}catch(_){return null}}, put=(k,v)=>{try{storage.setItem(k,JSON.stringify(v))}catch(_){}};
 let c=safeGet('travelkCartV1');
 if(!c||c.expires<=now()||!Array.isArray(c.items))c={items:[],expires:now()+30*day};
 const normalized=(v,min,max)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):min;
 function validate(x){if(!x||!Object.hasOwn(catalog,x.page))return null;return {page:x.page,date:typeof x.date==='string'&&/^(?:\d{4}-\d{2}-\d{2})?$/.test(x.date)?x.date:'',adults:normalized(x.adults,1,30),kids:normalized(x.kids,0,20)}}
 c.items=c.items.map(validate).filter(Boolean).slice(0,10);
 function save(){c.expires=now()+30*day;put('travelkCartV1',c)}
 let token=safeGet('travelk_customer_key');
 if(!token||!uuid.test(token.key)||token.expires<=now()){token={key:random(),expires:now()+90*day};put('travelk_customer_key',token)}
 let origin=safeGet('travelkCartOriginV1');
 if(!origin||origin.expires<=now())origin={ref:'',expires:now()+90*day};
 function captureRef(candidate){
  if(!origin.ref&&guid.test(candidate||'')){origin={ref:candidate,expires:now()+90*day};put('travelkCartOriginV1',origin)}
  return origin.ref;
 }
 function add(x){let next=validate(x);if(!next)return false;let i=c.items.findIndex(q=>q.page===next.page);if(i>=0)c.items[i]=next;else if(c.items.length<10)c.items.push(next);else return false;save();return true}
 function clear(){c.items=[];last=null;put('travelkCartLastV1',null);save()}
 function remove(page){c.items=c.items.filter(x=>x.page!==page);save();}
 function entries(){return c.items.map(x=>({...x,service_label:catalog[x.page]}))}
 let last=safeGet('travelkCartLastV1');
 const media={cpc:'advertising',ppc:'advertising',paid:'advertising',paid_social:'advertising',cpm:'advertising',social:'social',organic_social:'social',affiliate:'partner',referral:'partner',partner:'partner',organic:'organic'};
 function requestBody(policy,medium=''){return {client_token:token.key,ref:origin.ref,manual:'',source:Object.hasOwn(media,medium)?media[medium]:'direct',utm:Object.hasOwn(media,medium)?{utm_medium:medium}:{},consent:true,policy,items:c.items.map(x=>({...x}))}}
 function sameCart(a,b){if(!a||!b)return false;const {source:sa,utm:ua,...ra}=a,{source:sb,utm:ub,...rb}=b;return JSON.stringify(ra)===JSON.stringify(rb)}
 function previous(){try{return last?.raw?JSON.parse(last.raw):null}catch(_){return null}}
 function request(policy,medium=''){let body=requestBody(policy,medium);const old=previous();
  if(last?.expires>now()&&sameCart(old,body)){body=old}
  else if(!last?.expires&&sameCart(old,body)){body=old;last.expires=now()+30*day}
  else last={raw:JSON.stringify(body),idem:random(),expires:now()+30*day};
  put('travelkCartLastV1',last);return {body,idem:last.idem}
 }
 function saved(policy){const old=previous();if(!last?.receipt||last.expires<=now()||!sameCart(old,requestBody(policy)))return null;try{return {receipt:last.receipt,message:confirmed(last.receipt,last.items)}}catch(_){return null}}
 function remember(req,receipt,items){const message=confirmed(receipt,items);if(last?.idem!==req.idem||!sameCart(previous(),req.body))throw Error('request mismatch');last.receipt=receipt;last.items=items.map(x=>({service_label:x.service_label,date:x.date,adults:x.adults,kids:x.kids}));put('travelkCartLastV1',last);return message}
 function confirmed(receipt,items){if(!/^TK-[A-F0-9]{12}$/.test(receipt)||!Array.isArray(items)||items.length!==c.items.length||items.some((x,i)=>x.service_label!==catalog[c.items[i].page]||Number(x.adults)!==c.items[i].adults||Number(x.kids)!==c.items[i].kids||(x.date||'')!==c.items[i].date))throw Error('cart mismatch');return 'Здравствуйте! Заявка '+receipt+'\n'+items.map((x,i)=>(i+1)+'. '+x.service_label+(x.date?' — '+x.date:'')+'; взрослых: '+x.adults+', детей: '+x.kids).join('\n')}
 return {add,remove,clear,entries,captureRef,request,confirmed,remember,saved};
}
