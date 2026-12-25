// Guarda o app no aparelho para abrir sem internet. Os gastos ficam por conta do Firestore.
const CACHE='meus-gastos-1';
const SDK='https://www.gstatic.com/firebasejs/11.10.0/';
const FIXOS=['./',SDK+'firebase-app-compat.js',SDK+'firebase-auth-compat.js',SDK+'firebase-firestore-compat.js'];

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FIXOS)));
});
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('meus-gastos-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));

// Página: tenta a internet primeiro (assim as atualizações chegam) e usa a cópia se demorar.
async function pagina(req){
  const c=await caches.open(CACHE);
  const rede=fetch(req,{cache:'no-cache'}).then(r=>{if(r.ok)c.put('./',r.clone());return r});
  rede.catch(()=>{});
  const copia=await c.match('./');
  if(!copia)return rede;
  try{
    const r=await Promise.race([rede,new Promise((_,x)=>setTimeout(x,3000))]);
    return r.ok?r:copia;
  }catch{return copia}
}
// Biblioteca e fontes não mudam: usa a cópia direto.
async function fixo(req){
  const c=await caches.open(CACHE),m=await c.match(req.url);
  if(m)return m;
  const r=await fetch(req);
  if(r.ok||r.type==='opaque')c.put(req.url,r.clone());
  return r;
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  if(e.request.mode==='navigate')e.respondWith(pagina(e.request));
  else if(e.request.url.startsWith(SDK)||u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com')e.respondWith(fixo(e.request));
});
