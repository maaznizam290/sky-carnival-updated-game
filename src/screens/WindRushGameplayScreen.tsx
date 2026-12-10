import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Flag,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Timer,
  Zap,
} from 'lucide-react';
import { ghostReplayManager } from '../modes/windrush/GhostReplayManager';
import { raceResultsRepository } from '../modes/windrush/RaceResultsRepository';
import { getRaceCourse } from '../modes/windrush/RaceTracks';
import { WindRushEngine } from '../modes/windrush/WindRushEngine';
import { crazyGamesSdk } from '../sdk/crazygames';
import { SaveData } from '../types/carnival';
import { RaceCourseId, RaceResult, WindRushHudState } from '../types/modes';

interface WindRushGameplayScreenProps {
  courseId: RaceCourseId;
  saveData: SaveData;
  onBackToRaces: () => void;
}

export const WindRushGameplayScreen: React.FC<WindRushGameplayScreenProps> = ({
  courseId,
  saveData,
  onBackToRaces,
}) => {
  const course = useMemo(() => getRaceCourse(courseId), [courseId]);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WindRushEngine | null>(null);

  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RaceResult | null>(null);
  const [hud, setHud] = useState<WindRushHudState>(() => ({
    courseId,
    countdownSeconds: 2.4,
    raceStarted: false,
    finished: false,
    elapsedSeconds: 0,
    speedKmh: 0,
    checkpointsPassed: 0,
    checkpointsTotal: course.checkpoints.length,
    gustBoostCooldownRatio: 1,
    gustBoostActive: false,
    driftCharge: 0,
    grounded: true,
    inWindTunnel: false,
    hasGhost: true,
    ghostDeltaSeconds: null,
    currentPaceMedal: 'gold',
    lastCallout: 'Get Ready!',
    stuntsLanded: 0,
  }));

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new WindRushEngine(
      host,
      course,
      saveData.equippedSkin,
      saveData.equippedHat,
      saveData.equippedCompanion,
      {
        onHudUpdate: (snap) => setHud(snap),
        onFinish: (res) => {
          raceResultsRepository.recordResult(res);
          if (res.isNewBest) {
            ghostReplayManager.saveBestGhost(course.id, res.finishTimeSeconds, res.ghostRun);
          }
          setResult(res);
          crazyGamesSdk.happytime();
        },
      }
    );
    engineRef.current = engine;
    setPaused(false);
    setResult(null);

    return () => {
      crazyGamesSdk.gameplayStop();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, runKey]);

  useEffect(() => {
    const isStopped = paused || result !== null;
    engineRef.current?.setPaused(isStopped);
    if (isStopped) {
      crazyGamesSdk.gameplayStop();
    } else {
      crazyGamesSdk.gameplayStart();
    }
  }, [paused, result]);

  const countdownNum = Math.ceil(hud.countdownSeconds);

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-900">
      <div ref={canvasHostRef} className="absolute inset-0 h-full w-full" />

      {/* Racing HUD */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label="Pause race"
              className="btn-carnival-orange flex h-11 w-11 items-center justify-center rounded-xl text-white cursor-pointer"
            >
              <Pause className="h-5 w-5" />
            </button>
            <div className="rounded-2xl border-2 border-amber-500 bg-slate-950/90 px-3.5 py-1.5 text-white shadow-md">
              <div className="font-display text-sm font-bold text-amber-300">{course.name}</div>
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Flag className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  CP {hud.checkpointsPassed} / {hud.checkpointsTotal}
                </span>
              </div>
            </div>
          </div>

          {/* Center Race Timer */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2 rounded-2xl border-2 border-cyan-400 bg-slate-950/92 px-4 py-1.5 text-white shadow-lg">
              <Timer className="h-4 w-4 text-cyan-300" />
              <span className="font-display text-xl font-bold tabular-nums">
                {hud.elapsedSeconds.toFixed(2)}s
              </span>
            </div>
            <div className="rounded-lg bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
              Pace: {hud.currentPaceMedal.toUpperCase()}
              {hud.inWindTunnel ? ' • WIND TUNNEL!' : ''}
            </div>
          </div>

          {/* Speedometer */}
          <div className="rounded-2xl border-2 border-orange-500 bg-slate-950/90 px-3.5 py-1.5 text-right text-white shadow-md">
            <div className="flex items-center justify-end gap-1.5 font-display text-2xl font-bold text-amber-300 tabular-nums">
              <Gauge className="h-5 w-5 text-orange-400" />
              {hud.speedKmh} <span className="text-xs text-white">km/h</span>
            </div>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all"
                style={{ width: `${Math.min(100, (hud.speedKmh / 135) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Countdown or Callout */}
        <div className="flex flex-col items-center justify-center gap-2">
          {!hud.raceStarted && (
            <div className="rounded-3xl border-4 border-amber-400 bg-slate-950/90 px-10 py-5 text-center shadow-2xl">
              <div className="font-display text-6xl font-bold text-amber-300">
                {countdownNum > 0 ? countdownNum : 'GO!'}
              </div>
              <div className="mt-1 text-xs font-extrabold uppercase tracking-wider text-sky-200">
                {course.name} • Cloudboard Ready
              </div>
            </div>
          )}

          {hud.raceStarted && hud.lastCallout && (
            <div className="carnival-banner-red rounded-full px-5 py-1 font-display text-base font-bold text-white shadow-lg">
              {hud.lastCallout}
            </div>
          )}
        </div>

        {/* Bottom Racing Controls */}
        <div className="flex items-end justify-between gap-2">
          {/* Left/Right Steer Pads */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.setTouchSteer(-1);
              }}
              onPointerUp={() => engineRef.current?.setTouchSteer(0)}
              onPointerLeave={() => engineRef.current?.setTouchSteer(0)}
              onPointerCancel={() => engineRef.current?.setTouchSteer(0)}
              aria-label="Steer Left"
              className="btn-carnival-blue flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg cursor-pointer sm:h-18 sm:w-18"
            >
              <ArrowLeft className="h-7 w-7" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.setTouchSteer(1);
              }}
              onPointerUp={() => engineRef.current?.setTouchSteer(0)}
              onPointerLeave={() => engineRef.current?.setTouchSteer(0)}
              onPointerCancel={() => engineRef.current?.setTouchSteer(0)}
              aria-label="Steer Right"
              className="btn-carnival-blue flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg cursor-pointer sm:h-18 sm:w-18"
            >
              <ArrowRight className="h-7 w-7" />
            </button>
          </div>

          <div className="pointer-events-auto hidden rounded-xl bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-sky-100 lg:block">
            W/Up Accelerate • A/D Carve Steer • Space Jump • F Stunt • J/Shift Gust Boost
          </div>

          {/* Right Throttle / Boost / Jump / Stunt */}
          <div className="pointer-events-auto grid grid-cols-2 gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('gustBoost');
              }}
              className={`flex h-14 items-center justify-center gap-1 rounded-2xl px-3 font-display text-sm font-bold text-white shadow-lg cursor-pointer ${
                hud.gustBoostCooldownRatio >= 1
                  ? 'btn-carnival-pink'
                  : 'border-2 border-slate-700 bg-slate-800/90 text-slate-300'
              }`}
            >
              <Zap className="h-4 w-4" />
              {hud.gustBoostCooldownRatio >= 1
                ? 'Gust Boost'
                : `${Math.round(hud.gustBoostCooldownRatio * 100)}%`}
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction('stunt');
              }}
              className="btn-carnival-orange flex h-14 items-center justify-center gap-1 rounded-2xl px-3 font-display text-sm font-bold text-white shadow-lg cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
              Stunt
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.setTouchBrake(true);
              }}
              onPointerUp={() => engineRef.current?.setTouchBrake(false)}
              onPointerLeave={() => engineRef.current?.setTouchBrake(false)}
              className="flex h-14 items-center justify-center rounded-2xl border-2 border-rose-800 bg-rose-600 px-3 font-display text-sm font-bold text-white shadow-lg cursor-pointer"
            >
              Brake
            </button>

            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.triggerAction('jump');
                }}
                className="btn-carnival-blue flex h-14 flex-1 items-center justify-center rounded-2xl px-2 font-display text-sm font-bold text-white shadow-lg cursor-pointer"
              >
                Jump
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.setTouchAccel(true);
                }}
                onPointerUp={() => engineRef.current?.setTouchAccel(false)}
                onPointerLeave={() => engineRef.current?.setTouchAccel(false)}
                className="btn-carnival-green flex h-14 flex-1 items-center justify-center rounded-2xl px-3 font-display text-sm font-bold text-white shadow-lg cursor-pointer"
              >
                Go!
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {paused && !result && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="carnival-panel w-full max-w-sm rounded-3xl p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-sky-950">Race Paused</h2>
            <p className="mt-1 text-sm font-bold text-slate-700">{course.name}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="btn-carnival-green flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-bold text-white cursor-pointer"
              >
                <Play className="h-5 w-5 fill-white" />
                Resume Race
              </button>
              <button
                type="button"
                onClick={() => setRunKey((k) => k + 1)}
                className="btn-carnival-orange flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-bold text-white cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                Restart Race
              </button>
              <button
                type="button"
                onClick={onBackToRaces}
                className="btn-carnival-blue rounded-2xl py-3 font-display text-lg font-bold text-white cursor-pointer"
              >
                Course Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Race Finish Modal */}
      {result && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="carnival-panel w-full max-w-md rounded-3xl p-6 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-950">
              <Award className="h-4 w-4" />
              {result.medal === 'none' ? 'Race Finished!' : `${result.medal.toUpperCase()} MEDAL!`}
            </div>
            <h2 className="font-display mt-2 text-3xl font-bold text-sky-950">{course.name}</h2>
            <div className="font-display mt-2 text-5xl font-bold text-orange-600">
              {result.finishTimeSeconds.toFixed(2)}s
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {result.isNewBest && (
                <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-extrabold text-white">
                  NEW PERSONAL BEST!
                </span>
              )}
              {result.beatGhost && (
                <span className="rounded-full bg-cyan-600 px-3 py-0.5 text-xs font-extrabold text-white">
                  BEAT GHOST RIVAL!
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-amber-100 p-3 text-xs font-extrabold text-slate-800">
              <div>
                <div className="text-slate-500">Top Speed</div>
                <div className="font-display text-lg text-sky-900">{result.topSpeedKmh} km/h</div>
              </div>
              <div>
                <div className="text-slate-500">Boosts Hit</div>
                <div className="font-display text-lg text-orange-600">{result.boostsHit}</div>
              </div>
              <div>
                <div className="text-slate-500">Stunts</div>
                <div className="font-display text-lg text-fuchsia-700">{result.stuntsLanded}</div>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setRunKey((k) => k + 1)}
                className="btn-carnival-green flex-1 rounded-2xl py-3 font-display text-base font-bold text-white cursor-pointer"
              >
                Race Again
              </button>
              <button
                type="button"
                onClick={onBackToRaces}
                className="btn-carnival-blue flex-1 rounded-2xl py-3 font-display text-base font-bold text-white cursor-pointer"
              >
                All Courses
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
