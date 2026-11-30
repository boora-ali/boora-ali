import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

// maplibre-gl v6 resolves its worker relative to import.meta.url, which breaks
// once Vite bundles it into /assets/<hash>.js. Point it at the emitted asset.
maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };
