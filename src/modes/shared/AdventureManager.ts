import { ACTIVITIES, getActivityById } from '../../data/activities';
import { progressRepository, ProgressRepository } from '../../storage/ProgressRepository';
import { ActivityDef, ActivityId, ActivityResult, SaveData } from '../../types/carnival';
import { ModeDescriptor } from '../../types/modes';

export const MODE_DESCRIPTORS: ModeDescriptor[] = [
  {
    id: 'adventure',
    label: 'Adventure',
    title: 'Sky Islands Adventure',
    tagline: 'Conquer 100 escalating sky islands across 10 worlds with SkyBuilder & obstacle courses.',
  },
  {
    id: 'free_build',
    label: 'Free Build',
    title: 'SkyBuilder Workshop',
    tagline: 'Design custom floating island courses, arrange obstacles, save locally & test live!',
  },
  {
    id: 'wind_rush',
    label: 'Wind Rush',
    title: 'Cloudboard Grand Prix',
    tagline: 'Carve high-speed sky circuits, chain boost rings, earn Gold medals & beat your Ghost!',
  },
  {
    id: 'free_play',
    label: 'Free Play',
    title: 'Sky Playground',
    tagline: 'Relaxed open-world island exploring Bounce Beach, Pinwheel Park & Secret Cloud Village.',
  },
];

/**
 * Adventure mode repository/manager wrapper preserving the existing ProgressRepository
 * and campaign definitions without duplicating state.
 */
export class AdventureManager {
  constructor(private readonly repo: ProgressRepository = progressRepository) {}

  getLevels(): ActivityDef[] {
    return ACTIVITIES;
  }

  getLevel(id: ActivityId): ActivityDef {
    return getActivityById(id);
  }

  loadProgress(): SaveData {
    return this.repo.load();
  }

  recordCompletion(result: ActivityResult): {
    saveData: SaveData;
    newlyUnlockedAchievements: string[];
  } {
    return this.repo.recordActivityCompletion(result);
  }
}

export const adventureManager = new AdventureManager();
