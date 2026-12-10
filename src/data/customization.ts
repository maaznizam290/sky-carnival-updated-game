import { AchievementDef, CompanionDef, HatDef, SkinDef } from '../types/carnival';

export const SKINS: SkinDef[] = [
  {
    id: 'sky_breeze',
    name: 'Sky Breeze',
    description: 'Classic Cloud Carnival adventurer with a glowing turquoise Gust Glove.',
    primaryColor: '#38bdf8',
    secondaryColor: '#fef08a',
    accentColor: '#f97316',
    gloveGlow: '#22d3ee',
    unlockCostTokens: 0,
  },
  {
    id: 'carnival_berry',
    name: 'Berry Pop',
    description: 'Bright carnival magenta & cotton-candy suit made for high-flying stunts.',
    primaryColor: '#ec4899',
    secondaryColor: '#fbcfe8',
    accentColor: '#fbbf24',
    gloveGlow: '#f472b6',
    unlockCostTokens: 12,
  },
  {
    id: 'sunburst_gold',
    name: 'Sunburst Ace',
    description: 'Golden sun-chaser outfit crafted for Wind Rush speed records.',
    primaryColor: '#f59e0b',
    secondaryColor: '#fef3c7',
    accentColor: '#0284c7',
    gloveGlow: '#fde047',
    unlockCostTokens: 24,
  },
  {
    id: 'starlight_violet',
    name: 'Starlight Dash',
    description: 'Twilight carnival hero suit with cosmic violet wind energy.',
    primaryColor: '#8b5cf6',
    secondaryColor: '#ddd6fe',
    accentColor: '#2dd4bf',
    gloveGlow: '#c084fc',
    unlockCostTokens: 36,
  },
];

export const HATS: HatDef[] = [
  {
    id: 'none',
    name: 'No Hat',
    description: 'Feel the sky breeze right through your hair!',
    color: '#94a3b8',
    accentColor: '#cbd5e1',
    unlockCostTokens: 0,
  },
  {
    id: 'propeller_cap',
    name: 'Pinwheel Cap',
    description: 'Cheerful striped carnival cap with a spinning top propeller!',
    color: '#ef4444',
    accentColor: '#facc15',
    unlockCostTokens: 8,
  },
  {
    id: 'pilot_goggles',
    name: 'Cloud Goggles',
    description: 'Glossy sky-surfing goggles built for Cloudboard Coast.',
    color: '#0ea5e9',
    accentColor: '#fbbf24',
    unlockCostTokens: 16,
  },
  {
    id: 'carnival_crown',
    name: 'Carnival Crown',
    description: 'Festive golden crown topped with a sparkling sky star.',
    color: '#eab308',
    accentColor: '#ec4899',
    unlockCostTokens: 28,
  },
  {
    id: 'cloud_halo',
    name: 'Nimbus Halo',
    description: 'Floating star-halo ring humming with gentle wind magic.',
    color: '#38bdf8',
    accentColor: '#fef08a',
    unlockCostTokens: 40,
  },
];

export const COMPANIONS: CompanionDef[] = [
  {
    id: 'pufflet',
    name: 'Pufflet',
    description: 'A cheerful cloud-puff buddy who cheers every mid-air flip!',
    bodyColor: '#ffffff',
    accentColor: '#38bdf8',
    unlockCostTokens: 0,
  },
  {
    id: 'pinwheel_sprite',
    name: 'Whirly Sprite',
    description: 'Tiny spinning pinwheel pal that loves strong Gust Blasts.',
    bodyColor: '#fb7185',
    accentColor: '#fde047',
    unlockCostTokens: 14,
  },
  {
    id: 'balloon_pup',
    name: 'Bouncy Pup',
    description: 'Squeaky balloon-shaped pup that bobs happily beside you.',
    bodyColor: '#34d399',
    accentColor: '#f472b6',
    unlockCostTokens: 26,
  },
  {
    id: 'starling',
    name: 'Comet Starling',
    description: 'Shimmering golden sky-star companion from The Great Sky Carnival.',
    bodyColor: '#facc15',
    accentColor: '#a855f7',
    unlockCostTokens: 38,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_carnival',
    title: 'Carnival Rookie',
    description: 'Complete Welcome to Cloud Carnival for the first time.',
    rewardTokens: 8,
  },
  {
    id: 'pinwheel_master',
    title: 'Whirlwind Wizard',
    description: 'Complete Pinwheel Playground and spin every giant pinwheel.',
    rewardTokens: 10,
  },
  {
    id: 'cloud_surfer',
    title: 'Cloudboard Pro',
    description: 'Ride the sky rails and clear Cloudboard Coast.',
    rewardTokens: 10,
  },
  {
    id: 'stunt_ace',
    title: 'Sky Acrobat',
    description: 'Reach a 4x Stunt Combo in any 3D activity.',
    rewardTokens: 12,
  },
  {
    id: 'secret_seeker',
    title: 'Secret Finder',
    description: 'Discover at least 2 hidden Secret Gems across the islands.',
    rewardTokens: 15,
  },
  {
    id: 'grand_champion',
    title: 'Grand Sky Champion',
    description: 'Complete The Great Sky Carnival finale!',
    rewardTokens: 20,
  },
];

export function getSkinById(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function getHatById(id: string): HatDef {
  return HATS.find((h) => h.id === id) ?? HATS[0];
}

export function getCompanionById(id: string): CompanionDef {
  return COMPANIONS.find((c) => c.id === id) ?? COMPANIONS[0];
}
