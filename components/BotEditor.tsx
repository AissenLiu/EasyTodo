import { useState, useRef, useEffect } from 'react';
import { Check, Edit2, Trash2, X } from 'lucide-react';

export type Bot = {
  id: string;
  name: string;
  webhook: string;
};

interface BotEditorProps {
  bot: Bot;
  initiallyEditing?: boolean;
  onSave: (bot: Bot) => void;
  onDelete: () => void;
  onCancel?: () => void;
}

export default function BotEditor({ bot, initiallyEditing = false, onSave, onDelete, onCancel }: BotEditorProps) {
  const [isEditing, setIsEditing] = useState(initiallyEditing);
  const [name, setName] = useState(bot.name);
  const [webhook, setWebhook] = useState(bot.webhook);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initiallyEditing && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [initiallyEditing]);

  const handleSave = () => {
    if (!name.trim() || !webhook.trim()) return;
    onSave({
      id: bot.id || Date.now().toString(),
      name: name.trim(),
      webhook: webhook.trim()
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    if (initiallyEditing && onCancel) {
      onCancel();
    } else {
      setName(bot.name);
      setWebhook(bot.webhook);
      setIsEditing(false);
    }
  };

  if (!isEditing) {
    return (
      <div className="group flex flex-col items-start justify-between gap-2 p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-control)] transition-all">
        <div className="flex-1 w-full flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[13.5px] font-semibold text-gray-900 truncate">{bot.name}</span>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              <button
                onClick={() => setIsEditing(true)}
                className="p-1.5 text-gray-400 hover:text-gray-900 transition-colors rounded-lg hover:bg-[var(--surface-elevated)]"
                title="编辑"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onDelete}
                className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50"
                title="删除"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <span className="text-[12px] font-mono text-gray-400 truncate">{bot.webhook}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-control)] p-4 bg-[var(--surface-subtle)] flex flex-col gap-3.5">
      <div>
        <label className="block text-[12px] font-medium text-gray-500 mb-1.5">机器人名称</label>
        <input
          ref={nameInputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如：团队提醒群机器人"
          className="apple-input !bg-[var(--surface-elevated)]"
        />
      </div>

      <div>
        <label className="block text-[12px] font-medium text-gray-500 mb-1.5">Webhook 地址</label>
        <input
          type="text"
          value={webhook}
          onChange={(e) => setWebhook(e.target.value)}
          placeholder="例如：https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
          className="apple-input !bg-[var(--surface-elevated)]"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          onClick={handleCancel}
          className="apple-btn-secondary px-3 py-1.5 text-[12px]"
        >
          <X className="w-3.5 h-3.5" />
          取消
        </button>
        <button
          onClick={handleSave}
          disabled={!name.trim() || !webhook.trim()}
          className="apple-btn-primary px-3.5 py-1.5 text-[12px]"
        >
          <Check className="w-3.5 h-3.5" />
          保存
        </button>
      </div>
    </div>
  );
}
