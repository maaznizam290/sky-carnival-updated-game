import React, { useState } from 'react';
import { ArrowLeft, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { SkyBackdrop } from '../components/CarnivalArt';
import { GameSettings } from '../types/carnival';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onResetSave,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <SkyBackdrop>
      <header className="flex items-center justify-between px-4 pt-4 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="btn-carnival-orange flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-base font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-4">
        <div className="carnival-panel rounded-3xl p-6">
          <h1 className="font-display text-center text-3xl font-bold text-sky-950">Settings</h1>

          <div className="mt-5 space-y-4">
            {/* Music */}
            <div className="flex items-center justify-between rounded-2xl bg-white/80 p-3">
              <div className="flex items-center gap-2.5 font-display text-base font-bold text-slate-900">
                {settings.musicEnabled ? (
                  <Volume2 className="h-5 w-5 text-sky-600" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-400" />
                )}
                Carnival Music
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                className={`rounded-xl px-4 py-1.5 font-display text-sm font-bold text-white cursor-pointer ${
                  settings.musicEnabled ? 'btn-carnival-green' : 'bg-slate-500'
                }`}
              >
                {settings.musicEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* SFX */}
            <div className="flex items-center justify-between rounded-2xl bg-white/80 p-3">
              <div className="flex items-center gap-2.5 font-display text-base font-bold text-slate-900">
                {settings.sfxEnabled ? (
                  <Volume2 className="h-5 w-5 text-orange-600" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-400" />
                )}
                Wind & Stunt SFX
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
                className={`rounded-xl px-4 py-1.5 font-display text-sm font-bold text-white cursor-pointer ${
                  settings.sfxEnabled ? 'btn-carnival-green' : 'bg-slate-500'
                }`}
              >
                {settings.sfxEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* Camera Sensitivity */}
            <div className="rounded-2xl bg-white/80 p-3">
              <div className="flex items-center justify-between text-sm font-extrabold text-slate-800">
                <span>Camera Look Sensitivity</span>
                <span>{settings.cameraSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={settings.cameraSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ cameraSensitivity: parseFloat(e.target.value) })
                }
                className="mt-2 w-full accent-sky-600"
              />
            </div>

            {/* Child-Safe Offline Notice */}
            <div className="flex items-start gap-2.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-950">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>
                100% Offline & Family-Safe: Zero ads, zero real-money purchases, zero chat, and all
                progress & unlocks are saved locally on this device.
              </span>
            </div>

            {/* Reset Save */}
            <div className="pt-2">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 py-2.5 font-display text-sm font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Saved Progress
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                    }}
                    className="flex-1 rounded-xl bg-rose-600 py-2 font-display text-sm font-bold text-white cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 rounded-xl bg-slate-200 py-2 font-display text-sm font-bold text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </SkyBackdrop>
  );
};
