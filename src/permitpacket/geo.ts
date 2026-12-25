/**
 * Geospatial / GIS utilities for PermitPacket Standard.
 * Validates WGS84 (EPSG:4326) coordinates and GeoJSON boundaries,
 * and exports/imports CEQ-ready GeoJSON FeatureCollections.
 */

import type { GeoBoundary, PermitPacket } from "./models";

export interface GeoValidationResult {
  valid: boolean;
  issues: string[];
}

export function validateCoordinates(lat: number | null, lon: number | null): GeoValidationResult {
  const issues: string[] = [];
  if (lat === null && lon === null) {
    return { valid: true, issues: [] };
  }
  if (lat === null || lon === null) {
    issues.push("Both latitude and longitude must be provided together.");
    return { valid: false, issues };
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    issues.push(`Latitude ${lat} is out of valid WGS84 range [-90, 90].`);
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    issues.push(`Longitude ${lon} is out of valid WGS84 range [-180, 180].`);
  }
  return { valid: issues.length === 0, issues };
}

export function validateBoundary(boundary: GeoBoundary | null | undefined): GeoValidationResult {
  if (!boundary) return { valid: true, issues: [] };
  const issues: string[] = [];
  if (boundary.type !== "Polygon") {
    issues.push(`Unsupported boundary geometry type "${boundary.type}". Expected "Polygon".`);
    return { valid: false, issues };
  }
  if (!Array.isArray(boundary.coordinates) || boundary.coordinates.length === 0) {
    issues.push("Polygon boundary must contain at least one linear ring.");
    return { valid: false, issues };
  }
  const outer = boundary.coordinates[0];
  if (!Array.isArray(outer) || outer.length < 4) {
    issues.push("Polygon outer ring must contain at least 4 coordinate pairs.");
    return { valid: false, issues };
  }
  for (const pt of outer) {
    if (!Array.isArray(pt) || pt.length < 2) {
      issues.push("Each polygon vertex must be a [longitude, latitude] pair.");
      return { valid: false, issues };
    }
    const [lon, lat] = pt;
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      issues.push(`Polygon longitude ${lon} is out of range [-180, 180].`);
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      issues.push(`Polygon latitude ${lat} is out of range [-90, 90].`);
    }
  }
  const first = outer[0];
  const last = outer[outer.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    issues.push("Polygon outer ring must be closed (first and last vertex identical).");
  }
  return { valid: issues.length === 0, issues };
}

export function packetToGeoJson(packet: PermitPacket) {
  const features: Record<string, unknown>[] = [];
  const { project, manifest } = packet;

  if (
    project.latitude !== null &&
    project.longitude !== null &&
    validateCoordinates(project.latitude, project.longitude).valid
  ) {
    features.push({
      type: "Feature",
      id: `${project.id}-point`,
      geometry: {
        type: "Point",
        coordinates: [project.longitude, project.latitude],
      },
      properties: {
        packet_id: manifest.packet_id,
        project_id: project.id,
        title: project.title,
        status: manifest.status,
        jurisdiction: manifest.jurisdiction,
        lead_agency: project.lead_agency,
        crs: project.crs ?? "EPSG:4326",
        geometry_role: "project_centroid",
      },
    });
  }

  if (project.boundary && validateBoundary(project.boundary).valid) {
    features.push({
      type: "Feature",
      id: `${project.id}-boundary`,
      geometry: {
        type: "Polygon",
        coordinates: project.boundary.coordinates,
      },
      properties: {
        packet_id: manifest.packet_id,
        project_id: project.id,
        title: project.title,
        crs: project.boundary.crs ?? project.crs ?? "EPSG:4326",
        geometry_role: "project_boundary",
      },
    });
  }

  return {
    type: "FeatureCollection",
    crs: {
      type: "name",
      properties: { name: project.crs ?? "EPSG:4326" },
    },
    features,
  };
}

export function parseGeoJsonImport(jsonText: string): {
  latitude: number | null;
  longitude: number | null;
  boundary: GeoBoundary | null;
} {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  let latitude: number | null = null;
  let longitude: number | null = null;
  let boundary: GeoBoundary | null = null;

  const extractFromGeometry = (geom: Record<string, unknown> | null | undefined) => {
    if (!geom) return;
    if (geom.type === "Point" && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
      const [lon, lat] = geom.coordinates as number[];
      if (validateCoordinates(lat, lon).valid) {
        longitude = lon;
        latitude = lat;
      }
    } else if (geom.type === "Polygon" && Array.isArray(geom.coordinates)) {
      const candidate: GeoBoundary = {
        type: "Polygon",
        coordinates: geom.coordinates as number[][][],
        crs: "EPSG:4326",
      };
      if (validateBoundary(candidate).valid) {
        boundary = candidate;
      }
    }
  };

  if (parsed.type === "FeatureCollection" && Array.isArray(parsed.features)) {
    for (const f of parsed.features as Record<string, unknown>[]) {
      extractFromGeometry(f.geometry as Record<string, unknown> | undefined);
    }
  } else if (parsed.type === "Feature") {
    extractFromGeometry(parsed.geometry as Record<string, unknown> | undefined);
  } else {
    extractFromGeometry(parsed);
  }

  if (latitude === null && longitude === null && boundary === null) {
    throw new Error("No valid WGS84 Point or closed Polygon found in GeoJSON.");
  }

  return { latitude, longitude, boundary };
}
