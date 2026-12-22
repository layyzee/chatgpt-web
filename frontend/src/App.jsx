import React, { useState, useEffect, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar.jsx';
import ChatView from './components/ChatView.jsx';
import TemplatesView from './components/TemplatesView.jsx';
import AdminView from './components/AdminView.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import AuthScreen from './components/AuthScreen.jsx';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('chatgpt_token') || '');
  const [isAuthSetup, setIsAuthSetup] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [slowAuth, setSlowAuth] = useState(false);
  const [swUpdateReady, setSwUpdateReady] = useState(() => Boolean(window.__balagptSwUpdateReady));
  const [lastError, setLastError] = useState(null);

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('balagpt_theme');
    return ['light', 'dark', 'night', 'pastel', 'glass'].includes(saved) ? saved : 'light';
  });

  const [activeView, setActiveView] = useState('chat'); // 'chat' | 'templates' | 'admin'
  const [draftPrompt, setDraftPrompt] = useState('');
  const [cmdkOpen, setCmdkOpen] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSearchingWeb, setIsSearchingWeb] = useState(false);
  const [models, setModels] = useState([
    { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq Cloud)' }
  ]);
  const [selectedModel, setSelectedModel] = useState('openai/gpt-oss-120b');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const abortControllerRef = useRef(null);
  const lastFailedRequestRef = useRef(null);

  // Show cold-start hint if initial auth check takes >3s (e.g. Render free tier wake-up)
  useEffect(() => {
    if (!checkingAuth) {
      setSlowAuth(false);
      return;
    }
    const timer = setTimeout(() => setSlowAuth(true), 3000);
    return () => clearTimeout(timer);
  }, [checkingAuth]);

  // Listen for Service Worker controllerchange update notifications from main.jsx
  useEffect(() => {
    const onUpdateReady = () => setSwUpdateReady(true);
    window.addEventListener('balagpt:sw-update-ready', onUpdateReady);
    return () => window.removeEventListener('balagpt:sw-update-ready', onUpdateReady);
  }, []);

  // Persist 5-mode theme across all 5 views
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('balagpt_theme', theme);
  }, [theme]);

  const authFetch = async (url, options = {}) => {
    const headers = {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      localStorage.removeItem('chatgpt_token');
      setToken('');
      setIsAuthenticated(false);
    }
    return res;
  };

  useEffect(() => {
    checkAuthStatus();
  }, [token]);

  const checkAuthStatus = async () => {
    setCheckingAuth(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch('/api/auth/status', { headers });
      if (res.ok) {
        const data = await res.json();
        setIsAuthSetup(data.isSetup);
        setIsAuthenticated(data.authenticated);
        setIsDemo(!!data.isDemo);
        if (data.authenticated) {
          fetchConversations();
          fetchModels();
        }
      }
    } catch (err) {
      console.error('Error checking auth:', err);
    } finally {
      setCheckingAuth(false);
    }
  };

  const handleAuthSuccess = (newToken, demoFlag = false) => {
    localStorage.setItem('chatgpt_token', newToken);
    setToken(newToken);
    setIsAuthenticated(true);
    setIsAuthSetup(true);
    setIsDemo(!!demoFlag);
    setActiveView('chat');
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    localStorage.removeItem('chatgpt_token');
    setToken('');
    setIsAuthenticated(false);
    setIsDemo(false);
    setConversations([]);
    setMessages([]);
    setActiveId(null);
    setActiveView('chat');
  };

  const fetchConversations = async () => {
    try {
      const res = await authFetch('/api/conversations');
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  };

  const fetchModels = async () => {
    try {
      const res = await authFetch('/api/models');
      if (res.ok) {
        const data = await res.json();
        if (data.models && data.models.length > 0) {
          setModels(data.models);
          setSelectedModel((prev) =>
            data.models.some((m) => m.id === prev) ? prev : data.models[0].id
          );
        }
      }
    } catch (err) {
      console.error('Failed to load models:', err);
    }
  };

  const handleSelectConversation = async (id) => {
    if (isGenerating) handleStop();
    setLastError(null);
    lastFailedRequestRef.current = null;
    setActiveView('chat');
    setActiveId(id);
    try {
      const res = await authFetch(`/api/conversations/${id}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  };

  const handleNewChat = () => {
    if (isGenerating) handleStop();
    setLastError(null);
    lastFailedRequestRef.current = null;
    setActiveView('chat');
    setActiveId(null);
    setMessages([]);
  };

  const handleLaunchTemplate = (prompt) => {
    if (isGenerating) handleStop();
    setActiveId(null);
    setMessages([]);
    setDraftPrompt(prompt);
    setActiveView('chat');
  };

  // Global Cmd+K / Ctrl+K Command Palette shortcut
  useEffect(() => {
    if (!isAuthenticated) return;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthenticated]);

  const handleClearDraft = useCallback(() => setDraftPrompt(''), []);

  const handleDeleteConversation = async (id) => {
    try {
      await authFetch(`/api/conversations/${id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  const handleRenameConversation = async (id, newTitle) => {
    try {
      await authFetch(`/api/conversations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle })
      });
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c)));
    } catch (err) {
      console.error('Failed to rename conversation:', err);
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setIsSearchingWeb(false);
  };

  const handleSend = async (text, options = {}) => {
    if (isGenerating || !text.trim()) return;

    let convId = activeId;

    if (!convId) {
      convId = crypto.randomUUID();
      setActiveId(convId);
      const optimisticTitle = text.replace(/\s+/g, ' ').trim().slice(0, 48) || 'New Chat';
      const newConv = { id: convId, title: optimisticTitle, created_at: Date.now() };
      setConversations((prev) => [newConv, ...prev]);
    }

    const userMsg = { id: crypto.randomUUID(), role: 'user', content: text };
    const initialAssistantMsg = { id: crypto.randomUUID(), role: 'assistant', content: '' };
    setMessages((prev) => [...prev, userMsg, initialAssistantMsg]);
    setLastError(null);
    lastFailedRequestRef.current = null;
    setIsGenerating(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accumulated = '';
    let sources = null;

    try {
      const res = await authFetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: convId,
          message: text,
          model: selectedModel,
          webSearch: !!options.webSearch,
          systemPrompt: options.systemPrompt || undefined
        }),
        signal: controller.signal
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || `Server returned error: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter((line) => line.startsWith('data: '));

        for (const line of lines) {
          const payload = line.replace('data: ', '').trim();
          if (payload === '[DONE]') break;

          let parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            continue;
          }

          if (parsed.searching) setIsSearchingWeb(true);
          if (parsed.searchResultsCount !== undefined) setIsSearchingWeb(false);
          if (Array.isArray(parsed.searchSources)) {
            setIsSearchingWeb(false);
            sources = parsed.searchSources;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { ...next[next.length - 1], sources };
              return next;
            });
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.chunk) {
            setIsSearchingWeb(false);
            accumulated += parsed.chunk;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = {
                ...next[next.length - 1],
                content: accumulated,
                ...(sources ? { sources } : {})
              };
              return next;
            });
          }
          if (parsed.titleUpdated) {
            setConversations((prev) =>
              prev.map((c) => (c.id === convId ? { ...c, title: parsed.titleUpdated } : c))
            );
          }
        }
      }
    } catch (err) {
      const wasAborted = err?.name === 'AbortError' || controller.signal.aborted;
      if (wasAborted) {
        if (!accumulated.trim()) {
          setMessages((prev) => prev.filter((m) => m.id !== initialAssistantMsg.id));
        }
      } else {
        const errorMessage = err?.message || 'Could not reach the model.';
        setLastError(errorMessage);
        lastFailedRequestRef.current = { text, options };
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            ...next[next.length - 1],
            content: accumulated.trim()
              ? `${accumulated}\n\n> Error: ${errorMessage}`
              : `Could not reach the model. ${errorMessage}`
          };
          return next;
        });
      }
    } finally {
      setIsGenerating(false);
      setIsSearchingWeb(false);
      abortControllerRef.current = null;
      fetchConversations();
    }
  };

  const handleRegenerate = () => {
    if (isGenerating || messages.length < 2) return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSend(lastUser.content);
    }
  };

  const handleRetry = () => {
    if (isGenerating) return;
    const failed = lastFailedRequestRef.current;
    if (failed) {
      setMessages((prev) => {
        if (
          prev.length >= 2 &&
          prev[prev.length - 1].role === 'assistant' &&
          prev[prev.length - 2].role === 'user'
        ) {
          return prev.slice(0, -2);
        }
        return prev;
      });
      setLastError(null);
      lastFailedRequestRef.current = null;
      handleSend(failed.text, failed.options);
      return;
    }
    handleRegenerate();
  };

  const updateBanner = swUpdateReady ? (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-mint-border bg-mint-surface px-3.5 py-2 text-xs text-mint-ink"
    >
      <span className="font-medium">Update ready</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-lg bg-mint-accent px-2.5 py-1 font-medium text-mint-on-accent hover:bg-mint-accent-hover transition-colors"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={() => setSwUpdateReady(false)}
        aria-label="Dismiss update notice"
        className="text-mint-muted hover:text-mint-ink px-1"
      >
        ×
      </button>
    </div>
  ) : null;

  if (checkingAuth) {
    return (
      <div className="flex min-h-[100dvh] w-screen flex-col items-center justify-center gap-2 px-4 text-center mint-ambient-bg text-mint-muted">
        <div className="text-sm font-mono">Loading BalaGPT...</div>
        {slowAuth && (
          <div className="text-xs text-mint-muted/80">
            Waking up BalaGPT server (~20s on free tier)...
          </div>
        )}
        {updateBanner}
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthScreen
          isSetup={isAuthSetup}
          onAuthSuccess={handleAuthSuccess}
          theme={theme}
          onChangeTheme={setTheme}
        />
        {updateBanner}
      </>
    );
  }

  const currentTitle = conversations.find((c) => c.id === activeId)?.title;

  return (
    <div className="flex h-[100dvh] w-screen overflow-hidden bg-mint-canvas text-mint-ink relative">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm md:hidden transition-opacity"
        />
      )}

      <Sidebar
        conversations={conversations}
        activeId={activeId}
        activeView={activeView}
        onNavigate={setActiveView}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConversation}
        onRename={handleRenameConversation}
        selectedModel={selectedModel}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        isDemo={isDemo}
      />

      {activeView === 'templates' ? (
        <TemplatesView
          theme={theme}
          onChangeTheme={setTheme}
          onOpenSidebar={() => setSidebarOpen(true)}
          onLaunchTemplate={handleLaunchTemplate}
        />
      ) : activeView === 'admin' && !isDemo ? (
        <AdminView
          theme={theme}
          onChangeTheme={setTheme}
          onOpenSidebar={() => setSidebarOpen(true)}
          authFetch={authFetch}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          models={models}
          onLogout={handleLogout}
        />
      ) : (
        <ChatView
          messages={messages}
          isGenerating={isGenerating}
          onSend={handleSend}
          onStop={handleStop}
          onRegenerate={handleRegenerate}
          currentTitle={currentTitle}
          selectedModel={selectedModel}
          onOpenSidebar={() => setSidebarOpen(true)}
          onNewChat={handleNewChat}
          isSearchingWeb={isSearchingWeb}
          theme={theme}
          onChangeTheme={setTheme}
          draftPrompt={draftPrompt}
          onClearDraft={handleClearDraft}
          onOpenCommandPalette={() => setCmdkOpen(true)}
          isDemo={isDemo}
          lastError={lastError}
          onRetry={handleRetry}
        />
      )}

      <CommandPalette
        isOpen={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        conversations={conversations}
        models={models}
        selectedModel={selectedModel}
        theme={theme}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onNavigate={setActiveView}
        onSelectModel={setSelectedModel}
        onChangeTheme={setTheme}
        isDemo={isDemo}
      />
      {updateBanner}
    </div>
  );
}
