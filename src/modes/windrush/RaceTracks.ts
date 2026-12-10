import { Vec3 } from '../../types/carnival';
import { RaceCourseDef, RaceCourseId, RaceMedal, RaceTrackSegment } from '../../types/modes';

function yawBetween(a: Vec3, b: Vec3): number {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function buildChainSegments(
  prefix: string,
  points: Vec3[],
  width: number,
  color: string,
  curbColor: string
): RaceTrackSegment[] {
  const segs: RaceTrackSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    segs.push({
      id: `${prefix}_seg_${i}`,
      start: { ...points[i] },
      end: { ...points[i + 1] },
      width,
      color,
      curbColor,
    });
  }
  return segs;
}

const PINWHEEL_POINTS: Vec3[] = [
  { x: 0, y: 0, z: 10 },
  { x: 0, y: 0, z: -22 },
  { x: 10, y: 1.5, z: -55 },
  { x: 24, y: 2.8, z: -90 },
  { x: 14, y: 3.5, z: -128 },
  { x: -4, y: 2.2, z: -164 },
  { x: -4, y: 2.2, z: -202 },
];

const BALLOON_POINTS: Vec3[] = [
  { x: 0, y: 0, z: 10 },
  { x: 0, y: 0.8, z: -25 },
  { x: -18, y: 2.0, z: -58 },
  { x: -30, y: 3.2, z: -94 },
  { x: -10, y: 4.5, z: -130 },
  { x: 16, y: 3.0, z: -164 },
  { x: 18, y: 2.5, z: -202 },
  { x: 0, y: 3.2, z: -238 },
];

const STORM_POINTS: Vec3[] = [
  { x: 0, y: 0, z: 10 },
  { x: 0, y: 1.2, z: -26 },
  { x: 22, y: 3.5, z: -60 },
  { x: 34, y: 5.5, z: -98 },
  { x: 12, y: 6.0, z: -138 },
  { x: -18, y: 4.5, z: -172 },
  { x: -24, y: 5.2, z: -210 },
  { x: -6, y: 6.4, z: -246 },
  { x: 0, y: 6.4, z: -282 },
];

