import { Vec3 } from '../../types/carnival';
import { RaceCheckpointDef, RaceCourseDef } from '../../types/modes';

export class CheckpointManager {
  private readonly checkpoints: RaceCheckpointDef[];
  nextIndex = 0;
  lastPassedPos: Vec3;
  lastPassedYaw: number;
  finished = false;

  constructor(course: RaceCourseDef) {
    this.checkpoints = course.checkpoints;
    this.lastPassedPos = { ...course.spawnPos };
    this.lastPassedYaw = course.spawnYaw;
  }

  getTotalCount(): number {
    return this.checkpoints.length;
  }

  getPassedCount(): number {
    return this.nextIndex;
  }

  getActiveCheckpoint(): RaceCheckpointDef | null {
    if (this.nextIndex >= this.checkpoints.length) return null;
    return this.checkpoints[this.nextIndex];
  }

  update(playerPos: Vec3): { passedCheckpoint: RaceCheckpointDef | null; justFinished: boolean } {
    if (this.finished) return { passedCheckpoint: null, justFinished: false };
    const cp = this.getActiveCheckpoint();
    if (!cp) return { passedCheckpoint: null, justFinished: false };

    const horizDist = Math.hypot(playerPos.x - cp.pos.x, playerPos.z - cp.pos.z);
    const vertDist = Math.abs(playerPos.y - cp.pos.y);

    if (horizDist <= cp.radius && vertDist <= 6.5) {
      this.nextIndex += 1;
      this.lastPassedPos = { x: cp.pos.x, y: cp.pos.y + 0.5, z: cp.pos.z };
      this.lastPassedYaw = cp.yaw;
      if (cp.isFinish || this.nextIndex >= this.checkpoints.length) {
        this.finished = true;
        return { passedCheckpoint: cp, justFinished: true };
      }
      return { passedCheckpoint: cp, justFinished: false };
    }

    return { passedCheckpoint: null, justFinished: false };
  }
}
