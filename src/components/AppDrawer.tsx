'use client';

import { useEffect, useRef, useState } from 'react';
import {
  DOMAIN_OPTIONS,
  type AnalysisResponse,
  type DomainPreset,
  type SessionMessage,
} from '@/types/brief';
import { FigmaIcon } from './FigmaIcon';

export interface AuditHistoryItem {
  id: string;
  title: string;
  domain: string;
  readinessScore: number;
  analysis: AnalysisResponse;
  messages?: SessionMessage[];
  domainMode?: DomainPreset;
  customDomainHint?: string;
}

export type ProviderPreference =
  | 'auto'
  | 'gemini'
  | 'groq'
  | 'sambanova'
  | 'nvidia'
  | 'openrouter'
  | 'huggingface'
  | 'mistral'
  | 'deepseek';

interface AppDrawerProps {
  history: AuditHistoryItem[];
  activeHistoryId: string | null;
  onSelectHistory: (item: AuditHistoryItem) => void;
  onNewAudit: () => void;
  domainMode: DomainPreset;
  onChangeDomainMode: (mode: DomainPreset) => void;
  customDomainHint: string;
  onChangeCustomDomainHint: (hint: string) => void;
  isDomainLocked: boolean;
  providerPreference: ProviderPreference;
  onChangeProviderPreference: (pref: ProviderPreference) => void;
  userEmail: string | null;
  onReplayOnboarding: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AppDrawer({
  history,
  activeHistoryId,
  onSelectHistory,
  onNewAudit,
  domainMode,
  onChangeDomainMode,
  customDomainHint,
  onChangeCustomDomainHint,
  isDomainLocked,
  providerPreference,
  onChangeProviderPreference,
  userEmail,
  onReplayOnboarding,
  onSignIn,
  onSignOut,
}: AppDrawerProps) {
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(248);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resizingRef = useRef(false);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.min(340, Math.max(200, e.clientX));
      setWidth(next);
    };
    const onMouseUp = () => {
      resizingRef.current = false;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  return (
    <aside
      data-tour="app-drawer"
      style={{ width: expanded ? `${width}px` : '56px' }}
      className="relative shrink-0 border-r border-[#2E3033] bg-[#161719] flex flex-col justify-between select-none transition-[width] duration-150 ease-out z-40"
    >
      {/* Top Section */}
      <div className="flex flex-col gap-1 p-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          className="h-9 px-2.5 rounded-lg flex items-center gap-3 text-[#9AA0A6] hover:text-[#E3E3E3] hover:bg-[#262729] transition-colors"
        >
          <FigmaIcon name="menu" className="w-4 h-4 shrink-0" />
          {expanded && <span className="text-xs font-medium truncate">Workspace</span>}
        </button>

        <button
          type="button"
          onClick={onNewAudit}
          title="New Audit"
          className="h-9 px-2.5 rounded-lg flex items-center gap-3 text-[#E3E3E3] bg-[#1E1F20] hover:bg-[#262729] border border-[#2E3033] transition-colors"
        >
          <FigmaIcon name="plus" className="w-4 h-4 shrink-0" />
          {expanded && <span className="text-xs font-medium truncate">New Audit</span>}
        </button>

        {/* Recent Audits */}
        <div className="mt-3">
          {expanded ? (
            <div className="px-2.5 pb-1.5 flex items-center gap-2 text-[10px] uppercase tracking-wider text-[#6E7277]">
              <FigmaIcon name="history" className="w-3 h-3" />
              <span>Recent Audits</span>
            </div>
          ) : (
            <div
              title="Recent Audits"
              className="h-8 flex items-center justify-center text-[#6E7277]"
            >
              <FigmaIcon name="history" className="w-4 h-4" />
            </div>
          )}

          {expanded && (
            <div className="space-y-1 max-h-[calc(100vh-240px)] overflow-y-auto">
              {history.length === 0 ? (
                <p className="px-2.5 py-2 text-[11px] text-[#6E7277]">
                  No audits in this session yet.
                </p>
              ) : (
                history.map((item) => {
                  const active = item.id === activeHistoryId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectHistory(item)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors border ${
                        active
                          ? 'bg-[#262729] border-[#3C3E42] text-[#E3E3E3]'
                          : 'border-transparent text-[#9AA0A6] hover:bg-[#1E1F20] hover:text-[#E3E3E3]'
                      }`}
                    >
                      <div className="text-xs font-medium truncate">{item.title}</div>
                      <div className="flex items-center justify-between text-[10px] text-[#6E7277] mt-0.5">
                        <span className="truncate">{item.domain}</span>
                        <span className="font-mono shrink-0 ml-1">{item.readinessScore}%</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Settings Section */}
      <div className="relative p-2 border-t border-[#2E3033]">
        <button
          type="button"
          data-tour="settings-trigger"
          onClick={() => setSettingsOpen((v) => !v)}
          title="Settings"
          className={`w-full h-9 px-2.5 rounded-lg flex items-center gap-3 transition-colors cursor-pointer ${
            settingsOpen
              ? 'bg-[#262729] text-[#E3E3E3]'
              : 'text-[#9AA0A6] hover:text-[#E3E3E3] hover:bg-[#262729]'
          }`}
        >
          <FigmaIcon name="settings" className="w-4 h-4 shrink-0" />
          {expanded && <span className="text-xs font-medium truncate">Settings</span>}
        </button>

        {/* Settings Popover */}
        {settingsOpen && (
          <div className="absolute left-full bottom-2 ml-2 w-80 rounded-xl border border-[#3C3E42] bg-[#1E1F20] p-4 shadow-2xl z-50 animate-br-step-forward">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E3E3E3]">
                Audit Settings
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-[#9AA0A6] hover:text-[#E3E3E3]"
                aria-label="Close settings"
              >
                <FigmaIcon name="close" className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-[#9AA0A6] mb-1.5">
                  Domain Detection Mode
                </label>
                <div className="relative">
                  <select
                    aria-label="Domain detection mode"
                    value={domainMode}
                    disabled={isDomainLocked}
                    onChange={(e) => onChangeDomainMode(e.target.value as DomainPreset)}
                    className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] truncate disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-[#44474A]"
                  >
                    {DOMAIN_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#9AA0A6]">
                    ▾
                  </span>
                </div>
                {domainMode === 'AUTO' && (
                  <div className="mt-2">
                    <input
                      type="text"
                      aria-label="Custom vertical hint"
                      value={customDomainHint}
                      disabled={isDomainLocked}
                      onChange={(e) => onChangeCustomDomainHint(e.target.value)}
                      placeholder="Optional vertical (e.g. 3D Motion, Photography)"
                      className="w-full px-3 py-1.5 rounded-lg text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] placeholder:text-[#6E7277] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-[#44474A]"
                    />
                  </div>
                )}
                {isDomainLocked && (
                  <p className="text-[10px] text-[#6E7277] mt-1.5">
                    Locked during an active audit. Click <span className="text-[#E3E3E3]">New Audit</span> to change domain.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-[#9AA0A6] mb-1.5">
                  AI Provider & Failover
                </label>
                <div className="relative">
                  <select
                    aria-label="AI provider preference"
                    value={providerPreference}
                    onChange={(e) => onChangeProviderPreference(e.target.value as ProviderPreference)}
                    className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] truncate focus:outline-none focus:border-[#44474A]"
                  >
                    <option value="auto">Auto (Fastest · Groq → SambaNova → Gemini)</option>
                    <option value="groq">Groq (gpt-oss-120b)</option>
                    <option value="sambanova">SambaNova (Llama 3.3 70B)</option>
                    <option value="nvidia">NVIDIA NIM (Llama 3.3 70B)</option>
                    <option value="openrouter">OpenRouter (gpt-4o / Free)</option>
                    <option value="huggingface">Hugging Face (Llama 3.3)</option>
                    <option value="mistral">Mistral (mistral-small)</option>
                    <option value="deepseek">DeepSeek (deepseek-chat)</option>
                    <option value="gemini">Gemini (gemini-3.8-flash)</option>
                  </select>
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#9AA0A6]">
                    ▾
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#2E3033] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#6E7277] truncate">
                    {userEmail ? userEmail : 'Guest Session'}
                  </span>
                  {userEmail ? (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="text-[#F87171] hover:underline shrink-0 ml-2 cursor-pointer"
                    >
                      Sign out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onSignIn();
                      }}
                      className="text-[#E3E3E3] hover:underline shrink-0 ml-2 cursor-pointer"
                    >
                      Sign in
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onReplayOnboarding();
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg text-[11px] bg-[#131314] hover:bg-[#262729] border border-[#2E3033] text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors"
                >
                  Replay Launch & Onboarding
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Drag-to-resize handle when expanded */}
      {expanded && (
        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize sidebar"
          onMouseDown={() => {
            resizingRef.current = true;
          }}
          className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-[#44474A] transition-colors"
        />
      )}
    </aside>
  );
}
