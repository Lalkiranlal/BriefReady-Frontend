'use client';

import { useEffect, useState } from 'react';
import { FigmaIcon, type FigmaIconName } from '@/components/FigmaIcon';
import type { AnalysisResponse, EditableBrief, RolePerspective } from '@/types/brief';
import { BriefReadyLoader, BriefReadyLogo } from '@/components/BriefReadyLogo';
import { SourceViewer } from '@/components/SourceViewer';
import { TeamProfileToggles } from '@/components/RoleLensBar';
import { RoadblockerRadar } from '@/components/RoadblockerRadar';
import { ScopeAuditTab } from '@/components/ScopeAuditTab';
import { ProjectPlanTab } from '@/components/ProjectPlanTab';
import { ClientQuestionsTab } from '@/components/ClientQuestionsTab';
import { EditableBriefTab } from '@/components/EditableBriefTab';

type TabKey = 'audit' | 'plan' | 'questions' | 'brief';

const DEFAULT_ROLES: RolePerspective[] = [
  'UI_UX',
  'FRONTEND',
  'BACKEND',
  'PROJECT_MANAGER',
  'ROADBLOCKER',
];

export default function HomePage() {
  const [isBooting, setIsBooting] = useState(true);
  const [rawRequest, setRawRequest] = useState<string>('');
  const [sampleId, setSampleId] = useState<string | undefined>(undefined);
  const [activeTeamRoles, setActiveTeamRoles] = useState<RolePerspective[]>(DEFAULT_ROLES);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('audit');
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsBooting(false), 950);
    return () => clearTimeout(timer);
  }, []);

  const handleToggleRole = (role: RolePerspective) => {
    setActiveTeamRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== role);
      }
      return [...prev, role];
    });
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${apiBase}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawRequest, activeRoles: activeTeamRoles, sampleId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to analyze request.');
        return;
      }
      setAnalysis(data as AnalysisResponse);
    } catch {
      setError('Network error while contacting /api/analyze.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleJumpToQuestion = (questionId: string) => {
    setActiveTab('questions');
    setFocusedQuestionId(questionId);
    setTimeout(() => {
      const el = document.getElementById(`question-${questionId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleBriefChange = (updated: EditableBrief) => {
    if (!analysis) return;
    setAnalysis({ ...analysis, brief: updated });
  };

  const scoreColor =
    !analysis
      ? 'text-[#9AA0A6]'
      : analysis.readinessScore >= 75
        ? 'text-[#10A37F]'
        : analysis.readinessScore >= 40
          ? 'text-[#F6AD55]'
          : 'text-[#F87171]';

  if (isBooting) {
    return <BriefReadyLoader fullscreen label="Loading BriefReady..." />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#131314] text-[#E3E3E3] animate-br-fade-in">
      {/* Minimalistic Top Bar */}
      <header className="border-b border-[#2E3033] bg-[#131314]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-[1440px] mx-auto px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BriefReadyLogo className="h-7 w-auto" />
            <span className="text-[11px] text-[#6E7277] hidden sm:inline border-l border-[#2E3033] pl-2.5">
              Virtual Review Board
            </span>
          </div>

          <TeamProfileToggles
            activeTeamRoles={activeTeamRoles}
            onToggleRole={handleToggleRole}
          />

          {analysis && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E1F20] border border-[#2E3033]">
              <span className="text-[11px] text-[#9AA0A6]">Readiness</span>
              <span className={`text-xs font-mono font-semibold ${scoreColor}`}>
                {analysis.readinessScore}%
              </span>
              <span className="text-[11px] text-[#6E7277] hidden sm:inline">
                · {analysis.readinessLabel}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Split-Screen Workbench */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Pane: Source Request & Evidence Highlighter */}
        <div className="lg:col-span-5 lg:h-[calc(100vh-105px)] lg:sticky lg:top-[76px]">
          <SourceViewer
            rawRequest={rawRequest}
            onChangeRequest={(val, sid) => {
              setRawRequest(val);
              setSampleId(sid);
            }}
            onAnalyze={handleAnalyze}
            isAnalyzing={isAnalyzing}
            highlightedQuote={highlightedQuote}
            vagueTerms={analysis?.vagueTerms ?? []}
            hasAnalysis={Boolean(analysis)}
          />
        </div>

        {/* Right Pane: Roadblocker Radar + Tabbed Review */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {error && (
            <div className="rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-3 text-xs text-[#F87171]">
              {error}
            </div>
          )}

          {isAnalyzing ? (
            <BriefReadyLoader label="Running 5-perspective Zero-Assumption audit..." />
          ) : !analysis ? (
            <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-10 flex flex-col items-center justify-center text-center min-h-[380px]">
              <BriefReadyLogo className="h-9 w-auto mb-3 opacity-90" />
              <h2 className="text-sm font-medium text-[#E3E3E3] mb-1.5">
                5-Perspective Virtual Review Board
              </h2>
              <p className="text-xs text-[#9AA0A6] max-w-md leading-relaxed">
                Select a sample or paste an unstructured client inquiry on the left, toggle your
                active team lenses above, and run a single-pass Zero-Assumption audit.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4 animate-br-fade-in">
              <RoadblockerRadar
                roadblockers={analysis.roadblockers}
                activeTeamRoles={activeTeamRoles}
                onJumpToQuestion={handleJumpToQuestion}
              />

              {/* Minimalistic Tab Bar */}
              <div className="flex items-center gap-1 border-b border-[#2E3033] overflow-x-auto">
                {(
                  [
                    { key: 'audit', label: 'Scope Audit', icon: 'layers', count: analysis.auditItems.length },
                    { key: 'plan', label: 'AI Project Plan', icon: 'list', count: analysis.projectPlan.length },
                    { key: 'questions', label: 'Client Questions', icon: 'question', count: analysis.questions.length },
                    { key: 'brief', label: 'Editable Brief', icon: 'edit' },
                  ] as Array<{ key: TabKey; label: string; icon: FigmaIconName; count?: number }>
                ).map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#E3E3E3] text-[#E3E3E3]'
                          : 'border-transparent text-[#9AA0A6] hover:text-[#E3E3E3]'
                      }`}
                    >
                      <FigmaIcon name={tab.icon} className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && (
                        <span className="text-[10px] font-mono text-[#6E7277]">{tab.count}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Panel */}
              <div className="pb-8">
                {activeTab === 'audit' && (
                  <ScopeAuditTab
                    items={analysis.auditItems}
                    activeTeamRoles={activeTeamRoles}
                    onHighlightQuote={(q) => setHighlightedQuote(q)}
                  />
                )}
                {activeTab === 'plan' && (
                  <ProjectPlanTab
                    tasks={analysis.projectPlan}
                    activeTeamRoles={activeTeamRoles}
                    onJumpToQuestion={handleJumpToQuestion}
                  />
                )}
                {activeTab === 'questions' && (
                  <ClientQuestionsTab
                    questions={analysis.questions}
                    activeTeamRoles={activeTeamRoles}
                    focusedQuestionId={focusedQuestionId}
                  />
                )}
                {activeTab === 'brief' && (
                  <EditableBriefTab
                    brief={analysis.brief}
                    onChangeBrief={handleBriefChange}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
