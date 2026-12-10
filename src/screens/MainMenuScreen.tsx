import React from 'react';
import {
  Compass,
  Hammer,
  Play,
  Settings,
  Shirt,
  Star,
  Timer,
  Trophy,
  Sparkles,
} from 'lucide-react';
import { HeroAvatarPreview, SkyBackdrop } from '../components/CarnivalArt';
import { GameMode, SaveData } from '../types/carnival';

interface MainMenuScreenProps {
  saveData: SaveData;
  totalStars: number;
  maxStars: number;
  onSelectMode: (mode: GameMode) => void;
  onOpenCustomize: () => void;
  onOpenTrophies: () => void;
  onOpenSettings: () => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  saveData,
  totalStars,
  maxStars,
  onSelectMode,
  onOpenCustomize,
  onOpenTrophies,
  onOpenSettings,
}) => {
  return (
    <SkyBackdrop>
      {/* Top Status Bar */}
      <header className="flex items-center justify-between px-4 pt-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-700 bg-amber-300 px-3.5 py-1.5 font-display text-base font-bold text-amber-950 shadow-md">
            <Star className="h-5 w-5 fill-amber-500 text-amber-700" />
            <span>
              {totalStars} / {maxStars}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border-2 border-yellow-700 bg-yellow-200 px-3.5 py-1.5 font-display text-base font-bold text-yellow-950 shadow-md">
            <Sparkles className="h-5 w-5 text-amber-600" />
            <span>{saveData.tokens} Tokens</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="btn-carnival-blue flex h-11 w-11 items-center justify-center rounded-xl text-white cursor-pointer"
        >
          <Settings className="h-5 w-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-5 px-4 py-4 md:flex-row md:gap-10">
        {/* Hero Card */}
        <div className="carnival-panel flex flex-col items-center rounded-3xl px-6 py-5 text-center md:w-72">
          <div className="animate-float-slow">
            <HeroAvatarPreview
              skinId={saveData.equippedSkin}
              hatId={saveData.equippedHat}
              companionId={saveData.equippedCompanion}
              size={148}
            />
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold text-sky-900">
            Cloud Carnival
          </h1>
          <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-orange-700">
            Best Stunt Combo: x{saveData.highestCombo}
          </p>
          <button
            type="button"
            onClick={onOpenCustomize}
            className="btn-carnival-pink font-display mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-base font-bold text-white cursor-pointer"
          >
            <Shirt className="h-5 w-5" />
            Skins, Hats & Pals
          </button>
        </div>

        {/* Mode Buttons */}
        <div className="flex w-full max-w-sm flex-col gap-3">
          <button
            type="button"
            onClick={() => onSelectMode('adventure')}
            className="btn-carnival-green flex items-center justify-between rounded-2xl px-5 py-3.5 text-left text-white cursor-pointer"
          >
            <div>
              <div className="font-display text-2xl font-bold">Adventure Mode</div>
              <div className="text-xs font-bold text-lime-50">
                SkyBuilder Routes & 5 Carnival Islands
              </div>
            </div>
            <Play className="h-8 w-8 shrink-0 fill-white" />
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('free_build')}
            className="btn-carnival-pink flex items-center justify-between rounded-2xl px-5 py-3 text-left text-white cursor-pointer"
          >
            <div>
              <div className="font-display text-xl font-bold">Free Build Workshop</div>
              <div className="text-xs font-bold text-pink-50">
                Design Custom Sky Islands, Save &amp; Test Live
              </div>
            </div>
            <Hammer className="h-7 w-7 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('wind_rush')}
            className="btn-carnival-orange flex items-center justify-between rounded-2xl px-5 py-3 text-left text-white cursor-pointer"
          >
            <div>
              <div className="font-display text-xl font-bold">Wind Rush Grand Prix</div>
              <div className="text-xs font-bold text-amber-50">
                Cloudboard Racing • 3 Courses, Medals &amp; Ghost
              </div>
            </div>
            <Timer className="h-7 w-7 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('free_play')}
            className="btn-carnival-blue flex items-center justify-between rounded-2xl px-5 py-3 text-left text-white cursor-pointer"
          >
            <div>
              <div className="font-display text-xl font-bold">Free Play Playground</div>
              <div className="text-xs font-bold text-sky-50">
                Open-World Bounce Beach, Pinwheel Park &amp; Village
              </div>
            </div>
            <Compass className="h-7 w-7 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenTrophies}
            className="btn-carnival-purple flex items-center justify-center gap-2 rounded-2xl px-5 py-2.5 font-display text-lg font-bold text-white cursor-pointer"
          >
            <Trophy className="h-5 w-5" />
            Carnival Trophies ({saveData.unlockedAchievements.length}/6)
          </button>
        </div>
      </main>
    </SkyBackdrop>
  );
};
