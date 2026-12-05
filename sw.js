/* Workplace Order System - offline helper. Keeps a copy of the app so it can open without internet. */
var CACHE = 'sushibar-v1';
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
function keyFor(url){ return new Request(url.origin + url.pathname); }
self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin){
    /* app page and files of this site: try the network first, fall back to the saved copy */
    e.respondWith(
      new Promise(function(resolve, reject){
        var done = false;
        var timer = setTimeout(function(){
          caches.match(keyFor(url)).then(function(c){ if (c && !done){ done = true; resolve(c); } });
        }, 6000);
        fetch(req).then(function(res){
          clearTimeout(timer);
          if (res && res.ok){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(keyFor(url), copy); }); }
          if (!done){ done = true; resolve(res); }
        }).catch(function(){
          clearTimeout(timer);
          caches.match(keyFor(url)).then(function(c){ if (!done){ done = true; if (c) resolve(c); else reject(new Error('offline')); } });
        });
      })
    );
    return;
  }
  if (url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') === 0){
    /* Firebase library files: use the saved copy at once, refresh it in the background */
    e.respondWith(caches.open(CACHE).then(function(c){
      return c.match(req).then(function(hit){
        var net = fetch(req).then(function(res){ if (res && res.ok) c.put(req, res.clone()); return res; });
        return hit || net;
      });
    }));
  }
});
