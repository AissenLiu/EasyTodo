'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Bell,
  Bot as BotIcon,
  Monitor,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ListChecks,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Pin,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useCommands } from '@/hooks/useCommands';
import { useNow } from '@/hooks/useNow';
import RightSidebar from '@/components/RightSidebar';
import ReminderModal, { TaskReminderData } from '@/components/ReminderModal';
import TaskAccordionDetail from '@/components/TaskAccordionDetail';
import OverdueRolloverBanner from '@/components/OverdueRolloverBanner';
import AiExtractModal from '@/components/AiExtractModal';
import AppleCheckbox from '@/components/AppleCheckbox';
import {
  compareTaskGroupDateDesc,
  formatTaskGroupDate,
  parseTaskGroupDate,
  toDateInputValue,
} from '@/lib/taskDates';
import {
  formatClockTime,
  formatFriendlyGroupDate,
  formatShortMonthDay,
  getTaskCompletedDate,
  getTaskCompletedDateLabel,
  type TaskGroup,
  type TaskItem,
} from '@/lib/taskTypes';
import { notifyTasksChanged, TASKS_CHANGED_EVENT } from '@/lib/notifications';

type CompletionFilter = 'all' | 'active' | 'completed';

const RIGHT_PANEL_STORAGE_KEY = 'focusflow-right-panel-collapsed';

