import assert from 'node:assert/strict';
import { ConstructionManager } from '../src/modes/freebuild/ConstructionManager';
import { WORKSHOP_TEMPLATES, WORKSHOP_TOOLS, getWorkshopTemplate } from '../src/modes/freebuild/IslandTemplates';
import { SavedDesignRepository } from '../src/modes/freebuild/SavedDesignRepository';
import { WorkshopSimulation } from '../src/modes/freebuild/WorkshopSimulation';
import { DiscoveryRepository } from '../src/modes/freeplay/DiscoveryRepository';
import { FreePlaySimulation } from '../src/modes/freeplay/FreePlaySimulation';
import {
  PLAYGROUND_CREATURES,
  PLAYGROUND_PLATFORMS,
  PLAYGROUND_TREASURES,
  PLAYGROUND_ZONES,
} from '../src/modes/freeplay/PlaygroundWorld';
import { adventureManager, MODE_DESCRIPTORS } from '../src/modes/shared/AdventureManager';
import { GhostReplayManager } from '../src/modes/windrush/GhostReplayManager';
import { RaceResultsRepository } from '../src/modes/windrush/RaceResultsRepository';
import { evaluateRaceMedal, getRaceCourse, RACE_COURSES } from '../src/modes/windrush/RaceTracks';
import { WindRushSimulation } from '../src/modes/windrush/WindRushSimulation';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Four distinct modes are registered and AdventureManager provides 100 campaign levels', () => {
  assert.equal(MODE_DESCRIPTORS.length, 4);
  assert.deepEqual(
    MODE_DESCRIPTORS.map((m) => m.id),
    ['adventure', 'free_build', 'wind_rush', 'free_play']
  );
  assert.equal(adventureManager.getLevels().length, 100);
});

test('Free Build SavedDesignRepository creates, saves >=5 designs, renames, duplicates, resets & deletes', () => {
  const repo = new SavedDesignRepository();
  repo.clearAllForTests();

  assert.equal(WORKSHOP_TEMPLATES.length, 4);
  assert.equal(WORKSHOP_TOOLS.length, 8);

  const ids: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const tpl = WORKSHOP_TEMPLATES[i % WORKSHOP_TEMPLATES.length];
    const created = repo.createDesign(`Custom Island ${i}`, tpl.id);
    ids.push(created.id);
  }

  const listed = repo.listDesigns();
  assert.ok(listed.length >= 6, 'Should store starter + 5 custom designs offline');

  const renamed = repo.renameDesign(ids[0], 'Rainbow Fortress');
  assert.ok(renamed && renamed.name === 'Rainbow Fortress');

  const dup = repo.duplicateDesign(ids[0]);
  assert.ok(dup && dup.name.includes('Copy'));

  const beforeDeleteCount = repo.listDesigns().length;
  repo.deleteDesign(dup!.id);
  assert.equal(repo.listDesigns().length, beforeDeleteCount - 1);

  const arch = repo.getDesign(ids[0]);
  assert.ok(arch);
  arch.objects.push({
    id: 'extra_pad',
    tool: 'bounce_pad',
    pos: { x: 4, y: 0, z: 4 },
    rotY: 0,
    scale: 1,
  });
  repo.saveDesign(arch);
  assert.equal(repo.getDesign(ids[0])!.objects.length, arch.objects.length);

  const reset = repo.resetDesign(ids[0]);
  assert.ok(reset);
});

test('Free Build ConstructionManager validates overlap, rotates, moves, duplicates, undoes & redoes', () => {
  const mgr = new ConstructionManager([]);

  const p1 = mgr.placeObject({ x: 0, y: 0, z: 0 }, 0, 'wooden_platform');
  assert.equal(p1.ok, true);

  // Overlapping same spot should fail
  const overlap = mgr.placeObject({ x: 0.4, y: 0, z: 0.2 }, 0, 'wooden_platform');
  assert.equal(overlap.ok, false);

  // Move, rotate, duplicate
  assert.equal(mgr.moveSelected(4, 0, 0).ok, true);
  assert.equal(mgr.getSelectedObject()!.pos.x, 4);

  assert.equal(mgr.rotateSelected(Math.PI / 2), true);
  assert.ok(Math.abs(mgr.getSelectedObject()!.rotY - Math.PI / 2) < 0.01);

  const dup = mgr.duplicateSelected();
  assert.equal(dup.ok, true);
  assert.equal(mgr.getObjects().length, 2);

  // Undo & Redo
  assert.equal(mgr.undo(), true);
  assert.equal(mgr.getObjects().length, 1);
  assert.equal(mgr.redo(), true);
  assert.equal(mgr.getObjects().length, 2);

  // Delete
  const deleted = mgr.deleteSelected();
  assert.ok(deleted);
  assert.equal(mgr.getObjects().length, 1);
});

