import type {
  PlayerProfile,
  RewardXpEntry,
  ThemeCatalogItem,
  VisualDirectionId,
} from './types';

export const THEME_CATALOG: ThemeCatalogItem[] = [
  {
    id: 'zine_collage_tech',
    name: 'Inventive Field Zine',
    codename: 'DIR-C // RISOGRAPH_NOTEBOOK',
    costRewardXp: 0,
    description: 'Archival notebook paper, bold 2px ink frames, and risograph sticker accents.',
  },
  {
    id: 'cyan_lab_noir',
    name: 'Cyan Lab Noir',
    codename: 'DIR-B // OSCILLOSCOPE_DESK',
    costRewardXp: 120,
    description: 'Matte obsidian workbench with oscilloscope cyan & phosphor orange traces.',
  },
  {
    id: 'workshop_blueprint',
    name: 'Workshop Blueprint',
    codename: 'DIR-A // DRAFTING_VELLUM',
    costRewardXp: 160,
    description: 'Engineering drafting paper, cobalt blueprint grids, and orange stamps.',
  },
  {
    id: 'solaris_sketchpad',
    name: 'Solaris Sketchpad',
    codename: 'DIR-D // AMBER_CALIPER',
    costRewardXp: 220,
    description: 'Warm sunlit vellum, terracotta ink, and electric cyan measurement markers.',
  },
  {
    id: 'midnight_circuit',
    name: 'Midnight Circuit',
    codename: 'DIR-E // COPPER_PCB',
    costRewardXp: 300,
    description: 'Deep carbon PCB surface with copper-orange traces and crisp ice-blue silkscreen.',
  },
];

/**
 * Unlocks a visual theme using Spendable Reward XP ONLY.
 * Permanent Lifetime XP and player level are never reduced by theme purchases.
 */
export function purchaseThemeUnlock(params: {
  themeId: VisualDirectionId;
  unlockedThemes: VisualDirectionId[];
  profile: PlayerProfile;
  nowIso: string;
}):
  | {
      ok: true;
      unlockedThemes: VisualDirectionId[];
      profile: PlayerProfile;
      ledgerEntry: RewardXpEntry | null;
    }
  | { ok: false; error: string } {
  if (params.unlockedThemes.includes(params.themeId)) {
    return {
      ok: true,
      unlockedThemes: params.unlockedThemes,
      profile: params.profile,
      ledgerEntry: null,
    };
  }

  const item = THEME_CATALOG.find((t) => t.id === params.themeId);
  if (!item) {
    return { ok: false, error: 'Theme not found in catalog.' };
  }

  if (params.profile.spendableRewardXp < item.costRewardXp) {
    return {
      ok: false,
      error: `Need ${item.costRewardXp} Reward XP to unlock ${item.name} (you have ${params.profile.spendableRewardXp}).`,
    };
  }

  const updatedProfile: PlayerProfile = {
    ...params.profile,
    spendableRewardXp: params.profile.spendableRewardXp - item.costRewardXp,
  };

  const ledgerEntry: RewardXpEntry = {
    id: `rxp-theme-${Date.now()}`,
    deltaXp: -item.costRewardXp,
    reason: `Unlocked theme: ${item.name}`,
    sourceType: 'theme_unlock',
    referenceId: item.id,
    createdAt: params.nowIso,
  };

  return {
    ok: true,
    unlockedThemes: [...params.unlockedThemes, params.themeId],
    profile: updatedProfile,
    ledgerEntry,
  };
}