export default function Home() {
  const now = useNow();
  const todayDateInput = useMemo(() => toDateInputValue(now), [now]);
  const [newTaskText, setNewTaskText] = useState('');
  const [showCommands, setShowCommands] = useState(false);
  const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
  const { commands } = useCommands();
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const newTaskInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [taskGroups, setTaskGroups] = useState<TaskGroup[]>([]);
  const [selectedDateInput, setSelectedDateInput] = useState(() => toDateInputValue(new Date()));
  const [followTodayForNewTask, setFollowTodayForNewTask] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTagFilterMenu, setShowTagFilterMenu] = useState(false);

  // Filters & layout state
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState<Date | null>(null);
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>('all');
  const [filterTag, setFilterTag] = useState<string>('');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);

  // Scroll UI state
  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Inline accordion expanded task ID (subtasks only)
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Drag and drop state
  const [draggedItem, setDraggedItem] = useState<{ groupDate: string; taskId: string } | null>(
    null
  );

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    taskId: string;
  } | null>(null);

  // Inline title edit state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskText, setEditTaskText] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  // Modals
  const [activeTagTask, setActiveTagTask] = useState<{
    taskId: string;
    text: string;
    color: string;
  } | null>(null);

  const [activeDateTask, setActiveDateTask] = useState<{
    taskId: string;
    taskText: string;
    dateValue: string;
    isPinned: boolean;
  } | null>(null);

  const [activeReminderTaskId, setActiveReminderTaskId] = useState<string | null>(null);
  const [isAiExtractOpen, setIsAiExtractOpen] = useState(false);

  // Undo delete toast
  const [undoSnapshot, setUndoSnapshot] = useState<TaskItem | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Highlight target group after rescheduling/rollover
  const [highlightGroupDate, setHighlightGroupDate] = useState<string | null>(null);

  const taskGroupsRef = useRef(taskGroups);
  const dragTargetRef = useRef<{ groupDate: string; taskId: string } | null>(null);

  useEffect(() => {
    taskGroupsRef.current = taskGroups;
  }, [taskGroups]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(RIGHT_PANEL_STORAGE_KEY);
        if (saved === '1') setRightPanelCollapsed(true);
      } catch {}
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toggleRightPanel = () => {
    setRightPanelCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RIGHT_PANEL_STORAGE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || '加载任务失败');
      }
      setTaskGroups(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      void fetchTasks();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [fetchTasks]);

  useEffect(() => {
    const onChanged = () => void fetchTasks();
    window.addEventListener(TASKS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(TASKS_CHANGED_EVENT, onChanged);
  }, [fetchTasks]);

  useEffect(() => {
    if (followTodayForNewTask) {
      const raf = window.requestAnimationFrame(() => {
        setSelectedDateInput(todayDateInput);
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [followTodayForNewTask, todayDateInput]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      setContextMenu(null);
      if (inputContainerRef.current && !inputContainerRef.current.contains(e.target as Node)) {
        setShowCommands(false);
        setShowDatePicker(false);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setShowTagFilterMenu(false);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    if (editingTaskId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingTaskId]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const handleListScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setIsScrolled(el.scrollTop > 10);
    setShowBackToTop(el.scrollTop > 320);
  };

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      newTaskInputRef.current?.focus();
    }, 260);
  };

  const allTasksFlat = useMemo(() => {
    const list: TaskItem[] = [];
    for (const group of taskGroups) {
      for (const task of group.tasks) {
        list.push(task);
      }
    }
    return list;
  }, [taskGroups]);

  const findTaskById = useCallback(
    (taskId: string) => allTasksFlat.find((t) => t.id === taskId) || null,
    [allTasksFlat]
  );

  const availableTags = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of allTasksFlat) {
      if (task.tag_text && task.tag_text.trim()) {
        if (!map.has(task.tag_text)) {
          map.set(task.tag_text, task.tag_color || '#94a3b8');
        }
      }
    }
    return Array.from(map.entries()).map(([text, color]) => ({ text, color }));
  }, [allTasksFlat]);

  const overdueTasks = useMemo(() => {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return allTasksFlat.filter((task) => {
      if (task.completed || task.is_pinned) return false;
      const parsed = parseTaskGroupDate(task.date, now);
      if (!parsed) return false;
      return parsed.getTime() < todayStart;
    });
  }, [allTasksFlat, now]);

  const calendarHighlightedDates = useMemo(() => {
    const set = new Set<string>();
    if (completionFilter === 'completed') {
      for (const task of allTasksFlat) {
        if (!task.completed) continue;
        const completedDate = getTaskCompletedDate(task, now);
        if (completedDate) set.add(completedDate.toDateString());
      }
    } else {
      for (const task of allTasksFlat) {
        if (completionFilter === 'active' && task.completed) continue;
        if (task.is_pinned) continue;
        const d = parseTaskGroupDate(task.date, now);
        if (d) set.add(d.toDateString());
      }
    }
    return set;
  }, [allTasksFlat, completionFilter, now]);

  const selectedTaskDate = useMemo(() => {
    return (
      parseTaskGroupDate(selectedDateInput, now) ||
      new Date(now.getFullYear(), now.getMonth(), now.getDate())
    );
  }, [selectedDateInput, now]);

  const selectedTaskDateLabel = useMemo(
    () => formatTaskGroupDate(selectedTaskDate),
    [selectedTaskDate]
  );

  const quickDateOptions = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const offset = (days: number) =>
      toDateInputValue(new Date(base.getFullYear(), base.getMonth(), base.getDate() + days));
    return [
      { label: '今天', value: offset(0) },
      { label: '明天', value: offset(1) },
      { label: '后天', value: offset(2) },
      { label: '下周', value: offset(7) },
    ];
  }, [now]);

  const sortGroupsForDisplay = (groups: TaskGroup[]) => {
    const pinnedGroups = groups.filter((group) => group.date === '置顶待办');
    const normalGroups = groups
      .filter((group) => group.date !== '置顶待办')
      .sort((a, b) => compareTaskGroupDateDesc(a.date, b.date));
    return [...pinnedGroups, ...normalGroups];
  };

  const revealTaskGroup = (groupDate: string, task?: TaskItem) => {
    setFilterDate((prev) => {
      if (!prev) return prev;
      const targetStr = formatTaskGroupDate(prev);
      if (targetStr === groupDate || groupDate === '置顶待办') return prev;
      return null;
    });

    setCompletionFilter((prev) => {
      if (prev === 'all' || !task) return prev;
      const hidden = prev === 'completed' ? !task.completed : task.completed;
      return hidden ? 'all' : prev;
    });

    setCollapsedGroups((prev) => {
      if (!prev.has(groupDate)) return prev;
      const next = new Set(prev);
      next.delete(groupDate);
      return next;
    });

    setHighlightGroupDate(groupDate);
    window.setTimeout(() => {
      setHighlightGroupDate((cur) => (cur === groupDate ? null : cur));
    }, 2200);

    window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-group-date="${CSS.escape(groupDate)}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleNewTaskDateChange = (value: string) => {
    if (!value) {
      setFollowTodayForNewTask(true);
      setSelectedDateInput(todayDateInput);
      setShowDatePicker(false);
      return;
    }
    setSelectedDateInput(value);
    setFollowTodayForNewTask(value === todayDateInput);
    setShowDatePicker(false);
  };

  const patchTaskLocalAndRemote = useCallback(
    async (taskId: string, patch: Partial<TaskItem>, refetchAfter = false) => {
      setTaskGroups((prev) =>
        prev.map((group) => ({
          ...group,
          tasks: group.tasks.map((task) => (task.id === taskId ? { ...task, ...patch } : task)),
        }))
      );

      try {
        const res = await fetch(`/api/tasks/${taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('更新失败');
        if (refetchAfter) {
          await fetchTasks();
        }
        notifyTasksChanged();
      } catch (e) {
        console.error(e);
        await fetchTasks();
      }
    },
    [fetchTasks]
  );

  const toggleTask = async (taskId: string) => {
    const task = findTaskById(taskId);
    if (!task) return;
    const nextCompleted = !task.completed;
    const nextCompletedAt = nextCompleted ? new Date().toISOString() : null;
    await patchTaskLocalAndRemote(taskId, {
      completed: nextCompleted,
      completed_at: nextCompletedAt,
    });
  };

  const handleRollover = async (taskIds: string[]) => {
    if (taskIds.length === 0) return;
    const todayLabel = formatTaskGroupDate(now);
    try {
      const res = await fetch('/api/tasks/rollover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds, targetDate: todayLabel }),
      });
      if (res.ok) {
        await fetchTasks();
        revealTaskGroup(todayLabel);
        notifyTasksChanged();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const findGroupIdx = (groups: TaskGroup[], groupDate: string) =>
    groups.findIndex((g) => g.date === groupDate);

  const handleDragStart = (e: React.DragEvent, groupDate: string, taskId: string) => {
    if (completionFilter === 'completed') return;
    setDraggedItem({ groupDate, taskId });
    dragTargetRef.current = { groupDate, taskId };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent, targetGroupDate: string, targetTaskIdx: number) => {
    if (completionFilter === 'completed') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragTargetRef.current) return;

    const cur = dragTargetRef.current;
    if (cur.groupDate !== targetGroupDate) return;

    const groups = taskGroupsRef.current;
    const gi = findGroupIdx(groups, cur.groupDate);
    if (gi === -1) return;

    const srcTi = groups[gi].tasks.findIndex((t) => t.id === cur.taskId);
    if (srcTi === -1 || srcTi === targetTaskIdx) return;

    const newGroups = groups.map((g) => ({ ...g, tasks: [...g.tasks] }));
    const [movedTask] = newGroups[gi].tasks.splice(srcTi, 1);
    newGroups[gi].tasks.splice(targetTaskIdx, 0, movedTask);

    taskGroupsRef.current = newGroups;
    setTaskGroups(newGroups);
  };

  const handleGroupDrop = async (e: React.DragEvent, targetGroupDate: string) => {
    if (completionFilter === 'completed') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragTargetRef.current) return;

    const cur = dragTargetRef.current;
    if (cur.groupDate === targetGroupDate) return;

    const groups = taskGroupsRef.current;
    const srcGi = findGroupIdx(groups, cur.groupDate);
    if (srcGi === -1) return;

    const srcTi = groups[srcGi].tasks.findIndex((t) => t.id === cur.taskId);
    if (srcTi === -1) return;

    const tgtGi = findGroupIdx(groups, targetGroupDate);
    if (tgtGi === -1) return;

    const newGroups = groups.map((g) => ({ ...g, tasks: [...g.tasks] }));
    const [movedTask] = newGroups[srcGi].tasks.splice(srcTi, 1);
    newGroups[tgtGi].tasks.push(movedTask);

    if (newGroups[srcGi].tasks.length === 0 && newGroups[srcGi].date !== '置顶待办') {
      newGroups.splice(srcGi, 1);
    }

    dragTargetRef.current = null;
    taskGroupsRef.current = newGroups;
    setDraggedItem(null);
    setTaskGroups(newGroups);

    const isPinning = targetGroupDate === '置顶待办';
    const tgtGiNew = newGroups.findIndex((g) => g.date === targetGroupDate);
    const reorderUpdates =
      tgtGiNew >= 0
        ? newGroups[tgtGiNew].tasks.map((t, idx) => ({
            id: t.id,
            date: isPinning ? t.date : targetGroupDate,
            sort_order: idx,
          }))
        : [];

    try {
      await Promise.all([
        fetch(`/api/tasks/${cur.taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_pinned: isPinning }),
        }),
        reorderUpdates.length > 0
          ? fetch('/api/tasks/reorder', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ updates: reorderUpdates }),
            })
          : Promise.resolve(),
      ]);
      await fetchTasks();
    } catch {
      await fetchTasks();
    }
  };

  const handleDragEnd = async () => {
    if (!dragTargetRef.current) {
      setDraggedItem(null);
      return;
    }

    const cur = dragTargetRef.current;
    const groups = taskGroupsRef.current;
    const tgtGi = findGroupIdx(groups, cur.groupDate);

    dragTargetRef.current = null;
    setDraggedItem(null);

    if (tgtGi === -1) {
      await fetchTasks();
      return;
    }

    const targetGroup = groups[tgtGi];
    const isPinnedGroup = targetGroup.date === '置顶待办';
    const updates = targetGroup.tasks.map((t, idx) => ({
      id: t.id,
      date: isPinnedGroup ? t.date : targetGroup.date,
      sort_order: idx,
    }));

    try {
      await fetch('/api/tasks/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      await fetchTasks();
    } catch {
      await fetchTasks();
    }
  };

  const handleContextMenu = (e: React.MouseEvent, taskId: string) => {
    e.preventDefault();
    const menuWidth = 168;
    const menuHeight = 230;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 12);
    setContextMenu({
      x: Math.max(8, x),
      y: Math.max(8, y),
      taskId,
    });
  };

  const handleDeleteTask = async (taskId: string) => {
    const target = findTaskById(taskId);
    if (!target) return;

    if (expandedTaskId === taskId) setExpandedTaskId(null);

    setTaskGroups((prev) =>
      prev
        .map((g) => ({ ...g, tasks: g.tasks.filter((t) => t.id !== taskId) }))
        .filter((g) => g.tasks.length > 0)
    );

    setUndoSnapshot(target);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoSnapshot(null);
    }, 5000);

    try {
      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      notifyTasksChanged();
    } catch (e) {
      console.error(e);
      await fetchTasks();
    }
  };

  const handleUndoDelete = async () => {
    if (!undoSnapshot) return;
    const restored = undoSnapshot;
    setUndoSnapshot(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);

    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(restored),
      });
      await fetchTasks();
      notifyTasksChanged();
    } catch (e) {
      console.error(e);
    }
  };

  const startEditing = (taskId: string, currentText: string) => {
    setEditingTaskId(taskId);
    setEditTaskText(currentText);
  };

  const saveEdit = async (taskId: string) => {
    const trimmed = editTaskText.trim();
    setEditingTaskId(null);
    if (!trimmed) return;
    const task = findTaskById(taskId);
    if (task && task.text !== trimmed) {
      await patchTaskLocalAndRemote(taskId, { text: trimmed });
    }
  };

  const togglePin = async (taskId: string) => {
    const task = findTaskById(taskId);
    if (!task) return;
    await patchTaskLocalAndRemote(taskId, { is_pinned: !task.is_pinned }, true);
  };

  const handleSaveTag = async (taskId: string, tagText: string, tagColor: string) => {
    setActiveTagTask(null);
    await patchTaskLocalAndRemote(taskId, {
      tag_text: tagText.trim() || null,
      tag_color: tagText.trim() ? tagColor || null : null,
    });
  };

  const openDateModal = (taskId: string) => {
    const task = findTaskById(taskId);
    if (!task) return;
    const baseDate =
      parseTaskGroupDate(task.date, now) || new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setActiveDateTask({
      taskId: task.id,
      taskText: task.text,
      dateValue: toDateInputValue(baseDate),
      isPinned: Boolean(task.is_pinned),
    });
  };

  const handleSaveTaskDate = async (taskId: string, dateValue: string) => {
    const parsed = parseTaskGroupDate(dateValue, now);
    if (!parsed) return;
    setActiveDateTask(null);

    const nextDateLabel = formatTaskGroupDate(parsed);
    const task = findTaskById(taskId);
    if (!task) return;

    const wasPinned = Boolean(task.is_pinned);
    if (!wasPinned && task.date === nextDateLabel) {
      revealTaskGroup(nextDateLabel, task);
      return;
    }

    const targetGroup = taskGroups.find((g) => g.date === nextDateLabel);
    const nextSortOrder =
      targetGroup && targetGroup.tasks.length > 0
        ? Math.max(...targetGroup.tasks.map((t) => t.sort_order ?? 0)) + 1
        : 0;

    setTaskGroups((prev) => {
      const movedTask: TaskItem = {
        ...task,
        date: nextDateLabel,
        sort_order: nextSortOrder,
        is_pinned: false,
      };
      const next: TaskGroup[] = prev
        .map((g) => ({ ...g, tasks: g.tasks.filter((t) => t.id !== taskId) }))
        .filter((g) => g.tasks.length > 0);
      const target = next.find((g) => g.date === nextDateLabel);
      if (target) {
        target.tasks = [...target.tasks, movedTask];
      } else {
        next.push({ date: nextDateLabel, tasks: [movedTask] });
      }
      return sortGroupsForDisplay(next);
    });

    revealTaskGroup(nextDateLabel, { ...task, is_pinned: false });

    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          wasPinned
            ? { date: nextDateLabel, sort_order: nextSortOrder, is_pinned: false }
            : { date: nextDateLabel, sort_order: nextSortOrder }
        ),
      });
      await fetchTasks();
      notifyTasksChanged();
    } catch (e) {
      console.error(e);
      await fetchTasks();
    }
  };

  const handleSaveReminder = async (taskId: string, data: TaskReminderData) => {
    setActiveReminderTaskId(null);
    await patchTaskLocalAndRemote(taskId, {
      reminder_time: data.reminder_time,
      reminder_type: data.reminder_type,
      bot_id: data.bot_id,
      bot_mentions: data.bot_mentions,
      bot_mention_all: data.bot_mention_all,
      bot_custom_message: data.bot_custom_message,
      is_reminded: false,
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewTaskText(val);

    if (val.startsWith('/')) {
      const hasSpace = val.includes(' ');
      if (hasSpace) {
        setShowCommands(false);
      } else {
        const matched = commands.filter((cmd) =>
          cmd.name.toLowerCase().startsWith(val.toLowerCase())
        );
        setShowCommands(matched.length > 0);
        setSelectedCommandIndex(0);
      }
    } else {
      setShowCommands(false);
    }
  };

  const createTask = async (
    id: string,
    text: string,
    completed = false,
    createdAtOverride?: string,
    groupDateOverride?: string
  ) => {
    const groupDate = groupDateOverride || selectedTaskDateLabel;
    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          text,
          completed,
          date: groupDate,
          sort_order: 0,
          created_at: createdAtOverride,
        }),
      });
      return { id, text, completed };
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  const handleInputKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    const cmdPart = newTaskText.split(' ')[0];
    const visibleCommands = commands.filter((cmd) =>
      cmd.name.toLowerCase().startsWith(cmdPart.toLowerCase())
    );

    if (showCommands) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCommandIndex((prev) => (prev + 1) % visibleCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCommandIndex(
          (prev) => (prev - 1 + visibleCommands.length) % visibleCommands.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (visibleCommands[selectedCommandIndex]) {
          setNewTaskText(visibleCommands[selectedCommandIndex].name + ' ');
          setShowCommands(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCommands(false);
        return;
      }
    }

    if (e.key === 'Enter' && newTaskText.trim() && !showCommands) {
      const text = newTaskText.trim();
      const groupDate = selectedTaskDateLabel;

      const newGroups = taskGroups.map((g) => ({ ...g, tasks: [...g.tasks] }));
      let todayGroupIdx = newGroups.findIndex((g) => g.date === groupDate);
      if (todayGroupIdx === -1) {
        newGroups.push({ date: groupDate, tasks: [] });
        const sortedGroups = sortGroupsForDisplay(newGroups);
        todayGroupIdx = sortedGroups.findIndex((g) => g.date === groupDate);
        newGroups.splice(0, newGroups.length, ...sortedGroups);
      }

      const parts = text.split(' ');
      const cmdName = parts[0];
      const arg = parts.slice(1).join(' ');
      const matchedCommand = commands.find((c) => c.name === cmdName);

      setNewTaskText('');
      setShowCommands(false);

      if (matchedCommand) {
        const ts = Date.now();
        const createdTasks: TaskItem[] = matchedCommand.tasks.map((taskTemplate, idx) => ({
          id: `${ts}-${idx}`,
          text: taskTemplate.replace(/\{arg\}/g, arg),
          completed: false,
          date: groupDate,
          subtasks: [],
        }));
        newGroups[todayGroupIdx].tasks.unshift(...createdTasks);
        setTaskGroups(sortGroupsForDisplay(newGroups));

        for (let i = 0; i < createdTasks.length; i++) {
          const timestamp = new Date(ts - i * 10).toISOString();
          await createTask(createdTasks[i].id, createdTasks[i].text, false, timestamp, groupDate);
        }
        await fetchTasks();
        notifyTasksChanged();
      } else {
        const tempId = Date.now().toString();
        newGroups[todayGroupIdx].tasks.unshift({
          id: tempId,
          text,
          completed: false,
          date: groupDate,
          subtasks: [],
        });
        setTaskGroups(sortGroupsForDisplay(newGroups));
        await createTask(tempId, text, false, undefined, groupDate);
        notifyTasksChanged();
      }
    }
  };

  const safeCommands = Array.isArray(commands) ? commands : [];
  const visibleCommands = newTaskText.includes(' ')
    ? []
    : safeCommands.filter(
        (cmd) =>
          cmd.name.toLowerCase().startsWith(newTaskText.toLowerCase()) && newTaskText.startsWith('/')
      );

  const displayedTaskGroups = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();

    const matchesCommon = (task: TaskItem) => {
      if (filterTag && task.tag_text !== filterTag) return false;
      if (q) {
        const inText = task.text.toLowerCase().includes(q);
        const inTag = (task.tag_text || '').toLowerCase().includes(q);
        if (!inText && !inTag) return false;
      }
      return true;
    };

    if (completionFilter === 'completed') {
      const byCompletedDay = new Map<string, TaskItem[]>();
      const filterTargetLabel = filterDate ? formatTaskGroupDate(filterDate) : null;

      for (const task of allTasksFlat) {
        if (!task.completed) continue;
        if (!matchesCommon(task)) continue;

        const completedLabel = getTaskCompletedDateLabel(task, now);
        if (filterTargetLabel && completedLabel !== filterTargetLabel) continue;

        const list = byCompletedDay.get(completedLabel) ?? [];
        list.push(task);
        byCompletedDay.set(completedLabel, list);
      }

      return Array.from(byCompletedDay.entries())
        .map(([date, tasks]) => ({
          date,
          tasks: [...tasks].sort((a, b) => {
            const ta = a.completed_at || a.created_at || '';
            const tb = b.completed_at || b.created_at || '';
            if (ta === tb) return 0;
            return ta < tb ? 1 : -1;
          }),
        }))
        .sort((a, b) => compareTaskGroupDateDesc(a.date, b.date, now));
    }

    let baseGroups = taskGroups;
    if (filterDate) {
      const targetStr = formatTaskGroupDate(filterDate);
      baseGroups = baseGroups.filter((g) => g.date === targetStr || g.date === '置顶待办');
    }

    const result: TaskGroup[] = [];
    for (const group of baseGroups) {
      const matchedTasks = group.tasks.filter((task) => {
        const matchesCompletion =
          completionFilter === 'all' ||
          (completionFilter === 'active' ? !task.completed : task.completed);
        return matchesCompletion && matchesCommon(task);
      });
      if (matchedTasks.length > 0) {
        result.push({ date: group.date, tasks: matchedTasks });
      }
    }
    return result;
  }, [allTasksFlat, taskGroups, globalSearchQuery, filterDate, completionFilter, filterTag, now]);

  const hasActiveFilters = Boolean(globalSearchQuery.trim() || filterDate || filterTag);

  const clearAllFilters = () => {
    setGlobalSearchQuery('');
    setFilterDate(null);
    setFilterTag('');
  };

  const completionFilterOptions: { key: CompletionFilter; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: 'active', label: '未完成' },
    { key: 'completed', label: '已完成' },
  ];

  const activeReminderTask = activeReminderTaskId ? findTaskById(activeReminderTaskId) : null;
  const contextTask = contextMenu ? findTaskById(contextMenu.taskId) : null;

  return (
    <div className="flex-1 flex flex-col w-full h-full min-w-0 min-h-0 bg-[var(--surface-canvas)] relative">
      {/* 48px 极简顶栏（与 PageShell 统一 px-6 对齐） */}
      <header
        data-tauri-drag-region
        className="h-12 shrink-0 flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-6"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <h1 className="text-[14.5px] font-semibold tracking-[-0.015em] text-gray-900 shrink-0">
            我的任务
          </h1>

          <div className="apple-segment">
            {completionFilterOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setCompletionFilter(option.key)}
                className={`rounded-[8px] px-2.5 py-1 text-[11.5px] font-medium transition-all ${
                  completionFilter === option.key
                    ? 'apple-segment-active'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* 轻量标签筛选图标弹出层 */}
          {(availableTags.length > 0 || filterTag) && (
            <div className="relative" ref={filterMenuRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTagFilterMenu((prev) => !prev);
                }}
                className={`relative flex h-7 w-7 items-center justify-center rounded-lg transition-all active:scale-95 ${
                  filterTag
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'text-gray-400 hover:bg-[var(--surface-subtle)] hover:text-gray-900'
                }`}
                title={filterTag ? `当前标签筛选：#${filterTag}` : '按标签筛选'}
                aria-label="按标签筛选"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {filterTag && (
                  <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                )}
              </button>

              {showTagFilterMenu && (
                <div
                  className="apple-popover animate-apple-pop absolute right-0 top-full mt-2 z-30 w-44 p-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-2.5 py-1 text-[11px] font-medium text-gray-400">
                    按标签筛选
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterTag('');
                      setShowTagFilterMenu(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px] transition-colors ${
                      !filterTag
                        ? 'bg-[var(--surface-subtle)] font-medium text-gray-900'
                        : 'text-gray-600 hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span>全部标签</span>
                  </button>
                  {availableTags.map((tag) => (
                    <button
                      key={tag.text}
                      type="button"
                      onClick={() => {
                        setFilterTag(filterTag === tag.text ? '' : tag.text);
                        setShowTagFilterMenu(false);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] transition-colors ${
                        filterTag === tag.text
                          ? 'bg-[var(--surface-subtle)] font-medium text-gray-900'
                          : 'text-gray-600 hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="truncate">{tag.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleRightPanel}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-[var(--surface-subtle)] hover:text-gray-900 active:scale-95 transition-all"
            title={rightPanelCollapsed ? '展开日历与小组件栏' : '收起日历与小组件栏'}
            aria-label={rightPanelCollapsed ? '展开日历与小组件栏' : '收起日历与小组件栏'}
          >
            {rightPanelCollapsed ? (
              <PanelRightOpen className="w-4 h-4" />
            ) : (
              <PanelRightClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* 主体两栏：任务画布 + 可折叠右侧 Inspector */}
      <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden relative">
        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <div
            ref={scrollContainerRef}
            onScroll={handleListScroll}
            className="flex-1 overflow-y-auto min-h-0"
          >
            <div className="w-full max-w-3xl mx-auto px-7 sm:px-10 pb-16 flex flex-col min-h-full">
              {/* Sticky 吸顶 Spotlight 质感输入条 */}
              <div
                className={`sticky top-0 z-20 pt-5 pb-4 -mx-3 px-3 transition-all ${
                  isScrolled
                    ? 'bg-[var(--surface-canvas)]/88 backdrop-blur-xl border-b border-[var(--border-hairline)]'
                    : 'bg-[var(--surface-canvas)]'
                }`}
                ref={inputContainerRef}
              >
                <div
                  className={`flex items-center gap-2.5 bg-[var(--surface-subtle)] border border-transparent hover:border-[var(--border-hairline)] px-4 py-2.5 focus-within:bg-[var(--surface-elevated)] focus-within:border-[var(--border-control)] focus-within:shadow-[var(--ring-focus)] transition-all rounded-2xl ${
                    isScrolled ? 'shadow-[0_2px_10px_rgba(15,23,42,0.04)]' : ''
                  }`}
                >
                  <Plus className="w-4 h-4 text-gray-400 shrink-0" />
                  <input
                    ref={newTaskInputRef}
                    type="text"
                    placeholder="需要做些什么？按回车添加（输入 / 使用快捷指令）"
                    className="flex-1 min-w-0 text-[13.5px] bg-transparent focus:outline-none placeholder:text-gray-400 text-gray-900"
                    value={newTaskText}
                    onChange={handleInputChange}
                    onKeyDown={handleInputKeyDown}
                  />

                  <div className="w-px h-4 bg-[var(--border-hairline)] shrink-0" />

                  <button
                    type="button"
                    onClick={() => setIsAiExtractOpen(true)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-[var(--surface-elevated)] hover:text-amber-600 active:scale-95 transition-all shrink-0"
                    title="AI 从会议纪要/聊天记录智能提取待办"
                    aria-label="AI 提取待办"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDatePicker((prev) => !prev);
                      }}
                      className={`relative flex items-center gap-1.5 h-7 px-2 rounded-lg text-[11.5px] font-medium border transition-all active:scale-95 ${
                        showDatePicker
                          ? 'border-[var(--border-control)] bg-[var(--surface-elevated)] text-gray-900 shadow-2xs'
                          : followTodayForNewTask
                          ? 'border-transparent text-gray-500 hover:bg-[var(--surface-elevated)] hover:text-gray-900'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                      title={`新增到 ${selectedTaskDateLabel}`}
                      aria-label="选择新增待办日期"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline tabular-nums">
                        {followTodayForNewTask
                          ? '今天'
                          : formatShortMonthDay(selectedTaskDateLabel, now)}
                      </span>
                    </button>

                    {showDatePicker && (
                      <div
                        className="apple-popover animate-apple-pop absolute right-0 top-full z-30 mt-2 w-56 p-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="mb-2 text-[12px] font-semibold text-gray-900">
                          选择新增日期
                        </div>
                        <input
                          type="date"
                          value={selectedDateInput}
                          onChange={(e) => handleNewTaskDateChange(e.target.value)}
                          className="apple-input py-1.5 text-[12.5px]"
                          aria-label="新增待办日期"
                        />
                        <div className="mt-2 text-[11px] text-gray-400">
                          目标分组：{selectedTaskDateLabel}
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => handleNewTaskDateChange(todayDateInput)}
                            className="text-[11.5px] font-medium text-emerald-600 hover:text-emerald-700"
                          >
                            恢复今天
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDatePicker(false)}
                            className="text-[11.5px] text-gray-400 hover:text-gray-700"
                          >
                            关闭
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 快捷指令补全列表 */}
                {showCommands && visibleCommands.length > 0 && (
                  <div className="apple-popover animate-apple-pop absolute top-full left-3 right-3 -mt-2 p-1.5 z-30">
                    {visibleCommands.map((cmd, index) => (
                      <div
                        key={cmd.id}
                        onClick={() => {
                          setNewTaskText(cmd.name + ' ');
                          setShowCommands(false);
                          newTaskInputRef.current?.focus();
                        }}
                        className={`px-3 py-2 rounded-lg cursor-pointer flex flex-col gap-0.5 transition-colors ${
                          index === selectedCommandIndex
                            ? 'bg-[var(--surface-subtle)]'
                            : 'hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-semibold text-gray-900">
                            {cmd.name}
                          </span>
                          <span className="text-[11px] text-gray-400">快捷指令</span>
                        </div>
                        {cmd.description && (
                          <span className="text-[11.5px] text-gray-500">{cmd.description}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 历史未完成任务顺延条（支持展开勾选部分顺延） */}
              {completionFilter !== 'completed' && !hasActiveFilters && (
                <OverdueRolloverBanner overdueTasks={overdueTasks} onRollover={handleRollover} />
              )}

              {/* 激活中的筛选条件 Chips */}
              {hasActiveFilters && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-[12px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-gray-600">
                    <span className="text-gray-400">当前筛选：</span>
                    {filterDate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2.5 py-0.5 text-[11.5px] text-gray-800">
                        {completionFilter === 'completed' ? '完成于 ' : ''}
                        {formatTaskGroupDate(filterDate)}
                        <button
                          onClick={() => setFilterDate(null)}
                          className="text-gray-400 hover:text-gray-800"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {filterTag && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2.5 py-0.5 text-[11.5px] text-gray-800">
                        #{filterTag}
                        <button
                          onClick={() => setFilterTag('')}
                          className="text-gray-400 hover:text-gray-800"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {globalSearchQuery.trim() && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2.5 py-0.5 text-[11.5px] text-gray-800">
                        关键词: {globalSearchQuery.trim()}
                        <button
                          onClick={() => setGlobalSearchQuery('')}
                          className="text-gray-400 hover:text-gray-800"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-[11.5px] font-medium text-emerald-600 hover:text-emerald-700 shrink-0"
                  >
                    清空筛选
                  </button>
                </div>
              )}

              {/* 任务分组列表 */}
              <div className="flex-1 space-y-6 mt-1">
                {displayedTaskGroups.length === 0 ? (
                  <div className="text-center py-20 text-gray-400 text-[13px]">
                    {hasActiveFilters || completionFilter !== 'all'
                      ? '当前筛选条件下没有待办'
                      : '还没有待办，在上方输入框记下今天的第一件事吧'}
                  </div>
                ) : (
                  displayedTaskGroups.map((group) => {
                    const isPinnedGroup = group.date === '置顶待办';
                    const isCollapsed = collapsedGroups.has(group.date);
                    const isCompletedView = completionFilter === 'completed';

                    return (
                      <div
                        key={group.date}
                        data-group-date={group.date}
                        onDragOver={(e) => {
                          if (!isCompletedView) e.preventDefault();
                        }}
                        onDrop={(e) => void handleGroupDrop(e, group.date)}
                        className={`rounded-2xl transition-colors duration-500 ${
                          highlightGroupDate === group.date
                            ? 'bg-amber-50/80 ring-1 ring-amber-200 px-3 py-2 -mx-3'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between pb-2 mb-1 border-b border-[var(--border-hairline)]">
                          <button
                            type="button"
                            onClick={() => {
                              setCollapsedGroups((prev) => {
                                const next = new Set(prev);
                                if (next.has(group.date)) next.delete(group.date);
                                else next.add(group.date);
                                return next;
                              });
                            }}
                            className="flex items-center gap-1.5 group/grp"
                          >
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-gray-400 group-hover/grp:text-gray-700 transition-transform duration-150 ${
                                isCollapsed ? '-rotate-90' : 'rotate-0'
                              }`}
                            />
                            <h3
                              className={`text-[12px] font-semibold tracking-[-0.01em] ${
                                isPinnedGroup
                                  ? 'text-orange-500'
                                  : isCompletedView
                                  ? 'text-emerald-600'
                                  : 'text-gray-500'
                              }`}
                            >
                              {isPinnedGroup
                                ? '置顶待办'
                                : formatFriendlyGroupDate(group.date, now)}
                            </h3>
                          </button>
                          <span className="text-[11px] text-gray-400 tabular-nums">
                            {group.tasks.length} 项
                          </span>
                        </div>

                        {!isCollapsed && (
                          <div className="space-y-0.5 pt-0.5">
                            {group.tasks.map((task, taskIdx) => {
                              const isExpanded = expandedTaskId === task.id;
                              const subtasks = task.subtasks || [];
                              const completedSubs = subtasks.filter((s) => s.completed).length;
                              const completedClock = isCompletedView
                                ? formatClockTime(task.completed_at)
                                : '';
                              const showOriginalDate =
                                isCompletedView &&
                                !task.is_pinned &&
                                task.date &&
                                task.date !== group.date;

                              return (
                                <div
                                  key={task.id}
                                  className={`transition-all ${
                                    isExpanded
                                      ? 'my-2.5 -mx-3 rounded-2xl border border-[var(--border-control)] bg-[var(--surface-elevated)] shadow-[var(--shadow-card-float)]'
                                      : ''
                                  }`}
                                >
                                  <div
                                    draggable={!isCompletedView && editingTaskId !== task.id}
                                    onDragStart={(e) => handleDragStart(e, group.date, task.id)}
                                    onDragOver={(e) => {
                                      if (isCompletedView) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleDragOver(e, group.date, taskIdx);
                                    }}
                                    onDragEnd={() => void handleDragEnd()}
                                    onContextMenu={(e) => handleContextMenu(e, task.id)}
                                    onClick={() => {
                                      if (editingTaskId === task.id) return;
                                      setExpandedTaskId((cur) =>
                                        cur === task.id ? null : task.id
                                      );
                                    }}
                                    className={`flex items-center justify-between group cursor-pointer transition-colors ${
                                      isExpanded
                                        ? 'px-3.5 py-2.5 rounded-t-2xl'
                                        : 'rounded-xl py-2 px-2.5 -mx-2.5 hover:bg-[var(--surface-hover)]'
                                    } ${
                                      draggedItem?.groupDate === group.date &&
                                      draggedItem?.taskId === task.id
                                        ? 'opacity-45'
                                        : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                      <AppleCheckbox
                                        checked={task.completed}
                                        onChange={() => void toggleTask(task.id)}
                                        shape="circle"
                                        tone="muted"
                                        stopPropagation
                                        ariaLabel={task.completed ? '标记为未完成' : '标记为已完成'}
                                      />

                                      {task.tag_text && !editingTaskId && (
                                        <span
                                          className="inline-flex items-center gap-1.5 px-2 py-[3px] text-[10.5px] font-medium rounded-full whitespace-nowrap shrink-0 leading-none text-gray-700"
                                          style={{
                                            backgroundColor: `color-mix(in oklab, ${
                                              task.tag_color || '#64748b'
                                            } 14%, transparent)`,
                                          }}
                                        >
                                          <span
                                            className="h-1.5 w-1.5 rounded-full shrink-0"
                                            style={{
                                              backgroundColor: task.tag_color || '#64748b',
                                            }}
                                          />
                                          {task.tag_text}
                                        </span>
                                      )}

                                      {editingTaskId === task.id ? (
                                        <input
                                          ref={editInputRef}
                                          type="text"
                                          value={editTaskText}
                                          onClick={(e) => e.stopPropagation()}
                                          onChange={(e) => setEditTaskText(e.target.value)}
                                          onBlur={() => void saveEdit(task.id)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') void saveEdit(task.id);
                                            if (e.key === 'Escape') setEditingTaskId(null);
                                          }}
                                          className="apple-input flex-1 py-0.5 px-2 text-[13.5px]"
                                        />
                                      ) : (
                                        <span
                                          onDoubleClick={(e) => {
                                            e.stopPropagation();
                                            startEditing(task.id, task.text);
                                          }}
                                          title="单击展开子任务，双击修改文字"
                                          className={`text-[13.5px] transition-colors flex-1 min-w-0 truncate ${
                                            task.completed
                                              ? 'text-gray-400 line-through'
                                              : isExpanded
                                              ? 'font-medium text-gray-900'
                                              : 'text-gray-800 group-hover:text-gray-900'
                                          }`}
                                        >
                                          {task.text}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 ml-3 shrink-0">
                                      {subtasks.length > 0 && (
                                        <span
                                          className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10.5px] text-gray-500 tabular-nums"
                                          title={`子任务 ${completedSubs}/${subtasks.length}`}
                                        >
                                          <ListChecks className="w-3 h-3 text-gray-400" />
                                          {completedSubs}/{subtasks.length}
                                        </span>
                                      )}

                                      {isCompletedView && task.is_pinned && (
                                        <span
                                          className="inline-flex items-center gap-0.5 text-[10.5px] text-orange-500"
                                          title="来自置顶待办"
                                        >
                                          <Pin className="w-3 h-3" />
                                        </span>
                                      )}
                                      {showOriginalDate && (
                                        <span className="text-[10.5px] text-gray-400 bg-[var(--surface-subtle)] rounded-md px-1.5 py-0.5 tabular-nums">
                                          原定 {formatShortMonthDay(task.date, now)}
                                        </span>
                                      )}
                                      {completedClock && (
                                        <span
                                          className="text-[11px] font-medium text-emerald-600 tabular-nums"
                                          title={`完成时间：${new Date(task.completed_at!).toLocaleString('zh-CN', { hour12: false })}`}
                                        >
                                          {completedClock}
                                        </span>
                                      )}

                                      {!isCompletedView && (
                                        <div
                                          className={`flex items-center gap-1.5 transition-opacity ${
                                            task.reminder_time &&
                                            task.reminder_type &&
                                            task.reminder_type !== 'none'
                                              ? 'opacity-100'
                                              : 'opacity-0 group-hover:opacity-100'
                                          }`}
                                        >
                                          {task.reminder_time &&
                                            task.reminder_type &&
                                            task.reminder_type !== 'none' && (
                                              <div className="flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-blue-500">
                                                {task.reminder_type === 'robot' ? (
                                                  <span title="机器人消息推送">
                                                    <BotIcon className="w-3 h-3" />
                                                  </span>
                                                ) : (
                                                  <span title="应用内与桌面提醒">
                                                    <Monitor className="w-3 h-3" />
                                                  </span>
                                                )}
                                                <span className="text-[10.5px] font-medium whitespace-nowrap hidden sm:inline tabular-nums">
                                                  {new Date(task.reminder_time).toLocaleDateString(
                                                    [],
                                                    { month: '2-digit', day: '2-digit' }
                                                  )}{' '}
                                                  {new Date(task.reminder_time).toLocaleTimeString(
                                                    [],
                                                    {
                                                      hour: '2-digit',
                                                      minute: '2-digit',
                                                      hour12: false,
                                                    }
                                                  )}
                                                </span>
                                              </div>
                                            )}
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setActiveReminderTaskId(task.id);
                                            }}
                                            className={`p-1 rounded-lg hover:bg-[var(--surface-subtle)] transition-colors ${
                                              task.reminder_type && task.reminder_type !== 'none'
                                                ? 'text-blue-500'
                                                : 'text-gray-400 hover:text-gray-800'
                                            }`}
                                            title={
                                              task.reminder_time
                                                ? `提醒时间: ${new Date(task.reminder_time).toLocaleString('zh-CN', { hour12: false })}`
                                                : '设置提醒'
                                            }
                                          >
                                            <Bell className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* 融合在同一浮起卡片内的子任务区 */}
                                  {isExpanded && (
                                    <TaskAccordionDetail
                                      task={task}
                                      onPatchSubtasks={(id, nextSubtasks) =>
                                        patchTaskLocalAndRemote(id, { subtasks: nextSubtasks })
                                      }
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {showBackToTop && (
            <button
              type="button"
              onClick={scrollToTop}
              className="apple-popover animate-apple-pop absolute bottom-5 right-5 z-20 flex h-9 w-9 items-center justify-center !rounded-full text-gray-600 hover:bg-gray-900 hover:text-white active:scale-95 transition-all"
              title="回到顶部并聚焦输入框"
              aria-label="回到顶部"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          )}

          {undoSnapshot && (
            <div className="animate-apple-toast absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-2xl bg-gray-900/95 backdrop-blur-xl text-white px-4 py-2.5 text-[12.5px] shadow-[var(--shadow-popover)]">
              <span className="max-w-[240px] truncate">已删除「{undoSnapshot.text}」</span>
              <button
                type="button"
                onClick={() => void handleUndoDelete()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                撤销
              </button>
            </div>
          )}
        </div>

        {!rightPanelCollapsed && (
          <RightSidebar
            searchQuery={globalSearchQuery}
            onSearch={setGlobalSearchQuery}
            selectedDate={filterDate}
            onSelectDate={setFilterDate}
            highlightedDates={calendarHighlightedDates}
            modeLabel={completionFilter === 'completed' ? '按完成日期筛选' : undefined}
          />
        )}
      </div>

      {/* 毛玻璃防溢出右键菜单 */}
      {contextMenu && contextTask && (
        <div
          className="apple-popover animate-apple-pop fixed p-1.5 w-44 z-50"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              void togglePin(contextTask.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Pin
              className={`w-3.5 h-3.5 ${
                contextTask.is_pinned ? 'text-orange-500' : 'text-gray-400'
              }`}
            />
            <span className={contextTask.is_pinned ? 'text-orange-600 font-medium' : 'text-gray-700'}>
              {contextTask.is_pinned ? '取消置顶' : '置顶待办'}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTagTask({
                taskId: contextTask.id,
                text: contextTask.tag_text || '',
                color: contextTask.tag_color || '#3b82f6',
              });
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-gray-700 hover:bg-[var(--surface-hover)] transition-colors"
          >
            <svg
              className="w-3.5 h-3.5 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
              />
            </svg>
            更改标签
          </button>

          <button
            onClick={() => {
              openDateModal(contextTask.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-gray-700 hover:bg-[var(--surface-hover)] transition-colors"
          >
            <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
            更改日期
          </button>

          <div className="h-px bg-[var(--border-hairline)] my-1 mx-1.5" />

          <button
            onClick={() => {
              startEditing(contextTask.id, contextTask.text);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-gray-700 hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5 text-gray-400" />
            修改文字
          </button>
          <button
            onClick={() => {
              void handleDeleteTask(contextTask.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            删除待办
          </button>
        </div>
      )}

      {/* AI Extract Modal */}
      <AiExtractModal
        isOpen={isAiExtractOpen}
        onClose={() => setIsAiExtractOpen(false)}
        existingTags={availableTags.map((t) => t.text)}
        todayDateInput={todayDateInput}
        onImported={async () => {
          await fetchTasks();
          notifyTasksChanged();
        }}
      />

      {/* Reminder Modal */}
      {activeReminderTask && (
        <ReminderModal
          key={activeReminderTask.id}
          isOpen={true}
          onClose={() => setActiveReminderTaskId(null)}
          initialData={activeReminderTask}
          onSave={(data) => void handleSaveReminder(activeReminderTask.id, data)}
        />
      )}

      {/* Tag Edit Sheet */}
      {activeTagTask && (
        <div
          className="fixed inset-0 bg-black/28 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-apple-backdrop"
          onClick={() => setActiveTagTask(null)}
        >
          <div
            className="apple-sheet animate-apple-sheet w-full max-w-sm p-5 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                设置标签
              </h2>
              <button
                onClick={() => setActiveTagTask(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  标签文字（留空则清除）
                </label>
                <input
                  type="text"
                  value={activeTagTask.text}
                  onChange={(e) => setActiveTagTask({ ...activeTagTask, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void handleSaveTag(
                        activeTagTask.taskId,
                        activeTagTask.text,
                        activeTagTask.color
                      );
                    }
                  }}
                  className="apple-input"
                  placeholder="例如：提测、开发、紧急..."
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-2">
                  标签色点
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {[
                    '#ef4444',
                    '#f97316',
                    '#f59e0b',
                    '#84cc16',
                    '#10b981',
                    '#06b6d4',
                    '#3b82f6',
                    '#8b5cf6',
                    '#d946ef',
                    '#f43f5e',
                    '#64748b',
                  ].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setActiveTagTask({ ...activeTagTask, color })}
                      className={`w-6 h-6 rounded-full transition-all ${
                        activeTagTask.color === color
                          ? 'ring-2 ring-offset-2 ring-gray-900 scale-110'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setActiveTagTask(null)}
                className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
              >
                取消
              </button>
              <button
                onClick={() =>
                  void handleSaveTag(
                    activeTagTask.taskId,
                    activeTagTask.text,
                    activeTagTask.color
                  )
                }
                className="apple-btn-primary px-4 py-1.5 text-[12.5px]"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Task Date Change Sheet */}
      {activeDateTask && (
        <div
          className="fixed inset-0 bg-black/28 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-apple-backdrop"
          onClick={() => setActiveDateTask(null)}
        >
          <div
            className="apple-sheet animate-apple-sheet w-full max-w-sm p-5 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                更改日期
              </h2>
              <button
                onClick={() => setActiveDateTask(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="text-[13px] text-gray-500 truncate" title={activeDateTask.taskText}>
                {activeDateTask.taskText}
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  选择新的日期
                </label>
                <input
                  type="date"
                  value={activeDateTask.dateValue}
                  onChange={(e) =>
                    setActiveDateTask({ ...activeDateTask, dateValue: e.target.value })
                  }
                  className="apple-input"
                  aria-label="待办日期"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickDateOptions.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() =>
                      setActiveDateTask({ ...activeDateTask, dateValue: option.value })
                    }
                    className={`px-3 py-1 text-[12px] font-medium rounded-lg transition-all ${
                      activeDateTask.dateValue === option.value
                        ? 'bg-gray-900 text-white'
                        : 'bg-[var(--surface-subtle)] text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {activeDateTask.isPinned && (
                <div className="text-[11.5px] text-orange-500 leading-relaxed">
                  该待办已在置顶待办中，更改日期后会自动取消置顶，并归入所选日期分组。
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setActiveDateTask(null)}
                className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
              >
                取消
              </button>
              <button
                onClick={() =>
                  void handleSaveTaskDate(activeDateTask.taskId, activeDateTask.dateValue)
                }
                className="apple-btn-primary px-4 py-1.5 text-[12.5px]"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
