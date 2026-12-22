import React, { useState, useMemo } from 'react';
import {
  Edit,
  MessageSquare,
  Trash2,
  Edit2,
  Check,
  X,
  LayoutGrid,
  Settings,
  ExternalLink,
  Lock,
  Search
} from 'lucide-react';

function parseTimestamp(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(trimmed.includes(' ') && !trimmed.includes('T') ? `${trimmed.replace(' ', 'T')}Z` : trimmed);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function groupConversationsByDate(conversations) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;

  const groups = {
    Today: [],
    Yesterday: [],
    Older: []
  };

  for (const conv of conversations) {
    const ts = parseTimestamp(conv.created_at);
    if (ts !== null && ts >= startOfToday) {
      groups.Today.push(conv);
    } else if (ts !== null && ts >= startOfYesterday) {
      groups.Yesterday.push(conv);
    } else {
      groups.Older.push(conv);
    }
  }

  return ['Today', 'Yesterday', 'Older']
    .filter((label) => groups[label].length > 0)
    .map((label) => ({ label, items: groups[label] }));
}

function getEngineLabel(modelId = '') {
  const lower = modelId.toLowerCase();
  if (lower.includes('gpt-oss') || lower.includes('120b')) return 'GPT-OSS 120B';
  if (lower.includes('llama') && lower.includes('70b')) return 'Llama 3.3 70B';
  if (lower.includes('deepseek') || lower.includes('r1')) return 'DeepSeek R1 Distill';
  return modelId || 'GPT-OSS 120B';
}

export default function Sidebar({
  conversations,
  activeId,
  activeView,
  onNavigate,
  onSelect,
  onNewChat,
  onDelete,
  onRename,
  selectedModel,
  isOpen,
  onClose,
  onLogout,
  isDemo = false
}) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? conversations.filter((c) => (c.title || '').toLowerCase().includes(q))
      : conversations;
    return groupConversationsByDate(filtered);
  }, [conversations, searchQuery]);

  const startRename = (conv, e) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const saveRename = (id, e) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      onRename(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleConversationClick = (id) => {
    onSelect(id);
    if (onClose) onClose();
  };

  const handleNewChatClick = () => {
    onNewChat();
    if (onClose) onClose();
  };

  const handleNav = (view) => {
    onNavigate(view);
    if (onClose) onClose();
  };

  const engineLabel = getEngineLabel(selectedModel);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col justify-between gap-6 border-r border-mint-sidebar-border bg-mint-sidebar p-4 text-mint-sidebar-ink transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex flex-col gap-5 min-h-0 flex-1">
        {/* New Chat Header Row */}
        <div className="flex items-center justify-between px-1.5 py-1">
          <button
            type="button"
            onClick={handleNewChatClick}
            className="flex items-center gap-2.5 text-mint-sidebar-ink hover:opacity-90 transition-opacity"
          >
            <span
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-mint-sidebar-hover border border-mint-sidebar-border text-mint-ready font-display text-xs font-bold"
              aria-hidden="true"
            >
              B
            </span>
            <span className="font-display text-sm font-semibold tracking-tight">New Chat</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleNewChatClick}
              aria-label="Start new chat"
              title="New chat"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink transition-colors"
            >
              <Edit size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink transition-colors md:hidden"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Search Threads */}
        <div className="relative px-0.5">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mint-sidebar-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search threads..."
            aria-label="Search conversations"
            className="w-full rounded-lg bg-mint-sidebar-hover/60 border border-mint-sidebar-border pl-8 pr-7 py-1.5 text-xs text-mint-sidebar-ink placeholder:text-mint-sidebar-muted focus:outline-none focus:border-mint-ready transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-5 h-5 rounded text-mint-sidebar-muted hover:text-mint-sidebar-ink"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Grouped Recent Threads */}
        <div className="flex-1 overflow-y-auto flex flex-col gap-3 px-0.5 min-h-0">
          {conversations.length === 0 ? (
            <div className="text-xs text-mint-sidebar-muted px-2 py-3">
              No threads yet. Pick a starter card or start typing.
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="text-xs text-mint-sidebar-muted px-2 py-3">
              No matching threads.
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <span className="px-2 pb-1 text-xs font-medium text-mint-sidebar-muted">
                  {group.label}
                </span>
                {group.items.map((conv) => {
                  const isActive = activeView === 'chat' && conv.id === activeId;
                  const isEditing = editingId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      onClick={() => !isEditing && handleConversationClick(conv.id)}
                      className={`group relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-mint-sidebar-hover text-mint-sidebar-ink font-medium'
                          : 'text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <MessageSquare
                          size={14}
                          className={`shrink-0 ${isActive ? 'text-mint-ready' : 'text-mint-sidebar-muted'}`}
                        />
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && saveRename(conv.id, e)}
                              autoFocus
                              className="w-full bg-[#070908] border border-mint-sidebar-border rounded px-1.5 py-0.5 text-xs text-mint-sidebar-ink focus:outline-none focus:border-mint-ready"
                            />
                            <button type="button" onClick={(e) => saveRename(conv.id, e)} className="hover:text-mint-ready">
                              <Check size={13} />
                            </button>
                            <button type="button" onClick={cancelRename} className="hover:text-red-400">
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <span className="truncate">{conv.title}</span>
                        )}
                      </div>

                      {!isEditing && (
                        <div
                          className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
                            isActive
                              ? 'opacity-100'
                              : 'opacity-70 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => startRename(conv, e)}
                            title="Rename"
                            aria-label="Rename thread"
                            className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink text-mint-sidebar-muted transition-colors"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(conv.id);
                            }}
                            title="Delete"
                            aria-label="Delete thread"
                            className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-mint-sidebar-hover hover:text-red-400 text-mint-sidebar-muted transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom Utility Navigation & Profile/Engine Stack */}
      <div className="flex flex-col gap-4 pt-4 border-t border-mint-sidebar-border shrink-0">
        <nav aria-label="Workspace utilities" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNav('templates')}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
              activeView === 'templates'
                ? 'bg-mint-sidebar-hover text-mint-sidebar-ink'
                : 'text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink'
            }`}
          >
            <LayoutGrid size={16} className={activeView === 'templates' ? 'text-mint-ready' : ''} />
            <span>Templates</span>
          </button>

          {!isDemo && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                activeView === 'admin'
                  ? 'bg-mint-sidebar-hover text-mint-sidebar-ink'
                  : 'text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink'
              }`}
            >
              <Settings size={16} className={activeView === 'admin' ? 'text-mint-ready' : ''} />
              <span>Admin &amp; Devices</span>
            </button>
          )}

          <a
            href="https://layyzee.github.io/"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink transition-colors"
          >
            <ExternalLink size={16} />
            <span>Portfolio</span>
          </a>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-xs font-medium text-mint-sidebar-muted hover:bg-mint-sidebar-hover hover:text-mint-sidebar-ink transition-colors text-left"
            >
              <Lock size={16} />
              <span>Lock Instance</span>
            </button>
          )}
        </nav>

        {/* User & Engine Identity */}
        <div className="pt-3 border-t border-mint-sidebar-border flex flex-col gap-2.5 px-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-mint-emerald text-mint-on-emerald font-display text-xs font-semibold shrink-0">
              B
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-mint-sidebar-ink truncate">
                {isDemo ? 'Recruiter Demo' : 'Bala'}
              </span>
              <span className="text-xs text-mint-sidebar-muted truncate font-mono">
                {isDemo ? 'Sandboxed Session' : 'Groq Cloud'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-mint-sidebar-muted font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-mint-ready shrink-0" aria-hidden="true" />
            <span className="truncate">{engineLabel} Ready</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
