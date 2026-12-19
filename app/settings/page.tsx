'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Plus, Check, Save } from 'lucide-react';
import PageShell from '@/components/PageShell';
import AppIconMark from '@/components/AppIconMark';
import { useCommands } from '@/hooks/useCommands';
import { useAppIcon } from '@/hooks/useAppIcon';
import { APP_ICONS, type AppIconId } from '@/lib/appIcons';
import CommandEditor from '@/components/CommandEditor';
import BotEditor, { Bot } from '@/components/BotEditor';

const POPULAR_MODELS = [
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
  'claude-3-5-sonnet-20241022',
  'claude-3-haiku-20240307',
  'deepseek-chat',
  'deepseek-reasoner',
  'qwen-plus',
  'glm-4',
];

export default function SettingsPage() {
  const { commands, isLoaded, addCommand, updateCommand, deleteCommand } = useCommands();
  const { appIcon, selectAppIcon } = useAppIcon();
  const [iconSavedTip, setIconSavedTip] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  // Model settings state
  const [apiBase, setApiBase] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [isSavingModel, setIsSavingModel] = useState(false);
  const [modelSaved, setModelSaved] = useState(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);

  // Bot state
  const [bots, setBots] = useState<Bot[]>([]);
  const [isAddingBot, setIsAddingBot] = useState(false);
  const [isLoadedBots, setIsLoadedBots] = useState(false);

  // MCP state
  const [mcpOrigin, setMcpOrigin] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Load settings from API
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setApiBase(data.apiBase || 'https://api.openai.com/v1');
        setApiKey(data.apiKey || '');
        const loadedModel = data.model || 'gpt-4o';
        if (POPULAR_MODELS.includes(loadedModel)) {
          setModel(loadedModel);
          setIsCustomModel(false);
        } else {
          setModel('custom');
          setCustomModel(loadedModel);
          setIsCustomModel(true);
        }
        setIsLoadingSettings(false);
      })
      .catch(() => {
        setApiBase('https://api.openai.com/v1');
        setModel('gpt-4o');
        setIsLoadingSettings(false);
      });

    // Load bots from API
    fetch('/api/bots')
      .then(res => res.json())
      .then(data => {
        setBots(data);
        setIsLoadedBots(true);
      })
      .catch((e) => {
        console.error(e);
        setIsLoadedBots(true);
      });
  }, []);

  // 真实监听地址取决于运行方式：网页端 3000，桌面端 38749
  useEffect(() => {
    setMcpOrigin(window.location.origin);
  }, []);

  const mcpUrl = mcpOrigin ? `${mcpOrigin}/api/mcp` : '';

  const mcpHttpSnippet = `{
  "mcpServers": {
    "jijian-todo": {
      "type": "http",
      "url": "${mcpUrl}"
    }
  }
}`;

  const mcpStdioSnippet = `{
  "mcpServers": {
    "jijian-todo": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "${mcpUrl}"]
    }
  }
}`;

  const copyText = async (key: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectIcon = async (nextId: AppIconId) => {
    await selectAppIcon(nextId);
    setIconSavedTip(true);
    window.setTimeout(() => setIconSavedTip(false), 1800);
  };

  const handleSaveModelSettings = async () => {
    setIsSavingModel(true);
    const effectiveModel = isCustomModel ? customModel : model;
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiBase, apiKey, model: effectiveModel }),
      });
      setModelSaved(true);
      setTimeout(() => setModelSaved(false), 2500);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingModel(false);
    }
  };

  const addBot = async (b: Bot) => {
    try {
      await fetch('/api/bots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      });
      setBots([...bots, b]);
    } catch(e) {}
  };

  const updateBot = async (id: string, b: Bot) => {
    try {
      await fetch(`/api/bots/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      });
      setBots(bots.map(x => x.id === id ? b : x));
    } catch(e) {}
  };

  const deleteBot = async (id: string) => {
    try {
      await fetch(`/api/bots/${id}`, { method: 'DELETE' });
      setBots(bots.filter(x => x.id !== id));
    } catch(e) {}
  };

  return (
    <PageShell
      title="设置"
      description="配置您的工作区和 AI 偏好。"
      width="narrow"
    >

        <div className="space-y-6 pb-8">
          {/* Desktop Icon Style Section */}
          <section id="icon-settings" className="apple-card p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                  桌面图标
                </h2>
                <p className="text-[12px] text-gray-400 mt-0.5">
                  切换应用图标样式，实时同步至侧边栏、浏览器标签页与桌面端窗口 / 托盘 / Dock
                </p>
              </div>
              {iconSavedTip && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-600 animate-apple-pop">
                  <Check className="w-3 h-3" />
                  已应用
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {APP_ICONS.map((item) => {
                const selected = appIcon === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleSelectIcon(item.id)}
                    className={`group relative flex flex-col items-center gap-2.5 rounded-2xl border p-4 text-center transition-all active:scale-[0.98] ${
                      selected
                        ? 'border-gray-900 bg-[var(--surface-elevated)] shadow-[var(--shadow-card-float)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--border-control)] hover:bg-[var(--surface-elevated)]'
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-gray-900 text-white animate-apple-check">
                        <Check className="w-3 h-3" strokeWidth={3} />
                      </span>
                    )}
                    <AppIconMark
                      iconId={item.id}
                      size={56}
                      className="group-hover:scale-[1.05] transition-transform"
                    />
                    <div className="min-w-0 w-full">
                      <div className="text-[13px] font-semibold text-gray-900">{item.name}</div>
                      <div className="text-[11px] text-gray-400 mt-0.5 truncate">
                        {item.tagline}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Model Settings Section */}
          <section id="model-settings" className="apple-card p-6 space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                大模型设置
              </h2>
              <p className="text-[12px] text-gray-400 mt-0.5">
                用于 AI 智能提取待办，密钥仅保存在本机数据库
              </p>
            </div>

            {isLoadingSettings ? (
              <div className="text-[13px] text-gray-400 animate-pulse py-2">加载中...</div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                    接口地址
                  </label>
                  <input
                    type="text"
                    value={apiBase}
                    onChange={e => setApiBase(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                    className="apple-input"
                  />
                  <p className="text-[11px] text-gray-400 mt-1.5">
                    兼容 OpenAI API 格式的接口地址
                  </p>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                    API 密钥
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={e => setApiKey(e.target.value)}
                    placeholder="sk-..."
                    className="apple-input"
                  />
                  <p className="text-[11px] text-gray-400 mt-1.5">
                    密钥仅存储在本地数据库中，不会上传到任何服务器
                  </p>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                    模型
                  </label>
                  <div className="relative">
                    <select
                      value={isCustomModel ? 'custom' : model}
                      onChange={e => {
                        if (e.target.value === 'custom') {
                          setIsCustomModel(true);
                          setModel('custom');
                        } else {
                          setIsCustomModel(false);
                          setModel(e.target.value);
                        }
                      }}
                      className="apple-input appearance-none cursor-pointer pr-9"
                    >
                      {POPULAR_MODELS.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                      <option value="custom">自定义模型...</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                  {isCustomModel && (
                    <input
                      type="text"
                      value={customModel}
                      onChange={e => setCustomModel(e.target.value)}
                      placeholder="输入自定义模型名称，如 moonshot-v1-8k"
                      className="apple-input mt-2.5"
                    />
                  )}
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleSaveModelSettings}
                    disabled={isSavingModel}
                    className="apple-btn-primary px-4 py-2 text-[12.5px]"
                  >
                    {modelSaved ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        保存成功
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        保存大模型设置
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Bot Settings Section */}
          <section id="bot-settings" className="apple-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                  机器人设置
                </h2>
                <p className="text-[12px] text-gray-400 mt-0.5">
                  配置企业微信 / 飞书 / 钉钉 Webhook，用于任务到期推送提醒
                </p>
              </div>
              <button
                onClick={() => setIsAddingBot(true)}
                className="apple-btn-secondary shrink-0 px-3 py-1.5 text-[12px]"
              >
                <Plus className="w-3.5 h-3.5" />
                新增机器人
              </button>
            </div>

            <div className="space-y-3">
              {isAddingBot && (
                <BotEditor
                  bot={{ id: '', name: '', webhook: '' }}
                  initiallyEditing={true}
                  onSave={(b) => {
                    addBot(b);
                    setIsAddingBot(false);
                  }}
                  onCancel={() => setIsAddingBot(false)}
                  onDelete={() => setIsAddingBot(false)}
                />
              )}

              {isLoadedBots && bots.map(bot => (
                <BotEditor
                  key={bot.id}
                  bot={bot}
                  onSave={(updated) => updateBot(bot.id, updated)}
                  onDelete={() => deleteBot(bot.id)}
                />
              ))}

              {!isLoadedBots && <div className="text-[13px] text-gray-400 py-4 animate-pulse">加载中...</div>}

              {isLoadedBots && bots.length === 0 && !isAddingBot && (
                <div className="rounded-xl border border-dashed border-[var(--border-control)] py-8 text-center text-gray-400 text-[12.5px]">
                  暂无机器人配置，点击右上角「新增机器人」创建
                </div>
              )}
            </div>
          </section>

          {/* Command Settings Section */}
          <section id="command-settings" className="apple-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                  快捷指令
                </h2>
                <p className="text-[12px] text-gray-400 mt-0.5">
                  在任务输入框键入 / 触发，一键展开为一组常用待办模板
                </p>
              </div>
              <button
                onClick={() => setIsAdding(true)}
                className="apple-btn-secondary shrink-0 px-3 py-1.5 text-[12px]"
              >
                <Plus className="w-3.5 h-3.5" />
                新增快捷指令
              </button>
            </div>

            <div className="space-y-3">
              {isAdding && (
                <CommandEditor
                  command={{
                    id: '',
                    name: '/',
                    description: '',
                    tasks: [''],
                  }}
                  initiallyEditing={true}
                  onSave={(cmd) => {
                    addCommand(cmd);
                    setIsAdding(false);
                  }}
                  onCancel={() => setIsAdding(false)}
                  onDelete={() => setIsAdding(false)}
                />
              )}

              {isLoaded && commands.map((cmd) => (
                <CommandEditor
                  key={cmd.id}
                  command={cmd}
                  onSave={(updated) => updateCommand(cmd.id, updated)}
                  onDelete={() => deleteCommand(cmd.id)}
                />
              ))}

              {!isLoaded && <div className="text-[13px] text-gray-400 py-4 animate-pulse">加载中...</div>}

              {isLoaded && commands.length === 0 && !isAdding && (
                <div className="rounded-xl border border-dashed border-[var(--border-control)] py-8 text-center text-gray-400 text-[12.5px]">
                  暂无快捷指令，点击右上角「新增快捷指令」创建
                </div>
              )}
            </div>
          </section>

          {/* MCP Settings Section */}
          <section id="mcp-settings" className="apple-card p-6 space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
                MCP 接入
              </h2>
              <p className="text-[12px] text-gray-400 mt-0.5 leading-relaxed">
                内置 26 个工具，覆盖待办、备忘录、倒计时、番茄钟、任务统计、快捷指令与剪切板历史。粘贴配置至 Claude Code、Cursor、Cherry Studio 等客户端即可接入。
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">服务地址</label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[12.5px] font-mono bg-[var(--surface-subtle)] border border-[var(--border-hairline)] px-3 py-2 rounded-xl text-gray-900 break-all">
                    {mcpUrl || '读取中…'}
                  </code>
                  <button
                    onClick={() => copyText('url', mcpUrl)}
                    className="apple-btn-secondary shrink-0 px-3 py-2 text-[12px]"
                  >
                    {copiedKey === 'url' ? '已复制' : '复制'}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1.5">
                  仅监听本机回环地址，不对局域网或公网开放，并已校验 Host 与 Origin。
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-medium text-gray-500">Streamable HTTP 配置</label>
                  <button
                    onClick={() => copyText('http', mcpHttpSnippet)}
                    className="apple-btn-secondary px-2.5 py-1 text-[11.5px]"
                  >
                    {copiedKey === 'http' ? '已复制' : '复制'}
                  </button>
                </div>
                <pre className="text-[12px] font-mono bg-[var(--surface-subtle)] border border-[var(--border-hairline)] px-3.5 py-3 rounded-xl text-gray-700 overflow-x-auto whitespace-pre leading-relaxed">{mcpHttpSnippet}</pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-medium text-gray-500">stdio 客户端配置</label>
                  <button
                    onClick={() => copyText('stdio', mcpStdioSnippet)}
                    className="apple-btn-secondary px-2.5 py-1 text-[11.5px]"
                  >
                    {copiedKey === 'stdio' ? '已复制' : '复制'}
                  </button>
                </div>
                <pre className="text-[12px] font-mono bg-[var(--surface-subtle)] border border-[var(--border-hairline)] px-3.5 py-3 rounded-xl text-gray-700 overflow-x-auto whitespace-pre leading-relaxed">{mcpStdioSnippet}</pre>
                <p className="text-[11px] text-gray-400 mt-1.5">
                  仅支持 stdio 的客户端（如部分版本 Claude Desktop）可通过 mcp-remote 转发到上述地址。
                </p>
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-3 text-[12px] text-gray-500 leading-relaxed">
                每次工具调用都会写入本机数据库的 <code className="font-mono text-[11.5px] text-gray-700">mcp_audit_logs</code> 表，包含工具名、入参与耗时。当前未启用令牌鉴权，本机程序均可访问。
              </div>
            </div>
          </section>
        </div>
    </PageShell>
  );
}
