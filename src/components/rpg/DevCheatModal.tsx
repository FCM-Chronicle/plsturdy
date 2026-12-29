import { Bug, Coins, Flame, Heart, Shield, Sparkles, Swords, Trash2, X, Zap } from 'lucide-react';
import type { ItemType } from '../../types';

export type DevCheatAction =
  | { type: 'coins'; amount: number }
  | { type: 'materials_all'; amount: number }
  | { type: 'hp_full' }
  | { type: 'hp_low' }
  | { type: 'rollover_hit'; missed: number }
  | { type: 'level_up'; delta: number }
  | { type: 'damage_enemy'; amount: number }
  | { type: 'kill_enemy' }
  | { type: 'jump_wave'; wave: number }
  | { type: 'unlock_all_gear' }
  | { type: 'upgrade_equipped_plus1' }
  | { type: 'max_equipped' }
  | { type: 'potions'; amount: number }
  | { type: 'utility'; item: ItemType; amount: number }
  | { type: 'reset_rpg' };

interface DevCheatModalProps {
  open: boolean;
  devSpeedEnabled: boolean;
  onClose: () => void;
  onRunCheat: (action: DevCheatAction) => string;
  onToggleDevSpeed: () => boolean;
  onToast: (message: string) => void;
}

export function DevCheatModal({
  open,
  devSpeedEnabled,
  onClose,
  onRunCheat,
  onToggleDevSpeed,
  onToast,
}: DevCheatModalProps) {
  if (!open) return null;

  const exec = (action: DevCheatAction) => {
    const msg = onRunCheat(action);
    onToast(msg);
  };

  const btn =
    'btn-press h-9 px-2.5 rounded-[12px] bg-[var(--surface-secondary)] text-[var(--label-primary)] text-[12px] font-semibold hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer border-0 truncate';

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="DEV 치트 콘솔"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-5 max-h-[85vh] overflow-y-auto space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-[10px] bg-amber-500/18 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <Bug className="w-4.5 h-4.5" strokeWidth={2.2} />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[var(--label-primary)] leading-tight">
                DEV 치트 콘솔
              </h3>
              <p className="text-[11px] text-[var(--label-tertiary)]">
                단축키: Shift + D · 타이머 배속: Shift + S
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="btn-press hover-tint w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
          >
            <X className="w-4.5 h-4.5" strokeWidth={2} />
          </button>
        </div>

        {/* 재화 & 재료 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-[var(--label-secondary)]">
            <Coins className="w-3.5 h-3.5 text-[var(--system-orange)]" />
            재화 · 재료
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" className={btn} onClick={() => exec({ type: 'coins', amount: 500 })}>
              코인 +500
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'coins', amount: 5000 })}>
              코인 +5000
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'materials_all', amount: 20 })}>
              재료 전체 +20
            </button>
          </div>
        </div>

        {/* 전투 & 웨이브 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-[var(--label-secondary)]">
            <Swords className="w-3.5 h-3.5 text-[var(--accent)]" />
            전투 · 웨이브
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" className={btn} onClick={() => exec({ type: 'damage_enemy', amount: 50 })}>
              적 -50 DMG
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'kill_enemy' })}>
              현재 적 처치
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'jump_wave', wave: 1 })}>
              W-1 이동
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'jump_wave', wave: 5 })}>
              W-5 엘리트
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'jump_wave', wave: 10 })}>
              W-10 보스
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'jump_wave', wave: 20 })}>
              W-20 보스
            </button>
          </div>
        </div>

        {/* 캐릭터 HP · 레벨 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-[var(--label-secondary)]">
            <Heart className="w-3.5 h-3.5 text-[var(--system-green)]" />
            HP · 레벨 · 반격 테스트
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" className={btn} onClick={() => exec({ type: 'hp_full' })}>
              HP 풀회복
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'hp_low' })}>
              HP → 1
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'rollover_hit', missed: 6 })}>
              반격 피격 테스트
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'level_up', delta: 1 })}>
              Lv +1
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'level_up', delta: 5 })}>
              Lv +5
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'potions', amount: 5 })}>
              포션 +5
            </button>
          </div>
        </div>

        {/* 장비 강화 오라 테스트 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-[var(--label-secondary)]">
            <Sparkles className="w-3.5 h-3.5 text-[var(--system-indigo)]" />
            장비 · 오라 테스트
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" className={btn} onClick={() => exec({ type: 'unlock_all_gear' })}>
              장비 올 해금
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'upgrade_equipped_plus1' })}>
              장착 +1 강화
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'max_equipped' })}>
              장착 MAX(+10)
            </button>
          </div>
        </div>

        {/* 유틸 아이템 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11.5px] font-bold text-[var(--label-secondary)]">
            <Shield className="w-3.5 h-3.5 text-[var(--system-orange)]" />
            유틸 아이템 · 타이머
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" className={btn} onClick={() => exec({ type: 'utility', item: 'shield_full', amount: 3 })}>
              쉴드 +3
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'utility', item: 'defer_ticket', amount: 3 })}>
              이월권 +3
            </button>
            <button type="button" className={btn} onClick={() => exec({ type: 'utility', item: 'double_booster', amount: 3 })}>
              부스터 +3
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const on = onToggleDevSpeed();
              onToast(on ? '[DEV] 타이머 100배속 ON' : '[DEV] 타이머 100배속 OFF');
            }}
            className={`btn-press w-full h-9 rounded-[12px] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer ${
              devSpeedEnabled
                ? 'bg-[var(--system-orange)] text-white'
                : 'bg-[var(--surface-secondary)] text-[var(--label-primary)]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            순공 타이머 100배속: {devSpeedEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* 초기화 */}
        <button
          type="button"
          onClick={() => {
            if (window.confirm('RPG 진행 상태만 초기화할까요? (공부 기록/과목/코인은 유지됨)')) {
              exec({ type: 'reset_rpg' });
            }
          }}
          className="btn-press w-full h-9 rounded-[12px] bg-[var(--system-red-soft)] text-[var(--system-red)] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          RPG 상태만 초기화 (룰북 포함)
        </button>

        <div className="text-[10.5px] text-[var(--label-tertiary)] text-center flex items-center justify-center gap-1">
          <Flame className="w-3 h-3" />
          로컬 테스트 전용 개발자 도구
        </div>
      </div>
    </div>
  );
}