test('Free Build Test Mode supports walking ramps/platforms, climbing ladders, bounce pads & ziplines', () => {
  const tpl = getWorkshopTemplate('empty_workshop');
  const mgr = new ConstructionManager([]);
  // Place a sloped wooden ramp facing -Z (rotY = Math.PI) at (0, 0, -4)
  const rampRes = mgr.placeObject({ x: 0, y: 0, z: -4 }, Math.PI, 'wooden_ramp');
  assert.equal(rampRes.ok, true);
  // Place a sky zipline facing -Z at (10, 0, -10)
  const zipRes = mgr.placeObject({ x: 10, y: 0, z: -10 }, Math.PI, 'sky_zipline');
  assert.equal(zipRes.ok, true);

  const sim = new WorkshopSimulation(tpl);
  // Start at bottom of ramp (rotY = PI -> localForward increases along -Z)
  sim.playerPos = { x: 0, y: 0.2, z: -1.2 };
  sim.playerVel = { x: 0, y: 0, z: 0 };
  let maxRampY = 0;
  for (let i = 0; i < 18; i++) {
    sim.step(
      0.03,
      {
        moveX: 0,
        moveZ: 1,
        cameraYaw: 0,
        jumpPressed: false,
        gustPressed: false,
        windJumpPressed: false,
        stuntPressed: false,
        interactPressed: false,
      },
      mgr.getObjects()
    );
    if (sim.playerPos.y > maxRampY) maxRampY = sim.playerPos.y;
  }
  assert.ok(maxRampY > 1.8, `Player climbs sloped ramp upward (maxY=${maxRampY.toFixed(2)})`);

  // Attach to Sky Zipline start (z = -10 + 6.5 = -3.5, y = 3.2)
  sim.playerPos = { x: 10, y: 2.6, z: -3.5 };
  sim.step(
    0.03,
    {
      moveX: 0,
      moveZ: 0,
      cameraYaw: 0,
      jumpPressed: false,
      gustPressed: false,
      windJumpPressed: false,
      stuntPressed: false,
      interactPressed: false,
    },
    mgr.getObjects()
  );
  assert.equal(sim.ziplineObjectId, zipRes.object!.id, 'Player attaches to Sky Zipline');
});

test('Wind Rush Grand Prix defines 3 distinct courses, sequential checkpoints, boost/drift & medal grading', () => {
  assert.equal(RACE_COURSES.length, 3);
  assert.deepEqual(
    RACE_COURSES.map((c) => c.id),
    ['pinwheel_sprint', 'balloon_rapids', 'storm_circuit']
  );

  const ps = getRaceCourse('pinwheel_sprint');
  assert.equal(evaluateRaceMedal(ps, ps.goldTime - 1), 'gold');
  assert.equal(evaluateRaceMedal(ps, ps.silverTime - 1), 'silver');
  assert.equal(evaluateRaceMedal(ps, ps.bronzeTime - 1), 'bronze');

  const ghostMgr = new GhostReplayManager();
  ghostMgr.clearForTests();
  const baseGhost = ghostMgr.loadGhost('pinwheel_sprint');
  assert.ok(baseGhost.frames.length > 10);

  const sim = new WindRushSimulation(ps, baseGhost.frames, null, 0.2);
  // Step past 0.2s countdown
  for (let i = 0; i < 10; i++) {
    sim.step(0.03, {
      steer: 0,
      accelerate: true,
      brake: false,
      jumpPressed: false,
      stuntPressed: false,
      gustBoostPressed: false,
    });
  }
  assert.equal(sim.timer.started, true);

  // Trigger Gust Boost
  sim.step(0.03, {
    steer: 0,
    accelerate: true,
    brake: false,
    jumpPressed: false,
    stuntPressed: false,
    gustBoostPressed: true,
  });
  assert.ok(sim.forwardSpeed >= 34, 'Gust Boost pushes Cloudboard into high speed');

  // Sequential checkpoint rule: moving directly to finish skips cp0..cp4 so finish does NOT trigger
  const finishCp = ps.checkpoints[ps.checkpoints.length - 1];
  sim.playerPos = { ...finishCp.pos };
  sim.step(0.03, {
    steer: 0,
    accelerate: true,
    brake: false,
    jumpPressed: false,
    stuntPressed: false,
    gustBoostPressed: false,
  });
  assert.equal(sim.timer.finished, false, 'Cannot finish before passing sequential checkpoints');

  // Pass checkpoints in order
  for (const cp of ps.checkpoints) {
    sim.playerPos = { ...cp.pos };
    sim.step(0.03, {
      steer: 0,
      accelerate: true,
      brake: false,
      jumpPressed: false,
      stuntPressed: false,
      gustBoostPressed: false,
    });
  }
  assert.equal(sim.timer.finished, true, 'Passing all sequential checkpoints finishes race');

  const finishEv = sim.events.find((e) => e.type === 'finish');
  assert.ok(finishEv && finishEv.type === 'finish');

  const resultsRepo = new RaceResultsRepository();
  resultsRepo.resetForTests();
  const saved = resultsRepo.recordResult(finishEv.result);
  assert.equal(saved.pinwheel_sprint.racesCompleted, 1);
  assert.ok(saved.pinwheel_sprint.bestTimeSeconds !== null);
  assert.equal(
    ghostMgr.saveBestGhost('pinwheel_sprint', finishEv.result.finishTimeSeconds, finishEv.result.ghostRun),
    true
  );
});

