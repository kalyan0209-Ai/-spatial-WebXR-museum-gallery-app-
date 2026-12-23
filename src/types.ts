import type * as THREE from 'three';

export type WingId = 'landmarks' | 'planets';

export type LightingPreset = 'gallery' | 'dramatic' | 'orbit';

export type ExhibitId =
  | 'eiffel'
  | 'pyramid'
  | 'parthenon'
  | 'taj'
  | 'colosseum'
  | 'earth'
  | 'mars'
  | 'saturn'
  | 'jupiter'
  | 'moon';

export interface ExhibitSpec {
  id: ExhibitId;
  wing: WingId;
  name: string;
  shortName: string;
  subtitle: string;
  /** Primary real-world reference dimension in meters (height for landmarks, diameter for planets). */
  realSizeMeters: number;
  /** Human-readable primary dimension label. */
  dimensionLabel: string;
  /** Secondary dimension label (e.g. footprint or orbital distance). */
  secondaryDimension: string;
  /** Era / completion year or cosmic age/period. */
  eraLabel: string;
  /** Material or physical composition. */
  materialLabel: string;
  /** Axial tilt in degrees (planets only). */
  axialTiltDeg?: number;
  /** Target visual size in meters when shown solo at scale 1.0x. */
  baseDisplaySize: number;
  /** Accent hex color for plaque details. */
  accentColor: string;
  /** Curator notes displayed on the museum placard. */
  description: string;
  /** Metric kind used when comparing scales. */
  metricKind: 'height' | 'diameter';
  /** Natural sidereal/turntable spin rate multiplier. */
  spinRate: number;
}

export interface ExhibitBuildResult {
  root: THREE.Group;
  /** Local Y height (for landmarks) or diameter (for planets) of the core body before scaling. */
  coreSizeLocal: number;
  /** Bounding radius in XZ (local units) used for contact shadow sizing. */
  footprintRadiusLocal: number;
  /** Real-world size in meters corresponding to coreSizeLocal. */
  realSizeMeters: number;
  /** Optional toggleable detail layer (e.g., clouds, atmosphere, rings, orbiting moon). */
  setDetailVisible?: (visible: boolean) => void;
  /** Optional per-frame animation hook. */
  update?: (delta: number, elapsed: number) => void;
  /** Dispose owned geometries, materials, and textures. */
  dispose: () => void;
}
