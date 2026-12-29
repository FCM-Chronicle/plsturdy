import { useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Copy,
  Download,
  Gift,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings, PlsSturdyState } from '../../types';
import {
  copyJsonToClipboard,
  downloadOrShareJson,
  exportStateToJson,
  parseAndValidateBackupJson,
} from '../../utils/backup';
import { sendTestNotification, syncReminderNotification } from '../../utils/notifications';

interface SettingsDrawerProps {
  open: boolean;
  state: PlsSturdyState;
  businessDate: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'resetHour'>>) => void;
  onImportState: (state: PlsSturdyState) => void;
  onResetAll: () => void;
  onToast: (message: string) => void;
}

export function SettingsDrawer({
  open,
  state,
  businessDate,
  onClose,
  onUpdateSettings,
  onImportState,
  onResetAll,
  onToast,
}: SettingsDrawerProps) {
  const [newReward, setNewReward] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [alertFeedback, setAlertFeedback] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleCopyJson = async () => {
    const json = exportStateToJson(state);
    const ok = await copyJsonToClipboard(json);
    if (ok) {
      setBackupFeedback({ type: 'ok', text: '전체 데이터가 JSON으로 클립보드에 복사되었습니다.' });
      onToast('JSON 백업이 클립보드에 복사되었습니다.');
    } else {
      setBackupFeedback({
        type: 'err',
        text: '클립보드 복사에 실패했습니다. 파일 내보내기를 이용해주세요.',
      });
    }
  };

  const handleExportFile = async () => {
    const json = exportStateToJson(state);
    const fileName = `plssturdy-backup-${businessDate}.json`;
    const mode = await downloadOrShareJson(json, fileName);
    if (mode === 'shared') {
      setBackupFeedback({ type: 'ok', text: 'JSON 백업 공유 시트를 열었습니다.' });
    } else if (mode === 'downloaded') {
      setBackupFeedback({ type: 'ok', text: `${fileName} 파일로 내보냈습니다.` });
      onToast('JSON 백업 파일 저장 완료');
    } else {
      const copied = await copyJsonToClipboard(json);
      setBackupFeedback({
        type: copied ? 'ok' : 'err',
        text: copied
          ? '파일 저장이 제한된 환경이라 클립보드로 복사했습니다.'
          : '내보내기에 실패했습니다.',
      });
    }
  };

  const applyImportJson = (rawText: string) => {
    const result = parseAndValidateBackupJson(rawText);
    if (!result.valid || !result.state) {
      setBackupFeedback({ type: 'err', text: result.error ?? '유효하지 않은 JSON 백업입니다.' });
      return;
    }
    onImportState(result.state);
    setPasteText('');
    setShowPasteBox(false);
    setBackupFeedback({
      type: 'ok',
      text: `복구 완료: 과목 ${result.state.subjects.length}개, 기록 ${Object.keys(result.state.records).length}일`,
    });
    onToast('JSON 백업 데이터를 성공적으로 복구했습니다.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImportJson(text);
    } catch {
      setBackupFeedback({ type: 'err', text: '파일을 읽는 중 오류가 발생했습니다.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleAlert = async (enabled: boolean) => {
    const nextSettings: AppSettings = { ...state.settings, alertEnabled: enabled };
    onUpdateSettings({ alertEnabled: enabled });
    const res = await syncReminderNotification(nextSettings);
    setAlertFeedback(res.message);
  };

  const handleChangeAlertTime = async (alertTime: string) => {
    const nextSettings: AppSettings = { ...state.settings, alertTime };
    onUpdateSettings({ alertTime });
    if (state.settings.alertEnabled) {
      const res = await syncReminderNotification(nextSettings);
      setAlertFeedback(res.message);
    }
  };

  const handleAddReward = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newReward.trim();
    if (!trimmed) return;
    if (state.settings.realRewards.includes(trimmed)) {
      onToast('이미 등록된 보상입니다.');
      return;
    }
    onUpdateSettings({ realRewards: [...state.settings.realRewards, trimmed] });
    setNewReward('');
  };

  const handleRemoveReward = (target: string) => {
    onUpdateSettings({
      realRewards: state.settings.realRewards.filter((r) => r !== target),
    });
  };

  return (
    <div
      className="scrim-overlay animate-scrim-in fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="설정"
      onClick={onClose}
    >
      <div
        className="surface-modal animate-drawer-in w-full max-w-md h-full overflow-y-auto p-5 safe-top safe-bottom space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between sticky top-0 py-2 bg-[var(--surface-elevated)] border-b border-[var(--separator)] z-10 -mx-5 px-5 -mt-2">
          <div>
            <h2 className="text-[19px] font-semibold text-[var(--label-primary)] tracking-tight">설정</h2>
            <p className="text-[12px] text-[var(--label-secondary)]">PlsSturdy · 로컬 저장소 스키마 v{state.schemaVersion}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="설정 닫기"
            className="btn-press hover-tint w-9 h-9 rounded-full flex items-center justify-center text-[var(--label-secondary)]"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        {/* 리셋 기준 시각 */}
        <section className="surface-inset rounded-[20px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--label-primary)]">
              <Clock className="w-4 h-4 text-[var(--accent)]" strokeWidth={2} />
              하루 리셋 기준 시각
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold tabular-nums">
              05:00 KST 고정
            </span>
          </div>
          <p className="mt-2 text-[13px] text-[var(--label-secondary)] leading-relaxed">
            00:00 ~ 04:59 사이의 학습 기록, 완료 체크, 스트릭 계산, 상자 수령 여부는 모두 전날
            기준 날짜(businessDate)에 귀속됩니다.
          </p>
        </section>

        {/* JSON 백업 / 복구 */}
        <section className="surface-inset rounded-[20px] p-4 space-y-3">
          <div>
            <h3 className="text-[14.5px] font-semibold text-[var(--label-primary)]">데이터 백업 & 복구 (JSON)</h3>
            <p className="mt-1 text-[12.5px] text-[var(--label-secondary)] leading-relaxed">
              웹 ↔ Android APK 간 데이터를 서버 없이 JSON 복사/파일로 동기화합니다.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="btn-press hover-accent h-11 rounded-[12px] bg-[var(--accent)] text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-4 h-4" strokeWidth={2} />
              JSON 복사
            </button>
            <button
              type="button"
              onClick={handleExportFile}
              className="btn-press h-11 rounded-[12px] bg-[var(--surface-elevated)] text-[var(--label-primary)] text-[13.5px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" strokeWidth={2} />
              파일 내보내기
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-press h-10 rounded-[12px] bg-[var(--surface-elevated)] text-[var(--label-primary)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={2} />
              파일 불러오기
            </button>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="btn-press h-10 rounded-[12px] bg-[var(--surface-elevated)] text-[var(--label-primary)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" strokeWidth={2} />
              JSON 붙여넣기
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          {showPasteBox && (
            <div className="space-y-2 pt-1">
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="복사해 둔 PlsSturdy JSON 전체를 여기에 붙여넣으세요."
                className="w-full p-3 rounded-[12px] bg-[var(--surface-elevated)] text-[12px] font-mono text-[var(--label-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => applyImportJson(pasteText)}
                className="btn-press hover-accent w-full h-10 rounded-[12px] bg-[var(--accent)] text-white text-[13.5px] font-semibold"
              >
                검증 후 불러오기
              </button>
            </div>
          )}

          {backupFeedback && (
            <div
              className={`rounded-[12px] px-3 py-2 text-[12.5px] font-semibold flex items-center gap-1.5 ${
                backupFeedback.type === 'ok'
                  ? 'bg-[var(--system-green-soft)] text-[var(--system-green)]'
                  : 'bg-[var(--system-red-soft)] text-[var(--system-red)]'
              }`}
            >
              {backupFeedback.type === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span>{backupFeedback.text}</span>
            </div>
          )}
        </section>

        {/* 커스텀 현실 보상 CRUD */}
        <section className="surface-inset rounded-[20px] p-4 space-y-3">
          <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--label-primary)]">
            <Gift className="w-4 h-4 text-[var(--accent)]" strokeWidth={2} />
            커스텀 현실 보상 목록
          </div>

          <form onSubmit={handleAddReward} className="flex gap-2">
            <input
              type="text"
              value={newReward}
              onChange={(e) => setNewReward(e.target.value)}
              placeholder="예: 게임 30분, 배달 음식"
              className="flex-1 h-10 px-3 rounded-[12px] bg-[var(--surface-elevated)] text-[14px] text-[var(--label-primary)] placeholder:text-[var(--label-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="submit"
              aria-label="현실 보상 추가"
              className="btn-press hover-accent w-10 h-10 rounded-[12px] bg-[var(--accent)] text-white flex items-center justify-center shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={2.3} />
            </button>
          </form>

          <div className="space-y-1.5">
            {state.settings.realRewards.length === 0 ? (
              <p className="text-[12.5px] text-[var(--label-tertiary)] py-2 text-center">
                등록된 현실 보상이 없습니다.
              </p>
            ) : (
              state.settings.realRewards.map((reward) => (
                <div
                  key={reward}
                  className="px-3 py-2.5 rounded-[12px] bg-[var(--surface-elevated)] flex items-center justify-between gap-2"
                >
                  <span className="text-[14px] font-medium text-[var(--label-primary)] truncate">{reward}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveReward(reward)}
                    aria-label={`${reward} 삭제`}
                    className="btn-press w-7 h-7 rounded-full flex items-center justify-center text-[var(--label-tertiary)] hover:text-[var(--system-red)] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 리셋 전 로컬 알림 */}
        <section className="surface-inset rounded-[20px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--label-primary)]">
              <Bell className="w-4 h-4 text-[var(--accent)]" strokeWidth={2} />
              리셋 전 팩폭 알림
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.alertEnabled}
              onClick={() => handleToggleAlert(!state.settings.alertEnabled)}
              className={`w-[51px] h-[31px] rounded-full p-0.5 transition-colors duration-200 ${
                state.settings.alertEnabled ? 'bg-[var(--system-green)]' : 'bg-[var(--surface-tertiary)]'
              }`}
            >
              <div
                className="w-[27px] h-[27px] rounded-full bg-white shadow-sm transition-transform duration-200"
                style={{
                  transform: state.settings.alertEnabled ? 'translateX(20px)' : 'translateX(0)',
                  transitionTimingFunction: 'var(--ease-apple-out)',
                }}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[13.5px] font-medium text-[var(--label-secondary)]">알림 시각</span>
            <input
              type="time"
              value={state.settings.alertTime}
              onChange={(e) => handleChangeAlertTime(e.target.value)}
              className="h-9 px-3 rounded-[10px] bg-[var(--surface-elevated)] text-[13.5px] font-semibold text-[var(--label-primary)] tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={async () => {
              const ok = await sendTestNotification(state.settings.alertTime);
              onToast(
                ok
                  ? '테스트 알림을 발송했습니다.'
                  : '알림 권한이 필요합니다. 먼저 알림 스위치를 켜주세요.',
              );
            }}
            className="btn-press w-full h-10 rounded-[12px] bg-[var(--surface-elevated)] text-[13px] font-semibold text-[var(--label-primary)]"
          >
            테스트 알림 보내기
          </button>

          {alertFeedback && (
            <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">{alertFeedback}</p>
          )}
        </section>

        {/* 전체 초기화 */}
        <section className="pt-1 pb-6">
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  '모든 과목, 기록, 아이템을 초기화하고 기본 상태로 되돌릴까요? 먼저 JSON 백업을 권장합니다.',
                )
              ) {
                onResetAll();
                onToast('모든 데이터가 초기화되었습니다.');
              }
            }}
            className="btn-press w-full h-11 rounded-[14px] bg-[var(--system-red-soft)] text-[var(--system-red)] text-[14px] font-semibold flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={2} />
            데이터 전체 초기화
          </button>
        </section>
      </div>
    </div>
  );
}
