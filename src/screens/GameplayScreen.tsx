import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Crosshair,
  Gem,
  Hammer,
  Magnet,
  Pause,
  RotateCcw,
  RotateCw,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Undo2,
  Wind,
  X,
} from 'lucide-react';
import { ACTIVITIES, getActivityById } from '../data/activities';
import { CarnivalEngine } from '../game3d/CarnivalEngine';
import { crazyGamesSdk } from '../sdk/crazygames';
import {
  ActivityId,
  ActivityResult,
  BuildToolType,
  GameMode,
  GameSettings,
  HudSnapshot,
  SaveData,
} from '../types/carnival';
import { LevelCompleteScreen } from './LevelCompleteScreen';
import { PauseScreen } from './PauseScreen';

interface GameplayScreenProps {
  activityId: ActivityId;
  mode: GameMode;
  saveData: SaveData;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onRecordCompletion: (result: ActivityResult) => string[];
  onSwitchActivity: (activityId: ActivityId) => void;
  onBackToSelect: () => void;
  onBackToMenu: () => void;
}

export const GameplayScreen: React.FC<GameplayScreenProps> = ({
  activityId,
  mode,
  saveData,
  onUpdateSettings,
  onRecordCompletion,
  onSwitchActivity,
  onBackToSelect,
  onBackToMenu,
}) => {
  const activity = useMemo(() => getActivityById(activityId), [activityId]);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CarnivalEngine | null>(null);

  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<ActivityResult | null>(null);
  const [newAchievements, setNewAchievements] = useState<string[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    activityId,
    mode,
    elapsedSeconds: 0,
    score: 0,
    tokensCollected: 0,
    tokensTotal: activity.collectibles.filter((c) => c.kind === 'token').length,
    starsCollected: 0,
    starsTotal: activity.collectibles.filter((c) => c.kind === 'star').length,
    ringsCleared: 0,
    ringsTotal: activity.rings.length,
    secretFound: false,
    stuntCombo: 1,
    stuntPoints: 0,
    lastStuntLabel: '',
    windJumpReady: true,
    gustCooldownRatio: 1,
    pullActive: false,
    isSurfing: false,
    isClimbing: false,
    canInteractHint: null,
    checkpointIndex: 0,
    ghostDeltaSeconds: null,
    hasGhost: false,
    finishReached: false,
    buildHud: {
      active: false,
      selectedTool: null,
      allowance:
        mode === 'free_build'
          ? { cloud_bridge: 8, rope_ladder: 8, bounce_pad: 8 }
          : { ...activity.constructionAllowance },
      used: { cloud_bridge: 0, rope_ladder: 0, bounce_pad: 0 },
      previewValid: false,
      previewReason: activity.builderTip,
      selectedStartAnchorId: null,
      selectedEndAnchorId: null,
      selectedTargetAnchorId: null,
      canConfirm: false,
      canUndo: false,
      constructedCount: 0,
      nearDismantleId: null,
      tipText: activity.builderTip,
    },
  }));

  // Virtual Joystick visual state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0, active: false });
  const joyPointerId = useRef<number | null>(null);

  const onRecordCompletionRef = useRef(onRecordCompletion);
  onRecordCompletionRef.current = onRecordCompletion;

  const isFreeRoaming = mode === 'free_play' || mode === 'free_build';

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const prog = saveData.activities[activityId];
    const engine = new CarnivalEngine(
      host,
      activity,
      mode,
      saveData.equippedSkin,
      saveData.equippedHat,
      saveData.equippedCompanion,
      prog?.ghostRun ?? [],
      prog?.bestTimeSeconds ?? null,
      saveData.settings.cameraSensitivity,
      {
        onHudUpdate: (snap) => setHud(snap),
        onComplete: (res) => {
          const unlocked = onRecordCompletionRef.current(res);
          setNewAchievements(unlocked);
          setResult(res);
          crazyGamesSdk.happytime();
        },
      }
    );

    engineRef.current = engine;
    setPaused(false);
    setResult(null);
    setNewAchievements([]);

    return () => {
      crazyGamesSdk.gameplayStop();
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally recreate WebGL scene only when activity, mode, or explicit restart key changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId, mode, runKey]);

  useEffect(() => {
    const isStopped = paused || (result !== null && !isFreeRoaming);
    engineRef.current?.setPaused(isStopped);
    if (isStopped) {
      crazyGamesSdk.gameplayStop();
    } else {
      crazyGamesSdk.gameplayStart();
    }
  }, [paused, result, isFreeRoaming]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (engineRef.current && hud.buildHud.active) {
          engineRef.current.exitBuildMode();
        } else {
          setPaused((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.buildHud.active]);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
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
    setJoyKnob({ x: dx, y: dy, active: true });
    // Screen up (negative dy) = positive forward Z
    engineRef.current?.setJoystick(dx / maxR, -dy / maxR);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0, active: false });
    engineRef.current?.setJoystick(0, 0);
  };

  const currentIdx = ACTIVITIES.findIndex((a) => a.id === activityId);
  const nextActivity =
    currentIdx >= 0 && currentIdx + 1 < ACTIVITIES.length ? ACTIVITIES[currentIdx + 1] : null;

  const checkpointIndices = useMemo(
    () =>
      activity.platforms
        .map((p, idx) => (p.isCheckpoint ? { idx, id: p.id } : null))
        .filter((v): v is { idx: number; id: string } => v !== null),
    [activity]
  );

  const buildHud = hud.buildHud;
  const totalRemainingBuilds =
    buildHud.allowance.cloud_bridge +
    buildHud.allowance.rope_ladder +
    buildHud.allowance.bounce_pad;

  const toolItems: Array<{
    id: BuildToolType;
    label: string;
    icon: string;
    remaining: number;
  }> = [
    {
      id: 'cloud_bridge',
      label: 'Bridge',
      icon: '🌉',
      remaining: buildHud.allowance.cloud_bridge,
    },
    {
      id: 'rope_ladder',
      label: 'Ladder',
      icon: '🪜',
      remaining: buildHud.allowance.rope_ladder,
    },
    {
      id: 'bounce_pad',
      label: 'Bounce',
      icon: '🟢',
      remaining: buildHud.allowance.bounce_pad,
    },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-300">
      {/* Isolated Full-Bleed Three.js Canvas Host */}
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      {/* Low-Occlusion HUD Layer */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          {/* Left: Pause & Stats */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused(true)}
              aria-label="Pause"
              className="btn-carnival-orange flex h-11 w-11 items-center justify-center rounded-xl text-white cursor-pointer"
            >
              <Pause className="h-5 w-5" />
            </button>

            <div className="rounded-2xl border-2 border-amber-700 bg-amber-50/95 px-3 py-1.5 shadow-md">
              <div className="font-display text-sm font-bold text-sky-950">
                {activity.badgeIcon} {activity.title}{' '}
                <span className="text-xs font-extrabold text-orange-700">
                  ({activity.order}/{ACTIVITIES.length})
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-xs font-extrabold text-slate-700">
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  {hud.tokensCollected}/{hud.tokensTotal}
                </span>
                <span className="inline-flex items-center gap-1 text-yellow-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-600" />
                  {hud.starsCollected}/{hud.starsTotal}
                </span>
                {hud.secretFound && (
                  <span className="inline-flex items-center gap-1 text-fuchsia-700">
                    <Gem className="h-3.5 w-3.5" /> Secret!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Timer / Mode Badges / Checkpoints */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2 rounded-2xl border-2 border-sky-800 bg-sky-950/95 px-3.5 py-1.5 text-white shadow-md">
              <Timer className="h-4 w-4 text-cyan-300" />
              <span className="font-display text-base font-bold">
                {hud.elapsedSeconds.toFixed(1)}s
              </span>
              <span className="text-xs font-bold text-amber-300">• {hud.score} pts</span>
            </div>

            {mode === 'wind_rush' && (
              <div className="rounded-xl border border-cyan-500 bg-cyan-950/95 px-3 py-1 text-xs font-extrabold text-cyan-200">
                {hud.hasGhost ? 'Racing Saved Ghost' : 'First Wind Rush — Set a Ghost Time!'}
              </div>
            )}

            {mode === 'free_build' && (
              <div className="flex items-center gap-1.5">
                <span className="rounded-xl border border-pink-400 bg-pink-950/95 px-2.5 py-1 text-[11px] font-extrabold text-pink-200">
                  Sandbox ({buildHud.constructedCount} Built)
                </span>
                {buildHud.constructedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetSandbox()}
                    className="rounded-xl border border-rose-500 bg-rose-900/95 px-2.5 py-1 text-[11px] font-extrabold text-rose-100 cursor-pointer hover:bg-rose-800"
                  >
                    Clear All
                  </button>
                )}
              </div>
            )}

            {isFreeRoaming && checkpointIndices.length > 1 && (
              <div className="flex flex-wrap justify-end gap-1">
                {checkpointIndices.map((cp, n) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => engineRef.current?.teleportToCheckpoint(cp.idx)}
                    className="rounded-lg border border-sky-700 bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-sky-900 shadow-sm cursor-pointer hover:bg-amber-100"
                  >
                    Zone {n + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center-Top Floating Stunt / Hint Banner (never blocks center viewport) */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.lastStuntLabel && (
            <div className="carnival-banner-red rounded-full px-5 py-1 font-display text-base font-bold text-white shadow-lg">
              {hud.lastStuntLabel}
            </div>
          )}
          {hud.isClimbing && (
            <div className="rounded-full border-2 border-fuchsia-600 bg-fuchsia-100/95 px-4 py-1 text-xs font-extrabold text-fuchsia-950 shadow">
              Climbing Rope Ladder! Forward/Back to Climb • Jump to Leap Off!
            </div>
          )}
          {hud.isSurfing && !hud.isClimbing && (
            <div className="rounded-full border-2 border-cyan-600 bg-cyan-100/95 px-4 py-1 text-xs font-extrabold text-cyan-950 shadow">
              Cloud Surfing! Press Stunt to Flip or Jump to Leap!
            </div>
          )}
          {hud.canInteractHint && !hud.isSurfing && !hud.isClimbing && !buildHud.active && (
            <div className="rounded-full border-2 border-amber-600 bg-amber-100/95 px-4 py-1 text-xs font-extrabold text-amber-950 shadow">
              {hud.canInteractHint}
            </div>
          )}
        </div>

        {/* Bottom Dock: Virtual Joystick (Left) + SkyBuilder Panel/Toggle (Center) + Action Buttons (Right) */}
        <div className="flex items-end justify-between gap-2">
          {/* Virtual Joystick */}
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current === e.pointerId) {
                e.stopPropagation();
                updateJoystickFromPointer(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) {
                e.stopPropagation();
                resetJoystick();
              }
            }}
            onPointerCancel={resetJoystick}
            className="pointer-events-auto relative flex h-24 w-24 shrink-0 touch-none items-center justify-center rounded-full border-4 border-white/80 bg-sky-900/45 shadow-lg sm:h-28 sm:w-28"
          >
            <div className="h-12 w-12 rounded-full border-2 border-white/35" />
            <div
              className="absolute h-10 w-10 rounded-full border-2 border-sky-950 bg-gradient-to-b from-amber-300 to-orange-500 shadow-md sm:h-12 sm:w-12"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>

          {/* Center SkyBuilder Dock */}
          <div className="pointer-events-auto flex max-w-md flex-col items-center gap-1.5">
            {buildHud.active ? (
              <div className="w-full rounded-2xl border-2 border-amber-400 bg-slate-950/95 p-2.5 text-white shadow-xl">
                {/* Status Banner */}
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div
                    className={`flex-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                      buildHud.previewValid
                        ? 'bg-emerald-600 text-white'
                        : buildHud.selectedTool
                          ? 'bg-rose-600 text-white'
                          : 'bg-sky-800 text-sky-100'
                    }`}
                  >
                    {buildHud.previewReason}
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.exitBuildMode()}
                    aria-label="Close SkyBuilder"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-200 cursor-pointer hover:bg-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 3 Construction Tool Buttons */}
                <div className="grid grid-cols-3 gap-1.5">
                  {toolItems.map((t) => {
                    const selected = buildHud.selectedTool === t.id;
                    const empty = t.remaining <= 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => engineRef.current?.selectBuildTool(t.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 font-display text-xs font-bold transition cursor-pointer ${
                          selected
                            ? 'border-amber-300 bg-amber-400 text-amber-950 shadow'
                            : empty
                              ? 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                              : 'border-sky-600 bg-sky-900 text-white hover:bg-sky-800'
                        }`}
                      >
                        <span>{t.icon}</span>
                        <span>{t.label}</span>
                        <span
                          className={`rounded px-1 text-[10px] ${
                            selected ? 'bg-amber-950 text-amber-200' : 'bg-slate-950/70 text-cyan-300'
                          }`}
                        >
                          {t.remaining}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Placement Controls Row */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.autoSelectNearestAnchor()}
                    className="flex items-center gap-1 rounded-lg bg-sky-700 px-2.5 py-1.5 text-[11px] font-extrabold text-white cursor-pointer hover:bg-sky-600"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Nearest
                  </button>

                  {buildHud.selectedTool === 'bounce_pad' && (
                    <>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.rotateBouncePad(-0.22)}
                        className="flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white cursor-pointer hover:bg-amber-500"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Aim L
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.rotateBouncePad(0.22)}
                        className="flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white cursor-pointer hover:bg-amber-500"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        Aim R
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={!buildHud.canConfirm}
                    onClick={() => engineRef.current?.confirmBuild()}
                    className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold text-white transition ${
                      buildHud.canConfirm
                        ? 'bg-emerald-500 cursor-pointer hover:bg-emerald-400 shadow'
                        : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    Build!
                  </button>

                  {buildHud.canUndo && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.undoLastBuild()}
                      className="flex items-center gap-1 rounded-lg bg-slate-700 px-2 py-1.5 text-[11px] font-extrabold text-slate-100 cursor-pointer hover:bg-slate-600"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </button>
                  )}

                  {buildHud.nearDismantleId && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.dismantleNearest()}
                      className="flex items-center gap-1 rounded-lg bg-rose-700 px-2 py-1.5 text-[11px] font-extrabold text-white cursor-pointer hover:bg-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleBuildMode()}
                    className="btn-carnival-pink flex items-center gap-2 rounded-2xl px-4 py-2.5 font-display text-sm font-bold text-white shadow-lg cursor-pointer"
                  >
                    <Hammer className="h-4 w-4" />
                    <span>SkyBuilder</span>
                    <span className="rounded-lg bg-pink-950/60 px-2 py-0.5 text-xs">
                      {totalRemainingBuilds}
                    </span>
                  </button>

                  {buildHud.nearDismantleId && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.dismantleNearest()}
                      className="flex items-center gap-1 rounded-xl border-2 border-rose-400 bg-rose-700 px-3 py-2 text-xs font-extrabold text-white shadow cursor-pointer hover:bg-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                      Dismantle
                    </button>
                  )}
                </div>

                {/* Desktop Keyboard Legend */}
                <div className="hidden rounded-xl bg-slate-950/80 px-3 py-1 text-[10px] font-bold text-sky-100 lg:block">
                  WASD Move • Space Jump • J Gust • K WindUp • R Pull • F Stunt • B Build
                </div>
              </div>
            )}
          </div>

          {/* Action Cluster */}
          <div className="pointer-events-auto grid shrink-0 grid-cols-3 gap-1.5 sm:gap-2">
            {/* Wind Pull (Hold) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.setPullHeld(true);
              }}
              onPointerUp={() => engineRef.current?.setPullHeld(false)}
              onPointerLeave={() => engineRef.current?.setPullHeld(false)}
              onPointerCancel={() => engineRef.current?.setPullHeld(false)}
              className={`flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16 ${
                hud.pullActive ? 'btn-carnival-pink' : 'btn-carnival-purple'
              }`}
            >
              <Magnet className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold sm:text-[11px]">Pull</span>
            </button>

            {/* Wind Jump */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('windJump');
              }}
              className={`flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16 ${
                hud.windJumpReady ? 'btn-carnival-blue' : 'bg-slate-600/85 border-2 border-slate-800'
              }`}
            >
              <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold sm:text-[11px]">WindUp</span>
            </button>

            {/* Stunt Flip */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('stunt');
              }}
              className="btn-carnival-orange flex h-13 w-14 flex-col items-center justify-center rounded-2xl text-white shadow-md cursor-pointer sm:h-15 sm:w-16"
            >
              <RotateCw className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="font-display text-[10px] font-bold sm:text-[11px]">Stunt</span>
            </button>

            {/* Gust Blast */}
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

            {/* Primary Jump */}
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

      {/* Pause Overlay */}
      {paused && (
        <PauseScreen
          activityTitle={activity.title}
          settings={saveData.settings}
          onResume={() => setPaused(false)}
          onRestart={() => setRunKey((k) => k + 1)}
          onSelectActivity={onBackToSelect}
          onMainMenu={onBackToMenu}
          onToggleMusic={() =>
            onUpdateSettings({ musicEnabled: !saveData.settings.musicEnabled })
          }
          onToggleSfx={() => onUpdateSettings({ sfxEnabled: !saveData.settings.sfxEnabled })}
        />
      )}

      {/* Activity Complete Celebration Overlay */}
      {result && !isFreeRoaming && (
        <LevelCompleteScreen
          result={result}
          hasNextActivity={nextActivity !== null}
          newlyUnlockedAchievements={newAchievements}
          onNextActivity={() => {
            if (nextActivity) onSwitchActivity(nextActivity.id);
          }}
          onReplay={() => setRunKey((k) => k + 1)}
          onSelectActivity={onBackToSelect}
        />
      )}

      {/* Free Play / Free Build celebratory banner when visiting the Finish Crown Gate */}
      {result && isFreeRoaming && (
        <div className="pointer-events-auto absolute top-20 left-1/2 z-20 -translate-x-1/2 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-5 py-2.5 text-center shadow-lg">
          <div className="font-display text-base font-bold text-emerald-950">
            Congratulations! You have completed the level!
          </div>
          <div className="text-xs font-bold text-emerald-800">
            Keep building, exploring, or pick another island!
          </div>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="mt-1 text-xs font-extrabold text-sky-700 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
