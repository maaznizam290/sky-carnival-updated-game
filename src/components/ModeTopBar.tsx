import React from 'react';
import { ArrowLeft, Compass, Hammer, Play, Timer } from 'lucide-react';
import { GameMode } from '../types/carnival';

interface ModeTopBarProps {
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}

const MODE_TABS: Array<{ id: GameMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'adventure', label: 'Adventure', icon: Play },
  { id: 'free_build', label: 'Free Build', icon: Hammer },
  { id: 'wind_rush', label: 'Wind Rush', icon: Timer },
  { id: 'free_play', label: 'Free Play', icon: Compass },
];

export const ModeTopBar: React.FC<ModeTopBarProps> = ({
  mode,
  onChangeMode,
  onBack,
  rightSlot,
}) => {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-8">
      <button
        type="button"
        onClick={onBack}
        className="btn-carnival-orange flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 font-display text-base font-bold text-white cursor-pointer"
      >
        <ArrowLeft className="h-5 w-5" />
        Menu
      </button>

      {/* Primary Mode Switcher */}
      <nav
        aria-label="Game Modes"
        className="flex flex-wrap items-center gap-1 rounded-2xl border-2 border-sky-800 bg-sky-900/95 p-1 shadow-md"
      >
        {MODE_TABS.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeMode(m.id)}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 font-display text-sm font-bold transition cursor-pointer ${
                active
                  ? 'bg-amber-400 text-amber-950 shadow-sm'
                  : 'text-sky-100 hover:bg-sky-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {m.label}
            </button>
          );
        })}
      </nav>

      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </header>
  );
};
