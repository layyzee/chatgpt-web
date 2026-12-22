import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Code2,
  Crosshair,
  PenTool,
  Brain,
  Wrench,
  ChevronDown,
  Check,
  X,
  UserCheck
} from 'lucide-react';
import { PERSONAS, saveStoredPersona } from '../utils/personas';

const ICON_MAP = {
  Sparkles,
  Code2,
  Crosshair,
  PenTool,
  Brain,
  Wrench
};

export default function PersonaSelector({ currentPersona, onSelectPersona }) {
  const [isOpen, setIsOpen] = useState(false);
  const [customPrompt, setCustomPrompt] = useState(
    currentPersona.id === 'custom' ? currentPersona.prompt : ''
  );
  const [isEditingCustom, setIsEditingCustom] = useState(false);

  const menuRef = useRef(null);

  useEffect(() => {
    if (currentPersona.id === 'custom' && currentPersona.prompt) {
      setCustomPrompt(currentPersona.prompt);
    }
  }, [currentPersona]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsEditingCustom(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsEditingCustom(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (persona) => {
    if (persona.id === 'custom') {
      setIsEditingCustom(true);
      return;
    }
    setIsEditingCustom(false);
    saveStoredPersona(persona.id);
    onSelectPersona(persona);
    setIsOpen(false);
  };

  const handleSaveCustom = (e) => {
    e.preventDefault();
    if (!customPrompt.trim()) return;
    const customPersona = {
      ...PERSONAS.find((p) => p.id === 'custom'),
      prompt: customPrompt.trim()
    };
    saveStoredPersona('custom', customPrompt.trim());
    onSelectPersona(customPersona);
    setIsEditingCustom(false);
    setIsOpen(false);
  };

  const ActiveIcon = ICON_MAP[currentPersona.icon] || Sparkles;

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title="Change AI Persona"
        className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-mint-border bg-mint-surface hover:bg-mint-wash text-xs text-mint-ink transition-colors shrink-0"
      >
        <ActiveIcon size={14} className="text-mint-emerald shrink-0" />
        <span className="font-medium truncate max-w-[96px] sm:max-w-[140px]">
          {currentPersona.name}
        </span>
        <ChevronDown
          size={13}
          className={`text-mint-muted transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="theme-glass absolute left-0 bottom-full mb-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-mint-border bg-mint-surface p-2 shadow-sm z-50">
          <div className="flex items-center justify-between px-2 pb-2 mb-1.5 border-b border-mint-border/70">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-mint-ink">
              <UserCheck size={14} className="text-mint-emerald" />
              <span>AI Persona</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsEditingCustom(false);
              }}
              aria-label="Close persona menu"
              className="text-mint-muted hover:text-mint-ink hover:bg-mint-wash p-1 rounded-lg transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          {!isEditingCustom ? (
            <div role="listbox" aria-label="Select AI Persona" className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
              {PERSONAS.map((p) => {
                const Icon = ICON_MAP[p.icon] || Sparkles;
                const isSelected = currentPersona.id === p.id;

                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(p)}
                    className={`flex items-start gap-2.5 w-full p-2 rounded-xl text-left transition-colors group border ${
                      isSelected
                        ? 'bg-mint-wash border-mint-emerald/40 text-mint-ink'
                        : 'border-transparent hover:bg-mint-wash/60 text-mint-ink'
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 transition-colors ${
                        isSelected
                          ? 'bg-mint-emerald text-mint-on-emerald'
                          : 'bg-mint-wash text-mint-muted group-hover:text-mint-emerald'
                      }`}
                    >
                      <Icon size={14} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-mint-ink truncate">{p.name}</span>
                        {isSelected && <Check size={13} className="text-mint-emerald shrink-0" />}
                      </div>
                      <p className="text-[11px] text-mint-muted leading-snug mt-0.5">{p.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-1 space-y-2">
              <div className="flex items-center justify-between text-xs text-mint-ink font-medium">
                <span>Custom Persona Prompt</span>
                <button
                  type="button"
                  onClick={() => setIsEditingCustom(false)}
                  className="text-xs text-mint-muted hover:text-mint-ink"
                >
                  ← Back
                </button>
              </div>

              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="e.g. You are an expert Python data scientist specializing in PyTorch and financial modeling..."
                className="w-full h-28 bg-mint-canvas border border-mint-border rounded-xl p-2.5 text-xs text-mint-ink placeholder:text-mint-muted focus:outline-none focus:border-mint-emerald resize-none"
                autoFocus
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditingCustom(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-mint-muted hover:text-mint-ink hover:bg-mint-wash transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="px-3 py-1.5 rounded-lg text-xs bg-mint-emerald hover:bg-mint-emerald-hover text-mint-on-emerald font-medium transition-colors"
                >
                  Save & Apply
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
