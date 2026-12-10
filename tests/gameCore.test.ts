import assert from 'node:assert/strict';
import { ACTIVITIES, getActivityById } from '../src/data/activities';
import { COMPANIONS, HATS, SKINS } from '../src/data/customization';
import { CarnivalSimulation, PlayerInput, sampleCatmullRom } from '../src/game3d/PhysicsAndMovement';
import { ConstructionRepository } from '../src/skybuilder/ConstructionRepository';
import { PlacementValidator } from '../src/skybuilder/PlacementValidator';
import { ProgressRepository } from '../src/storage/ProgressRepository';
import { CrazyGamesBridge } from '../src/sdk/crazygames';
import { AnchorRuntime } from '../src/types/carnival';

function emptyInput(overrides: Partial<PlayerInput> = {}): PlayerInput {
  return {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: false,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
    interactPressed: false,
    ...overrides,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('All 100 Cloud Carnival activities are defined with rich 3D elements, 10 worlds, and SkyBuilder anchors', () => {
  assert.equal(ACTIVITIES.length, 100);
  const expectedFirstFiveIds = [
    'welcome_carnival',
    'pinwheel_playground',
    'cloudboard_coast',
    'bubble_trouble',
    'great_sky_carnival',
  ];
  assert.deepEqual(
    ACTIVITIES.slice(0, 5).map((a) => a.id),
    expectedFirstFiveIds
  );

  const seenIds = new Set<string>();
  const validator = new PlacementValidator();

  for (let i = 0; i < ACTIVITIES.length; i++) {
    const act = ACTIVITIES[i];
    assert.equal(act.order, i + 1, `${act.id} order should be ${i + 1}`);
    assert.ok(!seenIds.has(act.id), `Duplicate activity id ${act.id}`);
    seenIds.add(act.id);

    const expectedWorld = Math.ceil((i + 1) / 10);
    assert.equal(act.worldIndex, expectedWorld, `${act.id} worldIndex`);

    assert.ok(act.platforms.length >= 4, `${act.id} needs platforms`);
    assert.ok(act.collectibles.some((c) => c.kind === 'star'), `${act.id} needs stars`);
    assert.ok(act.collectibles.some((c) => c.kind === 'secret_gem'), `${act.id} needs secret gem`);
    assert.ok(act.rings.length >= 3, `${act.id} needs sky rings`);
    assert.ok(act.anchors.length >= 1, `${act.id} needs SkyBuilder anchors`);
    assert.ok(act.builderTip.length > 5, `${act.id} needs builderTip`);

    // Validate generated SkyBuilder anchors (Levels 6-100) are geometrically sound
    if (act.order >= 6) {
      for (let aIdx = 0; aIdx < act.anchors.length; aIdx++) {
        const a = act.anchors[aIdx];
        if (a.type === 'bridge_start') {
          const b = act.anchors[aIdx + 1];
          assert.ok(b && b.type === 'bridge_dest', `${act.id} bridge_start must pair with bridge_dest`);
          const res = validator.validateCloudBridge(
            { def: a, occupiedByObjectId: null },
            { def: b, occupiedByObjectId: null },
            act.platforms,
            new Set(),
            () => 'test_br'
          );
          assert.equal(res.valid, true, `${act.id} bridge invalid: ${res.reason}`);
        } else if (a.type === 'ladder_bottom') {
          const b = act.anchors[aIdx + 1];
          assert.ok(b && b.type === 'ladder_top', `${act.id} ladder_bottom must pair with ladder_top`);
          const res = validator.validateRopeLadder(
            { def: a, occupiedByObjectId: null },
            { def: b, occupiedByObjectId: null },
            () => 'test_lad'
          );
          assert.equal(res.valid, true, `${act.id} ladder invalid: ${res.reason}`);
        } else if (a.type === 'bounce_socket') {
          // Verify socket can aim cleanly onto a target platform ahead
          const candidateRots = Array.from({ length: 36 }, (_, k) => (k / 36) * Math.PI * 2);
          const hasValidAim = candidateRots.some(
            (rot) =>
              validator.validateBouncePad(
                { def: a, occupiedByObjectId: null },
                rot,
                act.platforms,
                new Set(),
                () => 'test_pad'
              ).valid
          );
          assert.equal(hasValidAim, true, `${act.id} bounce_socket ${a.id} has no valid landing aim`);
        }
      }
    }
  }

  // Verify escalating obstacle complexity from early worlds to late worlds
  const lvl10 = getActivityById('level_10');
  const lvl55 = getActivityById('level_55');
  const lvl100 = getActivityById('level_100');
  const countObstacles = (a: typeof lvl10) =>
    (a.sweepers?.length ?? 0) +
    (a.crosswinds?.length ?? 0) +
    (a.fragilePlatforms?.length ?? 0) +
    (a.bumpers?.length ?? 0);

  assert.ok(countObstacles(lvl55) > 0, 'Mid-campaign level 55 has complex obstacles');
  assert.ok(countObstacles(lvl100) >= countObstacles(lvl10), 'Level 100 has more obstacles than Level 10');
  assert.ok(
    lvl100.sweepers?.some((s) => s.doubleBar) || (lvl100.bumpers?.length ?? 0) > 0,
    'Level 100 includes advanced X-sweepers or bumper orbs'
  );
});

test('Direct 3D movement, jumping, and platform collision work cleanly', () => {
  const sim = new CarnivalSimulation(getActivityById('welcome_carnival'), 'adventure');
  // Let player settle onto starting platform
  for (let i = 0; i < 20; i++) sim.step(0.03, emptyInput());
  assert.equal(sim.grounded, true);
  const startY = sim.playerPos.y;
  const startZ = sim.playerPos.z;

  // Move forward (moveZ = 1, cameraYaw = 0 moves along -Z)
  for (let i = 0; i < 15; i++) sim.step(0.03, emptyInput({ moveZ: 1 }));
  assert.ok(sim.playerPos.z < startZ - 2.0, 'Player should move forward along -Z');

  // Jump
  sim.step(0.02, emptyInput({ jumpPressed: true }));
  assert.ok(sim.playerVel.y > 10, 'Jump imparts upward velocity');
  sim.step(0.04, emptyInput());
  assert.ok(sim.playerPos.y > startY + 0.3, 'Player rises into the air');
});

test('Gust Blast spins Pinwheel to 100% and unfolds floating bridge', () => {
  const sim = new CarnivalSimulation(getActivityById('pinwheel_playground'), 'adventure');
  const bridgeBefore = sim.platforms.find((p) => p.def.id === 'pp_bridge1');
  assert.ok(bridgeBefore);
  assert.equal(bridgeBefore.unlockProgress, 0);

  // Move near pp_pin1 at (-4.8, 0.1, -6.5) facing it
  sim.playerPos = { x: -4.8, y: 0.2, z: -2.0 };
  sim.playerYaw = Math.PI; // Facing -Z toward pinwheel

  // Trigger two Gust Blasts
  sim.step(0.03, emptyInput({ gustPressed: true }));
  for (let i = 0; i < 25; i++) sim.step(0.03, emptyInput()); // Wait cooldown 0.55s
  sim.step(0.03, emptyInput({ gustPressed: true }));

  assert.equal(sim.pinwheels[0].activated, true);
  assert.ok(sim.unlockedIds.has('pp_bridge1'));

  // Let bridge animate up
  for (let i = 0; i < 30; i++) sim.step(0.03, emptyInput());
  assert.equal(bridgeBefore.unlockProgress, 1);
});

test('Wind Pull draws lightweight crate onto secret pad and unlocks secret bridge', () => {
  const sim = new CarnivalSimulation(getActivityById('pinwheel_playground'), 'adventure');
  const crate = sim.props.find((p) => p.def.id === 'pp_crate_pull');
  assert.ok(crate);
  const pad = crate.def.targetPadPos!;
  // Stand behind target pad facing crate (-X direction)
  sim.playerPos = { x: pad.x + 2.0, y: pad.y, z: pad.z };
  sim.playerYaw = -Math.PI / 2;

  for (let i = 0; i < 80; i++) {
    sim.step(0.03, emptyInput({ pullHeld: true }));
  }

  assert.equal(crate.lockedOnPad, true, 'Crate should lock onto target pad');
  assert.ok(sim.unlockedIds.has('pp_secret_bridge'), 'Secret bridge should unlock');
});

test('Wind Jump, Mid-Air Stunt Flip, and Stunt Combo multiplier escalate', () => {
  const sim = new CarnivalSimulation(getActivityById('bubble_trouble'), 'adventure');
  for (let i = 0; i < 15; i++) sim.step(0.03, emptyInput());

  sim.step(0.02, emptyInput({ jumpPressed: true }));
  sim.step(0.02, emptyInput({ windJumpPressed: true }));
  for (let i = 0; i < 14; i++) sim.step(0.03, emptyInput());
  sim.step(0.02, emptyInput({ stuntPressed: true }));

  const hud = sim.getHudSnapshot();
  assert.ok(hud.stuntCombo >= 2, 'Wind Jump + Sky Flip should build combo');
  assert.ok(hud.stuntPoints > 200, 'Stunts should award stunt points');
});

test('Cloud Surf spline locks rider onto 3D rail and supports stunt + dismount', () => {
  const act = getActivityById('cloudboard_coast');
  const sim = new CarnivalSimulation(act, 'adventure');
  const trackStart = act.surfTracks[0].points[0];

  sim.playerPos = { x: trackStart.x, y: trackStart.y, z: trackStart.z };
  sim.step(0.03, emptyInput());
  assert.equal(sim.surfingTrackId, 'cc_track1', 'Should attach to Cloud Surf track');

  // Ride for a few frames & trigger stunt
  sim.step(0.05, emptyInput({ stuntPressed: true }));
  assert.ok(sim.stuntTimer > 0, 'Cloud Surf allows mid-surf stunt flips');

  // Verify spline helper produces smooth curve
  const mid = sampleCatmullRom(act.surfTracks[0].points, 0.5);
  assert.ok(mid.pos.z < -15 && mid.pos.z > -40);

  // Jump off rail
  sim.step(0.03, emptyInput({ jumpPressed: true }));
  assert.equal(sim.surfingTrackId, null, 'Jump dismounts Cloud Surf');
  assert.ok(sim.playerVel.y > 10, 'Dismount jump gives aerial boost');
});

test('Giant Bouncy Balloons bounce player upward and falling safely respawns at checkpoint', () => {
  const act = getActivityById('bubble_trouble');
  const sim = new CarnivalSimulation(act, 'adventure');
  const balloon = act.balloons[0];

  sim.playerPos = { x: balloon.pos.x, y: balloon.pos.y + balloon.radius, z: balloon.pos.z };
  sim.playerVel = { x: 0, y: -4, z: 0 };
  sim.step(0.03, emptyInput());
  assert.ok(sim.playerVel.y >= balloon.bounceY - 1, 'Balloon imparts bounce impulse');

  // Simulate falling below sky limit
  sim.playerPos.y = -18;
  sim.step(0.03, emptyInput());
  assert.ok(sim.playerPos.y >= 0, 'Fall recovers cleanly to checkpoint');
});

test('Activity completion records stars, ghost run, unlocks cosmetics, and persists offline', () => {
  const repo = new ProgressRepository();
  const initial = repo.reset();
  assert.equal(initial.tokens, 10);

  const act = getActivityById('welcome_carnival');
  const sim = new CarnivalSimulation(act, 'wind_rush');
  for (let i = 0; i < 6; i++) sim.step(0.04, emptyInput({ moveZ: 1 }));
  sim.tokensCollected = 6;
  sim.starsCollected = 3;
  sim.secretFound = true;
  sim.baseScore = 2500;
  sim.playerPos = { ...act.finishPos };
  sim.step(0.03, emptyInput());

  assert.equal(sim.finishReached, true);
  const result = sim.buildResult(null);
  assert.equal(result.starsEarned, 3);
  assert.ok(result.ghostRun.length > 0, 'Ghost frames should be recorded');
  const ghostSim = new CarnivalSimulation(act, 'wind_rush', result.ghostRun);
  assert.ok(ghostSim.sampleGhostAt(0.12) !== null, 'Ghost interpolator returns sample');

  const { saveData, newlyUnlockedAchievements } = repo.recordActivityCompletion(result);
  assert.equal(saveData.activities.welcome_carnival.stars, 3);
  assert.ok(newlyUnlockedAchievements.includes('first_carnival'));
  assert.ok(saveData.tokens > 20);

  // Unlock cosmetic skin, hat, and companion with earned tokens
  const skinRes = repo.unlockSkin(SKINS[1].id);
  const hatRes = repo.unlockHat(HATS[1].id);
  const compRes = repo.unlockCompanion(COMPANIONS[1].id);
  assert.equal(skinRes.ok, true);
  assert.equal(hatRes.ok, true);
  assert.equal(compRes.ok, true);
  assert.equal(compRes.saveData.equippedSkin, SKINS[1].id);
  assert.equal(compRes.saveData.equippedHat, HATS[1].id);
  assert.equal(compRes.saveData.equippedCompanion, COMPANIONS[1].id);
});

// ---------------- SkyBuilder Construction System QA Tests ----------------

test('SkyBuilder Cloud Bridge validates span/slope/intersections, builds walkable deck, and refunds on dismantle', () => {
  const act = getActivityById('welcome_carnival');
  const sim = new CarnivalSimulation(act, 'adventure');

  sim.selectBuildTool('cloud_bridge');
  sim.selectAnchor('wc_bridge_start');
  sim.selectAnchor('wc_bridge_dest');

  const hudBefore = sim.getHudSnapshot().buildHud;
  assert.equal(hudBefore.previewValid, true, 'Bridge between wc_bridge_start and wc_bridge_dest is valid');
  assert.equal(hudBefore.allowance.cloud_bridge, 1);

  const built = sim.confirmBuild();
  assert.ok(built && built.tool === 'cloud_bridge');
  assert.equal(sim.getHudSnapshot().buildHud.allowance.cloud_bridge, 0, 'Allowance decrements to 0');

  // Step animations so bridge finishes assembling
  for (let i = 0; i < 20; i++) sim.step(0.03, emptyInput());
  assert.equal(built.buildAnimProgress, 1);

  // Walk player directly across the gap over the constructed Cloud Bridge (z = -9 -> -18)
  sim.playerPos = { x: 0, y: 0.2, z: -8.5 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) {
    sim.step(0.03, emptyInput({ moveZ: 1 }));
    assert.ok(sim.playerPos.y > -0.5, `Player stayed supported on bridge at z=${sim.playerPos.z.toFixed(2)}`);
  }
  assert.ok(sim.playerPos.z < -17.5 && sim.playerPos.z > -21.5, 'Player crossed the broken gap onto wc_step1');
  assert.equal(sim.grounded, true);

  // Dismantle and verify full refund
  const dismantled = sim.dismantleObject(built.id);
  assert.ok(dismantled);
  assert.equal(sim.getHudSnapshot().buildHud.allowance.cloud_bridge, 1, 'Dismantle refunds allowance');

  // Edge cases in PlacementValidator: span too wide, slope too steep, incompatible tool
  const validator = new PlacementValidator();
  const makeAnchor = (id: string, x: number, y: number, z: number, maxSpan = 12): AnchorRuntime => ({
    def: {
      id,
      pos: { x, y, z },
      type: 'bridge_start',
      compatibleTools: ['cloud_bridge'],
      maxSpanOrHeight: maxSpan,
      levelId: 'welcome_carnival',
    },
    occupiedByObjectId: null,
  });

  const tooWide = validator.validateCloudBridge(
    makeAnchor('a1', 0, 0, 0, 10),
    makeAnchor('a2', 0, 0, -15, 10),
    act.platforms,
    new Set(),
    () => 'x'
  );
  assert.equal(tooWide.valid, false);
  assert.ok(tooWide.reason.includes('too wide'));

  const tooSteep = validator.validateCloudBridge(
    makeAnchor('a1', 0, 0, 0, 20),
    makeAnchor('a2', 0, 9, -4, 20),
    act.platforms,
    new Set(),
    () => 'x'
  );
  assert.equal(tooSteep.valid, false);
  assert.ok(tooSteep.reason.includes('steep'));
});

test('SkyBuilder Rope Ladder validates height, enables climbing up to upper cliff platform, and exits cleanly', () => {
  const act = getActivityById('pinwheel_playground');
  const sim = new CarnivalSimulation(act, 'adventure');

  sim.selectBuildTool('rope_ladder');
  sim.selectAnchor('pp_lad_bot');
  sim.selectAnchor('pp_lad_top');

  assert.equal(sim.getHudSnapshot().buildHud.previewValid, true);
  const ladder = sim.confirmBuild();
  assert.ok(ladder && ladder.tool === 'rope_ladder');
  for (let i = 0; i < 20; i++) sim.step(0.03, emptyInput());

  // Move near ladder bottom and push forward to enter climb state
  sim.playerPos = { x: -10.2, y: 1.3, z: -29 };
  sim.step(0.03, emptyInput({ moveZ: 1 }));
  assert.equal(sim.climbingLadderId, ladder.id, 'Player attaches to Rope Ladder');
  assert.equal(sim.getHudSnapshot().isClimbing, true);

  // Climb to top
  for (let i = 0; i < 50; i++) {
    sim.step(0.03, emptyInput({ moveZ: 1 }));
  }
  assert.equal(sim.climbingLadderId, null, 'Player cleanly exits at ladder top');
  assert.ok(sim.playerPos.y >= 7.0, 'Player reaches elevated cliffside terrace y >= 7.0');

  // Validator rejects overly short climb & horizontal distance > 6m
  const validator = new PlacementValidator();
  const makeLad = (id: string, x: number, y: number, z: number): AnchorRuntime => ({
    def: {
      id,
      pos: { x, y, z },
      type: 'ladder_bottom',
      compatibleTools: ['rope_ladder'],
      maxSpanOrHeight: 9,
      levelId: 'pinwheel_playground',
    },
    occupiedByObjectId: null,
  });
  const flatRes = validator.validateRopeLadder(
    makeLad('l1', 0, 1, 0),
    makeLad('l2', 0, 2, -2),
    () => 'l'
  );
  assert.equal(flatRes.valid, false);
  const farRes = validator.validateRopeLadder(
    makeLad('l1', 0, 0, 0),
    makeLad('l2', 8, 5, 0),
    () => 'l'
  );
  assert.equal(farRes.valid, false);
});

test('SkyBuilder Bounce Pad shows trajectory preview, validates landing island when rotated, and launches player onto target', () => {
  const act = getActivityById('cloudboard_coast');
  const sim = new CarnivalSimulation(act, 'adventure');

  sim.selectBuildTool('bounce_pad');
  sim.selectAnchor('cc_bounce_sock');

  // Default rotY = Math.PI + 0.72 aims off-axis so landing is initially invalid
  const initialPreview = sim.builder.getPreview();
  assert.ok(initialPreview);
  assert.equal(initialPreview.valid, false, 'Off-axis bounce trajectory must be invalid');

  // Rotate back toward Math.PI (aiming at cc_mid2 along -Z)
  sim.rotateBouncePad(-0.72);
  const alignedPreview = sim.builder.getPreview();
  assert.ok(alignedPreview);
  assert.equal(alignedPreview.valid, true, 'Aligned trajectory onto cc_mid2 must be valid');
  assert.ok(alignedPreview.landingPoint && alignedPreview.landingPoint.z < -69);

  const pad = sim.confirmBuild();
  assert.ok(pad && pad.tool === 'bounce_pad');
  for (let i = 0; i < 20; i++) sim.step(0.03, emptyInput());

  // Step onto constructed Bounce Pad and simulate flight onto cc_mid2
  sim.playerPos = { x: pad.pos.x, y: pad.pos.y + 0.2, z: pad.pos.z };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  sim.step(0.03, emptyInput());
  assert.ok(sim.playerVel.y > 16 && sim.playerVel.z < -12, 'Constructed Bounce Pad imparts ballistic arc');

  for (let i = 0; i < 60; i++) {
    sim.step(0.03, emptyInput());
  }
  assert.equal(sim.grounded, true, 'Player lands cleanly on cc_mid2');
  assert.ok(sim.playerPos.z < -69 && sim.playerPos.z > -80, 'Player landed on target cc_mid2');
  assert.ok(sim.playerPos.y >= 5.4, 'Player is on top of cc_mid2');
});

test('Levels 4 & 5 multi-tool allowances and Free Build Sandbox persistence work end-to-end', () => {
  const l4 = getActivityById('bubble_trouble');
  assert.equal(l4.constructionAllowance.cloud_bridge, 1);
  assert.equal(l4.constructionAllowance.rope_ladder, 1);

  const l5 = getActivityById('great_sky_carnival');
  assert.equal(l5.constructionAllowance.cloud_bridge, 1);
  assert.equal(l5.constructionAllowance.rope_ladder, 1);
  assert.equal(l5.constructionAllowance.bounce_pad, 1);

  const repo = new ConstructionRepository();
  repo.clearSandbox('great_sky_carnival');

  const sandboxSim = new CarnivalSimulation(l5, 'free_build');
  assert.equal(sandboxSim.getHudSnapshot().buildHud.allowance.cloud_bridge, 8);
  sandboxSim.selectBuildTool('cloud_bridge');
  sandboxSim.selectAnchor('gs_br_start');
  sandboxSim.selectAnchor('gs_br_dest');
  const b = sandboxSim.confirmBuild();
  assert.ok(b);

  sandboxSim.selectBuildTool('rope_ladder');
  sandboxSim.selectAnchor('gs_lad_bot');
  sandboxSim.selectAnchor('gs_lad_top');
  const l = sandboxSim.confirmBuild();
  assert.ok(l);

  sandboxSim.selectBuildTool('bounce_pad');
  sandboxSim.selectAnchor('gs_bounce_sock');
  sandboxSim.rotateBouncePad(-0.65);
  const p = sandboxSim.confirmBuild();
  assert.ok(p);

  repo.saveSandbox('great_sky_carnival', sandboxSim.builder.constructedObjects);
  const reloaded = repo.loadSandbox('great_sky_carnival');
  assert.equal(reloaded.length, 3, 'All 3 constructed sandbox objects persist offline');

  const restoredSim = new CarnivalSimulation(l5, 'free_build', [], reloaded);
  assert.equal(restoredSim.builder.constructedObjects.length, 3);
  restoredSim.resetSandbox();
  assert.equal(restoredSim.builder.constructedObjects.length, 0);
  assert.equal(restoredSim.getHudSnapshot().buildHud.allowance.cloud_bridge, 8);
});

test('Complex obstacle physics: Sweepers, Crosswinds, Fragile Clouds & Bumper Orbs operate accurately', () => {
  // 1. Fragile Cloud breaks after standing on it and respawns
  const baseAct = getActivityById('welcome_carnival');
  const obstacleAct = {
    ...baseAct,
    sweepers: [
      {
        id: 'test_sw',
        pos: { x: 0, y: 0, z: -2 },
        armLength: 4.0,
        speed: 2.0,
        doubleBar: true,
        color: '#ef4444',
      },
    ],
    crosswinds: [
      {
        id: 'test_cw',
        pos: { x: 0, y: 1.5, z: -13 },
        size: { x: 8, y: 6, z: 8 },
        force: { x: 15, y: 0, z: 0 },
      },
    ],
    fragilePlatforms: [
      {
        id: 'test_fp',
        pos: { x: 15, y: 2.0, z: 0 },
        size: { x: 4, y: 0.5, z: 4 },
        breakDelay: 0.4,
        respawnDelay: 0.6,
        color: '#93c5fd',
      },
    ],
    bumpers: [
      {
        id: 'test_bmp',
        center: { x: -15, y: 3.0, z: 0 },
        orbitRadiusX: 0,
        orbitRadiusZ: 0,
        speed: 1,
        orbRadius: 1.2,
        color: '#ec4899',
      },
    ],
  };

  const sim = new CarnivalSimulation(obstacleAct, 'adventure');

  // Fragile cloud stand -> break -> respawn
  sim.playerPos = { x: 15, y: 2.1, z: 0 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) sim.step(0.03, emptyInput());
  assert.equal(sim.fragilePlatforms[0].state, 'broken', 'Fragile cloud breaks after breakDelay');
  for (let i = 0; i < 25; i++) sim.step(0.03, emptyInput());
  assert.equal(sim.fragilePlatforms[0].state, 'solid', 'Fragile cloud respawns after respawnDelay');

  // Crosswind lateral drift
  sim.playerPos = { x: 0, y: 5.0, z: -13 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  sim.grounded = false;
  for (let i = 0; i < 10; i++) sim.step(0.03, emptyInput());
  assert.ok(sim.playerVel.x > 1.5, 'Crosswind pushes player sideways');

  // Bumper orb knockback
  sim.hazardInvulnTimer = 0;
  sim.playerPos = { x: -14.2, y: 3.0, z: 0 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  sim.step(0.03, emptyInput());
  assert.ok(sim.playerVel.x > 5 && sim.playerVel.y > 5, 'Bumper orb knocks player back');

  // Sweeper arm knockback
  sim.hazardInvulnTimer = 0;
  sim.sweepers[0].angle = 0; // arm lies along +X/-X at z = -2
  sim.playerPos = { x: 2.0, y: 0.55, z: -2 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  sim.step(0.03, emptyInput());
  assert.ok(sim.hazardInvulnTimer > 0, 'Sweeper triggers knockback & invuln window');
  assert.ok(sim.playerVel.y > 5, 'Sweeper pops player upward on hit');

  // ProgressRepository handles all 100 levels including generated level_100
  const repo = new ProgressRepository();
  repo.reset();
  const res = new CarnivalSimulation(getActivityById('level_100'), 'adventure');
  res.playerPos = { ...res.activity.finishPos };
  res.step(0.03, emptyInput());
  assert.equal(res.finishReached, true);
  const saved = repo.recordActivityCompletion(res.buildResult(null));
  assert.equal(saved.saveData.activities.level_100.completed, true);
});

(async () => {
  const prevWin = (globalThis as { window?: unknown }).window;
  try {
    const disabledSdk = {
      environment: 'disabled',
      init: async () => {},
      get game() {
        throw { code: 'sdkDisabled', message: 'CrazySDK is disabled on this domain.' };
      },
    };
    (globalThis as { window?: unknown }).window = { CrazyGames: { SDK: disabledSdk } };

    const bridge = new CrazyGamesBridge();
    const ok = await bridge.init();
    assert.equal(ok, false, 'init returns false cleanly when SDK environment is disabled');

    bridge.markLoadingComplete();
    bridge.gameplayStart();
    bridge.happytime();
    bridge.gameplayStop();

    passed += 1;
    console.log('PASS: CrazyGamesBridge handles disabled domain sdkDisabled getters without throwing');
    console.log(`\nAll ${passed} Cloud Carnival 3D + SkyBuilder tests passed!`);
  } finally {
    if (prevWin === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWin;
    }
  }
})();

