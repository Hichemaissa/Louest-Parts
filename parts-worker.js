const cacheName='louest-parts-ui-v12'
const files=['./','./phones.js?v=cloudquotes1','./parts.webmanifest','./lp-192.png','./lp-512.png']
const urls=files.map(s=>new URL(s,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls))))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 if(url.origin!==self.location.origin)return
 const home=req.mode==='navigate'&&[urls[0],urls[0]+'index.html'].includes(url.origin+url.pathname)
 const key=home?urls[0]:url.href
 if(!urls.includes(key))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const res=await fetch(req)
   if(res.ok&&!res.redirected)await cache.put(key,res.clone()).catch(()=>{})
   return res
  }catch(err){return (await cache.match(key))||Response.error()}
 })())
})