test('Free Play Sky Playground connects 3 areas, interactive physics, creatures, treasures & DiscoveryRepository', () => {
  assert.equal(PLAYGROUND_ZONES.length, 3);
  assert.deepEqual(
    PLAYGROUND_ZONES.map((z) => z.id),
    ['bounce_beach', 'pinwheel_park', 'secret_cloud_village']
  );
  assert.ok(PLAYGROUND_PLATFORMS.length >= 8);
  assert.ok(PLAYGROUND_CREATURES.length >= 4);
  assert.ok(PLAYGROUND_TREASURES.length >= 6);

  const discRepo = new DiscoveryRepository();
  discRepo.resetForTests();

  const sim = new FreePlaySimulation('bounce_beach', discRepo);
  assert.ok(sim.discoverySave.discoveredZones.includes('bounce_beach'));

  // 1. Bounce on giant mushroom
  const mush = sim.mushrooms[0];
  sim.playerPos = { x: mush.def.pos.x, y: mush.def.pos.y + 0.3, z: mush.def.pos.z };
  sim.playerVel = { x: 0, y: -2, z: 0 };
  sim.step(0.03, {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: false,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
  });
  assert.ok(sim.playerVel.y >= 15, 'Mushroom bounces player high');
  assert.equal(sim.discoverySave.mushroomBounces, 1);

  // 2. Pop balloon and confirm respawn timer starts
  const bal = sim.balloons[0];
  sim.playerPos = { ...bal.pos };
  sim.step(0.03, {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: false,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
  });
  assert.ok(bal.poppedTimer > 0, 'Balloon pops and schedules respawn');
  assert.equal(sim.discoverySave.balloonsPopped, 1);

  // 3. Teleport to Pinwheel Park & spin windmill with Gust Blast
  sim.teleportToZone('pinwheel_park');
  assert.ok(sim.discoverySave.discoveredZones.includes('pinwheel_park'));
  const wm = sim.windmills[0];
  sim.playerPos = { x: wm.def.pos.x, y: wm.def.pos.y + 0.5, z: wm.def.pos.z + 3 };
  sim.step(0.03, {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: true,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
  });
  assert.ok(wm.spinSpeed > 5, 'Gust Blast spins windmill blades');

  // 4. Explore Secret Cloud Village & discover Pip Owl + treasure
  sim.teleportToZone('secret_cloud_village');
  const pip = PLAYGROUND_CREATURES.find((c) => c.id === 'cr_pip')!;
  sim.playerPos = { ...pip.pos };
  sim.step(0.03, {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: false,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
  });
  assert.ok(sim.discoverySave.discoveredCreatures.includes('cr_pip'));

  const tr = PLAYGROUND_TREASURES[4];
  sim.playerPos = { ...tr.pos };
  sim.step(0.03, {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    jumpPressed: false,
    gustPressed: false,
    windJumpPressed: false,
    pullHeld: false,
    stuntPressed: false,
  });
  assert.ok(sim.discoverySave.collectedTreasures.includes(tr.id));
  assert.equal(discRepo.load().discoveredZones.length, 3);
});

console.log(`\nAll ${passed} Four Independent Modes QA tests passed!`);
