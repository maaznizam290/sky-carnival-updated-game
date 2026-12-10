import React, { useMemo, useState } from 'react';
import { Flame, Gem, Play, Star, Trophy } from 'lucide-react';
import { SkyBackdrop, StarRow } from '../components/CarnivalArt';
import { ModeTopBar } from '../components/ModeTopBar';
import { ACTIVITIES } from '../data/activities';
import { WORLD_THEMES } from '../data/levelGenerator';
import { ActivityId, ActivityProgress, GameMode, SaveData } from '../types/carnival';

interface ActivitySelectScreenProps {
  saveData: SaveData;
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onStartActivity: (activityId: ActivityId) => void;
  onBack: () => void;
}

const EMPTY_PROGRESS: ActivityProgress = {
  completed: false,
  stars: 0,
  bestScore: 0,
  bestTimeSeconds: null,
  secretFound: false,
  ghostRun: [],
};

export const ActivitySelectScreen: React.FC<ActivitySelectScreenProps> = ({
  saveData,
  mode,
  onChangeMode,
  onStartActivity,
  onBack,
}) => {
  const { completedCount, totalStars, nextIsland } = useMemo(() => {
    let cleared = 0;
    let stars = 0;
    let next = ACTIVITIES[0];
    let foundNext = false;
    for (const act of ACTIVITIES) {
      const p = saveData.activities[act.id] ?? EMPTY_PROGRESS;
      if (p.completed) cleared += 1;
      else if (!foundNext) {
        next = act;
        foundNext = true;
      }
      stars += p.stars;
    }
    return {
      completedCount: cleared,
      totalStars: stars,
      nextIsland: foundNext ? next : ACTIVITIES[ACTIVITIES.length - 1],
    };
  }, [saveData.activities]);

  const initialWorld = nextIsland.worldIndex ?? 1;
  const [selectedWorld, setSelectedWorld] = useState<number>(initialWorld);

  const worldTheme = WORLD_THEMES[selectedWorld - 1] ?? WORLD_THEMES[0];
  const worldLevels = useMemo(
    () => ACTIVITIES.filter((a) => (a.worldIndex ?? Math.ceil(a.order / 10)) === selectedWorld),
    [selectedWorld]
  );

  return (
    <SkyBackdrop>
      <ModeTopBar mode={mode} onChangeMode={onChangeMode} onBack={onBack} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-y-auto px-4 py-3 sm:px-6">
        {/* Campaign Header & Continue CTA */}
        <div className="mb-3 flex flex-col items-center justify-between gap-3 rounded-3xl border-2 border-amber-500/70 bg-white/85 px-4 py-3 shadow-md sm:flex-row">
          <div>
            <h1 className="font-display text-2xl font-bold text-sky-950 sm:text-3xl">
              Adventure Islands (1–100)
            </h1>
            <p className="text-xs font-bold text-slate-700 sm:text-sm">
              10 Sky Worlds with escalating Sweepers, Crosswinds, Fragile Clouds & Bumper Orbs!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900">
              <Trophy className="h-4 w-4 text-orange-600" />
              {completedCount}/{ACTIVITIES.length} Cleared
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-yellow-400 bg-yellow-50 px-3 py-1.5 text-xs font-extrabold text-yellow-900">
              <Star className="h-4 w-4 fill-amber-400 text-amber-600" />
              {totalStars}/{ACTIVITIES.length * 3}
            </div>
            <button
              type="button"
              onClick={() => onStartActivity(nextIsland.id)}
              className="btn-carnival-green flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white cursor-pointer"
            >
              <Play className="h-4 w-4 fill-white" />
              Continue #{nextIsland.order}
            </button>
          </div>
        </div>

        {/* 10-World Selector Bar */}
        <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
          {WORLD_THEMES.map((w) => {
            const active = selectedWorld === w.worldIndex;
            const lvls = ACTIVITIES.filter(
              (a) => (a.worldIndex ?? Math.ceil(a.order / 10)) === w.worldIndex
            );
            const wCleared = lvls.filter((a) => saveData.activities[a.id]?.completed).length;
            const wStars = lvls.reduce((acc, a) => acc + (saveData.activities[a.id]?.stars ?? 0), 0);
            const startNum = (w.worldIndex - 1) * 10 + 1;
            const endNum = w.worldIndex * 10;

            return (
              <button
                key={w.worldIndex}
                type="button"
                onClick={() => setSelectedWorld(w.worldIndex)}
                className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2 text-center transition cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-sky-950 text-white shadow-md'
                    : 'border-sky-200 bg-white/85 text-slate-800 hover:bg-amber-50'
                }`}
              >
                <div className="flex items-center gap-1 text-sm font-extrabold">
                  <span>{w.badgeIcon}</span>
                  <span>W{w.worldIndex}</span>
                </div>
                <div
                  className={`text-[10px] font-bold ${
                    active ? 'text-cyan-300' : 'text-slate-500'
                  }`}
                >
                  {startNum}–{endNum}
                </div>
                <div
                  className={`mt-0.5 text-[10px] font-extrabold ${
                    active ? 'text-amber-300' : 'text-amber-700'
                  }`}
                >
                  {wCleared}/10 • {wStars}★
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected World Banner */}
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-white/80 px-4 py-2.5 text-white shadow-sm"
          style={{
            background: `linear-gradient(90deg, ${worldTheme.skyTop}, ${worldTheme.accentColor})`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{worldTheme.badgeIcon}</span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                World {worldTheme.worldIndex} of 10 • Levels {(worldTheme.worldIndex - 1) * 10 + 1}–
                {worldTheme.worldIndex * 10}
              </div>
              <h2 className="font-display text-lg font-bold leading-tight">{worldTheme.name}</h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/35 px-3 py-1 text-xs font-extrabold text-amber-100">
            <Flame className="h-4 w-4 text-amber-300" />
            Hazard Tier {worldTheme.worldIndex}/10
          </div>
        </div>

        {/* 10 Level Cards for Selected World */}
        <div className="grid grid-cols-1 gap-3 pb-6 md:grid-cols-2 lg:grid-cols-3">
          {worldLevels.map((act) => {
            const prog = saveData.activities[act.id] ?? EMPTY_PROGRESS;
            const obstacleBadges: string[] = [];
            if ((act.sweepers?.length ?? 0) > 0) {
              const hasDouble = act.sweepers!.some((s) => s.doubleBar);
              obstacleBadges.push(hasDouble ? 'X-Sweepers' : 'Sweepers');
            }
            if ((act.crosswinds?.length ?? 0) > 0) obstacleBadges.push('Crosswinds');
            if ((act.fragilePlatforms?.length ?? 0) > 0) obstacleBadges.push('Fragile Clouds');
            if ((act.bumpers?.length ?? 0) > 0) obstacleBadges.push('Bumper Orbs');

            return (
              <div
                key={act.id}
                className="carnival-panel flex flex-col justify-between rounded-3xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-sm"
                        style={{ backgroundColor: act.accentColor }}
                      >
                        {act.badgeIcon}
                      </span>
                      <div>
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                          Island {act.order} / 100
                        </div>
                        <h3 className="font-display text-lg font-bold leading-tight text-slate-900">
                          {act.title}
                        </h3>
                      </div>
                    </div>
                    <StarRow stars={prog.stars} size={18} />
                  </div>

                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-700">
                    {act.description}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {obstacleBadges.map((ob) => (
                      <span
                        key={ob}
                        className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-extrabold text-rose-900"
                      >
                        {ob}
                      </span>
                    ))}
                    {act.featuredAbilities.map((ab) => (
                      <span
                        key={ab}
                        className="rounded-lg bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-900"
                      >
                        {ab}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-amber-300 pt-3">
                  <div className="flex items-center gap-3 text-xs font-bold text-slate-700">
                    {prog.bestTimeSeconds !== null ? (
                      <span>Best: {prog.bestTimeSeconds.toFixed(1)}s</span>
                    ) : (
                      <span>Par: {act.parTimeSeconds}s</span>
                    )}
                    {prog.secretFound && (
                      <span className="inline-flex items-center gap-1 text-fuchsia-700">
                        <Gem className="h-3.5 w-3.5" />
                        Secret
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartActivity(act.id)}
                    className="btn-carnival-green rounded-xl px-4 py-2 font-display text-sm font-bold text-white cursor-pointer"
                  >
                    {prog.completed ? 'Replay' : 'Play!'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </SkyBackdrop>
  );
};
