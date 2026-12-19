import { useState } from 'react';
import { ShortcutCommand } from '@/hooks/useCommands';
import { Plus, Trash2, Edit2, Check, X } from 'lucide-react';

interface CommandEditorProps {
  command: ShortcutCommand;
  onSave: (command: ShortcutCommand) => void;
  onDelete: (id: string) => void;
  onCancel?: () => void;
  initiallyEditing?: boolean;
}

export default function CommandEditor({ command, onSave, onDelete, onCancel, initiallyEditing = false }: CommandEditorProps) {
  const [isEditing, setIsEditing] = useState(initiallyEditing);
  const [editState, setEditState] = useState<ShortcutCommand>(command);

  const handleSave = () => {
    onSave(editState);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditState(command);
    setIsEditing(false);
    if (onCancel) onCancel();
  };

  const addTask = () => {
    setEditState({ ...editState, tasks: [...editState.tasks, ''] });
  };

  const updateTask = (index: number, value: string) => {
    const newTasks = [...editState.tasks];
    newTasks[index] = value;
    setEditState({ ...editState, tasks: newTasks });
  };

  const removeTask = (index: number) => {
    const newTasks = [...editState.tasks];
    newTasks.splice(index, 1);
    setEditState({ ...editState, tasks: newTasks });
  };

  if (isEditing) {
    return (
      <div className="rounded-xl border border-[var(--border-control)] p-4 bg-[var(--surface-subtle)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-gray-500 mb-1.5">指令名称</label>
            <input
              type="text"
              value={editState.name}
              onChange={(e) => setEditState({ ...editState, name: e.target.value })}
              placeholder="例如: /bb"
              className="apple-input !bg-[var(--surface-elevated)]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-gray-500 mb-1.5">指令描述</label>
            <input
              type="text"
              value={editState.description}
              onChange={(e) => setEditState({ ...editState, description: e.target.value })}
              placeholder="功能描述"
              className="apple-input !bg-[var(--surface-elevated)]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-[12px] font-medium text-gray-500">创建的任务模板</label>
            <span className="text-[11px] text-gray-400">使用 {`{arg}`} 作为文本占位符</span>
          </div>
          <div className="space-y-2">
            {editState.tasks.map((task, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="text"
                  value={task}
                  onChange={(e) => updateTask(index, e.target.value)}
                  placeholder="新任务... (可包含 {arg})"
                  className="apple-input !bg-[var(--surface-elevated)] flex-1"
                />
                <button
                  onClick={() => removeTask(index)}
                  className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                  title="删除任务"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <button
            onClick={addTask}
            className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            添加任务模板
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <button
            onClick={handleCancel}
            className="apple-btn-secondary px-3 py-1.5 text-[12px]"
          >
            <X className="w-3.5 h-3.5" />
            取消
          </button>
          <button
            onClick={handleSave}
            className="apple-btn-primary px-3.5 py-1.5 text-[12px]"
          >
            <Check className="w-3.5 h-3.5" />
            保存
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 hover:border-[var(--border-control)] transition-all flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="text-[13.5px] font-semibold font-mono text-gray-900">
            {command.name}
          </h3>
          {command.description && (
            <span className="text-[12px] text-gray-400 truncate">{command.description}</span>
          )}
        </div>

        {command.tasks.length > 0 && (
          <div className="space-y-1 mt-2">
            {command.tasks.map((task, idx) => (
              <div key={idx} className="flex items-start gap-2 text-[12px] text-gray-500">
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-1.5 shrink-0" />
                <span className="flex-1">{task}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={() => setIsEditing(true)}
          className="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-elevated)] rounded-lg transition-colors"
          title="编辑"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDelete(command.id)}
          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          title="删除"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
