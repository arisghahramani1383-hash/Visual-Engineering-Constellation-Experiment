const CACHE_NAME = "constellation-app-v1";

const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./style.css",

    "./with-reference.html",
    "./with-reference.css",

    "./no-reference.html",
    "./no-reference.css",

    "./questionnaire.html",
    "./questionnaire.css",

    "./survey.html",
    "./survey.css",

    "./export.html",
    "./export.css",

    "./Js/drawing.js",
    "./Js/scoring.js",
    "./Js/script.js",
    "./Js/questionnaire.js",
    "./Js/survey.js",
    "./Js/export.js",

    "./Data/set6A.json",
    "./Data/set6B.json",

    "./manifest.json",
    "./app-icon.svg"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES_TO_CACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(key =>
                        key.startsWith("constellation-app-") &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    if (
        new URL(event.request.url).origin !==
        self.location.origin
    ) return;

    event.respondWith(
        caches.match(event.request, {
            ignoreSearch: true
        }).then(cachedResponse => {
            return cachedResponse || fetch(event.request);
        })
    );
});
