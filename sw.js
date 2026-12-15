// Bump the shell version when any precached byte changes.
const shell = 'diaoyulao-gaode-1:' + self.registration.scope;
const assets = ['index.html','map.mjs','mapdata.mjs','app.mjs','app.css','data.mjs','stats.mjs','journal.mjs','local.mjs','album.mjs','album.css','app.webmanifest',
  'club.mjs','social.mjs','viewer.mjs','club.css','art/gear.png','art/fish.svg',
  'art/icon192.png','art/icon512.png','art/mark.svg','art/water.svg','art/bay.svg','art/lake.svg','art/reed.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(shell).then(cache =>
    cache.addAll(assets.map(file => new Request(new URL(file,self.registration.scope), {cache:'reload'})))));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const path = request.url.slice(self.registration.scope.length).split(/[?#]/)[0] || 'index.html';
  if (assets.includes(path)) event.respondWith(
    caches.open(shell).then(cache => cache.match(path)).then(hit => hit || fetch(request))
  );
});
