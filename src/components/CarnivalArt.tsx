import React from 'react';
import { getCompanionById, getHatById, getSkinById } from '../data/customization';
import { CompanionId, HatId, SkinId } from '../types/carnival';

export const SkyBackdrop: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="relative h-full w-full overflow-hidden flex flex-col"
    style={{
      background:
        'linear-gradient(180deg, #0284c7 0%, #38bdf8 38%, #bae6fd 72%, #fef3c7 100%)',
    }}
  >
    {/* Decorative clouds & carnival bunting */}
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
      preserveAspectRatio="none"
      viewBox="0 0 1200 800"
    >
      <circle cx="150" cy="140" r="75" fill="#ffffff" />
      <circle cx="220" cy="150" r="55" fill="#ffffff" />
      <circle cx="95" cy="160" r="50" fill="#ffffff" />
      <circle cx="980" cy="130" r="85" fill="#ffffff" />
      <circle cx="1065" cy="145" r="60" fill="#ffffff" />
      <circle cx="905" cy="155" r="52" fill="#ffffff" />
      <circle cx="620" cy="640" r="140" fill="#ffffff" />
      <circle cx="490" cy="670" r="105" fill="#ffffff" />
      <circle cx="755" cy="675" r="100" fill="#ffffff" />
    </svg>
    <div className="relative z-10 flex h-full w-full flex-col">{children}</div>
  </div>
);

export const StarRow: React.FC<{ stars: number; size?: number }> = ({ stars, size = 20 }) => (
  <div className="flex items-center gap-1">
    {[1, 2, 3].map((idx) => {
      const filled = idx <= stars;
      return (
        <svg
          key={idx}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={filled ? 'drop-shadow-sm' : 'opacity-40'}
        >
          <path
            d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.1 1.2-6.5L2.5 9.3l6.6-.9L12 2.4z"
            fill={filled ? '#facc15' : '#94a3b8'}
            stroke={filled ? '#b45309' : '#475569'}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    })}
  </div>
);

export const HeroAvatarPreview: React.FC<{
  skinId: SkinId;
  hatId: HatId;
  companionId: CompanionId;
  size?: number;
}> = ({ skinId, hatId, companionId, size = 148 }) => {
  const skin = getSkinById(skinId);
  const hat = getHatById(hatId);
  const comp = getCompanionById(companionId);

  return (
    <svg width={size} height={size} viewBox="0 0 160 160" className="drop-shadow-md">
      {/* Floating Companion */}
      <g transform="translate(24, 34)">
        <circle cx="0" cy="0" r="14" fill={comp.bodyColor} stroke="#1e293b" strokeWidth="2.5" />
        <circle cx="-10" cy="4" r="8" fill={comp.bodyColor} stroke="#1e293b" strokeWidth="2" />
        <circle cx="10" cy="4" r="8" fill={comp.bodyColor} stroke="#1e293b" strokeWidth="2" />
        <circle cx="0" cy="-14" r="5" fill={comp.accentColor} />
        <circle cx="-4" cy="-1" r="2.2" fill="#0f172a" />
        <circle cx="4" cy="-1" r="2.2" fill="#0f172a" />
      </g>

      {/* Body & Tunic */}
      <rect
        x="58"
        y="76"
        width="44"
        height="46"
        rx="16"
        fill={skin.primaryColor}
        stroke="#0f172a"
        strokeWidth="3"
      />
      {/* Belt */}
      <rect x="57" y="102" width="46" height="9" rx="4" fill={skin.accentColor} />
      {/* Legs */}
      <rect x="64" y="120" width="12" height="22" rx="6" fill="#1e293b" />
      <rect x="84" y="120" width="12" height="22" rx="6" fill="#1e293b" />
      <rect x="61" y="136" width="18" height="9" rx="4" fill={skin.accentColor} />
      <rect x="81" y="136" width="18" height="9" rx="4" fill={skin.accentColor} />

      {/* Left Arm */}
      <rect
        x="42"
        y="80"
        width="14"
        height="32"
        rx="7"
        fill={skin.primaryColor}
        stroke="#0f172a"
        strokeWidth="2.5"
      />

      {/* Right Arm + Glowing Gust Glove */}
      <rect
        x="104"
        y="76"
        width="14"
        height="26"
        rx="7"
        fill={skin.primaryColor}
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <circle
        cx="114"
        cy="106"
        r="12"
        fill={skin.secondaryColor}
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <circle cx="114" cy="106" r="6" fill={skin.gloveGlow} />

      {/* Head */}
      <circle cx="80" cy="54" r="24" fill="#ffe0bd" stroke="#0f172a" strokeWidth="3" />
      <path d="M56 50 C58 26, 102 26, 104 50 Z" fill="#1e293b" />
      <circle cx="71" cy="55" r="3.4" fill="#0f172a" />
      <circle cx="89" cy="55" r="3.4" fill="#0f172a" />
      <path
        d="M73 64 Q80 70 87 64"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Equipped Hat */}
      {hatId === 'propeller_cap' && (
        <g>
          <path d="M55 44 C58 22, 102 22, 105 44 Z" fill={hat.color} stroke="#0f172a" strokeWidth="2.5" />
          <rect x="64" y="16" width="32" height="5" rx="2.5" fill={hat.accentColor} stroke="#0f172a" strokeWidth="1.5" />
          <line x1="80" y1="21" x2="80" y2="28" stroke="#0f172a" strokeWidth="3" />
        </g>
      )}
      {hatId === 'pilot_goggles' && (
        <g>
          <rect x="55" y="34" width="50" height="10" rx="4" fill="#1e293b" />
          <circle cx="70" cy="39" r="8" fill={hat.color} stroke={hat.accentColor} strokeWidth="2.5" />
          <circle cx="90" cy="39" r="8" fill={hat.color} stroke={hat.accentColor} strokeWidth="2.5" />
        </g>
      )}
      {hatId === 'carnival_crown' && (
        <g>
          <polygon
            points="62,34 67,16 80,26 93,16 98,34"
            fill={hat.color}
            stroke="#78350f"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="26" r="4" fill={hat.accentColor} />
        </g>
      )}
      {hatId === 'cloud_halo' && (
        <ellipse
          cx="80"
          cy="20"
          rx="22"
          ry="6"
          fill="none"
          stroke={hat.accentColor}
          strokeWidth="5"
        />
      )}
    </svg>
  );
};
