import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

// maplibre-gl v6 resolves its worker relative to import.meta.url, which breaks
// once Vite bundles it into /assets/<hash>.js. Point it at the emitted asset.
// `?v=` busts clients that cached the worker while it was served as
// application/octet-stream (immutable HTTP cache + service worker cache).
// Bump only if a bad response for this URL ever gets cached again.
maplibregl.setWorkerUrl(`${workerUrl}?v=2`);

export { maplibregl };
