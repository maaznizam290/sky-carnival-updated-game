import { IslandPlatformDef } from '../../types/carnival';
import {
  PlaygroundBalloonDef,
  PlaygroundCreatureDef,
  PlaygroundMushroomDef,
  PlaygroundSlideDef,
  PlaygroundToyDef,
  PlaygroundTreasureDef,
  PlaygroundWindmillDef,
  PlaygroundZoneDef,
  PlaygroundZoneId,
} from '../../types/modes';

export const PLAYGROUND_ZONES: PlaygroundZoneDef[] = [
  {
    id: 'bounce_beach',
    name: 'Bounce Beach',
    subtitle: 'Sunlit Lagoon, Giant Mushrooms & Cloud Slide',
    description:
      'Splash near the sky lagoon, bounce across giant mushrooms, pop-and-respawn striped balloons, and ride the curving Cloud Slide!',
    accentColor: '#f59e0b',
    center: { x: -18, y: 0, z: 16 },
    radius: 20,
    spawnPos: { x: -16, y: 0.4, z: 22 },
    highlights: ['5 Giant Mushrooms', 'Poppable Balloons', 'Curving Cloud Slide'],
  },
  {
    id: 'pinwheel_park',
    name: 'Pinwheel Park',
    subtitle: 'Spinning Windmills & Gust Glove Toy Plaza',
    description:
      'Use Gust Blast to whirl giant carnival windmills and kick or Wind-Pull bouncy beach balls and star cubes across floating play decks!',
    accentColor: '#38bdf8',
    center: { x: 0, y: 1.0, z: -18 },
    radius: 21,
    spawnPos: { x: 0, y: 1.5, z: -12 },
    highlights: ['4 Spinning Windmills', 'Gust Toy Balls', 'Floating Play Decks'],
  },
  {
    id: 'secret_cloud_village',
    name: 'Secret Cloud Village',
    subtitle: 'Cozy Cottages, Hidden Cave & Sky Creatures',
    description:
      'Cross the rainbow stepping stones into a tranquil village with cute sky creatures, a crystal cave, musical chimes, and hidden treasures.',
    accentColor: '#ec4899',
    center: { x: 30, y: 3.5, z: -4 },
    radius: 20,
    spawnPos: { x: 24, y: 3.9, z: -2 },
    highlights: ['4 Sky Creatures', 'Crystal Hidden Cave', 'Musical Wind Chimes'],
  },
];

export function getPlaygroundZone(id: PlaygroundZoneId): PlaygroundZoneDef {
  return PLAYGROUND_ZONES.find((z) => z.id === id) ?? PLAYGROUND_ZONES[0];
}

export const PLAYGROUND_PLATFORMS: IslandPlatformDef[] = [
  // Bounce Beach main isle + slide tower + beach terrace
  {
    id: 'pg_beach_main',
    shape: 'cylinder',
    pos: { x: -18, y: 0, z: 16 },
    size: { x: 18, y: 4.5, z: 18 },
    topColor: '#fde68a',
    trimColor: '#38bdf8',
    rockColor: '#b45309',
  },
  {
    id: 'pg_beach_slide_tower',
    shape: 'cylinder',
    pos: { x: -30, y: 7.5, z: 22 },
    size: { x: 5.5, y: 4, z: 5.5 },
    topColor: '#67e8f9',
    trimColor: '#f472b6',
    rockColor: '#0369a1',
  },
  // Connector walkway: Bounce Beach -> Pinwheel Park
  {
    id: 'pg_walk_beach_park',
    shape: 'box',
    pos: { x: -9, y: 0.5, z: 0 },
    size: { x: 6.5, y: 1.4, z: 16 },
    topColor: '#e0f2fe',
    trimColor: '#f59e0b',
    rockColor: '#64748b',
  },
  // Pinwheel Park central plaza + elevated play decks
  {
    id: 'pg_park_main',
    shape: 'cylinder',
    pos: { x: 0, y: 1.0, z: -18 },
    size: { x: 19, y: 4.8, z: 19 },
    topColor: '#4ade80',
    trimColor: '#fbbf24',
    rockColor: '#854d0e',
  },
  {
    id: 'pg_park_deck_n',
    shape: 'box',
    pos: { x: 0, y: 4.4, z: -31 },
    size: { x: 10, y: 2.2, z: 6.5 },
    topColor: '#60a5fa',
    trimColor: '#fef08a',
    rockColor: '#3b82f6',
  },
  // Connector walkway: Pinwheel Park -> Secret Cloud Village
  {
    id: 'pg_walk_park_village',
    shape: 'box',
    pos: { x: 16, y: 2.3, z: -12 },
    size: { x: 14, y: 1.5, z: 6.0 },
    topColor: '#f5d0fe',
    trimColor: '#ec4899',
    rockColor: '#7e22ce',
  },
  // Secret stepping stones from Bounce Beach -> Village directly
  {
    id: 'pg_step_1',
    shape: 'cylinder',
    pos: { x: 4, y: 1.4, z: 12 },
    size: { x: 4.0, y: 2.0, z: 4.0 },
    topColor: '#c4b5fd',
    trimColor: '#ffffff',
    rockColor: '#5b21b6',
  },
  {
    id: 'pg_step_2',
    shape: 'cylinder',
    pos: { x: 14, y: 2.5, z: 7 },
    size: { x: 4.0, y: 2.0, z: 4.0 },
    topColor: '#f9a8d4',
    trimColor: '#ffffff',
    rockColor: '#831843',
  },
  // Secret Cloud Village main isle + secret crystal cave overlook
  {
    id: 'pg_village_main',
    shape: 'cylinder',
    pos: { x: 30, y: 3.5, z: -4 },
    size: { x: 17.5, y: 5.0, z: 17.5 },
    topColor: '#86efac',
    trimColor: '#f472b6',
    rockColor: '#78350f',
  },
  {
    id: 'pg_village_cave_ledge',
    shape: 'box',
    pos: { x: 41, y: 6.2, z: -12 },
    size: { x: 8.5, y: 3.0, z: 8.5 },
    topColor: '#a78bfa',
    trimColor: '#22d3ee',
    rockColor: '#4c1d95',
  },
];

