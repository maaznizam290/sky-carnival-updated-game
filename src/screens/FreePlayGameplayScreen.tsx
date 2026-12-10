import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Compass,
  Gem,
  Heart,
  Magnet,
  MapPin,
  RotateCw,
  Wind,
} from 'lucide-react';
import { FreePlayEngine } from '../modes/freeplay/FreePlayEngine';
import { PLAYGROUND_CREATURES, PLAYGROUND_TREASURES, PLAYGROUND_ZONES } from '../modes/freeplay/PlaygroundWorld';
import { crazyGamesSdk } from '../sdk/crazygames';
import { SaveData } from '../types/carnival';
import { FreePlayHudState, PlaygroundZoneId } from '../types/modes';

interface FreePlayGameplayScreenProps {
  startZone: PlaygroundZoneId;
  saveData: SaveData;
  onBackToPlaygroundHub: () => void;
}

export const FreePlayGameplayScreen: React.FC<FreePlayGameplayScreenProps> = ({
  startZone,
  saveData,
  onBackToPlaygroundHub,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FreePlayEngine | null>(null);

  const [hud, setHud] = useState<FreePlayHudState>(() => ({
    currentZone: startZone,
    currentZoneName:
      PLAYGROUND_ZONES.find((z) => z.id === startZone)?.name ?? 'Bounce Beach',
    discoveredZones: [startZone],
    discoveredCreatures: [],
    totalCreatures: PLAYGROUND_CREATURES.length,
    collectedTreasures: [],
    totalTreasures: PLAYGROUND_TREASURES.length,
    windJumpReady: true,
    pullActive: false,
    isSliding: false,
    stuntCombo: 1,
    lastDiscoveryToast: 'Explore Bounce Beach, Pinwheel Park & Secret Cloud Village!',
    interactionHint: null,
  }));

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new FreePlayEngine(
      host,
      startZone,
      saveData.equippedSkin,
      saveData.equippedHat,
      saveData.equippedCompanion,
      {
        onHudUpdate: (snap) => setHud(snap),
      }
    );
    engineRef.current = engine;
    crazyGamesSdk.gameplayStart();

    return () => {
      crazyGamesSdk.gameplayStop();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startZone]);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setJoystick(dx / maxR, -dy / maxR);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setJoystick(0, 0);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-300">
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* Top Row */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToPlaygroundHub}
              className="btn-carnival-orange flex h-11 items-center gap-1.5 rounded-xl px-3.5 font-display text-sm font-bold text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Playground Hub
            </button>

            <div className="rounded-2xl border-2 border-sky-700 bg-white/95 px-3.5 py-1.5 shadow-md">
              <div className="flex items-center gap-1.5 font-display text-sm font-bold text-sky-950">
                <Compass className="h-4 w-4 text-cyan-600" />
                {hud.currentZoneName}
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-xs font-extrabold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-amber-600" />
                  {hud.discoveredZones.length}/{PLAYGROUND_ZONES.length}
                </span>
                <span className="inline-flex items-center gap-1 text-pink-700">
                  <Heart className="h-3.5 w-3.5" />
                  {hud.discoveredCreatures.length}/{hud.totalCreatures}
                </span>
                <span className="inline-flex items-center gap-1 text-fuchsia-700">
                  <Gem className="h-3.5 w-3.5" />
                  {hud.collectedTreasures.length}/{hud.totalTreasures}
                </span>
              </div>
            </div>
          </div>

          {/* Quick-Hop Between the 3 Connected Zones */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {PLAYGROUND_ZONES.map((z) => {
              const active = hud.currentZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => engineRef.current?.teleportToZone(z.id)}
                  className={`rounded-xl border-2 px-3 py-1.5 font-display text-xs font-bold shadow cursor-pointer ${
                    active
                      ? 'border-amber-600 bg-amber-300 text-amber-950'
                      : 'border-sky-800 bg-sky-950/90 text-white hover:bg-sky-800'
                  }`}
                >
                  {z.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Discovery Toast / Creature Greeting */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.lastDiscoveryToast && (
            <div className="rounded-full border-2 border-amber-500 bg-amber-100/95 px-5 py-1.5 font-display text-sm font-bold text-amber-950 shadow-lg">
              {hud.lastDiscoveryToast}
            </div>
          )}
          {hud.interactionHint && (
            <div className="rounded-full border-2 border-pink-500 bg-pink-50/95 px-4 py-1 text-xs font-extrabold text-pink-950 shadow">
              {hud.interactionHint}
            </div>
          )}
          {hud.isSliding && (
            <div className="rounded-full border-2 border-cyan-600 bg-cyan-100/95 px-4 py-1 text-xs font-extrabold text-cyan-950 shadow">
              Riding Cloud Slide! Press Jump to leap off!
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="flex items-end justify-between gap-2">
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current === e.pointerId) {
                e.stopPropagation();
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={() => resetJoystick()}
            onPointerCancel={resetJoystick}
            className="pointer-events-auto relative flex h-24 w-24 shrink-0 touch-none items-center justify-center rounded-full border-4 border-white/80 bg-sky-900/45 shadow-lg sm:h-28 sm:w-28"
          >
            <div
              className="absolute h-10 w-10 rounded-full border-2 border-sky-950 bg-gradient-to-b from-amber-300 to-orange-500 shadow-md"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div className="pointer-events-auto hidden rounded-xl bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-sky-100 lg:block">
            WASD Move • Space Jump • J Gust Blast • R Wind Pull • K WindUp • F Stunt
          </div>

          <div className="pointer-events-auto grid shrink-0 grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.setPullHeld(true);
              }}
              onPointerUp={() => engineRef.current?.setPullHeld(false)}
              onPointerLeave={() => engineRef.current?.setPullHeld(false)}
              className={`flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16 ${
                hud.pullActive ? 'btn-carnival-pink' : 'btn-carnival-purple'
              }`}
            >
              <Magnet className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold">Pull</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('windJump');
              }}
              className={`flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16 ${
                hud.windJumpReady ? 'btn-carnival-blue' : 'bg-slate-600/85'
              }`}
            >
              <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold">WindUp</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('stunt');
              }}
              className="btn-carnival-orange flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16"
            >
              <RotateCw className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold">Stunt</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('gust');
              }}
              className="btn-carnival-blue col-span-2 flex h-13 items-center justify-center gap-1 rounded-2xl px-2 font-display text-sm font-bold text-white shadow-md cursor-pointer sm:h-15 sm:text-base"
            >
              <Wind className="h-4 w-4 sm:h-5 sm:w-5" />
              Gust Blast
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('jump');
              }}
              className="btn-carnival-green flex h-13 items-center justify-center rounded-2xl font-display text-sm font-bold text-white shadow-md cursor-pointer sm:h-15 sm:text-base"
            >
              Jump
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
