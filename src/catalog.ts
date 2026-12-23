import type { ExhibitId, ExhibitSpec, WingId } from './types';

export const EXHIBITS: ExhibitSpec[] = [
  // Architectural Landmarks
  {
    id: 'eiffel',
    wing: 'landmarks',
    name: 'Eiffel Tower',
    shortName: 'Eiffel Tower',
    subtitle: 'Paris, France',
    realSizeMeters: 330,
    dimensionLabel: '330 m tall',
    secondaryDimension: '125 × 125 m base',
    eraLabel: '1889 CE',
    materialLabel: 'Wrought puddle iron',
    baseDisplaySize: 0.62,
    accentColor: '#d8a66c',
    description:
      'Constructed for the 1889 Exposition Universelle, its curved lattice legs funnel wind loads smoothly into four masonry piers.',
    metricKind: 'height',
    spinRate: 0.22,
  },
  {
    id: 'pyramid',
    wing: 'landmarks',
    name: 'Great Pyramid of Giza',
    shortName: 'Giza Pyramid',
    subtitle: 'Giza Plateau, Egypt',
    realSizeMeters: 138.5,
    dimensionLabel: '138.5 m tall',
    secondaryDimension: '230.3 m base width',
    eraLabel: 'c. 2560 BCE',
    materialLabel: 'Limestone & granite',
    baseDisplaySize: 0.44,
    accentColor: '#e2c287',
    description:
      'Originally rising 146.6 m in gleaming Tura casing stones, roughly 2.3 million blocks align within 0.05 degrees of true north.',
    metricKind: 'height',
    spinRate: 0.2,
  },
  {
    id: 'parthenon',
    wing: 'landmarks',
    name: 'The Parthenon',
    shortName: 'Parthenon',
    subtitle: 'Acropolis, Athens',
    realSizeMeters: 13.7,
    dimensionLabel: '13.7 m tall',
    secondaryDimension: '69.5 × 30.9 m plan',
    eraLabel: '432 BCE',
    materialLabel: 'Pentelic marble',
    baseDisplaySize: 0.16,
    accentColor: '#e5dac3',
    description:
      'An optical masterpiece of Doric geometry: subtle curvature across its steps and inward-leaning columns make lines appear perfectly straight.',
    metricKind: 'height',
    spinRate: 0.18,
  },
  {
    id: 'taj',
    wing: 'landmarks',
    name: 'Taj Mahal',
    shortName: 'Taj Mahal',
    subtitle: 'Agra, India',
    realSizeMeters: 73,
    dimensionLabel: '73 m tall',
    secondaryDimension: '57 m marble plinth',
    eraLabel: '1653 CE',
    materialLabel: 'Makrana white marble',
    baseDisplaySize: 0.44,
    accentColor: '#dfcfb2',
    description:
      'Symmetrical Mughal mausoleum crowned by a double onion dome and framed by four minarets angled slightly outward for earthquake safety.',
    metricKind: 'height',
    spinRate: 0.2,
  },
  {
    id: 'colosseum',
    wing: 'landmarks',
    name: 'Roman Colosseum',
    shortName: 'Colosseum',
    subtitle: 'Rome, Italy',
    realSizeMeters: 48.5,
    dimensionLabel: '48.5 m tall',
    secondaryDimension: '189 × 156 m ellipse',
    eraLabel: '80 CE',
    materialLabel: 'Travertine & concrete',
    baseDisplaySize: 0.22,
    accentColor: '#d9c099',
    description:
      'The largest ancient amphitheatre ever built, seating 50,000 spectators around a timber arena above a labyrinthine hypogeum.',
    metricKind: 'height',
    spinRate: 0.19,
  },

  // Planetary Models
  {
    id: 'earth',
    wing: 'planets',
    name: 'Earth',
    shortName: 'Earth',
    subtitle: 'Terrestrial Planet',
    realSizeMeters: 12_742_000,
    dimensionLabel: '12,742 km dia.',
    secondaryDimension: '23.4° axial tilt',
    eraLabel: '4.54 billion yr',
    materialLabel: 'Silicate crust & ocean',
    axialTiltDeg: 23.4,
    baseDisplaySize: 0.44,
    accentColor: '#6cb2eb',
    description:
      'Dynamic liquid-water world shielded by a nitrogen-oxygen atmosphere and magnetic field, accompanied by its oversized natural satellite.',
    metricKind: 'diameter',
    spinRate: 0.28,
  },
  {
    id: 'mars',
    wing: 'planets',
    name: 'Mars',
    shortName: 'Mars',
    subtitle: 'Terrestrial Planet',
    realSizeMeters: 6_779_000,
    dimensionLabel: '6,779 km dia.',
    secondaryDimension: '25.2° axial tilt',
    eraLabel: '4.60 billion yr',
    materialLabel: 'Iron-oxide regolith',
    axialTiltDeg: 25.2,
    baseDisplaySize: 0.42,
    accentColor: '#e08663',
    description:
      'Cold desert planet home to Olympus Mons and Valles Marineris, displaying rusty ferric dust plains and seasonal CO₂ polar caps.',
    metricKind: 'diameter',
    spinRate: 0.26,
  },
  {
    id: 'saturn',
    wing: 'planets',
    name: 'Saturn',
    shortName: 'Saturn',
    subtitle: 'Gas Giant',
    realSizeMeters: 116_460_000,
    dimensionLabel: '116,460 km dia.',
    secondaryDimension: '282,000 km rings',
    eraLabel: '4.50 billion yr',
    materialLabel: 'Hydrogen & ice rings',
    axialTiltDeg: 26.7,
    baseDisplaySize: 0.38,
    accentColor: '#e6c98c',
    description:
      'Notably oblate gas giant encircled by dazzling water-ice rings carved into crisp divisions by gravitational resonances from its moons.',
    metricKind: 'diameter',
    spinRate: 0.34,
  },
  {
    id: 'jupiter',
    wing: 'planets',
    name: 'Jupiter',
    shortName: 'Jupiter',
    subtitle: 'Gas Giant',
    realSizeMeters: 139_820_000,
    dimensionLabel: '139,820 km dia.',
    secondaryDimension: '3.1° axial tilt',
    eraLabel: '4.60 billion yr',
    materialLabel: 'Hydrogen & helium',
    axialTiltDeg: 3.1,
    baseDisplaySize: 0.46,
    accentColor: '#d9a473',
    description:
      'The largest planet in our solar system; rapid 9.9-hour rotation shears ammonia clouds into vivid belts and sustains the Great Red Spot.',
    metricKind: 'diameter',
    spinRate: 0.42,
  },
  {
    id: 'moon',
    wing: 'planets',
    name: 'The Moon',
    shortName: 'Moon',
    subtitle: 'Natural Satellite',
    realSizeMeters: 3_474_000,
    dimensionLabel: '3,474 km dia.',
    secondaryDimension: '384,400 km orbit',
    eraLabel: '4.51 billion yr',
    materialLabel: 'Anorthosite & basalt',
    axialTiltDeg: 6.7,
    baseDisplaySize: 0.4,
    accentColor: '#c5cbd3',
    description:
      'Ancient impact-scarred satellite whose dark volcanic maria contrast sharply against bright cratered highlands.',
    metricKind: 'diameter',
    spinRate: 0.16,
  },
];

export const EXHIBIT_MAP: Record<ExhibitId, ExhibitSpec> = Object.fromEntries(
  EXHIBITS.map((exhibit) => [exhibit.id, exhibit]),
) as Record<ExhibitId, ExhibitSpec>;

export function getExhibitsByWing(wing: WingId): ExhibitSpec[] {
  return EXHIBITS.filter((e) => e.wing === wing);
}

export function formatScaleRatio(realMeters: number, displayMeters: number): string {
  const safeDisplay = Math.max(displayMeters, 0.0001);
  const ratio = realMeters / safeDisplay;
  if (ratio >= 1_000_000_000) {
    return `1 : ${(ratio / 1_000_000_000).toFixed(1)}B`;
  }
  if (ratio >= 1_000_000) {
    return `1 : ${(ratio / 1_000_000).toFixed(1)}M`;
  }
  if (ratio >= 10_000) {
    return `1 : ${(ratio / 1_000).toFixed(0)}k`;
  }
  return `1 : ${Math.round(ratio).toLocaleString('en-US')}`;
}
