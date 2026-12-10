import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CAMPUS_CENTER,
  campusCentroid,
  placeNewLocation,
  type CampusPoint,
} from "../src/lib/admin/geo";
import { haversineMeters } from "../src/lib/utils";

const CAMPUS: CampusPoint[] = [
  { latitude: 42.36, longitude: -71.094, mapX: 30, mapY: 40 },
  { latitude: 42.358, longitude: -71.092, mapX: 50, mapY: 60 },
  { latitude: 42.359, longitude: -71.096, mapX: 70, mapY: 50 },
];

describe("campusCentroid", () => {
  test("falls back to the default centre for a campus without locations", () => {
    assert.deepEqual(campusCentroid([]), DEFAULT_CAMPUS_CENTER);
  });

  test("averages coordinates and map positions", () => {
    const centre = campusCentroid(CAMPUS);
    assert.ok(Math.abs(centre.latitude - 42.359) < 1e-9);
    assert.ok(Math.abs(centre.longitude - -71.094) < 1e-9);
    assert.equal(centre.mapX, 50);
    assert.equal(centre.mapY, 50);
  });
});

describe("placeNewLocation", () => {
  test("is deterministic for the same inputs", () => {
    assert.deepEqual(placeNewLocation(CAMPUS), placeNewLocation(CAMPUS));
  });

  test("places the new location on campus, near the existing buildings", () => {
    const placed = placeNewLocation(CAMPUS);
    const centre = campusCentroid(CAMPUS);
    const meters = haversineMeters(
      centre.latitude,
      centre.longitude,
      placed.latitude,
      placed.longitude
    );
    assert.ok(meters > 0 && meters < 250, `placed ${Math.round(meters)}m from the centroid`);
  });

  test("fans consecutive additions out instead of stacking them", () => {
    const placements: CampusPoint[] = [];
    const locations = [...CAMPUS];
    for (let i = 0; i < 10; i++) {
      const next = placeNewLocation(locations);
      placements.push(next);
      locations.push(next);
    }
    const unique = new Set(placements.map((p) => `${p.latitude},${p.longitude}`));
    assert.equal(unique.size, placements.length);
  });

  test("keeps map pins inside the drawable area", () => {
    const crowded = Array.from({ length: 200 }, () => ({ ...DEFAULT_CAMPUS_CENTER, mapX: 95 }));
    const placed = placeNewLocation(crowded);
    for (const value of [placed.mapX, placed.mapY]) {
      assert.ok(value >= 8 && value <= 92, `map coordinate ${value} out of bounds`);
      assert.ok(Number.isInteger(value));
    }
  });
});
