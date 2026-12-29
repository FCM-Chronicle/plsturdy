import { ArrowUpCircle, Check, Hammer, Lock, Shield, Sparkles, Swords, Wand2 } from 'lucide-react';
import type { EquipmentSlot, MaterialType, RpgState } from '../../types/rpg';
import {
  ALL_MATERIAL_TYPES,
  ENCHANT_COIN_COST,
  ENCHANT_CORE_COST,
  ENCHANT_DEFS,
  ENCHANT_DUST_COST,
  EQUIPMENT_DEFS,
  formatRomanNumeral,
  MATERIAL_META,
  MAX_EQUIPMENT_LEVEL,
  RPG_RARITY_META,
} from '../../utils/rpgData';
import { computeTotalStats, getEquipmentStats, getUpgradeCost } from '../../utils/rpgEngine';
import { RpgItemVisual } from './RpgVisual';

interface ForgeSectionProps {
  rpg: RpgState;
  coins: number;
  onCraft: (eqId: string) => { ok: boolean; message: string };
  onUpgrade: (eqId: string) => { ok: boolean; message: string };
  onEnchant: (eqId: string) => { ok: boolean; message: string };
  onEquip: (eqId: string) => { ok: boolean; message: string };
  onToast: (message: string) => void;
}

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: '무기',
  armor: '방어구',
  relic: '성물',
};

