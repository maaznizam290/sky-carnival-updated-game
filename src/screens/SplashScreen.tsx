import React from 'react';
import { Wind, Sparkles } from 'lucide-react';
import { HeroAvatarPreview, SkyBackdrop } from '../components/CarnivalArt';
import { SaveData } from '../types/carnival';

interface SplashScreenProps {
  saveData: SaveData;
  onContinue: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ saveData, onContinue }) => {
  return (
    <SkyBackdrop>
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="animate-float-slow mb-4">
          <HeroAvatarPreview
            skinId={saveData.equippedSkin}
            hatId={saveData.equippedHat}
            companionId={saveData.equippedCompanion}
            size={168}
          />
        </div>

        <div className="carnival-banner-red mb-3 inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-sm font-bold tracking-wide text-white">
          <Wind className="h-4 w-4" />
          3D GUST GLOVE ADVENTURE
        </div>

        <h1 className="font-display text-5xl font-bold tracking-tight text-white drop-shadow-[0_4px_0_rgba(12,74,110,0.9)] sm:text-6xl">
          Sky Islands
        </h1>
        <h2 className="font-display mt-1 text-2xl font-bold text-amber-300 drop-shadow-[0_3px_0_rgba(120,53,15,0.85)] sm:text-3xl">
          Cloud Carnival
        </h2>

        <p className="mt-4 max-w-md rounded-2xl bg-white/85 px-5 py-3 text-base font-bold text-sky-950 shadow-md">
          Run, jump, pull off sky stunts, blast giant pinwheels, and surf glowing 3D cloud rails!
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="btn-carnival-green font-display mt-7 inline-flex items-center gap-2.5 rounded-2xl px-10 py-4 text-2xl font-bold text-white transition-transform hover:scale-105 cursor-pointer"
        >
          <Sparkles className="h-6 w-6" />
          Enter Carnival
        </button>
      </div>
    </SkyBackdrop>
  );
};
