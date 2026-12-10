import {
  ActivityDef,
  AnchorPointDef,
  BalloonDef,
  BouncePadDef,
  BumperOrbDef,
  CarnivalStructureDef,
  CloudSurfTrackDef,
  CollectibleDef,
  ConstructionAllowance,
  CrosswindZoneDef,
  FragilePlatformDef,
  IslandPlatformDef,
  MovablePropDef,
  MovingPlatformDef,
  PinwheelDef,
  RingDef,
  SweeperObstacleDef,
  Vec3,
  WindLauncherDef,
} from '../types/carnival';

interface WorldTheme {
  worldIndex: number;
  name: string;
  badgeIcon: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  topColors: [string, string, string];
  trimColors: [string, string];
  rockColor: string;
  levelAdjectives: string[];
  levelNouns: string[];
}

export const WORLD_THEMES: WorldTheme[] = [
  {
    worldIndex: 1,
    name: 'Cloud Carnival Meadows',
    badgeIcon: '🎪',
    accentColor: '#f97316',
    skyTop: '#0284c7',
    skyHorizon: '#bae6fd',
    fogColor: '#cfefff',
    topColors: ['#4ade80', '#34d399', '#2dd4bf'],
    trimColors: ['#f59e0b', '#ec4899'],
    rockColor: '#9a6b4c',
    levelAdjectives: ['Breezy', 'Sunny', 'Festive', 'Hopping', 'Merry'],
    levelNouns: ['Midway', 'Promenade', 'Carousel', 'Fairground', 'Overlook'],
  },
  {
    worldIndex: 2,
    name: 'Pinwheel Breeze Peaks',
    badgeIcon: '🌀',
    accentColor: '#ec4899',
    skyTop: '#0369a1',
    skyHorizon: '#fbcfe8',
    fogColor: '#f5d0fe',
    topColors: ['#34d399', '#22d3ee', '#4ade80'],
    trimColors: ['#ec4899', '#fde047'],
    rockColor: '#7c533c',
    levelAdjectives: ['Whirling', 'Gusty', 'Breezy', 'Spinning', 'Zephyr', 'Drafty', 'Vortex', 'Gale', 'Skyward', 'Turbine'],
    levelNouns: ['Ridge', 'Terrace', 'Windmill', 'Pass', 'Lookout', 'Crest', 'Summit', 'Bluff', 'Bridge', 'Peak'],
  },
  {
    worldIndex: 3,
    name: 'Nimbus Surf Archipelago',
    badgeIcon: '🏄',
    accentColor: '#06b6d4',
    skyTop: '#0284c7',
    skyHorizon: '#a5f3fc',
    fogColor: '#cffafe',
    topColors: ['#38bdf8', '#22d3ee', '#34d399'],
    trimColors: ['#fde047', '#f472b6'],
    rockColor: '#64748b',
    levelAdjectives: ['Gliding', 'Tidal', 'Azure', 'Coastal', 'Skimming', 'Cresting', 'Surfing', 'Drifting', 'Lagoon', 'Horizon'],
    levelNouns: ['Reef', 'Atoll', 'Boardwalk', 'Cove', 'Pier', 'Jetty', 'Channel', 'Arch', 'Key', 'Bay'],
  },
  {
    worldIndex: 4,
    name: 'Balloon Bounce Citadel',
    badgeIcon: '🎈',
    accentColor: '#a855f7',
    skyTop: '#4f46e5',
    skyHorizon: '#fbcfe8',
    fogColor: '#ede9fe',
    topColors: ['#c084fc', '#38bdf8', '#34d399'],
    trimColors: ['#fde047', '#f43f5e'],
    rockColor: '#581c87',
    levelAdjectives: ['Bouncy', 'Floating', 'Velvet', 'Popping', 'Soaring', 'Springy', 'Bubble', 'Skybound', 'Lofty', 'Prism'],
    levelNouns: ['Tower', 'Balcony', 'Spire', 'Courtyard', 'Bastion', 'Roost', 'Canopy', 'Deck', 'Keep', 'Citadel'],
  },
  {
    worldIndex: 5,
    name: 'Clockwork Carousel Skies',
    badgeIcon: '⚙️',
    accentColor: '#f59e0b',
    skyTop: '#1d4ed8',
    skyHorizon: '#fed7aa',
    fogColor: '#ffedd5',
    topColors: ['#fbbf24', '#fb923c', '#38bdf8'],
    trimColors: ['#ef4444', '#facc15'],
    rockColor: '#78350f',
    levelAdjectives: ['Ticking', 'Clockwork', 'Gearbox', 'Brass', 'Spinning', 'Pendulum', 'Rotary', 'Cogwheel', 'Kinetic', 'Grand'],
    levelNouns: ['Carousel', 'Ring', 'Mechanism', 'Track', 'Foundry', 'Bridge', 'Rotunda', 'Viaduct', 'Tower', 'Works'],
  },
  {
    worldIndex: 6,
    name: 'Thunderpuff Crossing',
    badgeIcon: '⚡',
    accentColor: '#6366f1',
    skyTop: '#1e1b4b',
    skyHorizon: '#c7d2fe',
    fogColor: '#e0e7ff',
    topColors: ['#818cf8', '#38bdf8', '#c084fc'],
    trimColors: ['#fde047', '#22d3ee'],
    rockColor: '#312e81',
    levelAdjectives: ['Crackling', 'Stormy', 'Charged', 'Nimble', 'Nimbus', 'Volt', 'Tempest', 'Electric', 'Bolt', 'Cloudburst'],
    levelNouns: ['Crossing', 'Stepping', 'Path', 'Causeway', 'Span', 'Trail', 'Vault', 'Cascade', 'Gorge', 'Pass'],
  },
  {
    worldIndex: 7,
    name: 'Starlight Acrobats',
    badgeIcon: '🌟',
    accentColor: '#eab308',
    skyTop: '#0f172a',
    skyHorizon: '#f5d0fe',
    fogColor: '#fae8ff',
    topColors: ['#a855f7', '#ec4899', '#38bdf8'],
    trimColors: ['#fde047', '#2dd4bf'],
    rockColor: '#3b0764',
    levelAdjectives: ['Starlit', 'Cosmic', 'Acrobatic', 'Comet', 'Twilight', 'Lunar', 'Meteor', 'Nebula', 'Astral', 'Radiant'],
    levelNouns: ['Trapeze', 'Ring', 'Arena', 'Stage', 'Ribbon', 'Circuit', 'Loop', 'Perch', 'Gallery', 'Dome'],
  },
  {
    worldIndex: 8,
    name: 'Cyclone Canyon',
    badgeIcon: '🌪️',
    accentColor: '#0ea5e9',
    skyTop: '#0c4a6e',
    skyHorizon: '#7dd3fc',
    fogColor: '#e0f2fe',
    topColors: ['#0ea5e9', '#14b8a6', '#f59e0b'],
    trimColors: ['#fef08a', '#f43f5e'],
    rockColor: '#334155',
    levelAdjectives: ['Cyclone', 'Whirlwind', 'Howling', 'Slipstream', 'Rushing', 'Crosswind', 'Typhoon', 'Jetstream', 'Updraft', 'Turbulent'],
    levelNouns: ['Canyon', 'Chasm', 'Gorge', 'Trench', 'Flume', 'Corridor', 'Cut', 'Narrows', 'Ravine', 'Abyss'],
  },
  {
    worldIndex: 9,
    name: 'Royal Crown Spire',
    badgeIcon: '🏰',
    accentColor: '#f43f5e',
    skyTop: '#31102f',
    skyHorizon: '#fecdd3',
    fogColor: '#ffe4e6',
    topColors: ['#fb7185', '#f59e0b', '#a855f7'],
    trimColors: ['#fde047', '#ffffff'],
    rockColor: '#881337',
    levelAdjectives: ['Royal', 'Gilded', 'Regal', 'Crown', 'Imperial', 'Sovereign', 'Ruby', 'Majestic', 'Ascendant', 'Scepter'],
    levelNouns: ['Stair', 'Spire', 'Rampart', 'Parapet', 'Terrace', 'Bridge', 'Ascent', 'Throne', 'Pinnacle', 'Crown'],
  },
  {
    worldIndex: 10,
    name: 'Grand Master Sky Gauntlet',
    badgeIcon: '👑',
    accentColor: '#eab308',
    skyTop: '#020617',
    skyHorizon: '#fda4af',
    fogColor: '#fde68a',
    topColors: ['#facc15', '#f97316', '#ec4899'],
    trimColors: ['#fde047', '#22d3ee'],
    rockColor: '#451a03',
    levelAdjectives: ['Apex', 'Hyper', 'Master', 'Supreme', 'Titanic', 'Mythic', 'Celestial', 'Omega', 'Legend', 'Ultimate'],
    levelNouns: ['Gauntlet', 'Trial', 'Crucible', 'Odyssey', 'Marathon', 'Skyway', 'Summit', 'Showdown', 'Finale', 'Crown'],
  },
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type StageArchetype =
  | 'bridge_gap'
  | 'pinwheel_gate'
  | 'ladder_climb'
  | 'bounce_launch'
  | 'fragile_gauntlet'
  | 'surf_coaster'
  | 'sweeper_plaza'
  | 'moving_convoy';

function buildStagePool(levelNum: number): StageArchetype[] {
  if (levelNum <= 10) {
    return ['bridge_gap', 'sweeper_plaza', 'pinwheel_gate', 'moving_convoy', 'bounce_launch'];
  }
  if (levelNum <= 20) {
    return ['bridge_gap', 'pinwheel_gate', 'ladder_climb', 'sweeper_plaza', 'moving_convoy', 'fragile_gauntlet'];
  }
  if (levelNum <= 30) {
    return ['surf_coaster', 'fragile_gauntlet', 'bounce_launch', 'bridge_gap', 'sweeper_plaza', 'pinwheel_gate'];
  }
  if (levelNum <= 40) {
    return ['sweeper_plaza', 'bounce_launch', 'fragile_gauntlet', 'ladder_climb', 'moving_convoy', 'surf_coaster'];
  }
  return [
    'sweeper_plaza',
    'fragile_gauntlet',
    'bridge_gap',
    'ladder_climb',
    'bounce_launch',
    'moving_convoy',
    'surf_coaster',
    'pinwheel_gate',
  ];
}

export function generateLevelDef(levelNum: number): ActivityDef {
  const worldIdx = Math.ceil(levelNum / 10);
  const theme = WORLD_THEMES[Math.min(WORLD_THEMES.length - 1, worldIdx - 1)];
  const rng = mulberry32(levelNum * 7919 + 421);

  const id = `level_${levelNum}` as const;
  const progressRatio = (levelNum - 1) / 99; // 0.0 -> 1.0
  const difficultyRating = Math.min(10, Math.max(1, Math.ceil(levelNum / 10)));

  const adj = theme.levelAdjectives[(levelNum - 1) % theme.levelAdjectives.length];
  const noun =
    theme.levelNouns[(Math.floor((levelNum - 1) / 2) + worldIdx) % theme.levelNouns.length];
  const title =
    levelNum === 100 ? 'The Ultimate Sky Crown' : `${adj} ${noun} ${levelNum}`;

  const stageCount =
    levelNum <= 14 ? 3 : levelNum <= 34 ? 4 : levelNum <= 64 ? 5 : levelNum <= 89 ? 6 : 7;

  const platforms: IslandPlatformDef[] = [];
  const movingPlatforms: MovingPlatformDef[] = [];
  const bouncePads: BouncePadDef[] = [];
  const windLaunchers: WindLauncherDef[] = [];
  const pinwheels: PinwheelDef[] = [];
  const balloons: BalloonDef[] = [];
  const props: MovablePropDef[] = [];
  const rings: RingDef[] = [];
  const surfTracks: CloudSurfTrackDef[] = [];
  const collectibles: CollectibleDef[] = [];
  const structures: CarnivalStructureDef[] = [];
  const anchors: AnchorPointDef[] = [];
  const sweepers: SweeperObstacleDef[] = [];
  const crosswinds: CrosswindZoneDef[] = [];
  const fragilePlatforms: FragilePlatformDef[] = [];
  const bumpers: BumperOrbDef[] = [];

  const allowance: ConstructionAllowance = {
    cloud_bridge: 0,
    rope_ladder: 0,
    bounce_pad: 0,
  };

  // Starting plaza
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let currentHalfZ = 9.0;

  platforms.push({
    id: `${id}_start`,
    shape: 'cylinder',
    pos: { x: 0, y: 0, z: 0 },
    size: { x: 9.5, y: 3.6, z: 9.5 },
    topColor: theme.topColors[0],
    trimColor: theme.trimColors[0],
    rockColor: theme.rockColor,
    hasCarnivalTent: true,
    isCheckpoint: true,
  });

  structures.push({
    id: `${id}_tent`,
    kind: 'tent',
    pos: { x: (levelNum % 2 === 0 ? 1 : -1) * 5.8, y: 0, z: 2.8 },
    rotY: levelNum % 2 === 0 ? -0.45 : 0.45,
    scale: 1.0,
  });

  collectibles.push({
    id: `${id}_t_start`,
    kind: 'token',
    pos: { x: 0, y: 1.2, z: -4.2 },
  });

  const pool = buildStagePool(levelNum);
  const usedArchetypes: StageArchetype[] = [];
  const featuredSet = new Set<string>();
  let secretAdded = false;
  let starsAdded = 0;

  const sweeperSpeed = 1.2 + progressRatio * 1.45;
  const fragileBreakDelay = Math.max(0.82, 1.55 - progressRatio * 0.7);
  const crosswindStrength = 8.0 + progressRatio * 7.5;
  const movingSpeed = 1.3 + progressRatio * 1.1;

  for (let s = 0; s < stageCount; s++) {
    // Choose archetype deterministically while ensuring rich variety in every level
    let arch = pool[(levelNum + s * 3 + Math.floor(rng() * 2)) % pool.length];
    if (s > 0 && arch === usedArchetypes[s - 1]) {
      arch = pool[(pool.indexOf(arch) + 1) % pool.length];
    }
    // Guarantee at least one SkyBuilder construction stage per level
    if (
      s === stageCount - 1 &&
      allowance.cloud_bridge === 0 &&
      allowance.rope_ladder === 0 &&
      allowance.bounce_pad === 0
    ) {
      const builderStages: StageArchetype[] = ['bridge_gap', 'bounce_launch', 'ladder_climb'];
      arch = builderStages[levelNum % builderStages.length];
    }
    usedArchetypes.push(arch);

    const topCol = theme.topColors[(s + 1) % theme.topColors.length];
    const trimCol = theme.trimColors[s % theme.trimColors.length];
    const sideSign = (s + levelNum) % 2 === 0 ? 1 : -1;
    const isCheckpointStage = s % 2 === 1 || s === stageCount - 1;

    if (arch === 'bridge_gap') {
      allowance.cloud_bridge += 1;
      featuredSet.add('Cloud Bridge');

      const gap = 9.0 + Math.min(2.8, progressRatio * 2.5);
      const dy = 0.8 + (s % 2) * 0.6;
      const startAnchorZ = cz - currentHalfZ + 0.8;
      const nextHalfZ = 5.2;
      const destAnchorZ = startAnchorZ - gap;
      const nextCenterZ = destAnchorZ - nextHalfZ + 0.8;
      const nextX = cx + sideSign * (levelNum >= 20 ? 2.2 : 0);

      anchors.push(
        {
          id: `${id}_s${s}_br_a`,
          pos: { x: cx, y: cy + 0.05, z: startAnchorZ },
          type: 'bridge_start',
          compatibleTools: ['cloud_bridge'],
          maxSpanOrHeight: 15,
          levelId: id,
          label: `Stage ${s + 1} Pier`,
        },
        {
          id: `${id}_s${s}_br_b`,
          pos: { x: nextX, y: cy + dy + 0.05, z: destAnchorZ },
          type: 'bridge_dest',
          compatibleTools: ['cloud_bridge'],
          maxSpanOrHeight: 15,
          levelId: id,
          label: `Stage ${s + 1} Landing`,
        }
      );

      platforms.push({
        id: `${id}_s${s}_plat`,
        shape: 'box',
        pos: { x: nextX, y: cy + dy, z: nextCenterZ },
        size: { x: 10.5, y: 3.0, z: nextHalfZ * 2 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      // Add Crosswind across the bridge starting World 2 (Level 11+)
      if (levelNum >= 11) {
        featuredSet.add('Crosswinds');
        crosswinds.push({
          id: `${id}_s${s}_wind`,
          pos: { x: (cx + nextX) * 0.5, y: cy + dy * 0.5, z: (startAnchorZ + destAnchorZ) * 0.5 },
          size: { x: 10, y: 5.5, z: gap },
          force: { x: sideSign * crosswindStrength, y: 0, z: 0 },
          color: '#38bdf8',
        });
      }

      // Add Sweeper guarding the bridge landing from Level 30+
      if (levelNum >= 30) {
        featuredSet.add('Sweepers');
        sweepers.push({
          id: `${id}_s${s}_sw`,
          pos: { x: nextX, y: cy + dy, z: nextCenterZ },
          armLength: 4.0,
          speed: sideSign * sweeperSpeed,
          doubleBar: levelNum >= 48,
          phase: s * 0.8,
          color: '#ef4444',
        });
      }

      rings.push({
        id: `${id}_s${s}_ring`,
        pos: { x: (cx + nextX) * 0.5, y: cy + dy * 0.5 + 2.4, z: (startAnchorZ + destAnchorZ) * 0.5 },
        radius: 2.5,
        rotY: 0,
      });
      collectibles.push({
        id: `${id}_s${s}_tok`,
        kind: 'token',
        pos: { x: nextX, y: cy + dy + 1.2, z: nextCenterZ },
      });

      cx = nextX;
      cy = cy + dy;
      cz = nextCenterZ;
      currentHalfZ = nextHalfZ;
    } else if (arch === 'ladder_climb') {
      allowance.rope_ladder += 1;
      featuredSet.add('Rope Ladder');

      const climbHeight = 4.6 + Math.min(1.6, progressRatio * 1.4);
      const ladOffsetX = sideSign * 2.8;
      const botX = cx + sideSign * (currentHalfZ * 0.52);
      const topX = botX + ladOffsetX;
      const ladZ = cz - 1.5;

      anchors.push(
        {
          id: `${id}_s${s}_lad_bot`,
          pos: { x: botX, y: cy + 0.05, z: ladZ },
          type: 'ladder_bottom',
          compatibleTools: ['rope_ladder'],
          maxSpanOrHeight: 9.5,
          levelId: id,
          label: `Cliff Base ${s + 1}`,
        },
        {
          id: `${id}_s${s}_lad_top`,
          pos: { x: topX, y: cy + climbHeight + 0.05, z: ladZ },
          type: 'ladder_top',
          compatibleTools: ['rope_ladder'],
          maxSpanOrHeight: 9.5,
          levelId: id,
          label: `Cliff Top ${s + 1}`,
        }
      );

      const upperCenterX = topX + sideSign * 3.8;
      platforms.push({
        id: `${id}_s${s}_cliff`,
        shape: 'box',
        pos: { x: upperCenterX, y: cy + climbHeight, z: ladZ - 2.5 },
        size: { x: 9.0, y: climbHeight + 1.8, z: 11.0 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: true,
      });

      // Elevated sweeper or orbiting bumper on cliff top
      if (levelNum >= 22) {
        featuredSet.add('Sweepers');
        sweepers.push({
          id: `${id}_s${s}_cliff_sw`,
          pos: { x: upperCenterX, y: cy + climbHeight, z: ladZ - 3.5 },
          armLength: 3.6,
          speed: -sideSign * sweeperSpeed,
          doubleBar: levelNum >= 55,
          color: '#f97316',
        });
      }

      if (starsAdded < 3) {
        starsAdded += 1;
        collectibles.push({
          id: `${id}_s${s}_star`,
          kind: 'star',
          pos: { x: upperCenterX, y: cy + climbHeight + 1.6, z: ladZ - 4.5 },
        });
      } else {
        collectibles.push({
          id: `${id}_s${s}_tok`,
          kind: 'token',
          pos: { x: upperCenterX, y: cy + climbHeight + 1.2, z: ladZ - 2.5 },
        });
      }

      cx = upperCenterX;
      cy = cy + climbHeight;
      cz = ladZ - 2.5;
      currentHalfZ = 5.5;
    } else if (arch === 'bounce_launch') {
      allowance.bounce_pad += 1;
      featuredSet.add('Bounce Pad');

      const sockPos: Vec3 = { x: cx, y: cy + 0.05, z: cz - currentHalfZ + 2.0 };
      const targetX = cx + sideSign * (levelNum >= 28 ? 3.5 : 0);
      const targetY = cy + 2.4;
      const targetZ = sockPos.z - 19.0;
      const alignedRotY = Math.atan2(targetX - sockPos.x, targetZ - sockPos.z);

      anchors.push({
        id: `${id}_s${s}_bsock`,
        pos: sockPos,
        type: 'bounce_socket',
        compatibleTools: ['bounce_pad'],
        maxSpanOrHeight: 26,
        levelId: id,
        defaultRotY: alignedRotY + sideSign * 0.56,
        label: `Launch Socket ${s + 1}`,
      });

      platforms.push({
        id: `${id}_s${s}_land`,
        shape: 'cylinder',
        pos: { x: targetX, y: targetY, z: targetZ },
        size: { x: 6.2, y: 3.4, z: 6.2 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      rings.push({
        id: `${id}_s${s}_aring`,
        pos: {
          x: (sockPos.x + targetX) * 0.5,
          y: cy + 7.2,
          z: (sockPos.z + targetZ) * 0.5,
        },
        radius: 2.7,
        rotY: 0,
      });

      if (levelNum >= 36) {
        featuredSet.add('Bumper Orbs');
        bumpers.push({
          id: `${id}_s${s}_bmp`,
          center: { x: targetX, y: targetY + 1.1, z: targetZ },
          orbitRadiusX: 4.2,
          orbitRadiusZ: 4.2,
          speed: 1.4 + progressRatio * 0.9,
          phase: s * 1.1,
          orbRadius: 1.05,
          color: '#ec4899',
        });
      }

      collectibles.push({
        id: `${id}_s${s}_tok`,
        kind: 'token',
        pos: { x: targetX, y: targetY + 1.3, z: targetZ },
      });

      cx = targetX;
      cy = targetY;
      cz = targetZ;
      currentHalfZ = 6.2;
    } else if (arch === 'fragile_gauntlet') {
      featuredSet.add('Fragile Clouds');
      const stepCount = levelNum < 35 ? 2 : levelNum < 70 ? 3 : 4;
      const stepSpacing = 6.2;
      let fx = cx;
      let fy = cy;
      let fz = cz - currentHalfZ - 3.6;

      for (let k = 0; k < stepCount; k++) {
        fx += (k % 2 === 0 ? 1 : -1) * sideSign * 1.6;
        fy += 0.45;
        fragilePlatforms.push({
          id: `${id}_s${s}_fp${k}`,
          pos: { x: fx, y: fy, z: fz },
          size: { x: 3.9 - Math.min(0.7, progressRatio * 0.6), y: 0.5, z: 3.9 - Math.min(0.7, progressRatio * 0.6) },
          breakDelay: fragileBreakDelay,
          respawnDelay: 2.1,
          color: k % 2 === 0 ? '#93c5fd' : '#c4b5fd',
        });
        collectibles.push({
          id: `${id}_s${s}_fpt${k}`,
          kind: 'token',
          pos: { x: fx, y: fy + 1.1, z: fz },
        });
        fz -= stepSpacing;
      }

      if (levelNum >= 42) {
        featuredSet.add('Crosswinds');
        crosswinds.push({
          id: `${id}_s${s}_fcw`,
          pos: { x: cx, y: cy + 0.5, z: cz - currentHalfZ - (stepCount * stepSpacing) * 0.5 },
          size: { x: 11, y: 5.5, z: stepCount * stepSpacing },
          force: { x: -sideSign * crosswindStrength * 0.85, y: 0, z: 0 },
          color: '#a855f7',
        });
      }

      const landZ = fz - 4.2;
      platforms.push({
        id: `${id}_s${s}_fplaza`,
        shape: 'box',
        pos: { x: fx, y: fy + 0.5, z: landZ },
        size: { x: 10.0, y: 3.0, z: 9.5 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      cx = fx;
      cy = fy + 0.5;
      cz = landZ;
      currentHalfZ = 4.75;
    } else if (arch === 'pinwheel_gate') {
      featuredSet.add('Gust Pinwheel');
      const bridgeId = `${id}_s${s}_pbridge`;
      const bridgeLen = 11.5;
      const bridgeZ = cz - currentHalfZ - bridgeLen * 0.5;

      pinwheels.push({
        id: `${id}_s${s}_pw`,
        pos: { x: cx + sideSign * 4.0, y: cy + 0.05, z: cz - currentHalfZ + 2.5 },
        radius: 2.3,
        activatesId: bridgeId,
        color: trimCol,
      });

      platforms.push({
        id: bridgeId,
        shape: 'box',
        pos: { x: cx, y: cy + 0.4, z: bridgeZ },
        size: { x: 5.2, y: 1.1, z: bridgeLen },
        topColor: trimCol,
        trimColor: '#fef08a',
        rockColor: theme.rockColor,
        unlockedById: bridgeId,
        retractedOffset: { x: 0, y: -14, z: 0 },
      });

      if (levelNum >= 28) {
        featuredSet.add('Bumper Orbs');
        bumpers.push({
          id: `${id}_s${s}_pbmp`,
          center: { x: cx, y: cy + 1.25, z: bridgeZ },
          orbitRadiusX: 3.2,
          orbitRadiusZ: 1.4,
          speed: 1.5 + progressRatio * 0.9,
          phase: 0.4,
          orbRadius: 1.0,
          color: '#f43f5e',
        });
      }

      const landZ = bridgeZ - bridgeLen * 0.5 - 4.8;
      platforms.push({
        id: `${id}_s${s}_pland`,
        shape: 'cylinder',
        pos: { x: cx, y: cy + 0.9, z: landZ },
        size: { x: 6.2, y: 3.2, z: 6.2 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      if (starsAdded < 3) {
        starsAdded += 1;
        collectibles.push({
          id: `${id}_s${s}_pstar`,
          kind: 'star',
          pos: { x: cx, y: cy + 2.4, z: bridgeZ },
        });
      }

      cy = cy + 0.9;
      cz = landZ;
      currentHalfZ = 6.2;
    } else if (arch === 'surf_coaster') {
      featuredSet.add('Cloud Surf');
      const surfStartZ = cz - currentHalfZ + 1.0;
      const surfEndZ = surfStartZ - 31.0;
      const endX = cx + sideSign * 4.0;
      const endY = cy + 2.6;

      surfTracks.push({
        id: `${id}_s${s}_surf`,
        speed: 19 + progressRatio * 5,
        color: '#22d3ee',
        points: [
          { x: cx, y: cy + 1.1, z: surfStartZ },
          { x: cx - sideSign * 5.5, y: cy + 2.4, z: surfStartZ - 10 },
          { x: endX + sideSign * 4.5, y: cy + 3.4, z: surfStartZ - 21 },
          { x: endX, y: endY + 1.2, z: surfEndZ },
        ],
      });

      rings.push(
        {
          id: `${id}_s${s}_sr1`,
          pos: { x: cx - sideSign * 5.5, y: cy + 3.2, z: surfStartZ - 10 },
          radius: 2.8,
          rotY: sideSign * 0.25,
        },
        {
          id: `${id}_s${s}_sr2`,
          pos: { x: endX + sideSign * 4.5, y: cy + 4.2, z: surfStartZ - 21 },
          radius: 2.8,
          rotY: -sideSign * 0.25,
        }
      );

      const landZ = surfEndZ - 5.5;
      platforms.push({
        id: `${id}_s${s}_sland`,
        shape: 'cylinder',
        pos: { x: endX, y: endY, z: landZ },
        size: { x: 6.5, y: 3.4, z: 6.5 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: true,
      });

      if (starsAdded < 3) {
        starsAdded += 1;
        collectibles.push({
          id: `${id}_s${s}_sstar`,
          kind: 'star',
          pos: { x: endX + sideSign * 4.5, y: cy + 4.2, z: surfStartZ - 21 },
        });
      }

      cx = endX;
      cy = endY;
      cz = landZ;
      currentHalfZ = 6.5;
    } else if (arch === 'moving_convoy') {
      featuredSet.add('Moving Platforms');
      const moverCount = levelNum < 40 ? 1 : levelNum < 75 ? 2 : 3;
      let mz = cz - currentHalfZ - 4.8;
      let my = cy + 0.5;

      for (let m = 0; m < moverCount; m++) {
        const dir = (m % 2 === 0 ? 1 : -1) * sideSign;
        movingPlatforms.push({
          id: `${id}_s${s}_mp${m}`,
          size: { x: 5.2, y: 1.15, z: 5.2 },
          startPos: { x: cx - dir * 4.8, y: my, z: mz },
          endPos: { x: cx + dir * 4.8, y: my + 0.6, z: mz },
          speed: movingSpeed + m * 0.18,
          phase: m * 1.4,
          color: '#fb923c',
        });
        if (levelNum >= 50 && m === 0) {
          featuredSet.add('Bumper Orbs');
          bumpers.push({
            id: `${id}_s${s}_mbmp`,
            center: { x: cx, y: my + 1.4, z: mz },
            orbitRadiusX: 4.5,
            orbitRadiusZ: 1.8,
            speed: 1.6 + progressRatio * 0.8,
            orbRadius: 1.0,
            color: '#a855f7',
          });
        }
        mz -= 7.4;
        my += 0.8;
      }

      const landZ = mz - 3.0;
      platforms.push({
        id: `${id}_s${s}_mland`,
        shape: 'box',
        pos: { x: cx, y: my, z: landZ },
        size: { x: 10.5, y: 3.0, z: 9.5 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      cy = my;
      cz = landZ;
      currentHalfZ = 4.75;
    } else {
      // 'sweeper_plaza' — Sweeper Plaza + Balloon Hop
      featuredSet.add('Sweepers');
      const plazaZ = cz - currentHalfZ - 11.0;
      const plazaY = cy + 1.2;

      balloons.push({
        id: `${id}_s${s}_bal`,
        pos: { x: cx, y: cy + 2.2, z: cz - currentHalfZ - 4.2 },
        radius: 2.3,
        bounceY: 16.5,
        color: trimCol,
        stripeColor: '#ffffff',
        bobAmp: 0.4,
        bobSpeed: 1.8,
      });

      platforms.push({
        id: `${id}_s${s}_splaza`,
        shape: 'cylinder',
        pos: { x: cx, y: plazaY, z: plazaZ },
        size: { x: 6.8, y: 3.4, z: 6.8 },
        topColor: topCol,
        trimColor: trimCol,
        rockColor: theme.rockColor,
        isCheckpoint: isCheckpointStage,
      });

      sweepers.push({
        id: `${id}_s${s}_sw`,
        pos: { x: cx, y: plazaY, z: plazaZ },
        armLength: 5.5,
        speed: sideSign * sweeperSpeed,
        doubleBar: levelNum >= 41,
        phase: s * 0.9,
        color: '#ef4444',
      });

      if (levelNum >= 65) {
        featuredSet.add('Bumper Orbs');
        bumpers.push({
          id: `${id}_s${s}_sbmp`,
          center: { x: cx, y: plazaY + 1.15, z: plazaZ },
          orbitRadiusX: 4.4,
          orbitRadiusZ: 4.4,
          speed: -sideSign * (1.5 + progressRatio * 0.8),
          orbRadius: 1.0,
          color: '#f59e0b',
        });
      }

      collectibles.push({
        id: `${id}_s${s}_stok`,
        kind: 'token',
        pos: { x: cx + sideSign * 3.2, y: plazaY + 1.3, z: plazaZ },
      });

      cy = plazaY;
      cz = plazaZ;
      currentHalfZ = 6.8;
    }

    // Add Secret Gem Cove on middle stage
    if (!secretAdded && s === Math.floor(stageCount / 2)) {
      secretAdded = true;
      const secDir = sideSign;
      const secBridgeId = `${id}_secret_bridge`;
      const secIsleX = cx + secDir * 17.0;

      platforms.push(
        {
          id: secBridgeId,
          shape: 'box',
          pos: { x: cx + secDir * 10.0, y: cy + 0.6, z: cz },
          size: { x: 6.8, y: 1.0, z: 4.4 },
          topColor: '#c084fc',
          trimColor: '#fde047',
          rockColor: '#6d28d9',
          unlockedById: secBridgeId,
          retractedOffset: { x: 0, y: -14, z: 0 },
        },
        {
          id: `${id}_secret_isle`,
          shape: 'cylinder',
          pos: { x: secIsleX, y: cy + 1.2, z: cz },
          size: { x: 5.5, y: 2.6, z: 5.5 },
          topColor: '#a855f7',
          trimColor: '#fde047',
          rockColor: '#581c87',
        }
      );

      props.push({
        id: `${id}_secret_crate`,
        kind: 'star_crate',
        pos: { x: cx - secDir * 3.0, y: cy + 0.9, z: cz + 1.8 },
        radius: 1.0,
        color: '#f59e0b',
        lightweight: true,
        targetPadPos: { x: cx + secDir * 4.2, y: cy + 0.1, z: cz },
        unlocksId: secBridgeId,
      });

      collectibles.push({
        id: `${id}_secret_gem`,
        kind: 'secret_gem',
        pos: { x: secIsleX, y: cy + 2.9, z: cz },
      });
    }
  }

  // Ensure at least 3 rings & 3 stars across every level
  while (rings.length < 3) {
    const idx = rings.length;
    rings.push({
      id: `${id}_extra_ring_${idx}`,
      pos: { x: cx, y: cy + 3.0, z: cz - currentHalfZ - 4.0 - idx * 3.5 },
      radius: 2.7,
      rotY: 0,
    });
  }

  // Final Wind Launcher / Balloon Bridge to Finish Crown Island
  const preFinishGap = 15.0;
  const finishZ = cz - currentHalfZ - preFinishGap;
  const finishY = cy + 2.0;

  windLaunchers.push({
    id: `${id}_fin_launch`,
    pos: { x: cx, y: cy + 0.1, z: cz - currentHalfZ + 2.2 },
    radius: 1.9,
    launchVel: { x: 0, y: 14.2, z: -12.0 },
    label: 'Finish Gust Cannon',
  });

  rings.push({
    id: `${id}_fin_ring`,
    pos: { x: cx, y: finishY + 2.6, z: (cz - currentHalfZ + finishZ) * 0.5 },
    radius: 2.9,
    rotY: 0,
  });

  while (starsAdded < 3) {
    starsAdded += 1;
    collectibles.push({
      id: `${id}_fin_star_${starsAdded}`,
      kind: 'star',
      pos: {
        x: cx + (starsAdded === 2 ? 2.5 : starsAdded === 3 ? -2.5 : 0),
        y: finishY + 2.2,
        z: finishZ + 5.5 - starsAdded * 1.5,
      },
    });
  }

  platforms.push({
    id: `${id}_finish`,
    shape: 'cylinder',
    pos: { x: cx, y: finishY, z: finishZ },
    size: { x: 10.5, y: 4.2, z: 10.5 },
    topColor: '#fde047',
    trimColor: '#ef4444',
    rockColor: theme.rockColor,
    hasArch: true,
  });

  structures.push(
    {
      id: `${id}_ferris`,
      kind: 'ferris_wheel',
      pos: { x: cx + (levelNum % 2 === 0 ? -22 : 22), y: finishY * 0.5 + 2, z: finishZ * 0.55 },
      rotY: levelNum % 2 === 0 ? 0.45 : -0.45,
      scale: 1.25,
    },
    {
      id: `${id}_gate`,
      kind: 'gate',
      pos: { x: cx, y: finishY, z: finishZ - 3.5 },
      rotY: 0,
      scale: 1.15,
    }
  );

  // Add fallback Bounce Pad if level hasn't had a SkyBuilder tool yet
  if (
    allowance.cloud_bridge === 0 &&
    allowance.rope_ladder === 0 &&
    allowance.bounce_pad === 0
  ) {
    allowance.cloud_bridge = 1;
    featuredSet.add('Cloud Bridge');
  }

  const featuredAbilities = Array.from(featuredSet).slice(0, 3);
  if (featuredAbilities.length < 3) {
    for (const fallback of ['Gust Blast', 'Wind Jump', 'Sky Stunts']) {
      if (featuredAbilities.length < 3 && !featuredAbilities.includes(fallback)) {
        featuredAbilities.push(fallback);
      }
    }
  }

  const parTimeSeconds = Math.round(55 + stageCount * 14 + progressRatio * 20);
  const baseThreshold = 1000 + stageCount * 320 + levelNum * 15;

  const obstacleSummary = [
    sweepers.length > 0 ? `${sweepers.length} Sweeper${sweepers.length > 1 ? 's' : ''}` : null,
    crosswinds.length > 0 ? `${crosswinds.length} Crosswind${crosswinds.length > 1 ? 's' : ''}` : null,
    fragilePlatforms.length > 0 ? `${fragilePlatforms.length} Fragile Clouds` : null,
    bumpers.length > 0 ? `${bumpers.length} Bumper Orb${bumpers.length > 1 ? 's' : ''}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  const subtitle = obstacleSummary
    ? `${theme.name} • ${obstacleSummary}`
    : `${theme.name} • SkyBuilder Course`;

  const description = `World ${worldIdx} — Level ${levelNum}. Navigate ${stageCount} escalating sky stages featuring ${featuredAbilities.join(', ')} to reach the Crown Gate!`;

  const builderTip =
    allowance.cloud_bridge > 0 && allowance.rope_ladder > 0
      ? 'Use SkyBuilder Cloud Bridges & Rope Ladders to cross gaps and climb high cliffs!'
      : allowance.bounce_pad > 0
        ? 'Place and aim your SkyBuilder Bounce Pad onto the target island ahead!'
        : allowance.rope_ladder > 0
          ? 'Hang a SkyBuilder Rope Ladder to scale the elevated cliffside platform!'
          : 'Connect a SkyBuilder Cloud Bridge across the broken sky gap!';

  return {
    id,
    order: levelNum,
    worldIndex: worldIdx,
    worldName: theme.name,
    difficultyRating,
    title,
    subtitle,
    description,
    badgeIcon: theme.badgeIcon,
    accentColor: theme.accentColor,
    skyTop: theme.skyTop,
    skyHorizon: theme.skyHorizon,
    fogColor: theme.fogColor,
    spawnPos: { x: 0, y: 1.5, z: 0 },
    finishPos: { x: cx, y: finishY + 1.0, z: finishZ },
    parTimeSeconds,
    starThresholds: [baseThreshold, Math.round(baseThreshold * 1.75), Math.round(baseThreshold * 2.5)],
    unlockRequirementStars: 0,
    featuredAbilities,
    constructionAllowance: allowance,
    builderTip,
    anchors,
    platforms,
    movingPlatforms,
    bouncePads,
    windLaunchers,
    pinwheels,
    balloons,
    props,
    rings,
    surfTracks,
    collectibles,
    structures,
    sweepers,
    crosswinds,
    fragilePlatforms,
    bumpers,
  };
}