export function ForgeSection({
  rpg,
  coins,
  onCraft,
  onUpgrade,
  onEnchant,
  onEquip,
  onToast,
}: ForgeSectionProps) {
  const totalStats = computeTotalStats(rpg);
  const canAffordEnchant =
    coins >= ENCHANT_COIN_COST &&
    (rpg.materials.arcane_dust ?? 0) >= ENCHANT_DUST_COST &&
    (rpg.materials.ancient_core ?? 0) >= ENCHANT_CORE_COST;

  const canAfford = (needCoins: number, needMats: Partial<Record<MaterialType, number>>) => {
    if (coins < needCoins) return false;
    for (const [mat, amt] of Object.entries(needMats) as Array<[MaterialType, number]>) {
      if ((rpg.materials[mat] ?? 0) < amt) return false;
    }
    return true;
  };

  return (
    <div className="space-y-4">
      {/* 보유 재료 요약 */}
      <section className="surface-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--label-primary)]">
            <Hammer className="w-4 h-4 text-[var(--accent)]" strokeWidth={2.2} />
            아케인 공방 · 보유 전리품
          </div>
          <span className="text-[12px] font-semibold text-[var(--label-secondary)] tabular-nums">
            STR {totalStats.str} · INT {totalStats.int} · CON {totalStats.con} · PER {totalStats.per}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {ALL_MATERIAL_TYPES.map((mat) => {
            const meta = MATERIAL_META[mat];
            const count = rpg.materials[mat] ?? 0;
            return (
              <div
                key={mat}
                className="surface-inset rounded-[14px] p-2.5 flex items-center gap-2.5"
              >
                <RpgItemVisual iconKey={meta.iconKey} rarity={meta.rarity} sizeClass="w-10 h-10" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold text-[var(--label-primary)] truncate">
                    {meta.shortName}
                  </div>
                  <div className="text-[14px] font-bold text-[var(--accent)] tabular-nums">
                    ×{count}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 장비 목록 (제작 · 장착 · +10 강화) */}
      {(['weapon', 'armor', 'relic'] as EquipmentSlot[]).map((slot) => {
        const list = EQUIPMENT_DEFS.filter((e) => e.slot === slot);
        return (
          <section key={slot} className="space-y-2.5">
            <div className="flex items-center gap-1.5 px-1 text-[13px] font-semibold text-[var(--label-secondary)]">
              {slot === 'weapon' ? (
                <Swords className="w-3.5 h-3.5" />
              ) : slot === 'armor' ? (
                <Shield className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {SLOT_LABELS[slot]}
            </div>

            {list.map((def) => {
              const owned = rpg.ownedEquipment[def.id];
              const isEquipped = rpg.equipped[def.slot] === def.id;
              const blueprintLocked =
                !owned && def.requiresBlueprint && !rpg.unlockedBlueprints.includes(def.id);
              const rarity = RPG_RARITY_META[def.rarity];
              const stats = getEquipmentStats(def, owned?.level ?? 0);

              const cost = owned
                ? getUpgradeCost(def, owned.level)
                : def.craftCost;
              const isMax = Boolean(owned && owned.level >= MAX_EQUIPMENT_LEVEL);
              const affordable = !blueprintLocked && !isMax && canAfford(cost.coins, cost.materials);

              return (
                <div
                  key={def.id}
                  className={`surface-card rounded-[20px] p-4 space-y-3 ${
                    isEquipped ? 'ring-1.5 ring-[var(--accent)]/60' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <RpgItemVisual
                      iconKey={def.iconKey}
                      upgradeLevel={owned?.level ?? 0}
                      rarity={def.rarity}
                      sizeClass="w-15 h-15"
                      showLevelBadge={Boolean(owned)}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${rarity.badgeClass}`}
                        >
                          {rarity.label}
                        </span>
                        <h3 className="text-[15px] font-bold text-[var(--label-primary)] truncate">
                          {def.name}
                          {owned && owned.level > 0 ? ` +${owned.level}` : ''}
                        </h3>
                        {isEquipped && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold">
                            장착 중
                          </span>
                        )}
                        {!owned && def.requiresBlueprint && !blueprintLocked && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-500/18 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                            설계도 보유
                          </span>
                        )}
                        {owned?.enchant && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${ENCHANT_DEFS[owned.enchant.id].badgeClass}`}
                          >
                            ✦ {ENCHANT_DEFS[owned.enchant.id].name} {formatRomanNumeral(owned.enchant.level)}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[12px] text-[var(--label-secondary)] leading-snug">
                        {def.description}
                      </p>

                      <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] font-semibold tabular-nums text-[var(--label-primary)]">
                        {stats.str > 0 && <span>STR +{stats.str}</span>}
                        {stats.int > 0 && <span>INT +{stats.int}</span>}
                        {stats.con > 0 && <span>CON +{stats.con}</span>}
                        {stats.per > 0 && <span>PER +{stats.per}</span>}
                        {def.passiveLabel && (
                          <span className="text-[var(--system-indigo)]">· {def.passiveLabel}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 비용 및 액션 버튼 */}
                  <div className="pt-2.5 border-t border-[var(--separator)] flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11.5px] text-[var(--label-secondary)] tabular-nums">
                      {blueprintLocked ? (
                        <span className="inline-flex items-center gap-1 text-[var(--system-orange)] font-semibold">
                          <Lock className="w-3 h-3" />
                          가챠에서 설계도 해금 필요
                        </span>
                      ) : isMax ? (
                        <span className="text-amber-600 dark:text-amber-400 font-bold">
                          MAX 강화 (+{MAX_EQUIPMENT_LEVEL}) · 신화 오라 활성
                        </span>
                      ) : (
                        <span>
                          필요: {cost.coins}코인
                          {Object.entries(cost.materials).map(([mat, amt]) => (
                            <span key={mat}>
                              {' '}
                              · {MATERIAL_META[mat as MaterialType].shortName} {amt}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                      {owned && (
                        <button
                          type="button"
                          disabled={!canAffordEnchant}
                          title={`엔드콘텐츠 인챈트 (${ENCHANT_COIN_COST}C · 가루 ${ENCHANT_DUST_COST} · 고대 코어 ${ENCHANT_CORE_COST})`}
                          onClick={() => {
                            const res = onEnchant(def.id);
                            onToast(res.message);
                          }}
                          className="btn-press h-8 px-3 rounded-full bg-violet-500/14 text-violet-700 dark:text-violet-300 text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          {owned.enchant ? '재인챈트' : '인챈트'}
                        </button>
                      )}

                      {owned && !isEquipped && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onEquip(def.id);
                            onToast(res.message);
                          }}
                          className="btn-press h-8 px-3 rounded-full bg-[var(--surface-secondary)] text-[var(--label-primary)] text-[12px] font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          장착
                        </button>
                      )}

                      {!owned ? (
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            const res = onCraft(def.id);
                            onToast(res.message);
                          }}
                          className="btn-press hover-accent h-8 px-3.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center gap-1 disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          제작
                        </button>
                      ) : !isMax ? (
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            const res = onUpgrade(def.id);
                            onToast(res.message);
                          }}
                          className="btn-press hover-accent h-8 px-3.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center gap-1 disabled:bg-[var(--surface-secondary)] disabled:text-[var(--label-tertiary)] disabled:cursor-not-allowed"
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          +{owned.level + 1} 강화
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
