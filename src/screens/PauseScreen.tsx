import React from 'react';
import { Home, Map, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GameSettings } from '../types/carnival';

interface PauseScreenProps {
  activityTitle: string;
  settings: GameSettings;
  onResume: () => void;
  onRestart: () => void;
  onSelectActivity: () => void;
  onMainMenu: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export const PauseScreen: React.FC<PauseScreenProps> = ({
  activityTitle,
  settings,
  onResume,
  onRestart,
  onSelectActivity,
  onMainMenu,
  onToggleMusic,
  onToggleSfx,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 px-4">
      <div className="carnival-panel w-full max-w-sm rounded-3xl p-6 text-center">
        <div className="carnival-banner-red mx-auto -mt-10 mb-3 inline-block rounded-2xl px-6 py-1.5 font-display text-xl font-bold text-white">
          Paused
        </div>
        <p className="text-sm font-extrabold text-sky-900">{activityTitle}</p>

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="btn-carnival-green flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-bold text-white cursor-pointer"
          >
            <Play className="h-5 w-5 fill-white" />
            Resume
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="btn-carnival-orange flex items-center justify-center gap-2 rounded-2xl py-2.5 font-display text-base font-bold text-white cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            Restart Island
          </button>

          <button
            type="button"
            onClick={onSelectActivity}
            className="btn-carnival-blue flex items-center justify-center gap-2 rounded-2xl py-2.5 font-display text-base font-bold text-white cursor-pointer"
          >
            <Map className="h-5 w-5" />
            Switch Activity
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="btn-carnival-purple flex items-center justify-center gap-2 rounded-2xl py-2.5 font-display text-base font-bold text-white cursor-pointer"
          >
            <Home className="h-5 w-5" />
            Main Menu
          </button>
        </div>

        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={onToggleMusic}
            className="flex items-center gap-1.5 rounded-xl bg-amber-200 px-3 py-1.5 text-xs font-extrabold text-amber-950 cursor-pointer"
          >
            {settings.musicEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Music {settings.musicEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            className="flex items-center gap-1.5 rounded-xl bg-amber-200 px-3 py-1.5 text-xs font-extrabold text-amber-950 cursor-pointer"
          >
            {settings.sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            SFX {settings.sfxEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </div>
    </div>
  );
};