export const RACE_COURSES: RaceCourseDef[] = [
  {
    id: 'pinwheel_sprint',
    order: 1,
    name: 'Pinwheel Sprint',
    difficulty: 'Beginner',
    subtitle: 'Sunlit Speed Straightaways & Giant Pinwheels',
    description:
      'Wide cloudboard lanes framed by giant spinning carnival pinwheels, turbo boost rings, and beginner stunt ramps.',
    accentColor: '#38bdf8',
    skyTop: '#0284c7',
    skyHorizon: '#bae6fd',
    fogColor: '#dbeafe',
    goldTime: 26,
    silverTime: 36,
    bronzeTime: 48,
    spawnPos: { x: 0, y: 0.4, z: 6 },
    spawnYaw: Math.PI,
    segments: buildChainSegments(
      'ps',
      PINWHEEL_POINTS,
      11.5,
      '#e0f2fe',
      '#f59e0b'
    ),
    checkpoints: [
      { id: 'ps_cp1', index: 0, pos: { ...PINWHEEL_POINTS[1] }, yaw: yawBetween(PINWHEEL_POINTS[1], PINWHEEL_POINTS[2]), radius: 8 },
      { id: 'ps_cp2', index: 1, pos: { ...PINWHEEL_POINTS[2] }, yaw: yawBetween(PINWHEEL_POINTS[2], PINWHEEL_POINTS[3]), radius: 8 },
      { id: 'ps_cp3', index: 2, pos: { ...PINWHEEL_POINTS[3] }, yaw: yawBetween(PINWHEEL_POINTS[3], PINWHEEL_POINTS[4]), radius: 8 },
      { id: 'ps_cp4', index: 3, pos: { ...PINWHEEL_POINTS[4] }, yaw: yawBetween(PINWHEEL_POINTS[4], PINWHEEL_POINTS[5]), radius: 8 },
      { id: 'ps_cp5', index: 4, pos: { ...PINWHEEL_POINTS[5] }, yaw: yawBetween(PINWHEEL_POINTS[5], PINWHEEL_POINTS[6]), radius: 8 },
      { id: 'ps_fin', index: 5, pos: { ...PINWHEEL_POINTS[6] }, yaw: Math.PI, radius: 9, isFinish: true },
    ],
    boostRings: [
      { id: 'ps_br1', pos: { x: 0, y: 1.8, z: -12 }, yaw: Math.PI, radius: 3.4, boostSpeed: 34 },
      { id: 'ps_br2', pos: { x: 17, y: 4.1, z: -72 }, yaw: yawBetween(PINWHEEL_POINTS[2], PINWHEEL_POINTS[3]), radius: 3.4, boostSpeed: 36 },
      { id: 'ps_br3', pos: { x: 5, y: 4.5, z: -146 }, yaw: yawBetween(PINWHEEL_POINTS[4], PINWHEEL_POINTS[5]), radius: 3.4, boostSpeed: 36 },
      { id: 'ps_br4', pos: { x: -4, y: 4.0, z: -184 }, yaw: Math.PI, radius: 3.4, boostSpeed: 38 },
    ],
    windTunnels: [],
    obstacles: [
      { id: 'ps_pw1', kind: 'pinwheel_gate', pos: { x: -6.5, y: 1.5, z: -22 }, radius: 2.2, color: '#ec4899', speed: 2.6 },
      { id: 'ps_pw2', kind: 'pinwheel_gate', pos: { x: 17, y: 3.5, z: -55 }, radius: 2.4, color: '#f59e0b', speed: 3.0 },
      { id: 'ps_pw3', kind: 'pinwheel_gate', pos: { x: 20, y: 5.0, z: -128 }, radius: 2.4, color: '#10b981', speed: 3.2 },
    ],
    ramps: [
      { id: 'ps_ramp1', pos: { x: 0, y: 0.1, z: -36 }, yaw: Math.PI, width: 5.2, length: 6.0, height: 2.2 },
      { id: 'ps_ramp2', pos: { x: -4, y: 2.2, z: -175 }, yaw: Math.PI, width: 5.2, length: 6.0, height: 2.3 },
    ],
  },
  {
    id: 'balloon_rapids',
    order: 2,
    name: 'Balloon Rapids',
    difficulty: 'Intermediate',
    subtitle: 'Curving Cloud Bends, Bouncy Balloons & Sky Shortcut',
    description:
      'Navigate sweeping banked bends studded with bouncy carnival balloons, or take the soaring Wind Tunnel shortcut!',
    accentColor: '#f97316',
    skyTop: '#0369a1',
    skyHorizon: '#fed7aa',
    fogColor: '#ffedd5',
    goldTime: 32,
    silverTime: 44,
    bronzeTime: 58,
    spawnPos: { x: 0, y: 0.4, z: 6 },
    spawnYaw: Math.PI,
    segments: [
      ...buildChainSegments('br', BALLOON_POINTS, 9.2, '#fef3c7', '#fb7185'),
      // Optional Air-Current Shortcut bridge cutting across bend 3 -> bend 5
      {
        id: 'br_shortcut_1',
        start: { x: -24, y: 5.5, z: -96 },
        end: { x: 10, y: 5.5, z: -158 },
        width: 5.8,
        color: '#67e8f9',
        curbColor: '#06b6d4',
        isShortcut: true,
      },
    ],
    checkpoints: [
      { id: 'br_cp1', index: 0, pos: { ...BALLOON_POINTS[1] }, yaw: yawBetween(BALLOON_POINTS[1], BALLOON_POINTS[2]), radius: 7.5 },
      { id: 'br_cp2', index: 1, pos: { ...BALLOON_POINTS[2] }, yaw: yawBetween(BALLOON_POINTS[2], BALLOON_POINTS[3]), radius: 7.5 },
      { id: 'br_cp3', index: 2, pos: { ...BALLOON_POINTS[3] }, yaw: yawBetween(BALLOON_POINTS[3], BALLOON_POINTS[4]), radius: 7.5 },
      { id: 'br_cp4', index: 3, pos: { ...BALLOON_POINTS[4] }, yaw: yawBetween(BALLOON_POINTS[4], BALLOON_POINTS[5]), radius: 8.5 },
      { id: 'br_cp5', index: 4, pos: { ...BALLOON_POINTS[5] }, yaw: yawBetween(BALLOON_POINTS[5], BALLOON_POINTS[6]), radius: 7.5 },
      { id: 'br_cp6', index: 5, pos: { ...BALLOON_POINTS[6] }, yaw: yawBetween(BALLOON_POINTS[6], BALLOON_POINTS[7]), radius: 7.5 },
      { id: 'br_fin', index: 6, pos: { ...BALLOON_POINTS[7] }, yaw: yawBetween(BALLOON_POINTS[6], BALLOON_POINTS[7]), radius: 9, isFinish: true },
    ],
    boostRings: [
      { id: 'br_ring1', pos: { x: -9, y: 3.1, z: -42 }, yaw: yawBetween(BALLOON_POINTS[1], BALLOON_POINTS[2]), radius: 3.2, boostSpeed: 36 },
      { id: 'br_ring2', pos: { x: -8, y: 7.2, z: -126 }, yaw: yawBetween({ x: -24, y: 5.5, z: -96 }, { x: 10, y: 5.5, z: -158 }), radius: 3.3, boostSpeed: 40 },
      { id: 'br_ring3', pos: { x: 17, y: 4.5, z: -184 }, yaw: Math.PI, radius: 3.2, boostSpeed: 38 },
    ],
    windTunnels: [
      {
        id: 'br_wt1',
        start: { x: -23, y: 5.5, z: -98 },
        end: { x: 8, y: 5.5, z: -154 },
        radius: 4.5,
        boostForce: 36,
      },
    ],
    obstacles: [
      { id: 'br_b1', kind: 'floating_balloon', pos: { x: -2.2, y: 2.3, z: -26 }, radius: 1.9, color: '#fb7185', stripeColor: '#fde047', phase: 0 },
      { id: 'br_b2', kind: 'floating_balloon', pos: { x: -24, y: 4.0, z: -76 }, radius: 2.1, color: '#38bdf8', stripeColor: '#ffffff', phase: 1.5 },
      { id: 'br_b3', kind: 'floating_balloon', pos: { x: 3, y: 5.2, z: -147 }, radius: 2.0, color: '#a855f7', stripeColor: '#fde047', phase: 3.0 },
      { id: 'br_b4', kind: 'floating_balloon', pos: { x: 12, y: 4.2, z: -216 }, radius: 2.1, color: '#22c55e', stripeColor: '#ffffff', phase: 0.8 },
    ],
    ramps: [
      { id: 'br_r1', pos: { x: -28, y: 3.2, z: -92 }, yaw: yawBetween(BALLOON_POINTS[3], { x: -24, y: 5.5, z: -96 }), width: 4.6, length: 5.6, height: 2.4 },
      { id: 'br_r2', pos: { x: 17, y: 2.7, z: -195 }, yaw: Math.PI, width: 4.8, length: 6.2, height: 2.5 },
    ],
  },
  {
    id: 'storm_circuit',
    order: 3,
    name: 'Storm Circuit',
    difficulty: 'Advanced',
    subtitle: 'Electric Wind Tunnels, Rotating Sweepers & Mega Jumps',
    description:
      'High-altitude twilight speedway featuring roaring wind tunnels, rotating sweeper gates to hop, and massive stunt launches.',
    accentColor: '#8b5cf6',
    skyTop: '#1e1b4b',
    skyHorizon: '#7c3aed',
    fogColor: '#4c1d95',
    goldTime: 38,
    silverTime: 50,
    bronzeTime: 66,
    spawnPos: { x: 0, y: 0.4, z: 6 },
    spawnYaw: Math.PI,
    segments: [
      ...buildChainSegments('sc', STORM_POINTS, 8.6, '#c4b5fd', '#22d3ee'),
      {
        id: 'sc_shortcut_sky',
        start: { x: 12, y: 8.0, z: -138 },
        end: { x: -20, y: 7.5, z: -208 },
        width: 5.5,
        color: '#22d3ee',
        curbColor: '#facc15',
        isShortcut: true,
      },
    ],
    checkpoints: [
      { id: 'sc_cp1', index: 0, pos: { ...STORM_POINTS[1] }, yaw: yawBetween(STORM_POINTS[1], STORM_POINTS[2]), radius: 7.5 },
      { id: 'sc_cp2', index: 1, pos: { ...STORM_POINTS[2] }, yaw: yawBetween(STORM_POINTS[2], STORM_POINTS[3]), radius: 7.5 },
      { id: 'sc_cp3', index: 2, pos: { ...STORM_POINTS[3] }, yaw: yawBetween(STORM_POINTS[3], STORM_POINTS[4]), radius: 7.5 },
      { id: 'sc_cp4', index: 3, pos: { ...STORM_POINTS[4] }, yaw: yawBetween(STORM_POINTS[4], STORM_POINTS[5]), radius: 8.5 },
      { id: 'sc_cp5', index: 4, pos: { ...STORM_POINTS[5] }, yaw: yawBetween(STORM_POINTS[5], STORM_POINTS[6]), radius: 8.0 },
      { id: 'sc_cp6', index: 5, pos: { ...STORM_POINTS[6] }, yaw: yawBetween(STORM_POINTS[6], STORM_POINTS[7]), radius: 8.0 },
      { id: 'sc_cp7', index: 6, pos: { ...STORM_POINTS[7] }, yaw: yawBetween(STORM_POINTS[7], STORM_POINTS[8]), radius: 8.0 },
      { id: 'sc_fin', index: 7, pos: { ...STORM_POINTS[8] }, yaw: Math.PI, radius: 9.5, isFinish: true },
    ],
    boostRings: [
      { id: 'sc_r1', pos: { x: 11, y: 4.2, z: -42 }, yaw: yawBetween(STORM_POINTS[1], STORM_POINTS[2]), radius: 3.2, boostSpeed: 40 },
      { id: 'sc_r2', pos: { x: 23, y: 7.5, z: -118 }, yaw: yawBetween(STORM_POINTS[3], STORM_POINTS[4]), radius: 3.2, boostSpeed: 42 },
      { id: 'sc_r3', pos: { x: -4, y: 9.6, z: -172 }, yaw: yawBetween({ x: 12, y: 8, z: -138 }, { x: -20, y: 7.5, z: -208 }), radius: 3.3, boostSpeed: 44 },
      { id: 'sc_r4', pos: { x: -3, y: 8.2, z: -264 }, yaw: Math.PI, radius: 3.3, boostSpeed: 44 },
    ],
    windTunnels: [
      {
        id: 'sc_wt1',
        start: { x: 24, y: 4.2, z: -64 },
        end: { x: 33, y: 6.2, z: -96 },
        radius: 4.8,
        boostForce: 40,
      },
      {
        id: 'sc_wt2',
        start: { x: -22, y: 5.5, z: -214 },
        end: { x: -7, y: 6.8, z: -244 },
        radius: 4.8,
        boostForce: 42,
      },
    ],
    obstacles: [
      { id: 'sc_sw1', kind: 'rotating_sweeper', pos: { x: 0, y: 2.0, z: -24 }, radius: 1.0, sweepLength: 4.4, color: '#f43f5e', speed: 2.2, phase: 0 },
      { id: 'sc_sw2', kind: 'rotating_sweeper', pos: { x: -3, y: 6.0, z: -155 }, radius: 1.0, sweepLength: 4.4, color: '#f59e0b', speed: -2.6, phase: 1.2 },
      { id: 'sc_sw3', kind: 'rotating_sweeper', pos: { x: -21, y: 5.8, z: -192 }, radius: 1.0, sweepLength: 4.4, color: '#22d3ee', speed: 2.8, phase: 2.1 },
    ],
    ramps: [
      { id: 'sc_ramp1', pos: { x: 12, y: 6.0, z: -136 }, yaw: yawBetween({ x: 12, y: 8, z: -138 }, { x: -20, y: 7.5, z: -208 }), width: 4.8, length: 6.0, height: 2.6 },
      { id: 'sc_ramp2', pos: { x: -24, y: 5.2, z: -204 }, yaw: yawBetween(STORM_POINTS[6], STORM_POINTS[7]), width: 5.0, length: 6.2, height: 2.5 },
    ],
  },
];

export function getRaceCourse(id: RaceCourseId): RaceCourseDef {
  return RACE_COURSES.find((c) => c.id === id) ?? RACE_COURSES[0];
}

export function evaluateRaceMedal(course: RaceCourseDef, finishTimeSeconds: number): RaceMedal {
  if (finishTimeSeconds <= course.goldTime) return 'gold';
  if (finishTimeSeconds <= course.silverTime) return 'silver';
  if (finishTimeSeconds <= course.bronzeTime) return 'bronze';
  return 'none';
}

export function medalRank(medal: RaceMedal): number {
  switch (medal) {
    case 'gold':
      return 3;
    case 'silver':
      return 2;
    case 'bronze':
      return 1;
    default:
      return 0;
  }
}
