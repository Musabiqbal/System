import { Check, Eye, Lock, Palette, Sparkles } from 'lucide-react';
import { THEME_CATALOG, type VisualDirectionId } from '../../domain';
import { VISUAL_DIRECTIONS } from '../../design-system/directions';

interface ThemeArmoryViewProps {
  activeDirection: VisualDirectionId;
  unlockedThemes: VisualDirectionId[];
  spendableRewardXp: number;
  onPreviewTheme: (id: VisualDirectionId) => void;
  onUnlockTheme: (id: VisualDirectionId) => void;
}

export function ThemeArmoryView({
  activeDirection,
  unlockedThemes,
  spendableRewardXp,
  onPreviewTheme,
  onUnlockTheme,
}: ThemeArmoryViewProps) {
  const activeTokens = VISUAL_DIRECTIONS[activeDirection];

  return (
    <div className="space-y-5">
      <div className={`${activeTokens.cardElevatedClass} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Palette className={`w-5 h-5 ${activeTokens.accentBlue}`} />
            Theme Armory // Unlock Styles with Reward XP
          </h2>
          <p className={`text-xs mt-1 ${activeTokens.textSecondary}`}>
            Preview any direction live or spend Reward XP to permanently unlock it. Your Lifetime XP &amp; Level are never reduced.
          </p>
        </div>

        <span className={`${activeTokens.badgeClass} ${activeTokens.tagOrangeClass} flex items-center gap-1.5`}>
          <Sparkles className="w-3.5 h-3.5" />
          {spendableRewardXp} Reward XP Available
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {THEME_CATALOG.map((item) => {
          const themeTokens = VISUAL_DIRECTIONS[item.id];
          const isUnlocked = unlockedThemes.includes(item.id);
          const isActive = activeDirection === item.id;
          const canAfford = spendableRewardXp >= item.costRewardXp;

          return (
            <div
              key={item.id}
              className={`${themeTokens.canvasClass} rounded-xl border-2 p-4 flex flex-col justify-between gap-4 transition-all ${
                isActive ? 'ring-2 ring-blue-500 border-blue-500' : 'border-current/20'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase opacity-70">{item.codename}</div>
                    <h3 className="font-display text-base font-bold">{item.name}</h3>
                  </div>
                  {isUnlocked ? (
                    <span className={`${themeTokens.badgeClass} ${themeTokens.tagCyanClass}`}>
                      Unlocked
                    </span>
                  ) : (
                    <span className={`${themeTokens.badgeClass} ${themeTokens.tagOrangeClass} flex items-center gap-1`}>
                      <Lock className="w-3 h-3" />
                      {item.costRewardXp} R-XP
                    </span>
                  )}
                </div>

                <p className={`text-xs ${themeTokens.textSecondary}`}>{item.description}</p>

                {/* Clean Mini Specimen */}
                <div className={`${themeTokens.cardClass} p-3 space-y-1.5`}>
                  <div className="flex justify-between font-mono text-[10px] opacity-75">
                    <span>SYSTEM // PREVIEW</span>
                    <span className={themeTokens.accentOrange}>+65 XP</span>
                  </div>
                  <div className="font-display font-semibold text-xs">
                    Design adaptive command grid
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onPreviewTheme(item.id)}
                    className={`${themeTokens.primaryButtonClass} flex-1 py-2 flex items-center justify-center gap-1.5`}
                  >
                    {isActive && <Check className="w-3.5 h-3.5" />}
                    {isActive ? 'Equipped' : 'Equip Theme'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onPreviewTheme(item.id)}
                      className={`${themeTokens.secondaryButtonClass} px-3 py-2 flex items-center gap-1`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUnlockTheme(item.id)}
                      className={`${themeTokens.primaryButtonClass} flex-1 py-2 disabled:opacity-45`}
                    >
                      Unlock ({item.costRewardXp} XP)
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
