import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, Sparkles } from 'lucide-react';
import { COMPANIONS, HATS, SKINS } from '../data/customization';
import { HeroAvatarPreview, SkyBackdrop } from '../components/CarnivalArt';
import { CompanionId, HatId, SaveData, SkinId } from '../types/carnival';

interface CustomizeScreenProps {
  saveData: SaveData;
  onUnlockOrEquipSkin: (id: SkinId) => void;
  onUnlockOrEquipHat: (id: HatId) => void;
  onUnlockOrEquipCompanion: (id: CompanionId) => void;
  onBack: () => void;
}

type TabKey = 'skins' | 'hats' | 'companions';

export const CustomizeScreen: React.FC<CustomizeScreenProps> = ({
  saveData,
  onUnlockOrEquipSkin,
  onUnlockOrEquipHat,
  onUnlockOrEquipCompanion,
  onBack,
}) => {
  const [tab, setTab] = useState<TabKey>('skins');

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

        <div className="flex items-center gap-1.5 rounded-2xl border-2 border-yellow-700 bg-yellow-200 px-4 py-1.5 font-display text-base font-bold text-yellow-950 shadow-md">
          <Sparkles className="h-5 w-5 text-amber-600" />
          <span>{saveData.tokens} Tokens</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-8 md:flex-row">
        {/* Live Hero Preview */}
        <div className="carnival-panel flex shrink-0 flex-col items-center justify-center rounded-3xl p-5 text-center md:w-64">
          <div className="animate-float-slow">
            <HeroAvatarPreview
              skinId={saveData.equippedSkin}
              hatId={saveData.equippedHat}
              companionId={saveData.equippedCompanion}
              size={156}
            />
          </div>
          <h2 className="font-display mt-2 text-xl font-bold text-sky-950">
            Your Carnival Hero
          </h2>
          <p className="mt-1 text-xs font-bold text-slate-600">
            Unlock items purely with Carnival Tokens earned from gameplay—no purchases needed!
          </p>
        </div>

        {/* Customization Catalog */}
        <div className="flex flex-1 flex-col">
          <div className="mb-3 flex gap-2">
            {(
              [
                { id: 'skins', label: 'Skins' },
                { id: 'hats', label: 'Hats & Gear' },
                { id: 'companions', label: 'Companions' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-4 py-2 font-display text-sm font-bold cursor-pointer ${
                  tab === t.id
                    ? 'btn-carnival-blue text-white'
                    : 'bg-white/85 text-sky-900 border-2 border-sky-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 pb-6 sm:grid-cols-2">
            {tab === 'skins' &&
              SKINS.map((skin) => {
                const owned = saveData.unlockedSkins.includes(skin.id);
                const equipped = saveData.equippedSkin === skin.id;
                const canAfford = saveData.tokens >= skin.unlockCostTokens;
                return (
                  <div
                    key={skin.id}
                    className="carnival-panel flex flex-col justify-between rounded-2xl p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-10 shrink-0 rounded-xl border-2 border-slate-800"
                        style={{
                          background: `linear-gradient(135deg, ${skin.primaryColor} 55%, ${skin.accentColor} 100%)`,
                        }}
                      />
                      <div>
                        <div className="font-display text-base font-bold text-slate-900">
                          {skin.name}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          {skin.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onUnlockOrEquipSkin(skin.id)}
                      className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${
                        equipped
                          ? 'bg-emerald-600 border-2 border-emerald-800'
                          : owned
                            ? 'btn-carnival-blue'
                            : 'btn-carnival-orange'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-4 w-4" /> Equipped
                        </>
                      ) : owned ? (
                        'Equip Skin'
                      ) : (
                        <>
                          <Lock className="h-4 w-4" /> Unlock ({skin.unlockCostTokens} Tokens)
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

            {tab === 'hats' &&
              HATS.map((hat) => {
                const owned = saveData.unlockedHats.includes(hat.id);
                const equipped = saveData.equippedHat === hat.id;
                const canAfford = saveData.tokens >= hat.unlockCostTokens;
                return (
                  <div
                    key={hat.id}
                    className="carnival-panel flex flex-col justify-between rounded-2xl p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-10 shrink-0 rounded-xl border-2 border-slate-800"
                        style={{ backgroundColor: hat.color }}
                      />
                      <div>
                        <div className="font-display text-base font-bold text-slate-900">
                          {hat.name}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          {hat.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onUnlockOrEquipHat(hat.id)}
                      className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${
                        equipped
                          ? 'bg-emerald-600 border-2 border-emerald-800'
                          : owned
                            ? 'btn-carnival-blue'
                            : 'btn-carnival-orange'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-4 w-4" /> Equipped
                        </>
                      ) : owned ? (
                        'Equip Gear'
                      ) : (
                        <>
                          <Lock className="h-4 w-4" /> Unlock ({hat.unlockCostTokens} Tokens)
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

            {tab === 'companions' &&
              COMPANIONS.map((comp) => {
                const owned = saveData.unlockedCompanions.includes(comp.id);
                const equipped = saveData.equippedCompanion === comp.id;
                const canAfford = saveData.tokens >= comp.unlockCostTokens;
                return (
                  <div
                    key={comp.id}
                    className="carnival-panel flex flex-col justify-between rounded-2xl p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-10 shrink-0 rounded-full border-2 border-slate-800"
                        style={{
                          background: `radial-gradient(circle, ${comp.bodyColor} 55%, ${comp.accentColor} 100%)`,
                        }}
                      />
                      <div>
                        <div className="font-display text-base font-bold text-slate-900">
                          {comp.name}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          {comp.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onUnlockOrEquipCompanion(comp.id)}
                      className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${
                        equipped
                          ? 'bg-emerald-600 border-2 border-emerald-800'
                          : owned
                            ? 'btn-carnival-blue'
                            : 'btn-carnival-orange'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-4 w-4" /> Equipped
                        </>
                      ) : owned ? (
                        'Equip Pal'
                      ) : (
                        <>
                          <Lock className="h-4 w-4" /> Unlock ({comp.unlockCostTokens} Tokens)
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      </main>
    </SkyBackdrop>
  );
};
