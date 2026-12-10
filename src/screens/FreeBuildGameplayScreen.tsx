import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Hammer,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import { WORKSHOP_TOOLS } from '../modes/freebuild/IslandTemplates';
import { savedDesignRepository } from '../modes/freebuild/SavedDesignRepository';
import { WorkshopEngine } from '../modes/freebuild/WorkshopEngine';
import { crazyGamesSdk } from '../sdk/crazygames';
import { SaveData } from '../types/carnival';
import { WorkshopHudState } from '../types/modes';

interface FreeBuildGameplayScreenProps {
  designId: string | null;
  startInTestMode: boolean;
  saveData: SaveData;
  onBackToWorkshop: () => void;
}

export const FreeBuildGameplayScreen: React.FC<FreeBuildGameplayScreenProps> = ({
  designId,
  startInTestMode,
  saveData,
  onBackToWorkshop,
}) => {
  const initialDesign = useMemo(() => {
    const designs = savedDesignRepository.listDesigns();
    return (designId ? designs.find((d) => d.id === designId) : null) ?? designs[0];
  }, [designId]);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorkshopEngine | null>(null);

  const [hud, setHud] = useState<WorkshopHudState>(() => ({
    designId: initialDesign.id,
    designName: initialDesign.name,
    templateId: initialDesign.templateId,
    phase: startInTestMode ? 'test' : 'edit',
    selectedTool: 'wooden_platform',
    selectedObjectId: null,
    objectCount: initialDesign.objects.length,
    maxObjects: 48,
    canUndo: false,
    canRedo: false,
    previewValid: true,
    previewReason: 'Ready',
    dirty: false,
    statusBanner: 'Click an island surface to place objects or drag to orbit.',
    isClimbing: false,
    isZiplining: false,
    windJumpReady: true,
  }));

  const [editingName, setEditingName] = useState(initialDesign.name);

  // Test mode joystick
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new WorkshopEngine(
      host,
      initialDesign,
      saveData.equippedSkin,
      saveData.equippedHat,
      saveData.equippedCompanion,
      startInTestMode,
      {
        onHudUpdate: (snap) => setHud(snap),
        onObjectsChanged: (objs) => {
          savedDesignRepository.saveDesign({
            ...initialDesign,
            name: editingName,
            objects: objs,
          });
        },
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
  }, [initialDesign.id]);

  const handleSave = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const snap = engine.getDesignSnapshot();
    snap.name = editingName.trim() || snap.name;
    savedDesignRepository.saveDesign(snap);
    engine.markSaved(snap.name);
  };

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

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleSave();
                onBackToWorkshop();
              }}
              className="btn-carnival-orange flex h-10 items-center gap-1.5 rounded-xl px-3 font-display text-sm font-bold text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Workshop Hub
            </button>

            <div className="flex items-center gap-1.5 rounded-xl border-2 border-amber-700 bg-amber-50/95 px-2.5 py-1 shadow">
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                aria-label="Island design name"
                className="w-36 bg-transparent font-display text-sm font-bold text-slate-900 focus:outline-none sm:w-44"
              />
              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            </div>
          </div>

          {/* Center Status */}
          <div className="hidden rounded-xl border border-sky-700 bg-slate-950/90 px-3.5 py-1.5 text-xs font-bold text-sky-100 shadow md:block">
            {hud.statusBanner}
          </div>

          {/* Right Mode Toggle + Count */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="rounded-xl border border-sky-800 bg-slate-950/90 px-3 py-1.5 text-xs font-extrabold text-amber-300 shadow">
              {hud.objectCount} / {hud.maxObjects} Pieces
            </div>

            {hud.phase === 'edit' ? (
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('test')}
                className="btn-carnival-green flex h-10 items-center gap-1.5 rounded-xl px-4 font-display text-sm font-bold text-white cursor-pointer"
              >
                <Play className="h-4 w-4 fill-white" />
                Test Mode
              </button>
            ) : (
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('edit')}
                className="btn-carnival-pink flex h-10 items-center gap-1.5 rounded-xl px-4 font-display text-sm font-bold text-white cursor-pointer"
              >
                <Hammer className="h-4 w-4" />
                Back to Edit
              </button>
            )}
          </div>
        </div>

        {/* Middle Side Manipulation Panel (Edit Mode Only) */}
        {hud.phase === 'edit' && (
          <div className="flex items-center justify-end">
            <div className="pointer-events-auto flex flex-col gap-1.5 rounded-2xl border-2 border-amber-400 bg-slate-950/92 p-2.5 text-white shadow-xl">
              <div className="text-center text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                {hud.selectedObjectId ? 'Selected Piece' : 'Cursor Aim'}
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => engineRef.current?.rotateSelected(-Math.PI / 8)}
                  className="flex items-center justify-center gap-1 rounded-lg bg-sky-800 px-2 py-1.5 text-xs font-bold hover:bg-sky-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Rot L
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.rotateSelected(Math.PI / 8)}
                  className="flex items-center justify-center gap-1 rounded-lg bg-sky-800 px-2 py-1.5 text-xs font-bold hover:bg-sky-700 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Rot R
                </button>
              </div>

              {/* Nudge Grid */}
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(0, 0, -1)}
                  aria-label="Move Forward"
                  className="flex h-7 items-center justify-center rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(0, 0.5, 0)}
                  className="rounded bg-indigo-700 text-[10px] font-extrabold hover:bg-indigo-600 cursor-pointer"
                >
                  +Y
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(-1, 0, 0)}
                  aria-label="Move Left"
                  className="flex h-7 items-center justify-center rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(0, 0, 1)}
                  aria-label="Move Back"
                  className="flex h-7 items-center justify-center rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(1, 0, 0)}
                  aria-label="Move Right"
                  className="flex h-7 items-center justify-center rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <div />
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveSelected(0, -0.5, 0)}
                  className="col-span-2 rounded bg-indigo-900 py-1 text-[10px] font-extrabold hover:bg-indigo-800 cursor-pointer"
                >
                  Lower -Y
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={!hud.selectedObjectId}
                  onClick={() => engineRef.current?.duplicateSelected()}
                  className="flex items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Dup
                </button>
                <button
                  type="button"
                  disabled={!hud.selectedObjectId}
                  onClick={() => engineRef.current?.deleteSelected()}
                  className="flex items-center justify-center gap-1 rounded-lg bg-rose-700 px-2 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Del
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={!hud.canUndo}
                  onClick={() => engineRef.current?.undo()}
                  className="flex items-center justify-center gap-1 rounded-lg bg-slate-700 px-2 py-1 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  disabled={!hud.canRedo}
                  onClick={() => engineRef.current?.redo()}
                  className="flex items-center justify-center gap-1 rounded-lg bg-slate-700 px-2 py-1 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  Redo
                </button>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.placeAtCursor()}
                className="flex items-center justify-center gap-1 rounded-xl bg-amber-400 py-1.5 font-display text-xs font-bold text-amber-950 hover:bg-amber-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Place Here
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.resetAll()}
                className="rounded-lg bg-rose-950 py-1 text-[10px] font-extrabold text-rose-200 hover:bg-rose-900 cursor-pointer"
              >
                Reset Pieces
              </button>
            </div>
          </div>
        )}

        {/* Bottom Dock */}
        {hud.phase === 'edit' ? (
          <div className="pointer-events-auto mx-auto flex w-full max-w-4xl items-center gap-1.5 overflow-x-auto rounded-2xl border-2 border-amber-400 bg-slate-950/94 p-2 shadow-xl">
            {WORKSHOP_TOOLS.map((tool) => {
              const selected = hud.selectedTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => engineRef.current?.selectTool(tool.id)}
                  className={`flex shrink-0 flex-col items-center rounded-xl border-2 px-3 py-1.5 font-display text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'border-amber-300 bg-amber-400 text-amber-950'
                      : 'border-sky-700 bg-sky-900/90 text-white hover:bg-sky-800'
                  }`}
                >
                  <span className="text-lg">{tool.icon}</span>
                  <span className="whitespace-nowrap">{tool.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => engineRef.current?.placeAtCursor()}
              className="btn-carnival-green ml-auto flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 font-display text-xs font-bold text-white cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Place
            </button>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-2">
            {/* Test Mode Virtual Joystick */}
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

            <div className="pointer-events-auto hidden rounded-xl bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-sky-100 md:block">
              WASD Move • Space Jump • K WindUp • F Stunt • Drag Look
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.triggerTestAction('windJump');
                }}
                className={`flex h-14 w-16 flex-col items-center justify-center rounded-2xl text-white shadow cursor-pointer ${
                  hud.windJumpReady ? 'btn-carnival-blue' : 'bg-slate-600'
                }`}
              >
                <ArrowUp className="h-5 w-5" />
                <span className="font-display text-[11px] font-bold">WindUp</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.triggerTestAction('stunt');
                }}
                className="btn-carnival-orange flex h-14 w-16 flex-col items-center justify-center rounded-2xl text-white shadow cursor-pointer"
              >
                <RotateCw className="h-5 w-5" />
                <span className="font-display text-[11px] font-bold">Stunt</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.triggerTestAction('jump');
                }}
                className="btn-carnival-green flex h-14 w-20 items-center justify-center rounded-2xl font-display text-base font-bold text-white shadow cursor-pointer"
              >
                Jump
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
