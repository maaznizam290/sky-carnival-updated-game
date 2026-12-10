import React from 'react';
import { Award, Flag, Gauge, Play, Timer, Zap } from 'lucide-react';
import { SkyBackdrop } from '../components/CarnivalArt';
import { ModeTopBar } from '../components/ModeTopBar';
import { raceResultsRepository } from '../modes/windrush/RaceResultsRepository';
import { RACE_COURSES } from '../modes/windrush/RaceTracks';
import { GameMode } from '../types/carnival';
import { RaceCourseDef, RaceCourseId, RaceMedal } from '../types/modes';

interface WindRushHubProps {
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onBack: () => void;
  onStartRace: (courseId: RaceCourseId) => void;
}

function medalBadge(medal: RaceMedal): { label: string; classes: string } {
  switch (medal) {
    case 'gold':
      return { label: 'GOLD MEDAL', classes: 'bg-amber-400 text-amber-950 border-amber-700' };
    case 'silver':
      return { label: 'SILVER MEDAL', classes: 'bg-slate-200 text-slate-900 border-slate-500' };
    case 'bronze':
      return { label: 'BRONZE MEDAL', classes: 'bg-orange-300 text-orange-950 border-orange-700' };
    default:
      return { label: 'UNRANKED', classes: 'bg-sky-950/80 text-sky-200 border-sky-700' };
  }
}

const CourseMiniMap: React.FC<{ course: RaceCourseDef }> = ({ course }) => {
  const pts = [course.spawnPos, ...course.checkpoints.map((c) => c.pos)];
  const xs = pts.map((p) => p.x);
  const zs = pts.map((p) => p.z);
  const minX = Math.min(...xs) - 12;
  const maxX = Math.max(...xs) + 12;
  const minZ = Math.min(...zs) - 12;
  const maxZ = Math.max(...zs) + 12;
  const spanX = Math.max(20, maxX - minX);
  const spanZ = Math.max(20, maxZ - minZ);

  const toSvg = (x: number, z: number) => {
    const sx = 18 + ((x - minX) / spanX) * 184;
    const sy = 14 + ((z - minZ) / spanZ) * 82;
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  };

  const pathD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toSvg(p.x, p.z)}`).join(' ');

  return (
    <svg
      viewBox="0 0 220 110"
      className="h-28 w-full rounded-2xl border-2 border-white/25"
      style={{
        background: `linear-gradient(135deg, ${course.skyTop} 0%, ${course.skyHorizon} 100%)`,
      }}
    >
      <path
        d={pathD}
        fill="none"
        stroke="rgba(15,23,42,0.45)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={pathD}
        fill="none"
        stroke="#ffffff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {course.windTunnels.map((wt) => (
        <line
          key={wt.id}
          x1={toSvg(wt.start.x, wt.start.z).split(',')[0]}
          y1={toSvg(wt.start.x, wt.start.z).split(',')[1]}
          x2={toSvg(wt.end.x, wt.end.z).split(',')[0]}
          y2={toSvg(wt.end.x, wt.end.z).split(',')[1]}
          stroke="#22d3ee"
          strokeWidth="4"
          strokeDasharray="4 3"
        />
      ))}
      <circle
        cx={toSvg(pts[0].x, pts[0].z).split(',')[0]}
        cy={toSvg(pts[0].x, pts[0].z).split(',')[1]}
        r="5"
        fill="#22c55e"
        stroke="#ffffff"
        strokeWidth="2"
      />
      <circle
        cx={toSvg(pts[pts.length - 1].x, pts[pts.length - 1].z).split(',')[0]}
        cy={toSvg(pts[pts.length - 1].x, pts[pts.length - 1].z).split(',')[1]}
        r="6"
        fill="#facc15"
        stroke="#78350f"
        strokeWidth="2"
      />
    </svg>
  );
};

export const WindRushHub: React.FC<WindRushHubProps> = ({
  mode,
  onChangeMode,
  onBack,
  onStartRace,
}) => {
  const allStats = raceResultsRepository.loadAll();

  return (
    <SkyBackdrop>
      <ModeTopBar mode={mode} onChangeMode={onChangeMode} onBack={onBack} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-8">
        {/* Grand Prix Banner */}
        <section className="rounded-3xl border-4 border-orange-800 bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 p-5 text-white shadow-xl">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/85 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <Gauge className="h-3.5 w-3.5" />
                Cloudboard Grand Prix
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
                Wind Rush Racing Circuits
              </h1>
              <p className="mt-1 text-sm font-semibold text-amber-50">
                Hop onto your high-speed Cloudboard! Carve sharp turns for Drift Turbo, hit Boost
                Rings, ride Wind Tunnels, and beat your offline Ghost Rival for Gold Medals.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border-2 border-white/30 bg-slate-950/35 px-4 py-2.5 text-xs font-extrabold">
              <Zap className="h-5 w-5 text-yellow-300" />
              <div>
                <div>Gust Boost + Drift Turbo</div>
                <div className="text-amber-200">Stunt Flips grant Landing Speed!</div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Distinct Race Courses */}
        <section className="grid grid-cols-1 gap-4 pb-6 lg:grid-cols-3">
          {RACE_COURSES.map((course) => {
            const st = allStats[course.id];
            const badge = medalBadge(st.bestMedal);
            return (
              <div
                key={course.id}
                className="carnival-panel flex flex-col justify-between rounded-3xl p-4"
              >
                <div>
                  <CourseMiniMap course={course} />

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-sky-900 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-sky-100">
                      {course.difficulty}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${badge.classes}`}
                    >
                      <Award className="h-3.5 w-3.5" />
                      {badge.label}
                    </span>
                  </div>

                  <h2 className="font-display mt-2 text-2xl font-bold text-slate-900">
                    {course.name}
                  </h2>
                  <p className="text-xs font-extrabold text-orange-700">{course.subtitle}</p>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-700">
                    {course.description}
                  </p>

                  {/* Medal Thresholds */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-amber-100/90 p-2 text-center text-[11px] font-extrabold">
                    <div className="rounded-lg bg-amber-300 py-1 text-amber-950">
                      Gold ≤ {course.goldTime}s
                    </div>
                    <div className="rounded-lg bg-slate-200 py-1 text-slate-800">
                      Silver ≤ {course.silverTime}s
                    </div>
                    <div className="rounded-lg bg-orange-200 py-1 text-orange-950">
                      Bronze ≤ {course.bronzeTime}s
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-amber-300 pt-3">
                  <div className="space-y-0.5 text-xs font-bold text-slate-800">
                    <div className="flex items-center gap-1">
                      <Timer className="h-3.5 w-3.5 text-sky-700" />
                      Best:{' '}
                      {st.bestTimeSeconds !== null
                        ? `${st.bestTimeSeconds.toFixed(2)}s`
                        : 'No run yet'}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-600">
                      <Flag className="h-3 w-3" />
                      {st.racesCompleted} Races • {course.checkpoints.length} Checkpoints
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartRace(course.id)}
                    className="btn-carnival-orange flex items-center gap-1.5 rounded-2xl px-5 py-2.5 font-display text-base font-bold text-white cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Race!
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
