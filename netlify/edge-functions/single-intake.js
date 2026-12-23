const valid=new Set(['https://travelk.shop','https://www.travelk.shop']);
const endpoint='https://ecvpxpohnbytvjfkajpd.supabase.co/functions/v1/travelk-web-intake';
export function gateway(env,send=fetch){return async req=>{
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 const origin=req.headers.get('origin');
 if(env.enabled!=='reviewed-release'||typeof env.secret!=='string'||env.secret.length<40||!env.publicKey)return reply(503,{error:'Приём пока закрыт'});
 if(!valid.has(origin)||new URL(req.url).origin!==origin||req.method!=='POST')return reply(403,{error:'Недопустимый запрос'});
 const path=new URL(req.url).pathname;if(!['/v1/cart','/v1/leads'].includes(path))return reply(404,{error:'Нет маршрута'});
 const idem=req.headers.get('idempotency-key');if(!idem||!/^[A-Za-z0-9_-]{24,96}$/.test(idem))return reply(400,{error:'Проверьте заявку'});
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(415,{error:'Недопустимый тип'});
 let body;try{const reader=req.body.getReader(),chunks=[];let size=0;while(true){const c=await reader.read();if(c.done)break;size+=c.value.length;if(size>8192){await reader.cancel();throw Error()}chunks.push(c.value)}body=new Uint8Array(size);let i=0;for(const c of chunks){body.set(c,i);i+=c.length}}catch(_){return reply(400,{error:'Проверьте заявку'})}
 try{
 const res=await send(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','Idempotency-Key':idem,'Origin':origin,'x-travelk-gateway-secret':env.secret,'apikey':env.publicKey,'Authorization':'Bearer '+env.publicKey},body});
 const data=await res.json();if(!res.ok)return reply([400,409,429].includes(res.status)?res.status:503,{error:'Запись не подтверждена'});
 if(data?.ok!==true||!/^TK-[A-F0-9]{12}$/.test(data.receipt))return reply(503,{error:'Запись не подтверждена'});
 return reply(200,data);
 }catch(_){return reply(503,{error:'Запись не подтверждена'})}
}}

export default req=>gateway({enabled:Netlify.env.get('TK_INTAKE_RELEASE'),secret:Netlify.env.get('TK_GATEWAY_SECRET'),publicKey:Netlify.env.get('TK_SUPABASE_PUBLIC_KEY')})(req);
export const config={path:'/v1/leads',rateLimit:{windowLimit:15,windowSize:60,aggregateBy:["ip","domain"]}};
