'use client';

import { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { Bot as BotType } from './BotEditor';
import AppleCheckbox from '@/components/AppleCheckbox';
import { toLocalInputDateTime } from '@/lib/countdowns';

export type ReminderType = 'popup' | 'robot' | 'none';

export interface TaskReminderData {
  reminder_time?: string | null;
  reminder_type?: ReminderType | null;
  bot_id?: string | null;
  bot_mentions?: string | null;
  bot_mention_all?: boolean;
  bot_custom_message?: string | null;
}

interface ReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: TaskReminderData) => void;
  initialData?: TaskReminderData;
}

function getOffsetLocalDateTime(minutes: number) {
  const target = new Date(Date.now() + minutes * 60 * 1000);
  return toLocalInputDateTime(target.toISOString());
}

export default function ReminderModal({ isOpen, onClose, onSave, initialData }: ReminderModalProps) {
  const [reminderType, setReminderType] = useState<ReminderType>(initialData?.reminder_type || 'none');
  const [reminderTime, setReminderTime] = useState(
    toLocalInputDateTime(initialData?.reminder_time ?? null)
  );
  const [botId, setBotId] = useState(initialData?.bot_id || '');
  const [botMentions, setBotMentions] = useState(initialData?.bot_mentions || '');
  const [botMentionAll, setBotMentionAll] = useState(initialData?.bot_mention_all || false);
  const [botCustomMessage, setBotCustomMessage] = useState(initialData?.bot_custom_message || '');
  const [bots, setBots] = useState<BotType[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/bots')
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setBots(list);
        if (list.length > 0 && (!initialData || !initialData.bot_id)) {
          setBotId(list[0].id);
        }
      })
      .catch(console.error);
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const setQuickOffset = (minutes: number) => {
    setReminderTime(getOffsetLocalDateTime(minutes));
    setErrorMsg('');
  };

  const handleSave = () => {
    if (reminderType !== 'none' && !reminderTime) {
      setErrorMsg('请选择提醒时间');
      return;
    }
    if (reminderType === 'robot' && !botId) {
      setErrorMsg('请先选择一个机器人（或在设置页新增机器人）');
      return;
    }

    const parsedDate = reminderType === 'none' ? null : new Date(reminderTime);
    if (reminderType !== 'none' && (!parsedDate || Number.isNaN(parsedDate.getTime()))) {
      setErrorMsg('提醒时间格式无效');
      return;
    }

    onSave({
      reminder_type: reminderType === 'none' ? null : reminderType,
      reminder_time: reminderType === 'none' || !parsedDate ? null : parsedDate.toISOString(),
      bot_id: reminderType === 'robot' ? botId : null,
      bot_mentions: reminderType === 'robot' ? botMentions.trim() : null,
      bot_mention_all: reminderType === 'robot' ? botMentionAll : false,
      bot_custom_message: reminderType === 'robot' ? botCustomMessage.trim() : null,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/28 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-apple-backdrop"
      onClick={onClose}
    >
      <div
        className="apple-sheet animate-apple-sheet w-full max-w-sm p-5 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">设置提醒</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)] transition-colors"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-gray-500 mb-1.5">提醒方式</label>
            <div className="apple-segment w-full grid grid-cols-3">
              {(
                [
                  { key: 'none', label: '无提醒' },
                  { key: 'popup', label: '桌面通知' },
                  { key: 'robot', label: '机器人' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setReminderType(opt.key);
                    setErrorMsg('');
                  }}
                  className={`rounded-[8px] py-1.5 text-[12px] font-medium transition-all ${
                    reminderType === opt.key
                      ? 'apple-segment-active'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {reminderType !== 'none' && (
            <div className="space-y-2">
              <label className="block text-[12px] font-medium text-gray-500">提醒时间</label>
              <input
                type="datetime-local"
                value={reminderTime}
                onChange={(e) => {
                  setReminderTime(e.target.value);
                  setErrorMsg('');
                }}
                className="apple-input"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '15分钟后', mins: 15 },
                  { label: '1小时后', mins: 60 },
                  { label: '3小时后', mins: 180 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setQuickOffset(opt.mins)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[var(--surface-subtle)] text-gray-600 hover:text-gray-900 active:scale-[0.98] transition-all"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {reminderType === 'robot' && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">选择机器人</label>
                <select
                  value={botId}
                  onChange={(e) => setBotId(e.target.value)}
                  className="apple-input"
                >
                  {bots.length === 0 && (
                    <option value="" disabled>
                      当前无机器人，请至设置中添加
                    </option>
                  )}
                  {bots.map((bot) => (
                    <option key={bot.id} value={bot.id}>
                      {bot.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">@ 提醒人（可选）</label>
                <div className="space-y-2">
                  <div
                    onClick={() => setBotMentionAll(!botMentionAll)}
                    className="inline-flex items-center gap-2 text-[13px] text-gray-700 cursor-pointer select-none"
                  >
                    <AppleCheckbox
                      checked={botMentionAll}
                      onChange={setBotMentionAll}
                      size="sm"
                      stopPropagation
                      ariaLabel="@所有人"
                    />
                    <span>@所有人</span>
                  </div>

                  {!botMentionAll && (
                    <input
                      type="text"
                      placeholder="输入人员姓名，多个可用逗号分隔"
                      value={botMentions}
                      onChange={(e) => setBotMentions(e.target.value)}
                      className="apple-input"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  自定义消息内容（可选）
                </label>
                <textarea
                  value={botCustomMessage}
                  onChange={(e) => setBotCustomMessage(e.target.value)}
                  placeholder={'【任务提醒】\n您有任务到期啦！'}
                  className="apple-input min-h-[68px] resize-y"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="text-[12px] text-red-600 bg-red-50 border border-red-100 px-3 py-2 rounded-xl">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            className="apple-btn-primary px-4 py-1.5 text-[12.5px]"
          >
            <Check className="w-3.5 h-3.5" />
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
