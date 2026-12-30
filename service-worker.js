// Permite que la app funcione sin conexión. No descarga ni envía nada:
// solo guarda una copia de los propios archivos de la app en el teléfono.
const CACHE = "finanzas-v2";
const ARCHIVOS = [
  "./", "./index.html", "./style.css", "./manifest.json",
  "./datos.js", "./pantallas.js", "./app.js",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(nombres.filter((nombre) => nombre !== CACHE).map((nombre) => caches.delete(nombre)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evento) => {
  evento.respondWith(
    caches.match(evento.request).then((respuesta) => respuesta || fetch(evento.request))
  );
});
