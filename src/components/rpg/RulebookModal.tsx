import { ArrowRight, Gift, Hammer, ShieldCheck, Swords, X } from 'lucide-react';
import { RPG_RARITY_META } from '../../utils/rpgData';
import type { RpgRarity } from '../../types/rpg';
import { RPG_ASSETS } from './RpgVisual';

const RARITY_ORDER: RpgRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

interface RulebookModalProps {
  open: boolean;
  onClose: () => void;
}

const SECTIONS = [
  {
    icon: Swords,
    title: '공격',
    accent: 'text-[var(--accent)]',
    rows: [
      { key: '문제집 · 인강 체크', value: '즉시 공격 + 경험치' },
      { key: '타이머 10분', value: '기본 공격 + 코인 8' },
      { key: '타이머 25분', value: '확정 치명타 + 코인 15' },
      { key: '스트릭 · ACWR 적정', value: '데미지 · 경험치 보너스' },
    ],
  },
  {
    icon: Gift,
    title: '보상 & 성장',
    accent: 'text-[var(--system-indigo)]',
    rows: [
      { key: '5층 / 10층', value: '엘리트 / 구역 보스' },
      { key: '적 처치', value: '재료·버프·회복·코인 중 3택 1' },
      { key: '공방', value: '제작 · +10 강화 (파괴 없음)' },
      { key: '인챈트 (엔드)', value: '코어+가루로 날카로움·강타 등 I~V' },
      { key: '가챠', value: '10연 희귀↑ · 50연 전설 확정' },
    ],
  },
  {
    icon: ShieldCheck,
    title: '체력 & 안전장치',
    accent: 'text-[var(--system-green)]',
    rows: [
      { key: '새벽 5시 미완료', value: '적이 반격해 HP 감소' },
      { key: 'HP 0', value: '코인·장비·재료 유지, 체크포인트 복귀' },
      { key: '같은 곳 2연패', value: '적 HP 자동 완화' },
      { key: '막힐 때', value: '이전 구역 파밍 후 재도전' },
    ],
  },
];

export function RulebookModal({ open, onClose }: RulebookModalProps) {
  if (!open) return null;

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="플레이 가이드"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-modal-in w-full max-w-sm rounded-[28px] p-5 relative max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="btn-press hover-tint absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-[var(--label-tertiary)]"
        >
          <X className="w-4.5 h-4.5" strokeWidth={2} />
        </button>

        {/* 헤더 */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-12 h-12 rounded-[16px] bg-[var(--surface-secondary)] p-1.5 flex items-center justify-center shrink-0">
            <img
              src={RPG_ASSETS.weapon_sword}
              alt=""
              draggable={false}
              className="w-full h-full object-contain select-none pointer-events-none rpg-upgrade-img-2"
            />
          </div>
          <div>
            <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--label-primary)] leading-tight">
              플레이 가이드
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--label-secondary)]">
              공부하고 끊임없이 나오는 적을 물리치세요.
            </p>
          </div>
        </div>

        {/* 등급 순서 (희귀도) */}
        <div className="mt-3 rounded-[16px] bg-[var(--surface-secondary)] px-3.5 py-2.5">
          <div className="text-[11.5px] font-bold text-[var(--label-secondary)] mb-2">
            등급 순서 (오른쪽일수록 얻기 어려움)
          </div>
          <div className="flex items-center justify-between gap-1 flex-wrap">
            {RARITY_ORDER.map((r, idx) => (
              <div key={r} className="inline-flex items-center gap-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${RPG_RARITY_META[r].badgeClass}`}
                >
                  {RPG_RARITY_META[r].label}
                </span>
                {idx < RARITY_ORDER.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-[var(--label-tertiary)]" strokeWidth={2.2} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 한 장 요약 */}
        <div className="mt-4 space-y-2.5">
          {SECTIONS.map(({ icon: Icon, title, accent, rows }) => (
            <div key={title} className="rounded-[18px] bg-[var(--surface-secondary)] p-3.5">
              <div className={`flex items-center gap-1.5 text-[12px] font-bold ${accent}`}>
                <Icon className="w-3.5 h-3.5" strokeWidth={2.3} />
                {title}
              </div>
              <div className="mt-2 space-y-1.5">
                {rows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-baseline justify-between gap-2 text-[12.5px]"
                  >
                    <span className="font-semibold text-[var(--label-primary)] shrink-0">
                      {row.key}
                    </span>
                    <span className="text-[var(--label-tertiary)] shrink-0">→</span>
                    <span className="text-[var(--label-secondary)] text-right">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* 강화 비주얼 한 줄 팁 */}
        <div className="mt-2.5 rounded-[14px] bg-[var(--accent-soft)] px-3.5 py-2.5 flex items-center gap-2 text-[11.5px] font-medium text-[var(--label-primary)]">
          <Hammer className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" strokeWidth={2.2} />
          <span>강화할수록 +3/+5/+7/+9 단계마다 이펙트가 화려해집니다.</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-press hover-accent mt-4 w-full h-11 rounded-[14px] bg-[var(--accent)] text-white text-[14px] font-semibold"
        >
          확인
        </button>
      </div>
    </div>
  );
}
