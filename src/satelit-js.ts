// Hanya bagian hitungnya. Jalan masuk utama satellite.js ikut membawa WASM yang tidak dipakai dan menggagalkan build.
export { jday } from "../node_modules/satellite.js/dist/ext.js";
export { twoline2satrec } from "../node_modules/satellite.js/dist/io.js";
export { gstime, propagate } from "../node_modules/satellite.js/dist/propagation.js";
export { shadowFraction } from "../node_modules/satellite.js/dist/shadow.js";
export { sunPos } from "../node_modules/satellite.js/dist/sun.js";
export { ecfToLookAngles, eciToEcf } from "../node_modules/satellite.js/dist/transforms.js";
