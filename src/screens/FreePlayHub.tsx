import React from 'react';
import { Compass, Gem, Heart, MapPin, Play, Sparkles } from 'lucide-react';
import { SkyBackdrop } from '../components/CarnivalArt';
import { ModeTopBar } from '../components/ModeTopBar';
import { discoveryRepository } from '../modes/freeplay/DiscoveryRepository';
import {
  PLAYGROUND_CREATURES,
  PLAYGROUND_TREASURES,
  PLAYGROUND_ZONES,
} from '../modes/freeplay/PlaygroundWorld';
import { GameMode } from '../types/carnival';
import { PlaygroundZoneId } from '../types/modes';

interface FreePlayHubProps {
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onBack: () => void;
  onExploreZone: (zoneId: PlaygroundZoneId) => void;
}

export const FreePlayHub: React.FC<FreePlayHubProps> = ({
  mode,
  onChangeMode,
  onBack,
  onExploreZone,
}) => {
  const discovery = discoveryRepository.load();

  return (
    <SkyBackdrop>
      <ModeTopBar mode={mode} onChangeMode={onChangeMode} onBack={onBack} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-8">
        {/* Open-World Playground Overview Card */}
        <section className="rounded-3xl border-4 border-sky-800 bg-gradient-to-r from-cyan-600 via-sky-600 to-teal-600 p-5 text-white shadow-xl">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-300 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                <Compass className="h-3.5 w-3.5" />
                Sky Playground • Open World
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
                Explore the Connected Sky Islands
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-sky-50">
                No countdowns, no timers, no building tools—just pure playful physics! Bounce on
                giant mushrooms, pop balloons, spin windmills with Gust Blast, slide down clouds,
                and befriend sky creatures across all 3 connected areas.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5 sm:items-end">
              <div className="flex flex-wrap gap-2 text-xs font-extrabold">
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/45 px-3 py-1.5">
                  <MapPin className="h-4 w-4 text-amber-300" />
                  Zones {discovery.discoveredZones.length}/{PLAYGROUND_ZONES.length}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/45 px-3 py-1.5">
                  <Heart className="h-4 w-4 text-pink-300" />
                  Creatures {discovery.discoveredCreatures.length}/{PLAYGROUND_CREATURES.length}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/45 px-3 py-1.5">
                  <Gem className="h-4 w-4 text-cyan-200" />
                  Treasures {discovery.collectedTreasures.length}/{PLAYGROUND_TREASURES.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onExploreZone('bounce_beach')}
                className="btn-carnival-green flex items-center gap-2 rounded-2xl px-6 py-3 font-display text-lg font-bold text-white cursor-pointer"
              >
                <Play className="h-5 w-5 fill-white" />
                Enter Sky Playground
              </button>
            </div>
          </div>

          {/* Playful Stats Bar */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              Mushroom Bounces: {discovery.mushroomBounces}
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              Balloons Popped: {discovery.balloonsPopped}
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              Windmills Spun: {discovery.windmillsSpun}
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              Cloud Slides: {discovery.slidesRidden}
            </div>
          </div>
        </section>

        {/* 3 Connected Playground Areas */}
        <section className="grid grid-cols-1 gap-4 pb-6 lg:grid-cols-3">
          {PLAYGROUND_ZONES.map((zone) => {
            const discovered = discovery.discoveredZones.includes(zone.id);
            const zoneCreatures = PLAYGROUND_CREATURES.filter((c) => c.zone === zone.id);
            const foundCreatures = zoneCreatures.filter((c) =>
              discovery.discoveredCreatures.includes(c.id)
            ).length;

            return (
              <div
                key={zone.id}
                className="carnival-panel flex flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow"
                      style={{ backgroundColor: zone.accentColor }}
                    >
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                        discovered
                          ? 'bg-emerald-200 text-emerald-950'
                          : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {discovered ? 'Discovered' : 'Ready to Explore'}
                    </span>
                  </div>

                  <h2 className="font-display mt-3 text-2xl font-bold text-slate-900">
                    {zone.name}
                  </h2>
                  <p className="text-xs font-extrabold text-orange-700">{zone.subtitle}</p>
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-700">
                    {zone.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {zone.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-lg bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-900"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-amber-300 pt-3">
                  <span className="text-xs font-bold text-slate-700">
                    Creatures: {foundCreatures}/{zoneCreatures.length}
                  </span>

                  <button
                    type="button"
                    onClick={() => onExploreZone(zone.id)}
                    className="btn-carnival-blue rounded-xl px-4 py-2 font-display text-sm font-bold text-white cursor-pointer"
                  >
                    Explore Area
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </SkyBackdrop>
  );
};