export const PLAYGROUND_MUSHROOMS: PlaygroundMushroomDef[] = [
  { id: 'mush_1', zone: 'bounce_beach', pos: { x: -24, y: 0.4, z: 18 }, radius: 2.1, capColor: '#ef4444', impulseY: 16.5 },
  { id: 'mush_2', zone: 'bounce_beach', pos: { x: -27, y: 3.2, z: 20 }, radius: 1.9, capColor: '#ec4899', impulseY: 17.8 },
  { id: 'mush_3', zone: 'bounce_beach', pos: { x: -14, y: 0.4, z: 11 }, radius: 2.2, capColor: '#f97316', impulseY: 16.0 },
  { id: 'mush_4', zone: 'bounce_beach', pos: { x: -22, y: 0.4, z: 8 }, radius: 1.9, capColor: '#a855f7', impulseY: 16.5 },
  { id: 'mush_5', zone: 'pinwheel_park', pos: { x: 6, y: 1.4, z: -26 }, radius: 1.9, capColor: '#10b981', impulseY: 16.8 },
];

export const PLAYGROUND_BALLOONS: PlaygroundBalloonDef[] = [
  { id: 'pbal_1', zone: 'bounce_beach', pos: { x: -11, y: 2.3, z: 21 }, radius: 1.5, color: '#fb7185', stripeColor: '#fde047' },
  { id: 'pbal_2', zone: 'bounce_beach', pos: { x: -19, y: 2.6, z: 26 }, radius: 1.6, color: '#38bdf8', stripeColor: '#ffffff' },
  { id: 'pbal_3', zone: 'bounce_beach', pos: { x: -25, y: 2.4, z: 12 }, radius: 1.4, color: '#a855f7', stripeColor: '#fde047' },
  { id: 'pbal_4', zone: 'pinwheel_park', pos: { x: -8, y: 3.5, z: -18 }, radius: 1.6, color: '#22c55e', stripeColor: '#ffffff' },
  { id: 'pbal_5', zone: 'secret_cloud_village', pos: { x: 26, y: 5.8, z: 5 }, radius: 1.5, color: '#f59e0b', stripeColor: '#ffffff' },
];

export const PLAYGROUND_WINDMILLS: PlaygroundWindmillDef[] = [
  { id: 'wm_1', zone: 'pinwheel_park', pos: { x: -8, y: 1.0, z: -24 }, bladeLength: 3.4, color: '#ec4899' },
  { id: 'wm_2', zone: 'pinwheel_park', pos: { x: 8, y: 1.0, z: -20 }, bladeLength: 3.4, color: '#f59e0b' },
  { id: 'wm_3', zone: 'pinwheel_park', pos: { x: -6, y: 1.0, z: -10 }, bladeLength: 3.0, color: '#06b6d4' },
  { id: 'wm_4', zone: 'secret_cloud_village', pos: { x: 35, y: 3.5, z: -12 }, bladeLength: 3.2, color: '#a855f7' },
];

