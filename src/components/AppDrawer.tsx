'use client';

import { useEffect, useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  DOMAIN_OPTIONS,
  type AnalysisResponse,
  type DomainPreset,
  type SessionMessage,
  type UploadedFileMeta,
} from '@/types/brief';
import { FigmaIcon } from './FigmaIcon';

export interface AuditHistoryItem {
  id: string;
  title: string;
  domain: string;
  readinessScore: number;
  rawRequest?: string;
  uploadedFiles?: UploadedFileMeta[];
  analysis: AnalysisResponse | null;
  messages?: SessionMessage[];
  blockerNotes?: Record<string, string>;
  domainMode?: DomainPreset;
  customDomainHint?: string;
}

export type ProviderPreference =
  | 'auto'
  | 'gemini'
  | `gemini:${string}`
  | 'groq'
  | 'sambanova'
  | 'nvidia'
  | 'openrouter'
  | 'huggingface'
  | 'mistral'
  | 'deepseek';

const GEMINI_MODEL_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
  { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite' },
  { id: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash-Lite Preview' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
  { id: 'gemini-omni-1.2-flash', label: 'Gemini Omni 1.2 Flash' },
  { id: 'gemini-omni-1.1-flash', label: 'Gemini Omni 1.1 Flash' },
  { id: 'gemini-omni-flash-preview', label: 'Gemini Omni Flash Preview' },
  { id: 'gemini-flash-latest', label: 'Gemini Flash Latest' },
  { id: 'gemini-flash-lite-latest', label: 'Gemini Flash-Lite Latest' },
];

interface AppDrawerProps {
  history: AuditHistoryItem[];
  activeHistoryId: string | null;
  onSelectHistory: (item: AuditHistoryItem) => void;
  onRenameHistory?: (id: string, newTitle: string) => void;
  onDeleteHistory?: (id: string) => void;
  onNewAudit: () => void;
  domainMode: DomainPreset;
  onChangeDomainMode: (mode: DomainPreset) => void;
  customDomainHint: string;
  onChangeCustomDomainHint: (hint: string) => void;
  isDomainLocked: boolean;
  providerPreference: ProviderPreference;
  onChangeProviderPreference: (pref: ProviderPreference) => void;
  userEmail: string | null;
  isGuest?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AppDrawer({
  history,
  activeHistoryId,
  onSelectHistory,
  onRenameHistory,
  onDeleteHistory,
  onNewAudit,
  domainMode,
  onChangeDomainMode,
  customDomainHint,
  onChangeCustomDomainHint,
  isDomainLocked,
  providerPreference,
  onChangeProviderPreference,
  userEmail,
  isGuest = false,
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
      className="sticky top-0 h-screen shrink-0 border-r border-[#2E3033] bg-[#161719] flex flex-col justify-between select-none transition-[width] duration-150 ease-out z-40"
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
          onClick={() => {
            setExpanded(true);
            onNewAudit();
          }}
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
            <button
              type="button"
              onClick={() => setExpanded(true)}
              title="Recent Audits"
              className="w-full h-9 px-2.5 rounded-lg flex items-center justify-center text-[#6E7277] hover:text-[#E3E3E3] hover:bg-[#262729] transition-colors"
            >
              <FigmaIcon name="history" className="w-4 h-4" />
            </button>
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
                    <div
                      key={item.id}
                      className={`group/item relative rounded-lg transition-colors border ${
                        active
                          ? 'bg-[#262729] border-[#3C3E42] text-[#E3E3E3]'
                          : 'border-transparent text-[#9AA0A6] hover:bg-[#1E1F20] hover:text-[#E3E3E3]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectHistory(item)}
                        className="w-full text-left px-2.5 py-2 pr-12"
                      >
                        <div className="text-xs font-medium truncate">{item.title}</div>
                        <div className="flex items-center justify-between text-[10px] text-[#6E7277] mt-0.5">
                          <span className="truncate">{item.domain}</span>
                          <span className="font-mono shrink-0 ml-1">{item.readinessScore}%</span>
                        </div>
                      </button>
                      {(onRenameHistory || onDeleteHistory) && (
                        <div className="absolute right-1.5 top-2 flex items-center gap-0.5 opacity-0 group-hover/item:opacity-100 transition-opacity">
                          {onRenameHistory && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = window.prompt('Rename session:', item.title);
                                if (next && next.trim()) {
                                  onRenameHistory(item.id, next.trim());
                                }
                              }}
                              title="Rename session"
                              className="p-1 rounded hover:bg-[#2E3033] text-[#6E7277] hover:text-[#E3E3E3]"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          {onDeleteHistory && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteHistory(item.id);
                              }}
                              title="Delete session"
                              className="p-1 rounded hover:bg-[#2E3033] text-[#6E7277] hover:text-[#F87171]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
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
          onClick={() => {
            if (!expanded) {
              setExpanded(true);
            }
            setSettingsOpen((v) => !v);
          }}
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
                    <option value="auto">Auto (Fastest · Groq → Gemini → NVIDIA)</option>
                    <option value="groq">Groq (gpt-oss-120b)</option>
                    <option value="sambanova">SambaNova (Llama 3.3 70B)</option>
                    <option value="nvidia">NVIDIA NIM (Llama 3.3 70B)</option>
                    <option value="openrouter">OpenRouter (gpt-4o / Free)</option>
                    <option value="huggingface">Hugging Face (Llama 3.3)</option>
                    <option value="mistral">Mistral (mistral-small)</option>
                    <option value="deepseek">DeepSeek (deepseek-chat)</option>
                    <option value="gemini">Gemini (Auto · All Models)</option>
                    <optgroup label="Gemini Models">
                      {GEMINI_MODEL_OPTIONS.map((m) => (
                        <option key={m.id} value={`gemini:${m.id}`}>
                          {m.label} ({m.id})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#9AA0A6]">
                    ▾
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#2E3033]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9AA0A6] truncate">
                    {isGuest ? 'Guest mode (local)' : (userEmail ?? 'Signed in')}
                  </span>
                  {isGuest ? (
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          onSignIn();
                        }}
                        className="text-[#8AB4F8] hover:underline font-medium cursor-pointer"
                      >
                        Sign in
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          onSignOut();
                        }}
                        className="text-[#9AA0A6] hover:text-[#E3E3E3] hover:underline font-medium cursor-pointer"
                      >
                        Exit
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onSignOut();
                      }}
                      className="text-[#F87171] hover:underline font-medium shrink-0 ml-2 cursor-pointer"
                    >
                      Log out
                    </button>
                  )}
                </div>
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
