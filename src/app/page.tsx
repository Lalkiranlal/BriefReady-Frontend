'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth, initFirebaseAnalytics } from '@/lib/firebase';
import { loadUserSessions, saveUserSession, type StoredAuditSession } from '@/lib/sessions';
import {
  type AnalysisResponse,
  type DomainPreset,
  type DynamicRoleLens,
  type EditableBrief,
  type SessionMessage,
} from '@/types/brief';
import { getApiUrl } from '@/lib/api';
import { BriefReadyLoader, BriefReadyLogo } from '@/components/BriefReadyLogo';
import { OnboardingFlow } from '@/components/OnboardingFlow';
import { ANALYSIS_TOUR_STEPS, SpotlightTour, type TourStep } from '@/components/SpotlightTour';
import { FigmaIcon, type FigmaIconName } from '@/components/FigmaIcon';
import { AppDrawer, type AuditHistoryItem, type ProviderPreference } from '@/components/AppDrawer';
import { SourceViewer } from '@/components/SourceViewer';
import { RoadblockerRadar } from '@/components/RoadblockerRadar';
import { ScopeAuditTab } from '@/components/ScopeAuditTab';
import { ProjectPlanTab } from '@/components/ProjectPlanTab';
import { ClientQuestionsTab } from '@/components/ClientQuestionsTab';
import { EditableBriefTab } from '@/components/EditableBriefTab';

type TabKey = 'audit' | 'plan' | 'questions' | 'brief';

