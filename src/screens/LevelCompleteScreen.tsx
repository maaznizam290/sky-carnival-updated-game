import React from 'react';
import { ArrowRight, Gem, Map, RotateCcw, Sparkles, Timer, Trophy } from 'lucide-react';
import { getActivityById } from '../data/activities';
import { StarRow } from '../components/CarnivalArt';
import { ActivityResult } from '../types/carnival';

interface LevelCompleteScreenProps {
  result: ActivityResult;
  hasNextActivity: boolean;
  newlyUnlockedAchievements: string[];
  onNextActivity: () => void;
  onReplay: () => void;
  onSelectActivity: () => void;
}

export const LevelCompleteScreen: React.FC<LevelCompleteScreenProps> = ({
  result,
  hasNextActivity,
  newlyUnlockedAchievements,
  onNextActivity,
  onReplay,
  onSelectActivity,
}) => {
  const activity = getActivityById(result.activityId);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 px-4">
      <div className="carnival-panel w-full max-w-md rounded-3xl p-6 text-center">
        <div className="carnival-banner-red mx-auto -mt-10 mb-3 inline-block rounded-2xl px-6 py-1.5 font-display text-xl font-bold text-white shadow">
          Level Complete!
        </div>
        <h2 className="font-display text-2xl font-bold text-sky-950">{activity.title}</h2>
        <p className="mt-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-1.5 text-sm font-extrabold text-emerald-900">
          Congratulations! You have completed the level!
        </p>

        <div className="mt-3 flex justify-center">
          <StarRow stars={result.starsEarned} size={40} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-left">
          <div className="rounded-2xl bg-white/85 p-3">
            <div className="text-[11px] font-extrabold uppercase text-slate-500">Total Score</div>
            <div className="font-display text-xl font-bold text-sky-900">{result.score}</div>
          </div>
          <div className="rounded-2xl bg-white/85 p-3">
            <div className="text-[11px] font-extrabold uppercase text-slate-500">Clear Time</div>
            <div className="font-display text-xl font-bold text-orange-700">
              {result.elapsedSeconds.toFixed(1)}s
            </div>
          </div>
          <div className="rounded-2xl bg-white/85 p-3">
            <div className="text-[11px] font-extrabold uppercase text-slate-500">Stunt Points</div>
            <div className="font-display text-lg font-bold text-purple-700">
              {result.stuntScore} (Max x{result.maxCombo})
            </div>
          </div>
          <div className="rounded-2xl bg-white/85 p-3">
            <div className="text-[11px] font-extrabold uppercase text-slate-500">Tokens Earned</div>
            <div className="font-display flex items-center gap-1 text-lg font-bold text-amber-700">
              <Sparkles className="h-4 w-4 text-amber-500" />+{result.tokensEarned}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {result.beatPersonalBest && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-200 px-3 py-1 text-xs font-extrabold text-emerald-950">
              <Timer className="h-3.5 w-3.5" /> New Personal Best!
            </span>
          )}
          {result.beatGhost && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-cyan-200 px-3 py-1 text-xs font-extrabold text-cyan-950">
              <Trophy className="h-3.5 w-3.5" /> Ghost Beaten!
            </span>
          )}
          {result.secretFound && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-fuchsia-200 px-3 py-1 text-xs font-extrabold text-fuchsia-950">
              <Gem className="h-3.5 w-3.5" /> Secret Gem Found!
            </span>
          )}
        </div>

        {newlyUnlockedAchievements.length > 0 && (
          <div className="mt-3 rounded-2xl border-2 border-amber-400 bg-amber-100 p-2.5 text-xs font-extrabold text-amber-950">
            Trophy Unlocked! Check Carnival Trophies for bonus tokens!
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          {hasNextActivity && (
            <button
              type="button"
              onClick={onNextActivity}
              className="btn-carnival-green flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-bold text-white cursor-pointer"
            >
              Next Carnival Island
              <ArrowRight className="h-5 w-5" />
            </button>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="btn-carnival-orange flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 font-display text-base font-bold text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Replay
            </button>
            <button
              type="button"
              onClick={onSelectActivity}
              className="btn-carnival-blue flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 font-display text-base font-bold text-white cursor-pointer"
            >
              <Map className="h-4 w-4" />
              Islands
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
