import React, { useState } from 'react';
import { Menu, ArrowRight, FileCheck2, Users, Compass, Terminal, FileText, Mail } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher.jsx';

const TEMPLATES = [
  {
    id: 'audit-story',
    category: 'delivery',
    label: 'Delivery',
    icon: FileCheck2,
    uses: '18×',
    temp: '0.2',
    title: 'Audit a user story',
    description: 'Score Jira tickets against INVEST criteria and generate Gherkin acceptance criteria.',
    prompt: 'Audit a user story against INVEST criteria. Flag any missing negative edge cases, dependencies, or unclear scope, and output clean Given/When/Then Gherkin acceptance criteria.'
  },
  {
    id: 'sprint-retro',
    category: 'delivery',
    label: 'Delivery',
    icon: Users,
    uses: '12×',
    temp: '0.5',
    title: 'Draft a sprint retro',
    description: 'Build a timeboxed 60-minute retrospective agenda with async prompts for distributed squads.',
    prompt: 'Draft a 60-minute sprint retrospective agenda for a distributed engineering squad across India and UK timezones, including warm-up, async reflection prompts, dot-voting, and action-item ownership.'
  },
  {
    id: 'blocker-summary',
    category: 'delivery',
    label: 'Delivery',
    icon: Compass,
    uses: '24×',
    temp: '0.2',
    title: 'Summarize a blocker',
    description: 'Distill raw Slack threads and incident notes into a crisp update with SLA and owner.',
    prompt: 'Summarize this blocker into a concise executive update with: Impact, Root Cause, Owner, Mitigation, and a 48-hour SLA resolution plan.'
  },
  {
    id: 'rfc-brief',
    category: 'engineering',
    label: 'Engineering',
    icon: Terminal,
    uses: '9×',
    temp: '0.3',
    title: 'RFC Architecture Brief',
    description: 'Structure a technical RFC with context, trade-offs table, rollout plan, and rollback triggers.',
    prompt: 'Draft a concise technical RFC brief with: Context, Goals & Non-Goals, Options & Trade-offs table, Rollout Plan, and Rollback Triggers.'
  },
  {
    id: 'cab-notes',
    category: 'engineering',
    label: 'Engineering',
    icon: FileText,
    uses: '14×',
    temp: '0.2',
    title: 'CAB Release Notes',
    description: 'Convert completed sprint tickets into clean Change Advisory Board deployment notes.',
    prompt: 'Generate executive CAB release notes from these completed sprint tickets, covering Summary, Risk Level, Verification Checks, and Rollback Procedure.'
  },
  {
    id: 'stakeholder-email',
    category: 'writing',
    label: 'Writing',
    icon: Mail,
    uses: '11×',
    temp: '0.4',
    title: 'Stakeholder Status Note',
    description: 'Write a calm, clear bi-weekly delivery update for leadership without jargon.',
    prompt: 'Write a crisp, plain-English bi-weekly delivery status email for engineering and product stakeholders covering Progress, Predictability, Active Risks, and Next Sprint Goals.'
  }
];

const FILTERS = [
  { id: 'all', label: `All (${TEMPLATES.length})` },
  { id: 'delivery', label: 'Delivery' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'writing', label: 'Writing' }
];

export default function TemplatesView({ theme, onChangeTheme, onOpenSidebar, onLaunchTemplate }) {
  const [filter, setFilter] = useState('all');

  const visible = filter === 'all' ? TEMPLATES : TEMPLATES.filter((t) => t.category === filter);

  return (
    <div className="flex-1 flex flex-col h-full mint-ambient-bg overflow-hidden min-w-0">
      <header className="px-4 sm:px-8 py-4 border-b border-mint-border flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="p-1.5 rounded-lg border border-mint-border bg-mint-surface text-mint-muted hover:text-mint-ink md:hidden shrink-0"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-base font-semibold text-mint-ink">Templates</h1>
            <span className="text-xs text-mint-muted hidden sm:inline">Saved system prompts</span>
          </div>
        </div>

        <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />
      </header>

      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <div className="max-w-5xl mx-auto w-full flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Template categories" className="flex flex-wrap items-center gap-2">
              {FILTERS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`theme-glass px-3.5 py-1.5 rounded-lg bg-mint-surface border text-xs font-medium transition-colors ${
                      active
                        ? 'border-mint-emerald text-mint-ink'
                        : 'border-mint-border text-mint-muted hover:text-mint-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="font-mono text-xs text-mint-muted">Default: GPT-OSS 120B</span>
          </div>

          <section aria-label="Prompt templates" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {visible.map((tpl) => {
              const Icon = tpl.icon;
              return (
                <article
                  key={tpl.id}
                  className="theme-glass h-full p-5 rounded-2xl bg-mint-surface border border-mint-border hover:border-mint-emerald shadow-sm transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mint-emerald">
                        <Icon size={15} aria-hidden="true" />
                        <span>{tpl.label}</span>
                      </span>
                      <span className="font-mono text-xs text-mint-muted">Used {tpl.uses}</span>
                    </div>
                    <h2 className="font-display text-sm font-semibold text-mint-ink">{tpl.title}</h2>
                    <p className="text-xs text-mint-muted leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="pt-3 border-t border-mint-border flex items-center justify-between">
                    <span className="font-mono text-xs text-mint-muted">temp {tpl.temp}</span>
                    <button
                      type="button"
                      onClick={() => onLaunchTemplate(tpl.prompt)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-mint-ink hover:text-mint-emerald transition-colors"
                    >
                      <span>Launch</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </main>
    </div>
  );
}