export const PLAYGROUND_TOYS: PlaygroundToyDef[] = [
  { id: 'toy_ball_1', zone: 'pinwheel_park', kind: 'beach_ball', pos: { x: -2, y: 2.0, z: -16 }, radius: 0.95, color: '#ef4444' },
  { id: 'toy_ball_2', zone: 'pinwheel_park', kind: 'beach_ball', pos: { x: 3, y: 2.0, z: -19 }, radius: 0.95, color: '#3b82f6' },
  { id: 'toy_cube_1', zone: 'pinwheel_park', kind: 'star_cube', pos: { x: 1, y: 2.0, z: -23 }, radius: 0.85, color: '#facc15' },
  { id: 'toy_ball_3', zone: 'bounce_beach', kind: 'beach_ball', pos: { x: -16, y: 1.0, z: 16 }, radius: 1.0, color: '#ec4899' },
  { id: 'toy_chime_1', zone: 'secret_cloud_village', kind: 'chime_bell', pos: { x: 27, y: 4.5, z: -7 }, radius: 0.8, color: '#fde047', noteHz: 523.25 },
  { id: 'toy_chime_2', zone: 'secret_cloud_village', kind: 'chime_bell', pos: { x: 30, y: 4.5, z: -9 }, radius: 0.8, color: '#38bdf8', noteHz: 659.25 },
  { id: 'toy_chime_3', zone: 'secret_cloud_village', kind: 'chime_bell', pos: { x: 33, y: 4.5, z: -7 }, radius: 0.8, color: '#f472b6', noteHz: 783.99 },
];

export const PLAYGROUND_CREATURES: PlaygroundCreatureDef[] = [
  {
    id: 'cr_lumi',
    name: 'Lumi Puff',
    species: 'Cloud Sprite',
    zone: 'bounce_beach',
    pos: { x: -12, y: 0.4, z: 25 },
    color: '#bae6fd',
    accentColor: '#38bdf8',
    greeting: 'Lumi Puff twirls happily by the lagoon!',
  },
  {
    id: 'cr_breeze',
    name: 'Breeze Fox',
    species: 'Wind Kit',
    zone: 'pinwheel_park',
    pos: { x: 0, y: 4.4, z: -31 },
    color: '#fb923c',
    accentColor: '#fef08a',
    greeting: 'Breeze Fox cheers at your Wind Jump!',
  },
  {
    id: 'cr_pip',
    name: 'Pip Owl',
    species: 'Sky Hoot',
    zone: 'secret_cloud_village',
    pos: { x: 28, y: 3.5, z: -2 },
    color: '#c084fc',
    accentColor: '#fde047',
    greeting: 'Pip Owl welcomes you to Secret Cloud Village!',
  },
  {
    id: 'cr_bubble',
    name: 'Bubble Turtle',
    species: 'Crystal Shell',
    zone: 'secret_cloud_village',
    pos: { x: 41, y: 6.2, z: -12 },
    color: '#2dd4bf',
    accentColor: '#22d3ee',
    greeting: 'Bubble Turtle shares the Hidden Cave crystals!',
  },
];

export const PLAYGROUND_TREASURES: PlaygroundTreasureDef[] = [
  { id: 'tr_1', name: 'Sunburst Shell', zone: 'bounce_beach', pos: { x: -30, y: 8.6, z: 22 } },
  { id: 'tr_2', name: 'Lagoon Pearl', zone: 'bounce_beach', pos: { x: -20, y: 1.5, z: 14 } },
  { id: 'tr_3', name: 'Pinwheel Feather', zone: 'pinwheel_park', pos: { x: 0, y: 5.5, z: -31 } },
  { id: 'tr_4', name: 'Cloud Prism', zone: 'pinwheel_park', pos: { x: 14, y: 3.6, z: 7 } },
  { id: 'tr_5', name: 'Village Starlight', zone: 'secret_cloud_village', pos: { x: 34, y: 4.6, z: 3 } },
  { id: 'tr_6', name: 'Cave Amethyst', zone: 'secret_cloud_village', pos: { x: 42, y: 7.3, z: -13 } },
];

export const PLAYGROUND_SLIDES: PlaygroundSlideDef[] = [
  {
    id: 'beach_cloud_slide',
    zone: 'bounce_beach',
    color: '#22d3ee',
    points: [
      { x: -28, y: 7.7, z: 22 },
      { x: -23, y: 5.4, z: 25 },
      { x: -16, y: 3.0, z: 25 },
      { x: -12, y: 1.1, z: 20 },
    ],
  },
];