export default function HomePage() {
  const [isBooting, setIsBooting] = useState(true);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<0 | 1 | 2>(0);
  const [showTour, setShowTour] = useState(false);
  const [showAnalysisTour, setShowAnalysisTour] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [rawRequest, setRawRequest] = useState<string>('');
  const [sampleId, setSampleId] = useState<string | undefined>(undefined);
  const [domainMode, setDomainMode] = useState<DomainPreset>('AUTO');
  const [customDomainHint, setCustomDomainHint] = useState<string>('');
  const [providerPreference, setProviderPreference] = useState<ProviderPreference>('auto');
  const [enabledLensIds, setEnabledLensIds] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isChatting, setIsChatting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<AuditHistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [sessionMessages, setSessionMessages] = useState<SessionMessage[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>('audit');
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);

  useEffect(() => {
    const savedDomain = window.localStorage.getItem('briefready_domain') as DomainPreset | null;
    if (savedDomain) setDomainMode(savedDomain);

    void initFirebaseAnalytics();

    let authReady = false;
    let minDelayDone = false;

    const finishBootIfReady = () => {
      if (authReady && minDelayDone) {
        setIsBooting(false);
      }
    };

    const unsub = onAuthStateChanged(getFirebaseAuth(), (user) => {
      setCurrentUser(user);

      void loadUserSessions(user?.uid ?? null).then((sessions) => {
        setHistory(
          sessions.map((s) => ({
            id: s.id,
            title: s.title,
            domain: s.domain,
            readinessScore: s.readinessScore,
            analysis: s.analysis,
            messages: s.messages,
            domainMode: s.domainMode,
            customDomainHint: s.customDomainHint,
          }))
        );
      });

      if (!authReady) {
        authReady = true;
        const savedOnboarded = window.localStorage.getItem('briefready_onboarded') === 'true';
        const isGuestSession = window.sessionStorage.getItem('briefready_guest_session') === 'true';
        const savedTourDone = window.localStorage.getItem('briefready_tour_done') === 'true';

        // Authenticated users enter workspace only if they completed onboarding;
        // guests stay in workspace only for their active tab session.
        const shouldEnterWorkspace = Boolean((user && savedOnboarded) || isGuestSession);
        setHasOnboarded(shouldEnterWorkspace);
        if (shouldEnterWorkspace && !savedTourDone) {
          setShowTour(true);
        }
        finishBootIfReady();
      }
    });

    const timer = setTimeout(() => {
      minDelayDone = true;
      finishBootIfReady();
    }, 650);

    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, []);

  const handleNewAudit = () => {
    setRawRequest('');
    setSampleId(undefined);
    setAnalysis(null);
    setEnabledLensIds([]);
    setActiveHistoryId(null);
    setSessionMessages([]);
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);
    setActiveTab('audit');
  };

  const handleSelectHistory = (item: AuditHistoryItem) => {
    setRawRequest(item.analysis.rawRequest);
    setAnalysis(item.analysis);
    setEnabledLensIds(item.analysis.activeLenses.map((l) => l.id));
    setActiveHistoryId(item.id);
    setSessionMessages(item.messages ?? []);
    if (item.domainMode) setDomainMode(item.domainMode);
    if (item.customDomainHint !== undefined) setCustomDomainHint(item.customDomainHint);
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);
  };

  const runAnalysis = async (
    requestText: string,
    incomingMessages: SessionMessage[],
    existingSessionId: string | null,
    isAppend = false
  ) => {
    setIsAnalyzing(true);
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);

    try {
      const res = await fetch(getApiUrl('/api/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawRequest: requestText,
          domainMode,
          customDomainHint: customDomainHint.trim() || undefined,
          providerPreference,
          sampleId: isAppend ? undefined : sampleId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to analyze request.');
        return;
      }
      const result = data as AnalysisResponse;
      setAnalysis(result);
      setEnabledLensIds(result.activeLenses.map((l) => l.id));

      const finalMessages: SessionMessage[] = isAppend
        ? [
            ...incomingMessages,
            {
              id: `msg-${Date.now()}-assistant`,
              role: 'assistant',
              kind: 'update',
              readinessScore: result.readinessScore,
              content: `Updated Readiness to ${result.readinessScore}% (${result.readinessLabel}) · ${result.roadblockers.length} blocker${result.roadblockers.length === 1 ? '' : 's'} remaining.`,
              timestamp: Date.now(),
            },
          ]
        : incomingMessages;

      setSessionMessages(finalMessages);

      const sessionId = existingSessionId || `session-${Date.now()}`;
      const newEntry: AuditHistoryItem = {
        id: sessionId,
        title: result.brief.projectTitle || 'Untitled Audit',
        domain: result.detectedDomain,
        readinessScore: result.readinessScore,
        analysis: result,
        messages: finalMessages,
        domainMode,
        customDomainHint: customDomainHint.trim() || undefined,
      };
      setHistory((prev) => [newEntry, ...prev.filter((h) => h.id !== sessionId)]);
      setActiveHistoryId(sessionId);

      const stored: StoredAuditSession = {
        id: sessionId,
        title: newEntry.title,
        domain: newEntry.domain,
        domainMode,
        customDomainHint: customDomainHint.trim() || undefined,
        readinessScore: result.readinessScore,
        rawRequest: requestText,
        messages: finalMessages,
        analysis: result,
        updatedAt: Date.now(),
      };
      void saveUserSession(currentUser?.uid ?? null, stored);

      if (window.localStorage.getItem('briefready_analysis_tour_done') !== 'true') {
        setShowTour(false);
        setActiveTab('audit');
        setShowAnalysisTour(true);
      }
    } catch {
      setError('Network error while contacting /api/analyze.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    const initialMessages: SessionMessage[] = [
      {
        id: `msg-${Date.now()}-initial`,
        role: 'user',
        kind: 'initial',
        content: rawRequest,
        timestamp: Date.now(),
      },
    ];
    await runAnalysis(rawRequest, initialMessages, activeHistoryId, false);
  };

  const handleAppendContext = async (appendText: string) => {
    const userMsg: SessionMessage = {
      id: `msg-${Date.now()}-user`,
      role: 'user',
      kind: 'append',
      content: appendText,
      timestamp: Date.now(),
    };
    const nextMessages: SessionMessage[] = [...sessionMessages, userMsg];
    setSessionMessages(nextMessages);
    setIsChatting(true);
    setError(null);

    try {
      const chatRes = await fetch(getApiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: appendText,
          rawRequest,
          analysis,
          history: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          providerPreference,
        }),
      });
      const chatData = (await chatRes.json()) as {
        reply?: string;
        shouldReanalyze?: boolean;
        error?: string;
      };

      const botReplyText =
        chatRes.ok && chatData.reply
          ? chatData.reply
          : chatData.error || 'I noted that update.';

      const botMsg: SessionMessage = {
        id: `msg-${Date.now()}-bot`,
        role: 'assistant',
        kind: 'update',
        content: botReplyText,
        timestamp: Date.now(),
      };
      const withBotReply = [...nextMessages, botMsg];
      setSessionMessages(withBotReply);
      setIsChatting(false);

      if (chatData.shouldReanalyze) {
        const updatedRequest = rawRequest.trim()
          ? `${rawRequest.trim()}\n\n--- Follow-up Update ---\n${appendText}`
          : appendText;
        setRawRequest(updatedRequest);
        setSampleId(undefined);
        await runAnalysis(updatedRequest, withBotReply, activeHistoryId, true);
      } else if (analysis && activeHistoryId) {
        const stored: StoredAuditSession = {
          id: activeHistoryId,
          title: analysis.brief.projectTitle || 'Untitled Audit',
          domain: analysis.detectedDomain,
          domainMode,
          customDomainHint: customDomainHint.trim() || undefined,
          readinessScore: analysis.readinessScore,
          rawRequest,
          messages: withBotReply,
          analysis,
          updatedAt: Date.now(),
        };
        setHistory((prev) =>
          prev.map((h) => (h.id === activeHistoryId ? { ...h, messages: withBotReply } : h))
        );
        void saveUserSession(currentUser?.uid ?? null, stored);
      }
    } catch {
      setError('Network error while contacting /api/chat.');
    } finally {
      setIsChatting(false);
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

  const activeLenses: DynamicRoleLens[] = analysis?.activeLenses ?? [];
  const isDomainLocked = Boolean(analysis) || isAnalyzing;

  if (isBooting) {
    return <BriefReadyLoader fullscreen label="Loading BriefReady..." />;
  }

  if (!hasOnboarded) {
    return (
      <OnboardingFlow
        initialDomain={domainMode}
        initialStep={onboardingInitialStep}
        currentUser={currentUser}
        onComplete={(selectedDomain, mode) => {
          setDomainMode(selectedDomain);
          window.localStorage.setItem('briefready_domain', selectedDomain);
          if (mode === 'auth') {
            window.localStorage.setItem('briefready_onboarded', 'true');
            window.sessionStorage.removeItem('briefready_guest_session');
          } else {
            window.sessionStorage.setItem('briefready_guest_session', 'true');
            window.localStorage.removeItem('briefready_onboarded');
          }
          setHasOnboarded(true);
          if (window.localStorage.getItem('briefready_tour_done') !== 'true') {
            setShowTour(true);
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#131314] text-[#E3E3E3] animate-br-fade-in">
      {/* Left Collapsible & Resizable App Drawer */}
      <AppDrawer
        history={history}
        activeHistoryId={activeHistoryId}
        onSelectHistory={handleSelectHistory}
        onNewAudit={handleNewAudit}
        domainMode={domainMode}
        onChangeDomainMode={(nextDomain) => {
          setDomainMode(nextDomain);
          window.localStorage.setItem('briefready_domain', nextDomain);
        }}
        customDomainHint={customDomainHint}
        onChangeCustomDomainHint={setCustomDomainHint}
        isDomainLocked={isDomainLocked}
        providerPreference={providerPreference}
        onChangeProviderPreference={setProviderPreference}
        userEmail={currentUser?.email ?? null}
        onReplayOnboarding={() => {
          window.localStorage.removeItem('briefready_onboarded');
          window.localStorage.removeItem('briefready_tour_done');
          window.localStorage.removeItem('briefready_analysis_tour_done');
          window.sessionStorage.removeItem('briefready_guest_session');
          window.sessionStorage.removeItem('briefready_onboarding_step');
          setOnboardingInitialStep(0);
          setHasOnboarded(false);
        }}
        onSignIn={() => {
          window.localStorage.removeItem('briefready_onboarded');
          window.sessionStorage.removeItem('briefready_guest_session');
          window.sessionStorage.setItem('briefready_onboarding_step', '2');
          setOnboardingInitialStep(2);
          setHasOnboarded(false);
        }}
        onSignOut={() => {
          void signOut(getFirebaseAuth());
          window.localStorage.removeItem('briefready_onboarded');
          window.sessionStorage.removeItem('briefready_guest_session');
          window.sessionStorage.setItem('briefready_onboarding_step', '2');
          setOnboardingInitialStep(2);
          setHasOnboarded(false);
        }}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Minimalistic Top Bar */}
        <header className="border-b border-[#2E3033] bg-[#131314]/90 backdrop-blur sticky top-0 z-20">
          <div className="max-w-[1440px] mx-auto px-5 py-2.5 flex items-center justify-between gap-4">
            <BriefReadyLogo className="h-7 w-auto" />

            {analysis && (
              <div className="flex items-center gap-2 flex-wrap">
                {analysis.engagementType && analysis.engagementType !== 'FIXED_PROJECT' && (
                  <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#262729] text-[#8AB4F8] border border-[#3C3E42]">
                    {analysis.engagementType === 'RETAINER_ONGOING' ? 'Retainer' : 'Hourly / Advisory'}
                  </span>
                )}
                <div
                  data-tour="readiness-pill"
                  title={`Model: ${analysis.meta.model}${analysis.meta.cached ? ' (cached)' : ''} · Downgraded quotes: ${analysis.meta.guardrailsDowngradedCount}`}
                  className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E1F20] border border-[#2E3033]"
                >
                  <span className="text-[11px] text-[#9AA0A6]">Readiness</span>
                  <span className={`text-xs font-mono font-semibold ${scoreColor}`}>
                    {analysis.readinessScore}%
                  </span>
                  <span className="text-[11px] text-[#6E7277] hidden sm:inline">
                    · {analysis.readinessLabel}
                  </span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Split-Screen Workbench */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Pane: Source Request & Evidence Highlighter */}
          <div
            data-tour="source-pane"
            className="lg:col-span-5 lg:h-[calc(100vh-105px)] lg:sticky lg:top-[76px] z-30"
          >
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
              auditItems={analysis?.auditItems ?? []}
              questions={analysis?.questions ?? []}
              lenses={activeLenses}
              hasAnalysis={Boolean(analysis)}
              isChatting={isChatting}
              sessionMessages={sessionMessages}
              onAppendContext={handleAppendContext}
            />
          </div>

          {/* Right Pane: Roadblocker Radar + Tabbed Review */}
          <div data-tour="review-pane" className="lg:col-span-7 flex flex-col gap-4">
            {error && (
              <div className="rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-3 text-xs text-[#F87171]">
                {error}
              </div>
            )}

            {isAnalyzing ? (
              <BriefReadyLoader label="Detecting domain & running 5-perspective audit..." />
            ) : !analysis ? (
              <div className="rounded-xl border border-[#2E3033] bg-[#1E1F20] p-10 flex flex-col items-center justify-center text-center min-h-[380px]">
                <BriefReadyLogo className="h-9 w-auto mb-3 opacity-90" />
                <h2 className="text-sm font-medium text-[#E3E3E3] mb-1.5">
                  Adaptive 5-Perspective Review Board
                </h2>
                <p className="text-xs text-[#9AA0A6] max-w-md leading-relaxed">
                  Paste any client inquiry or upload a .docx, .pdf, or .md file. BriefReady
                  auto-detects the freelance vertical and spins up 4 domain specialists plus the
                  Roadblocker Finder.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 animate-br-fade-in">
                <div data-tour="roadblocker-radar">
                  <RoadblockerRadar
                    roadblockers={analysis.roadblockers}
                    lenses={activeLenses}
                    enabledLensIds={enabledLensIds}
                    onJumpToQuestion={handleJumpToQuestion}
                  />
                </div>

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
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${active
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
                <div data-tour={`tab-${activeTab}`} className="pb-8">
                  {activeTab === 'audit' && (
                    <ScopeAuditTab
                      items={analysis.auditItems}
                      lenses={activeLenses}
                      enabledLensIds={enabledLensIds}
                      onHighlightQuote={(q) => setHighlightedQuote(q)}
                    />
                  )}
                  {activeTab === 'plan' && (
                    <ProjectPlanTab
                      tasks={analysis.projectPlan}
                      lenses={activeLenses}
                      enabledLensIds={enabledLensIds}
                      onJumpToQuestion={handleJumpToQuestion}
                    />
                  )}
                  {activeTab === 'questions' && (
                    <ClientQuestionsTab
                      questions={analysis.questions}
                      lenses={activeLenses}
                      enabledLensIds={enabledLensIds}
                      focusedQuestionId={focusedQuestionId}
                    />
                  )}
                  {activeTab === 'brief' && (
                    <EditableBriefTab
                      brief={analysis.brief}
                      questions={analysis.questions}
                      onChangeBrief={handleBriefChange}
                      onRefreshWithAI={handleAnalyze}
                      isRefreshing={isAnalyzing}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {showTour && !showAnalysisTour && (
        <SpotlightTour
          onFinish={() => {
            window.localStorage.setItem('briefready_tour_done', 'true');
            setShowTour(false);
          }}
        />
      )}

      {showAnalysisTour && analysis && (
        <SpotlightTour
          steps={ANALYSIS_TOUR_STEPS}
          onStepChange={(step: TourStep) => {
            if (step.target === 'tab-audit') setActiveTab('audit');
            if (step.target === 'tab-plan') setActiveTab('plan');
            if (step.target === 'tab-questions') setActiveTab('questions');
            if (step.target === 'tab-brief') setActiveTab('brief');
          }}
          onFinish={() => {
            window.localStorage.setItem('briefready_analysis_tour_done', 'true');
            setActiveTab('audit');
            setShowAnalysisTour(false);
          }}
        />
      )}
    </div>
  );
}
