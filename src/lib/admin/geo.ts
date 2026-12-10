/**
 * Deterministic placement of new campus locations.
 *
 * The "Add location" form collects a name and zone but no coordinates, yet the
 * matching agent needs latitude/longitude (distance scoring) and the campus
 * map needs SVG percentages. Instead of random numbers, a new location is
 * placed on a golden-angle (Vogel) spiral around the centroid of the
 * institution's existing locations:
 *  - it always lands on that campus, close to the buildings already known;
 *  - consecutive additions fan out evenly instead of stacking on one point;
 *  - the same inputs always give the same output (reproducible, testable).
 * Staff can refine the exact position later; this is a sensible default.
 */

export interface CampusPoint {
  latitude: number;
  longitude: number;
  mapX: number;
  mapY: number;
}

/** Fallback centre used when an institution has no locations yet. */
export const DEFAULT_CAMPUS_CENTER: CampusPoint = {
  latitude: 42.3592,
  longitude: -71.0935,
  mapX: 50,
  mapY: 50,
};

/** 137.5°, the angle that spreads spiral points most evenly. */
const GOLDEN_ANGLE_RAD = Math.PI * (3 - Math.sqrt(5));
/** Spiral step in degrees of latitude (~45 m) per sqrt(index). */
const GEO_STEP_DEGREES = 0.0004;
/** Spiral step in map percentage points per sqrt(index). */
const MAP_STEP_PERCENT = 4;
/** Keep pins inside the drawable area of the campus map. */
const MAP_MIN_PERCENT = 8;
const MAP_MAX_PERCENT = 92;
const COORDINATE_DECIMALS = 6;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const roundTo = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** Arithmetic mean of the given points, or the default centre when empty. */
export function campusCentroid(points: readonly CampusPoint[]): CampusPoint {
  if (points.length === 0) return DEFAULT_CAMPUS_CENTER;
  const sum = points.reduce(
    (acc, p) => ({
      latitude: acc.latitude + p.latitude,
      longitude: acc.longitude + p.longitude,
      mapX: acc.mapX + p.mapX,
      mapY: acc.mapY + p.mapY,
    }),
    { latitude: 0, longitude: 0, mapX: 0, mapY: 0 }
  );
  const n = points.length;
  return {
    latitude: sum.latitude / n,
    longitude: sum.longitude / n,
    mapX: sum.mapX / n,
    mapY: sum.mapY / n,
  };
}

/**
 * Coordinates for the next location of a campus that already has
 * `existing` locations (index = existing.length on the spiral).
 */
export function placeNewLocation(existing: readonly CampusPoint[]): CampusPoint {
  const center = campusCentroid(existing);
  const index = existing.length + 1;
  const angle = index * GOLDEN_ANGLE_RAD;
  const radius = Math.sqrt(index);
  // Longitude degrees shrink with latitude; correct so the spiral stays round.
  const lonScale = 1 / Math.max(Math.cos((center.latitude * Math.PI) / 180), 0.1);

  return {
    latitude: roundTo(
      center.latitude + Math.sin(angle) * radius * GEO_STEP_DEGREES,
      COORDINATE_DECIMALS
    ),
    longitude: roundTo(
      center.longitude + Math.cos(angle) * radius * GEO_STEP_DEGREES * lonScale,
      COORDINATE_DECIMALS
    ),
    mapX: Math.round(
      clamp(
        center.mapX + Math.cos(angle) * radius * MAP_STEP_PERCENT,
        MAP_MIN_PERCENT,
        MAP_MAX_PERCENT
      )
    ),
    mapY: Math.round(
      clamp(
        center.mapY - Math.sin(angle) * radius * MAP_STEP_PERCENT,
        MAP_MIN_PERCENT,
        MAP_MAX_PERCENT
      )
    ),
  };
}
