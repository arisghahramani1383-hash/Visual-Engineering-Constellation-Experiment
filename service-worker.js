
/* ==========================================
   GROUP B — CONSTELLATION EXPERIMENT
   OFFLINE APPLICATION SERVICE WORKER
========================================== */
const CACHE_NAME = "constellation-app-v7-20261223";

const CACHE_PREFIX = "constellation-app-";


/* ==========================================
   APPLICATION FILES
========================================== */

const FILES_TO_CACHE = [

    "./",

    "./index.html",
    "./style.css",

    "./login.html",
    "./login.css",

    "./questionnaire.html",
    "./questionnaire.css",

    "./with-reference.html",
    "./with-reference.css",

    "./no-reference.html",
    "./no-reference.css",

    "./survey.html",
    "./survey.css",

    "./export.html",
    "./export.css",

    "./Js/login.js",
    "./Js/questionnaire.js",
    "./Js/drawing.js",
    "./Js/scoring.js",
    "./Js/script.js",
    "./Js/survey.js",
    "./Js/export.js",

    "./Data/set6A.json",
    "./Data/set6B.json",

    "./manifest.json",
    "./app-icon.svg"

];

const APP_URLS = new Set(

    FILES_TO_CACHE.map(path =>

        new URL(
            path,
            self.registration.scope
        ).href

    )

);


/* ==========================================
   INSTALL APPLICATION CACHE
========================================== */

self.addEventListener("install", event => {

    event.waitUntil(

        (async () => {

            try {

                const cache = await caches.open(
                    CACHE_NAME
                );

                const requests = FILES_TO_CACHE.map(

                    path => new Request(

                        new URL(
                            path,
                            self.registration.scope
                        ).href,

                        {
                            cache: "reload"
                        }

                    )

                );

                await cache.addAll(requests);

                console.log(

                    "Application cached successfully:",

                    CACHE_NAME

                );

            } catch (error) {

                await caches.delete(CACHE_NAME);

                console.error(

                    "Application caching failed:",

                    error

                );

                throw error;

            }

        })()

    );

});


/* ==========================================
   ACTIVATE UPDATED APPLICATION
========================================== */

self.addEventListener("activate", event => {

    event.waitUntil(

        (async () => {

            const cacheNames = await caches.keys();

            await Promise.all(

                cacheNames

                    .filter(name =>

                        name.startsWith(CACHE_PREFIX) &&

                        name !== CACHE_NAME

                    )

                    .map(name => caches.delete(name))

            );

            await self.clients.claim();

            console.log(

                "Application version activated:",

                CACHE_NAME

            );

        })()

    );

});


/* ==========================================
   OFFLINE REQUEST HANDLING
========================================== */

self.addEventListener("fetch", event => {

    const request = event.request;

    if (request.method !== "GET") {

        return;

    }

    const url = new URL(request.url);

    if (url.origin !== self.location.origin) {

        return;

    }

    if (

        !url.href.startsWith(

            self.registration.scope

        )

    ) {

        return;

    }

    url.search = "";
    url.hash = "";

    if (!APP_URLS.has(url.href)) {

        return;

    }

    event.respondWith(

        (async () => {

            const cache = await caches.open(

                CACHE_NAME

            );

            const cachedResponse = await cache.match(

                url.href

            );

            if (cachedResponse) {

                return cachedResponse;

            }

            try {

                return await fetch(request);

            } catch (error) {

                return new Response(

                    "This application resource is unavailable offline.",

                    {

                        status: 503,

                        headers: {

                            "Content-Type":

                                "text/plain; charset=utf-8"

                        }

                    }

                );

            }

        })()

    );

});


/* ==========================================
   END OF SERVICE WORKER
========================================== */
