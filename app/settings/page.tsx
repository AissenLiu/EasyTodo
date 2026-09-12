'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Plus, Check, Save } from 'lucide-react';
import PageShell from '@/components/PageShell';
import { useCommands } from '@/hooks/useCommands';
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

        <div className="space-y-16">
          {/* Model Settings Section */}
          <div id="model-settings" className="space-y-8">
            <div className="border-b border-gray-100 pb-4">
              <h2 className="text-[13px] font-bold text-gray-500 tracking-widest">大模型设置</h2>
            </div>

            {isLoadingSettings ? (
              <div className="text-sm text-gray-400 animate-pulse">加载中...</div>
            ) : (
              <div className="space-y-10">
                <div>
                  <label className="block text-[13px] font-medium text-gray-400 mb-3">接口地址</label>
                  <input
                    type="text"
                    value={apiBase}
                    onChange={e => setApiBase(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                    className="w-full text-[15px] bg-transparent focus:outline-none placeholder:text-gray-200 text-gray-900 border-b border-gray-200 pb-2 focus:border-gray-500 transition-colors"
                  />
                  <p className="text-[11px] text-gray-400 mt-2">兼容 OpenAI API 格式的接口地址</p>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-400 mb-3">API 密钥</label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={e => setApiKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full text-[15px] bg-transparent focus:outline-none placeholder:text-gray-200 text-gray-900 border-b border-gray-200 pb-2 focus:border-gray-500 transition-colors"
                  />
                  <p className="text-[11px] text-gray-400 mt-2">密钥仅存储在本地数据库中，不会上传到任何服务器</p>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-400 mb-3">模型</label>
                  <div className="relative mb-3">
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
                      className="w-full text-[15px] bg-transparent focus:outline-none appearance-none cursor-pointer text-gray-900 border-b border-gray-200 pb-2 focus:border-gray-500 transition-colors"
                    >
                      {POPULAR_MODELS.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                      <option value="custom">自定义模型...</option>
                    </select>
                    <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  </div>
                  {isCustomModel && (
                    <input
                      type="text"
                      value={customModel}
                      onChange={e => setCustomModel(e.target.value)}
                      placeholder="输入自定义模型名称，如 moonshot-v1-8k"
                      className="w-full text-[14px] bg-gray-50 border border-gray-200 px-3 py-2 focus:outline-none focus:border-gray-400 focus:bg-white transition-colors rounded mt-2"
                    />
                  )}
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleSaveModelSettings}
                    disabled={isSavingModel}
                    className="flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded disabled:opacity-50"
                  >
                    {modelSaved ? (
                      <>
                        <Check className="w-4 h-4 text-green-400" />
                        保存成功
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        保存大模型设置
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bot Settings Section */}
          <div id="bot-settings" className="space-y-8">
            <div className="border-b border-gray-100 pb-4 flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-gray-500 tracking-widest">机器人设置</h2>
              <button
                onClick={() => setIsAddingBot(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900 rounded transition-colors border border-gray-200"
              >
                <Plus className="w-3.5 h-3.5" />
                新增机器人
              </button>
            </div>

            <div className="space-y-4">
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

              {!isLoadedBots && <div className="text-sm text-gray-400 py-4 animate-pulse">加载中...</div>}
              
              {isLoadedBots && bots.length === 0 && !isAddingBot && (
                <div className="py-8 text-center text-gray-400 text-[13px]">
                  暂无机器人配置，点击上方「新增机器人」创建
                </div>
              )}
            </div>
          </div>

          {/* Command Settings Section */}
          <div id="command-settings" className="space-y-8">
            <div className="border-b border-gray-100 pb-4 flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-gray-500 tracking-widest">命令设置</h2>
              <button
                onClick={() => setIsAdding(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900 rounded transition-colors border border-gray-200"
              >
                <Plus className="w-3.5 h-3.5" />
                新增快捷指令
              </button>
            </div>

            <div className="space-y-8">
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

              {!isLoaded && <div className="text-sm text-gray-400 py-4 animate-pulse">加载中...</div>}

              {isLoaded && commands.length === 0 && !isAdding && (
                <div className="py-8 text-center text-gray-400 text-[13px]">
                  暂无快捷指令，点击上方「新增快捷指令」创建
                </div>
              )}
            </div>
          </div>

          {/* MCP Settings Section */}
          <div id="mcp-settings" className="space-y-8">
            <div className="border-b border-gray-100 pb-4">
              <h2 className="text-[13px] font-bold text-gray-500 tracking-widest">MCP 接入</h2>
            </div>

            <div className="space-y-10">
              <p className="text-[13px] text-gray-500 leading-relaxed">
                本应用已内置 MCP 服务，共 29 个工具，覆盖待办、备忘录、倒计时、番茄钟、统计报告、快捷指令与剪切板历史。把下面的配置粘进 Claude Code、Cursor、Cherry Studio 等客户端即可接入。
              </p>

              <div>
                <label className="block text-[13px] font-medium text-gray-400 mb-3">服务地址</label>
                <div className="flex items-start gap-3">
                  <code className="flex-1 text-[13px] font-mono bg-gray-50 border border-gray-200 px-3 py-2.5 rounded text-gray-900 break-all">
                    {mcpUrl || '读取中…'}
                  </code>
                  <button
                    onClick={() => copyText('url', mcpUrl)}
                    className="shrink-0 px-3 py-2.5 text-[12px] font-medium bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900 rounded transition-colors border border-gray-200"
                  >
                    {copiedKey === 'url' ? '已复制' : '复制'}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-2">
                  只监听本机回环地址，不对局域网或公网开放，并已校验 Host 与 Origin，防止网页借用本机服务。
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-[13px] font-medium text-gray-400">Streamable HTTP 配置</label>
                  <button
                    onClick={() => copyText('http', mcpHttpSnippet)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900 rounded transition-colors border border-gray-200"
                  >
                    {copiedKey === 'http' ? '已复制' : '复制'}
                  </button>
                </div>
                <pre className="text-[12px] font-mono bg-gray-50 border border-gray-200 px-3 py-3 rounded text-gray-700 overflow-x-auto whitespace-pre">{mcpHttpSnippet}</pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-[13px] font-medium text-gray-400">stdio 客户端配置</label>
                  <button
                    onClick={() => copyText('stdio', mcpStdioSnippet)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-gray-900 rounded transition-colors border border-gray-200"
                  >
                    {copiedKey === 'stdio' ? '已复制' : '复制'}
                  </button>
                </div>
                <pre className="text-[12px] font-mono bg-gray-50 border border-gray-200 px-3 py-3 rounded text-gray-700 overflow-x-auto whitespace-pre">{mcpStdioSnippet}</pre>
                <p className="text-[11px] text-gray-400 mt-2">
                  仅支持 stdio 的客户端（例如部分版本的 Claude Desktop）用这段，它会通过 mcp-remote 转发到上面的地址。
                </p>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-400 mb-3">调用记录</label>
                <p className="text-[13px] text-gray-500 leading-relaxed">
                  每次工具调用都会写入本机数据库的 <code className="font-mono text-[12px] text-gray-700">mcp_audit_logs</code> 表，包含工具名、入参与耗时。当前未启用令牌鉴权，本机上的任何程序都能读写这些数据。
                </p>
              </div>
            </div>
          </div>
        </div>
    </PageShell>
  );
}
