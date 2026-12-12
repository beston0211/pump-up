// Builds src/data/land.json: the coastlines the globe draws. Bundled, so the globe works offline.
// Australia and its neighbours come from the finer 50m set, the rest of the world from the coarse 110m set.
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";

const load = (f) => {
  const t = JSON.parse(readFileSync(`node_modules/world-atlas/${f}`, "utf8"));
  const g = feature(t, t.objects.land);
  return (g.features ?? [g]).flatMap((x) => (x.geometry.type === "Polygon" ? [x.geometry.coordinates] : x.geometry.coordinates));
};
const near = (poly) => {
  const ring = poly[0];
  const lon = ring.reduce((a, p) => a + p[0], 0) / ring.length, lat = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  return lon > 108 && lon < 160 && lat > -46 && lat < -8;
};
const round = (poly, d) => poly.map((ring) => ring.map(([x, y]) => [+x.toFixed(d), +y.toFixed(d)]));
const fine = load("land-50m.json").filter(near).map((p) => round(p, 2));
const coarse = load("land-110m.json").filter((p) => !near(p)).map((p) => round(p, 1));
writeFileSync("src/data/land.json", JSON.stringify({ type: "MultiPolygon", coordinates: [...coarse, ...fine] }));
console.log("polygons", coarse.length, "+", fine.length);
