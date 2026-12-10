import { ACTIVITIES } from '../data/activities';
import { ACHIEVEMENTS, COMPANIONS, HATS, SKINS } from '../data/customization';
import {
  ActivityId,
  ActivityProgress,
  ActivityResult,
  BuildToolType,
  CompanionId,
  GameSettings,
  HatId,
  SaveData,
  SkinId,
} from '../types/carnival';

const STORAGE_KEY = 'sky_islands_cloud_carnival_v1';

function emptyActivityProgress(): ActivityProgress {
  return {
    completed: false,
    stars: 0,
    bestScore: 0,
    bestTimeSeconds: null,
    secretFound: false,
    ghostRun: [],
  };
}

function createDefaultActivityProgress(): Record<ActivityId, ActivityProgress> {
  const map: Record<string, ActivityProgress> = {};
  for (const act of ACTIVITIES) {
    map[act.id] = emptyActivityProgress();
  }
  return map as Record<ActivityId, ActivityProgress>;
}

export function createDefaultSaveData(): SaveData {
  const unlockedSkins: SkinId[] = ['sky_breeze'];
  const unlockedHats: HatId[] = ['none'];
  const unlockedCompanions: CompanionId[] = ['pufflet'];
  const unlockedTools: BuildToolType[] = ['cloud_bridge', 'rope_ladder', 'bounce_pad'];

  return {
    version: 1,
    tokens: 10,
    totalStuntPoints: 0,
    highestCombo: 1,
    bestStuntChain: 0,
    equippedSkin: 'sky_breeze',
    equippedHat: 'none',
    equippedCompanion: 'pufflet',
    unlockedSkins,
    unlockedHats,
    unlockedCompanions,
    unlockedTools,
    unlockedAchievements: [],
    activities: createDefaultActivityProgress(),
    settings: {
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      cameraSensitivity: 1.0,
      graphicsQuality: 'auto',
    },
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class ProgressRepository {
  private memoryFallback: SaveData = createDefaultSaveData();

  load(): SaveData {
    const store = getStorage();
    if (!store) return this.clone(this.memoryFallback);

    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSaveData();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return this.mergeWithDefaults(parsed);
    } catch {
      return createDefaultSaveData();
    }
  }

  save(data: SaveData): void {
    this.memoryFallback = this.clone(data);
    const store = getStorage();
    if (!store) return;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors cleanly
    }
  }

  reset(): SaveData {
    const fresh = createDefaultSaveData();
    this.save(fresh);
    return fresh;
  }

  recordActivityCompletion(result: ActivityResult): {
    saveData: SaveData;
    newlyUnlockedAchievements: string[];
  } {
    const data = this.load();
    const prev = data.activities[result.activityId] ?? emptyActivityProgress();
    const nextStars = Math.max(prev.stars, result.starsEarned);
    const nextScore = Math.max(prev.bestScore, result.score);
    const isFaster =
      prev.bestTimeSeconds === null || result.elapsedSeconds < prev.bestTimeSeconds;
    const nextTime = isFaster ? result.elapsedSeconds : prev.bestTimeSeconds;
    const nextGhost =
      isFaster && result.ghostRun.length > 0 ? result.ghostRun : prev.ghostRun;

    data.activities[result.activityId] = {
      completed: true,
      stars: nextStars,
      bestScore: nextScore,
      bestTimeSeconds: nextTime,
      secretFound: prev.secretFound || result.secretFound,
      ghostRun: nextGhost,
    };

    data.tokens += result.tokensEarned;
    data.totalStuntPoints += result.stuntScore;
    data.highestCombo = Math.max(data.highestCombo, result.maxCombo);
    data.bestStuntChain = Math.max(data.bestStuntChain, result.stuntScore);

    const newlyUnlockedAchievements = this.evaluateAchievements(data);
    this.save(data);
    return { saveData: data, newlyUnlockedAchievements };
  }

  unlockSkin(skinId: SkinId): { ok: boolean; saveData: SaveData } {
    const data = this.load();
    const def = SKINS.find((s) => s.id === skinId);
    if (!def) return { ok: false, saveData: data };
    if (data.unlockedSkins.includes(skinId)) {
      data.equippedSkin = skinId;
      this.save(data);
      return { ok: true, saveData: data };
    }
    if (data.tokens < def.unlockCostTokens) return { ok: false, saveData: data };
    data.tokens -= def.unlockCostTokens;
    data.unlockedSkins.push(skinId);
    data.equippedSkin = skinId;
    this.save(data);
    return { ok: true, saveData: data };
  }

  unlockHat(hatId: HatId): { ok: boolean; saveData: SaveData } {
    const data = this.load();
    const def = HATS.find((h) => h.id === hatId);
    if (!def) return { ok: false, saveData: data };
    if (data.unlockedHats.includes(hatId)) {
      data.equippedHat = hatId;
      this.save(data);
      return { ok: true, saveData: data };
    }
    if (data.tokens < def.unlockCostTokens) return { ok: false, saveData: data };
    data.tokens -= def.unlockCostTokens;
    data.unlockedHats.push(hatId);
    data.equippedHat = hatId;
    this.save(data);
    return { ok: true, saveData: data };
  }

  unlockCompanion(companionId: CompanionId): { ok: boolean; saveData: SaveData } {
    const data = this.load();
    const def = COMPANIONS.find((c) => c.id === companionId);
    if (!def) return { ok: false, saveData: data };
    if (data.unlockedCompanions.includes(companionId)) {
      data.equippedCompanion = companionId;
      this.save(data);
      return { ok: true, saveData: data };
    }
    if (data.tokens < def.unlockCostTokens) return { ok: false, saveData: data };
    data.tokens -= def.unlockCostTokens;
    data.unlockedCompanions.push(companionId);
    data.equippedCompanion = companionId;
    this.save(data);
    return { ok: true, saveData: data };
  }

  updateSettings(patch: Partial<GameSettings>): SaveData {
    const data = this.load();
    data.settings = { ...data.settings, ...patch };
    this.save(data);
    return data;
  }

  getTotalStars(data: SaveData): number {
    return ACTIVITIES.reduce((sum, act) => sum + (data.activities[act.id]?.stars ?? 0), 0);
  }

  private evaluateAchievements(data: SaveData): string[] {
    const earned: string[] = [];
    const unlock = (id: string) => {
      if (!data.unlockedAchievements.includes(id)) {
        data.unlockedAchievements.push(id);
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) data.tokens += def.rewardTokens;
        earned.push(id);
      }
    };

    if (data.activities.welcome_carnival?.completed) unlock('first_carnival');
    if (data.activities.pinwheel_playground?.completed) unlock('pinwheel_master');
    if (data.activities.cloudboard_coast?.completed) unlock('cloud_surfer');
    if (data.highestCombo >= 4) unlock('stunt_ace');

    const secretCount = ACTIVITIES.filter((a) => data.activities[a.id]?.secretFound).length;
    if (secretCount >= 2) unlock('secret_seeker');
    if (data.activities.great_sky_carnival?.completed) unlock('grand_champion');

    return earned;
  }

  private mergeWithDefaults(parsed: Partial<SaveData>): SaveData {
    const def = createDefaultSaveData();
    const activities = createDefaultActivityProgress();
    if (parsed.activities) {
      for (const act of ACTIVITIES) {
        const p = parsed.activities[act.id];
        if (p) {
          activities[act.id] = {
            completed: Boolean(p.completed),
            stars: typeof p.stars === 'number' ? p.stars : 0,
            bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
            bestTimeSeconds: typeof p.bestTimeSeconds === 'number' ? p.bestTimeSeconds : null,
            secretFound: Boolean(p.secretFound),
            ghostRun: Array.isArray(p.ghostRun) ? p.ghostRun : [],
          };
        }
      }
    }

    const validSkins = new Set<SkinId>(SKINS.map((s) => s.id));
    const validHats = new Set<HatId>(HATS.map((h) => h.id));
    const validComps = new Set<CompanionId>(COMPANIONS.map((c) => c.id));

    const unlockedSkins: SkinId[] = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((s): s is SkinId => validSkins.has(s))
      : ['sky_breeze'];
    if (!unlockedSkins.includes('sky_breeze')) unlockedSkins.unshift('sky_breeze');

    const unlockedHats: HatId[] = Array.isArray(parsed.unlockedHats)
      ? parsed.unlockedHats.filter((h): h is HatId => validHats.has(h))
      : ['none'];
    if (!unlockedHats.includes('none')) unlockedHats.unshift('none');

    const unlockedCompanions: CompanionId[] = Array.isArray(parsed.unlockedCompanions)
      ? parsed.unlockedCompanions.filter((c): c is CompanionId => validComps.has(c))
      : ['pufflet'];
    if (!unlockedCompanions.includes('pufflet')) unlockedCompanions.unshift('pufflet');

    const validTools = new Set<BuildToolType>(['cloud_bridge', 'rope_ladder', 'bounce_pad']);
    const unlockedTools: BuildToolType[] = Array.isArray(parsed.unlockedTools)
      ? parsed.unlockedTools.filter((t): t is BuildToolType => validTools.has(t))
      : ['cloud_bridge', 'rope_ladder', 'bounce_pad'];
    if (unlockedTools.length === 0) {
      unlockedTools.push('cloud_bridge', 'rope_ladder', 'bounce_pad');
    }

    return {
      version: 1,
      tokens: typeof parsed.tokens === 'number' ? parsed.tokens : def.tokens,
      totalStuntPoints: typeof parsed.totalStuntPoints === 'number' ? parsed.totalStuntPoints : 0,
      highestCombo: typeof parsed.highestCombo === 'number' ? parsed.highestCombo : 1,
      bestStuntChain: typeof parsed.bestStuntChain === 'number' ? parsed.bestStuntChain : 0,
      equippedSkin:
        parsed.equippedSkin && validSkins.has(parsed.equippedSkin)
          ? parsed.equippedSkin
          : def.equippedSkin,
      equippedHat:
        parsed.equippedHat && validHats.has(parsed.equippedHat)
          ? parsed.equippedHat
          : def.equippedHat,
      equippedCompanion:
        parsed.equippedCompanion && validComps.has(parsed.equippedCompanion)
          ? parsed.equippedCompanion
          : def.equippedCompanion,
      unlockedSkins,
      unlockedHats,
      unlockedCompanions,
      unlockedTools,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      activities,
      settings: {
        ...def.settings,
        ...(parsed.settings ?? {}),
      },
    };
  }

  private clone(data: SaveData): SaveData {
    return JSON.parse(JSON.stringify(data)) as SaveData;
  }
}

export const progressRepository = new ProgressRepository();
