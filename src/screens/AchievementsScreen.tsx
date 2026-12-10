import React from 'react';
import { ArrowLeft, CheckCircle2, Sparkles, Trophy } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/customization';
import { SkyBackdrop } from '../components/CarnivalArt';
import { SaveData } from '../types/carnival';

interface AchievementsScreenProps {
  saveData: SaveData;
  onBack: () => void;
}

export const AchievementsScreen: React.FC<AchievementsScreenProps> = ({ saveData, onBack }) => {
  return (
    <SkyBackdrop>
      <header className="flex items-center justify-between px-4 pt-4 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="btn-carnival-orange flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-base font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
          Menu
        </button>

        <div className="rounded-2xl border-2 border-purple-800 bg-purple-700 px-4 py-1.5 font-display text-sm font-bold text-white shadow-md">
          Highest Combo: x{saveData.highestCombo} • Stunt Pts: {saveData.totalStuntPoints}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-8">
        <div className="mb-4 text-center">
          <h1 className="font-display text-3xl font-bold text-white drop-shadow-[0_3px_0_rgba(12,74,110,0.85)]">
            Carnival Trophies
          </h1>
          <p className="text-sm font-bold text-sky-950">
            Complete activities, discover secrets, and pull off big combos to earn bonus tokens!
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 pb-6 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = saveData.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`carnival-panel flex items-start gap-3 rounded-2xl p-4 ${
                  unlocked ? '' : 'opacity-75'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                    unlocked ? 'bg-amber-400 text-amber-950' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {unlocked ? <CheckCircle2 className="h-7 w-7" /> : <Trophy className="h-6 w-6" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-slate-900">{ach.title}</h2>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-200 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                      <Sparkles className="h-3 w-3" />+{ach.rewardTokens}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-700">{ach.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </SkyBackdrop>
  );
};
