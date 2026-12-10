'use client';

import { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth, initFirebaseAnalytics } from '@/lib/firebase';
import {
  clearActiveDraftCache,
  deleteUserSession,
  loadActiveDraftCache,
  loadSessionMessages,
  loadUserSessions,
  renameUserSession,
  saveActiveDraftCache,
  saveUserProfile,
  saveUserSession,
  type StoredAuditSession,
} from '@/lib/sessions';
import {
  DIMENSION_LABELS,
  type AnalysisResponse,
  type DomainPreset,
  type DynamicRoleLens,
  type EditableBrief,
  type SessionMessage,
  type UploadedFileMeta,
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

const getTourDoneKey = (uid?: string | null) =>
  uid ? `briefready_tour_done_${uid}` : 'briefready_tour_done';
const getAnalysisTourDoneKey = (uid?: string | null) =>
  uid ? `briefready_analysis_tour_done_${uid}` : 'briefready_analysis_tour_done';

export default function HomePage() {
  const [isBooting, setIsBooting] = useState(true);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<0 | 1 | 2>(0);
  const [showTour, setShowTour] = useState(false);
  const [showAnalysisTour, setShowAnalysisTour] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const effectiveUid = currentUser?.uid ?? (isGuest ? 'guest' : null);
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
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileMeta[]>([]);
  const [sessionMessages, setSessionMessages] = useState<SessionMessage[]>([]);
  const [blockerNotes, setBlockerNotes] = useState<Record<string, string>>({});

  const [activeTab, setActiveTab] = useState<TabKey>('audit');
  const [showReadinessBreakdown, setShowReadinessBreakdown] = useState(false);
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const [leftPaneWidthPct, setLeftPaneWidthPct] = useState<number>(42);
  const [paneOrder, setPaneOrder] = useState<'source-first' | 'review-first'>('source-first');
  const [rightSectionOrder, setRightSectionOrder] = useState<Array<'roadblockers' | 'tabs'>>([
    'roadblockers',
    'tabs',
  ]);
  const [draggedPane, setDraggedPane] = useState<'source' | 'review' | null>(null);
  const [draggedRightSection, setDraggedRightSection] = useState<'roadblockers' | 'tabs' | null>(
    null
  );
  const mainContainerRef = useRef<HTMLElement | null>(null);
  const isResizingSplitRef = useRef(false);

  useEffect(() => {
    // Wake up the Render backend in the background as soon as the app loads.
    fetch(getApiUrl('/api/health')).catch(() => {});
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizingSplitRef.current || !mainContainerRef.current) return;
      const rect = mainContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setLeftPaneWidthPct(Math.min(68, Math.max(28, pct)));
    };
    const onMouseUp = () => {
      isResizingSplitRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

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

      // Reset workspace state before hydrating the signed-in user's own cache & Firestore data
      setRawRequest('');
      setSampleId(undefined);
      setAnalysis(null);
      setEnabledLensIds([]);
      setActiveHistoryId(null);
      setUploadedFiles([]);
      setSessionMessages([]);
      setBlockerNotes({});
      setHistory([]);
      setError(null);

      if (!user) {
        const savedGuest = window.localStorage.getItem('briefready_guest') === 'true';
        const savedOnboarded = window.localStorage.getItem('briefready_onboarded') === 'true';

        if (savedGuest && savedOnboarded) {
          setIsGuest(true);
          const guestDraft = loadActiveDraftCache('guest');
          if (guestDraft) {
            setRawRequest(guestDraft.rawRequest ?? '');
            setUploadedFiles(guestDraft.uploadedFiles ?? []);
            setSessionMessages(guestDraft.messages ?? []);
            setBlockerNotes(guestDraft.blockerNotes ?? {});
            setActiveHistoryId(guestDraft.sessionId ?? null);
            if (guestDraft.domainMode) setDomainMode(guestDraft.domainMode);
            if (guestDraft.customDomainHint !== undefined) {
              setCustomDomainHint(guestDraft.customDomainHint);
            }
            if (guestDraft.analysis) {
              setAnalysis(guestDraft.analysis);
              setEnabledLensIds(guestDraft.analysis.activeLenses.map((l) => l.id));
            }
          }

          void loadUserSessions('guest').then((sessions) => {
            const mapped: AuditHistoryItem[] = sessions.map((s) => ({
              id: s.id,
              title: s.title,
              domain: s.domain,
              readinessScore: s.readinessScore,
              rawRequest: s.rawRequest,
              uploadedFiles: s.uploadedFiles,
              analysis: s.analysis,
              messages: s.messages,
              blockerNotes: s.blockerNotes,
              domainMode: s.domainMode,
              customDomainHint: s.customDomainHint,
            }));
            setHistory(mapped);
          });

          if (!authReady) {
            authReady = true;
            setHasOnboarded(true);
            if (window.localStorage.getItem(getTourDoneKey('guest')) !== 'true') {
              setShowTour(true);
            }
            finishBootIfReady();
          }
          return;
        }

        setIsGuest(false);
        if (!authReady) {
          authReady = true;
          setHasOnboarded(false);
          finishBootIfReady();
        }
        return;
      }

      window.localStorage.removeItem('briefready_guest');
      setIsGuest(false);

      // 1. Hydrate this specific user's local draft cache
      const cachedDraft = loadActiveDraftCache(user.uid);
      if (cachedDraft) {
        setRawRequest(cachedDraft.rawRequest ?? '');
        setUploadedFiles(cachedDraft.uploadedFiles ?? []);
        setSessionMessages(cachedDraft.messages ?? []);
        setBlockerNotes(cachedDraft.blockerNotes ?? {});
        setActiveHistoryId(cachedDraft.sessionId ?? null);
        if (cachedDraft.domainMode) setDomainMode(cachedDraft.domainMode);
        if (cachedDraft.customDomainHint !== undefined) {
          setCustomDomainHint(cachedDraft.customDomainHint);
        }
        if (cachedDraft.analysis) {
          setAnalysis(cachedDraft.analysis);
          setEnabledLensIds(cachedDraft.analysis.activeLenses.map((l) => l.id));
        }
      }

      const savedDom =
        (window.localStorage.getItem('briefready_domain') as DomainPreset | null) ?? 'AUTO';
      void saveUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        domainMode: savedDom,
        updatedAt: Date.now(),
      }).then((res) => {
        if (!res.ok && res.error) {
          setError(`Firestore sync issue: ${res.error}`);
        }
      });

      // 2. Load this user's saved sessions from Firestore
      void loadUserSessions(user.uid).then((sessions) => {
        const mapped: AuditHistoryItem[] = sessions.map((s) => ({
          id: s.id,
          title: s.title,
          domain: s.domain,
          readinessScore: s.readinessScore,
          rawRequest: s.rawRequest,
          uploadedFiles: s.uploadedFiles,
          analysis: s.analysis,
          messages: s.messages,
          blockerNotes: s.blockerNotes,
          domainMode: s.domainMode,
          customDomainHint: s.customDomainHint,
        }));
        setHistory(mapped);

        if (!cachedDraft && mapped.length > 0) {
          const latest = mapped[0];
          setRawRequest(latest.analysis?.rawRequest ?? latest.rawRequest ?? '');
          setUploadedFiles(latest.uploadedFiles ?? []);
          setAnalysis(latest.analysis);
          setEnabledLensIds(latest.analysis?.activeLenses.map((l) => l.id) ?? []);
          setActiveHistoryId(latest.id);
          setSessionMessages(latest.messages ?? []);
          setBlockerNotes(latest.blockerNotes ?? {});
        }
      });

      if (!authReady) {
        authReady = true;
        const savedOnboarded = window.localStorage.getItem('briefready_onboarded') === 'true';
        const savedTourDone =
          window.localStorage.getItem(getTourDoneKey(user?.uid)) === 'true';

        const shouldEnterWorkspace = Boolean(user && savedOnboarded);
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

  // Keep active uploaded doc, chat thread, and analysis cached locally per user across refreshes
  useEffect(() => {
    if (isBooting || !effectiveUid) return;
    if (!rawRequest && uploadedFiles.length === 0 && sessionMessages.length === 0 && !analysis) return;
    saveActiveDraftCache(effectiveUid, {
      sessionId: activeHistoryId,
      rawRequest,
      uploadedFiles,
      messages: sessionMessages,
      blockerNotes,
      analysis,
      domainMode,
      customDomainHint,
      updatedAt: Date.now(),
    });
  }, [
    isBooting,
    effectiveUid,
    activeHistoryId,
    rawRequest,
    uploadedFiles,
    sessionMessages,
    blockerNotes,
    analysis,
    domainMode,
    customDomainHint,
  ]);

  const handleNewAudit = () => {
    clearActiveDraftCache(effectiveUid);
    setRawRequest('');
    setSampleId(undefined);
    setUploadedFiles([]);
    setAnalysis(null);
    setEnabledLensIds([]);
    setActiveHistoryId(null);
    setSessionMessages([]);
    setBlockerNotes({});
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);
    setActiveTab('audit');
  };

  const handleSelectHistory = (item: AuditHistoryItem) => {
    setRawRequest(item.analysis?.rawRequest ?? item.rawRequest ?? '');
    setUploadedFiles(item.uploadedFiles ?? []);
    setAnalysis(item.analysis);
    setEnabledLensIds(item.analysis?.activeLenses.map((l) => l.id) ?? []);
    setActiveHistoryId(item.id);
    setSessionMessages(item.messages ?? []);
    setBlockerNotes(item.blockerNotes ?? {});
    if (item.domainMode) setDomainMode(item.domainMode);
    if (item.customDomainHint !== undefined) setCustomDomainHint(item.customDomainHint);
    setError(null);
    setHighlightedQuote(null);
    setFocusedQuestionId(null);

    if (currentUser?.uid) {
      void loadSessionMessages(currentUser.uid, item.id).then((subMsgs) => {
        if (subMsgs.length > (item.messages?.length ?? 0)) {
          setSessionMessages(subMsgs);
        }
      });
    }
  };

  const handleRenameHistory = (id: string, newTitle: string) => {
    setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, title: newTitle } : h)));
    void renameUserSession(effectiveUid, id, newTitle);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== id));
    void deleteUserSession(effectiveUid, id);
    if (activeHistoryId === id) {
      handleNewAudit();
    }
  };

  const handleFileUploaded = (fileMeta: UploadedFileMeta, extractedText: string) => {
    const nextFiles = [...uploadedFiles.filter((f) => f.filename !== fileMeta.filename), fileMeta];
    const nextRequest = rawRequest.trim() && analysis
      ? `${rawRequest.trim()}\n\n--- Attached File: ${fileMeta.filename} ---\n${extractedText}`
      : extractedText;

    setRawRequest(nextRequest);
    setSampleId(undefined);
    setUploadedFiles(nextFiles);

    const fileMsg: SessionMessage = {
      id: `msg-${Date.now()}-file`,
      role: 'user',
      kind: 'file',
      content: `📎 Uploaded ${fileMeta.filename} (${fileMeta.charCount.toLocaleString()} chars)`,
      timestamp: Date.now(),
    };
    const botPromptMsg: SessionMessage | null = !analysis
      ? {
          id: `msg-${Date.now() + 1}-bot-ready`,
          role: 'assistant',
          kind: 'update',
          content: `📎 Got **${fileMeta.filename}**! Say **"yes"** or click **Run Review** whenever you'd like me to analyze it. ✨`,
          timestamp: Date.now() + 1,
        }
      : null;
    const nextMessages = botPromptMsg
      ? [...sessionMessages, fileMsg, botPromptMsg]
      : [...sessionMessages, fileMsg];
    setSessionMessages(nextMessages);

    const sessionId = activeHistoryId || `session-${Date.now()}`;
    setActiveHistoryId(sessionId);
    const title =
      analysis?.brief.projectTitle ||
      fileMeta.filename.replace(/\.[^.]+$/, '') ||
      'Uploaded Document';

    const stored: StoredAuditSession = {
      id: sessionId,
      title,
      domain: analysis?.detectedDomain ?? 'Uploaded Brief',
      domainMode,
      customDomainHint: customDomainHint.trim() || undefined,
      readinessScore: analysis?.readinessScore ?? 0,
      rawRequest: nextRequest,
      uploadedFiles: nextFiles,
      messages: nextMessages,
      blockerNotes,
      analysis: analysis ?? null,
      updatedAt: Date.now(),
    };

    setHistory((prev) => {
      const rest = prev.filter((h) => h.id !== sessionId);
      return [
        {
          id: sessionId,
          title: stored.title,
          domain: stored.domain,
          readinessScore: stored.readinessScore,
          rawRequest: nextRequest,
          uploadedFiles: nextFiles,
          analysis: stored.analysis,
          messages: nextMessages,
          blockerNotes,
          domainMode,
          customDomainHint: stored.customDomainHint,
        },
        ...rest,
      ];
    });
    void saveUserSession(effectiveUid, stored).then((res) => {
      if (!res.ok && res.error) setError(`Firestore save issue: ${res.error}`);
    });
  };

  const handleRemoveUploadedFile = (fileId: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const runAnalysis = async (
    requestText: string,
    incomingMessages: SessionMessage[],
    existingSessionId: string | null,
    isAppend = false,
    forceRefresh = false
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
          forceRefresh,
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

      const extraMessages: SessionMessage[] = [];
      if (isAppend) {
        extraMessages.push({
          id: `msg-${Date.now()}-assistant`,
          role: 'assistant',
          kind: 'update',
          readinessScore: result.readinessScore,
          content: `✨ Updated Readiness to ${result.readinessScore}% (${result.readinessLabel}) · ${result.roadblockers.length} blocker${result.roadblockers.length === 1 ? '' : 's'} remaining.`,
          timestamp: Date.now(),
        });
      }
      const alreadyAskedDoubt = incomingMessages.some(
        (m) => m.id.endsWith('-doubt') || m.content.includes("not sure this is a project brief")
      );
      if (result.isValidBrief === false && !isAppend && !alreadyAskedDoubt) {
        extraMessages.push({
          id: `msg-${Date.now()}-doubt`,
          role: 'assistant',
          kind: 'update',
          content: `🤔 Hmm, I'm not sure this is a project brief! It looks like ${result.nonBriefReason || "it doesn't mention any deliverables, scope, or project details"}. Did you upload the right document, or would you like me to focus on a specific part of it? 📄`,
          timestamp: Date.now() + 1,
        });
      }

      const finalMessages: SessionMessage[] = [...incomingMessages, ...extraMessages];

      setSessionMessages(finalMessages);

      const sessionId = existingSessionId || `session-${Date.now()}`;
      const newEntry: AuditHistoryItem = {
        id: sessionId,
        title: result.brief.projectTitle || 'Untitled Audit',
        domain: result.detectedDomain,
        readinessScore: result.readinessScore,
        rawRequest: requestText,
        uploadedFiles,
        analysis: result,
        messages: finalMessages,
        blockerNotes,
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
        uploadedFiles,
        messages: finalMessages,
        blockerNotes,
        analysis: result,
        updatedAt: Date.now(),
      };
      void saveUserSession(effectiveUid, stored).then((saveRes) => {
        if (!saveRes.ok && saveRes.error) {
          setError(`Firestore save issue: ${saveRes.error}`);
        }
      });

      if (
        window.localStorage.getItem(getAnalysisTourDoneKey(effectiveUid)) !== 'true'
      ) {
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
      const compactAnalysis = analysis
        ? {
            detectedDomain: analysis.detectedDomain,
            isValidBrief: analysis.isValidBrief,
            nonBriefReason: analysis.nonBriefReason,
            readinessScore: analysis.readinessScore,
            readinessLabel: analysis.readinessLabel,
            roadblockers: analysis.roadblockers,
            questions: analysis.questions,
          }
        : null;

      const pastSessionsContext = history
        .filter((h) => h.id !== activeHistoryId)
        .slice(0, 4)
        .map((h) => ({
          title: h.title,
          domain: h.domain,
          readinessScore: h.readinessScore,
          constraints: h.analysis?.brief.constraintsOrFormats,
        }));

      const chatRes = await fetch(getApiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: appendText,
          rawRequest,
          uploadedFiles: uploadedFiles.map((f) => ({
            filename: f.filename,
            ext: f.ext,
            charCount: f.charCount,
          })),
          blockerNotes,
          pastSessionsContext,
          analysis: compactAnalysis,
          history: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          providerPreference,
        }),
      });
      const rawText = await chatRes.text();
      let chatData: {
        reply?: string;
        shouldReanalyze?: boolean;
        reanalyzeMode?: 'none' | 'append' | 'full_chat';
        error?: string;
      } = {};
      try {
        chatData = JSON.parse(rawText) as typeof chatData;
      } catch {
        chatData = {
          error: `HTTP ${chatRes.status}: ${rawText.slice(0, 140) || 'Invalid response from /api/chat'}`,
        };
      }

      if (!chatRes.ok) {
        setError(chatData.error || `Chat failed with HTTP ${chatRes.status}.`);
        return;
      }

      const botReplyText =
        chatRes.ok && chatData.reply
          ? chatData.reply
          : chatData.error || '✨ I noted that update!';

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
        let updatedRequest = rawRequest.trim();
        if (chatData.reanalyzeMode === 'full_chat') {
          const extraNotes = nextMessages
            .filter((m) => m.role === 'user' && m.kind !== 'initial')
            .map((m) => m.content.trim())
            .filter((txt) => txt && !updatedRequest.includes(txt));
          if (extraNotes.length > 0) {
            updatedRequest = updatedRequest
              ? `${updatedRequest}\n\n--- Chat Context Updates ---\n${extraNotes.join('\n')}`
              : extraNotes.join('\n');
          }
        } else {
          updatedRequest = updatedRequest
            ? `${updatedRequest}\n\n--- Follow-up Update ---\n${appendText}`
            : appendText;
        }
        setRawRequest(updatedRequest);
        setSampleId(undefined);
        await runAnalysis(updatedRequest, withBotReply, activeHistoryId, true, true);
      } else {
        const sessionId = activeHistoryId || `session-${Date.now()}`;
        const title =
          analysis?.brief.projectTitle ||
          (rawRequest.trim().split('\n')[0]?.slice(0, 48) || 'Chat Session');
        const stored: StoredAuditSession = {
          id: sessionId,
          title,
          domain: analysis?.detectedDomain ?? 'General Session',
          domainMode,
          customDomainHint: customDomainHint.trim() || undefined,
          readinessScore: analysis?.readinessScore ?? 0,
          rawRequest,
          uploadedFiles,
          messages: withBotReply,
          blockerNotes,
          analysis: analysis ?? null,
          updatedAt: Date.now(),
        };
        setActiveHistoryId(sessionId);
        setHistory((prev) => {
          const exists = prev.some((h) => h.id === sessionId);
          if (exists) {
            return prev.map((h) =>
              h.id === sessionId
                ? { ...h, messages: withBotReply, rawRequest, analysis: analysis ?? null }
                : h
            );
          }
          return [
            {
              id: sessionId,
              title: stored.title,
              domain: stored.domain,
              readinessScore: stored.readinessScore,
              rawRequest,
              analysis: stored.analysis,
              messages: withBotReply,
              blockerNotes,
              domainMode,
              customDomainHint: stored.customDomainHint,
            },
            ...prev,
          ];
        });
        void saveUserSession(effectiveUid, stored).then((saveRes) => {
        if (!saveRes.ok && saveRes.error) {
          setError(`Firestore save issue: ${saveRes.error}`);
        }
      });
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

  const handleSaveBlockerNote = (blockerTitle: string, note: string) => {
    const nextNotes = { ...blockerNotes };
    if (note) {
      nextNotes[blockerTitle] = note;
    } else {
      delete nextNotes[blockerTitle];
    }
    setBlockerNotes(nextNotes);

    if (analysis && activeHistoryId) {
      const stored: StoredAuditSession = {
        id: activeHistoryId,
        title: analysis.brief.projectTitle || 'Untitled Audit',
        domain: analysis.detectedDomain,
        domainMode,
        customDomainHint: customDomainHint.trim() || undefined,
        readinessScore: analysis.readinessScore,
        rawRequest,
        messages: sessionMessages,
        blockerNotes: nextNotes,
        analysis,
        updatedAt: Date.now(),
      };
      setHistory((prev) =>
        prev.map((h) => (h.id === activeHistoryId ? { ...h, blockerNotes: nextNotes } : h))
      );
      void saveUserSession(effectiveUid, stored).then((saveRes) => {
        if (!saveRes.ok && saveRes.error) {
          setError(`Firestore save issue: ${saveRes.error}`);
        }
      });
    }
  };

  const handleBriefChange = (updated: EditableBrief) => {
    if (!analysis) return;
    setAnalysis({ ...analysis, brief: updated });
  };

  // Recalculate effective readiness when user marks HIGH blockers as Intentional
  const unresolvedHighBlockers = (analysis?.roadblockers ?? []).filter(
    (b) => b.severity === 'HIGH' && !blockerNotes[b.title]
  ).length;

  const effectiveReadinessScore = (() => {
    if (!analysis) return 0;
    const bd = analysis.readinessBreakdown;
    if (!bd) return analysis.readinessScore;
    const activeHighPenalty = Math.min(15, unresolvedHighBlockers * 5);
    let score = Math.max(0, bd.rawWeightedScore - activeHighPenalty - bd.vagueTermPenalty);
    if (unresolvedHighBlockers > 0) score = Math.min(74, score);
    return score;
  })();

  const effectiveMissingGates = (() => {
    if (!analysis?.readinessBreakdown) return [];
    const baseGates = analysis.readinessBreakdown.missingGates.filter(
      (g) => !g.includes('HIGH roadblocker')
    );
    if (unresolvedHighBlockers > 0) {
      baseGates.unshift(
        `${unresolvedHighBlockers} unresolved HIGH roadblocker${unresolvedHighBlockers > 1 ? 's' : ''}`
      );
    }
    return baseGates;
  })();

  const effectiveReadinessLabel: AnalysisResponse['readinessLabel'] = !analysis
    ? 'High Risk — Do Not Start'
    : effectiveReadinessScore >= 75 && effectiveMissingGates.length === 0
      ? 'Ready to Quote'
      : effectiveReadinessScore >= 40
        ? 'Needs Clarification'
        : 'High Risk — Do Not Start';

  const scoreColor =
    !analysis
      ? 'text-[#9AA0A6]'
      : effectiveReadinessScore >= 75 && effectiveMissingGates.length === 0
        ? 'text-[#10A37F]'
        : effectiveReadinessScore >= 40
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
        onComplete={(selectedDomain, guest) => {
          setDomainMode(selectedDomain);
          window.localStorage.setItem('briefready_domain', selectedDomain);
          window.localStorage.setItem('briefready_onboarded', 'true');
          if (guest) {
            window.localStorage.setItem('briefready_guest', 'true');
            setIsGuest(true);
          } else {
            window.localStorage.removeItem('briefready_guest');
            setIsGuest(false);
          }
          setHasOnboarded(true);
          const uid =
            currentUser?.uid ??
            getFirebaseAuth()?.currentUser?.uid ??
            (guest ? 'guest' : null);
          if (window.localStorage.getItem(getTourDoneKey(uid)) !== 'true') {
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
        onRenameHistory={handleRenameHistory}
        onDeleteHistory={handleDeleteHistory}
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
        isGuest={isGuest}
        onSignIn={() => {
          window.localStorage.removeItem('briefready_onboarded');
          window.sessionStorage.setItem('briefready_onboarding_step', '2');
          setOnboardingInitialStep(2);
          setHasOnboarded(false);
        }}
        onSignOut={() => {
          if (currentUser) {
            void signOut(getFirebaseAuth());
          }
          window.localStorage.removeItem('briefready_guest');
          setIsGuest(false);
          setRawRequest('');
          setAnalysis(null);
          setSessionMessages([]);
          setBlockerNotes({});
          setHistory([]);
          setActiveHistoryId(null);
          window.localStorage.removeItem('briefready_onboarded');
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
            <div className="flex items-center gap-3 min-w-0">
              <BriefReadyLogo className="h-7 w-auto shrink-0" />
              {currentUser ? (
                <span className="text-xs text-[#9AA0A6] truncate hidden sm:inline">
                  Welcome,{' '}
                  <span className="text-[#E3E3E3] font-medium">
                    {currentUser.displayName?.trim().split(/\s+/)[0] ||
                      currentUser.email?.split('@')[0] ||
                      'there'}
                  </span>
                </span>
              ) : isGuest ? (
                <span className="hidden sm:inline-flex items-center gap-2 text-xs text-[#9AA0A6]">
                  <span className="px-2 py-0.5 rounded-full bg-[#262729] border border-[#3C3E42] text-[11px] text-[#E3E3E3]">
                    Guest Mode
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      window.localStorage.removeItem('briefready_onboarded');
                      window.sessionStorage.setItem('briefready_onboarding_step', '2');
                      setOnboardingInitialStep(2);
                      setHasOnboarded(false);
                    }}
                    className="text-[11px] text-[#8AB4F8] hover:underline cursor-pointer"
                  >
                    Sign in to sync
                  </button>
                </span>
              ) : null}
            </div>

            {analysis && (
              <div className="relative flex items-center gap-2 flex-wrap">
                {analysis.engagementType && analysis.engagementType !== 'FIXED_PROJECT' && (
                  <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#262729] text-[#8AB4F8] border border-[#3C3E42]">
                    {analysis.engagementType === 'RETAINER_ONGOING' ? 'Retainer' : 'Hourly / Advisory'}
                  </span>
                )}
                <button
                  type="button"
                  data-tour="readiness-pill"
                  onClick={() => setShowReadinessBreakdown((v) => !v)}
                  title={`Click for breakdown · Model: ${analysis.meta.model}${analysis.meta.cached ? ' (cached)' : ''}`}
                  className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E1F20] hover:bg-[#262729] border border-[#2E3033] transition-colors cursor-pointer"
                >
                  <span className="text-[11px] text-[#9AA0A6]">Readiness</span>
                  <span className={`text-xs font-mono font-semibold ${scoreColor}`}>
                    {effectiveReadinessScore}%
                  </span>
                  <span className="text-[11px] text-[#6E7277] hidden sm:inline">
                    · {effectiveReadinessLabel}
                  </span>
                </button>

                {showReadinessBreakdown && analysis.readinessBreakdown && (
                  <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl border border-[#3C3E42] bg-[#1E1F20] p-4 shadow-2xl z-50 animate-br-fade-in">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#E3E3E3]">
                        Readiness Breakdown
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowReadinessBreakdown(false)}
                        className="text-xs text-[#9AA0A6] hover:text-[#E3E3E3]"
                      >
                        ×
                      </button>
                    </div>

                    <div className="space-y-1.5 mb-3">
                      {analysis.readinessBreakdown.dimensions.map((d) => (
                        <div
                          key={d.dimension}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-[#9AA0A6] truncate">
                            {DIMENSION_LABELS[d.dimension]}
                          </span>
                          <div className="flex items-center gap-2 shrink-0 font-mono">
                            {d.status === 'NOT_APPLICABLE' ? (
                              <span className="text-[#6E7277]">N/A</span>
                            ) : (
                              <>
                                <span className="text-[#6E7277]">w:{d.weight}</span>
                                <span
                                  className={
                                    d.score >= 75
                                      ? 'text-[#10A37F]'
                                      : d.score > 0
                                        ? 'text-[#F6AD55]'
                                        : 'text-[#F87171]'
                                  }
                                >
                                  {d.score}%
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {(unresolvedHighBlockers > 0 || analysis.readinessBreakdown.vagueTermPenalty > 0) && (
                      <div className="pt-2 border-t border-[#2E3033] space-y-1 text-[11px] text-[#9AA0A6] mb-2">
                        {unresolvedHighBlockers > 0 && (
                          <div className="flex justify-between">
                            <span>High roadblockers ({unresolvedHighBlockers})</span>
                            <span className="font-mono text-[#F87171]">
                              -{Math.min(15, unresolvedHighBlockers * 5)}%
                            </span>
                          </div>
                        )}
                        {analysis.readinessBreakdown.vagueTermPenalty > 0 && (
                          <div className="flex justify-between">
                            <span>Vague terms penalty</span>
                            <span className="font-mono text-[#F6AD55]">
                              -{analysis.readinessBreakdown.vagueTermPenalty}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {effectiveMissingGates.length > 0 && (
                      <div className="pt-2 border-t border-[#2E3033] text-[11px]">
                        <div className="text-[#F6AD55] font-medium mb-1">
                          PM Gates Blocking &ldquo;Ready to Quote&rdquo;:
                        </div>
                        <ul className="list-disc list-inside text-[#9AA0A6] space-y-0.5">
                          {effectiveMissingGates.map((g) => (
                            <li key={g}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Resizable & Bounded-Draggable Split-Screen Workbench */}
        <main
          ref={mainContainerRef}
          className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 flex flex-col lg:flex-row gap-4 lg:gap-0"
        >
          {/* Left/First Pane */}
          <div
            data-tour="source-pane"
            draggable
            onDragStart={(e) => {
              if (!(e.target as HTMLElement)?.closest('[data-pane-grip]')) {
                e.preventDefault();
                return;
              }
              setDraggedPane('source');
            }}
            onDragOver={(e) => {
              if (draggedPane && draggedPane !== 'source') e.preventDefault();
            }}
            onDrop={() => {
              if (draggedPane === 'review') {
                setPaneOrder((prev) =>
                  prev === 'source-first' ? 'review-first' : 'source-first'
                );
              }
              setDraggedPane(null);
            }}
            onDragEnd={() => setDraggedPane(null)}
            style={{ ['--br-left-width' as string]: `${leftPaneWidthPct}%` }}
            className={`w-full lg:w-[var(--br-left-width)] lg:shrink-0 lg:h-[calc(100vh-105px)] lg:sticky lg:top-[76px] z-30 relative group/pane ${
              paneOrder === 'review-first' ? 'lg:order-3' : 'lg:order-1'
            }`}
          >
            <span
              data-pane-grip
              title="Drag to swap pane sides"
              className="hidden lg:inline-flex items-center justify-center absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full bg-[#1E1F20] border border-[#2E3033] text-[#6E7277] hover:text-[#E3E3E3] opacity-0 group-hover/pane:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="w-3 h-3 rotate-90" />
            </span>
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
              uploadedFiles={uploadedFiles}
              onFileUploaded={handleFileUploaded}
              onRemoveUploadedFile={handleRemoveUploadedFile}
              onAppendContext={handleAppendContext}
            />
          </div>

          {/* Draggable Pane Resizer (Desktop, clamped 28%–68%) */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize left and right sections"
            title="Drag to resize sections (28%–68%)"
            onMouseDown={() => {
              isResizingSplitRef.current = true;
              document.body.style.cursor = 'col-resize';
              document.body.style.userSelect = 'none';
            }}
            className="hidden lg:flex lg:order-2 w-4 shrink-0 items-center justify-center cursor-col-resize group select-none"
          >
            <span className="w-0.5 h-12 rounded-full bg-[#2E3033] group-hover:bg-[#8AB4F8]/70 transition-colors" />
          </div>

          {/* Right/Second Pane: Roadblockers + Tabbed Review (drag-reorderable within pane) */}
          <div
            data-tour="review-pane"
            draggable
            onDragStart={(e) => {
              if (!(e.target as HTMLElement)?.closest('[data-pane-grip]')) {
                e.preventDefault();
                return;
              }
              setDraggedPane('review');
            }}
            onDragOver={(e) => {
              if (draggedPane && draggedPane !== 'review') e.preventDefault();
            }}
            onDrop={() => {
              if (draggedPane === 'source') {
                setPaneOrder((prev) =>
                  prev === 'source-first' ? 'review-first' : 'source-first'
                );
              }
              setDraggedPane(null);
            }}
            onDragEnd={() => setDraggedPane(null)}
            className={`flex-1 min-w-0 flex flex-col gap-4 relative group/pane ${
              paneOrder === 'review-first' ? 'lg:order-1' : 'lg:order-3'
            }`}
          >
            <span
              data-pane-grip
              title="Drag to swap pane sides"
              className="hidden lg:inline-flex items-center justify-center absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full bg-[#1E1F20] border border-[#2E3033] text-[#6E7277] hover:text-[#E3E3E3] opacity-0 group-hover/pane:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="w-3 h-3 rotate-90" />
            </span>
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
                {rightSectionOrder.map((sectionKey) =>
                  sectionKey === 'roadblockers' ? (
                    <div
                      key="roadblockers"
                      data-tour="roadblocker-radar"
                      draggable
                      onDragStart={(e) => {
                        if (!(e.target as HTMLElement)?.closest('[data-section-grip]')) {
                          e.preventDefault();
                          return;
                        }
                        setDraggedRightSection('roadblockers');
                      }}
                      onDragOver={(e) => {
                        if (draggedRightSection && draggedRightSection !== 'roadblockers') {
                          e.preventDefault();
                        }
                      }}
                      onDrop={() => {
                        if (draggedRightSection === 'tabs') {
                          setRightSectionOrder((prev) => [...prev].reverse());
                        }
                        setDraggedRightSection(null);
                      }}
                      onDragEnd={() => setDraggedRightSection(null)}
                      className="relative group/sec"
                    >
                      <span
                        data-section-grip
                        title="Drag to reorder section"
                        className="inline-flex items-center justify-center absolute -left-2 top-3 z-20 p-0.5 rounded bg-[#1E1F20] border border-[#2E3033] text-[#6E7277] hover:text-[#E3E3E3] opacity-0 group-hover/sec:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical className="w-3 h-3" />
                      </span>
                      <RoadblockerRadar
                        roadblockers={analysis.roadblockers}
                        lenses={activeLenses}
                        enabledLensIds={enabledLensIds}
                        onJumpToQuestion={handleJumpToQuestion}
                        blockerNotes={blockerNotes}
                        onSaveBlockerNote={handleSaveBlockerNote}
                      />
                    </div>
                  ) : (
                    <div
                      key="tabs"
                      draggable
                      onDragStart={(e) => {
                        if (!(e.target as HTMLElement)?.closest('[data-section-grip]')) {
                          e.preventDefault();
                          return;
                        }
                        setDraggedRightSection('tabs');
                      }}
                      onDragOver={(e) => {
                        if (draggedRightSection && draggedRightSection !== 'tabs') {
                          e.preventDefault();
                        }
                      }}
                      onDrop={() => {
                        if (draggedRightSection === 'roadblockers') {
                          setRightSectionOrder((prev) => [...prev].reverse());
                        }
                        setDraggedRightSection(null);
                      }}
                      onDragEnd={() => setDraggedRightSection(null)}
                      className="relative group/sec flex flex-col gap-4"
                    >
                      <span
                        data-section-grip
                        title="Drag to reorder section"
                        className="inline-flex items-center justify-center absolute -left-2 top-2.5 z-20 p-0.5 rounded bg-[#1E1F20] border border-[#2E3033] text-[#6E7277] hover:text-[#E3E3E3] opacity-0 group-hover/sec:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical className="w-3 h-3" />
                      </span>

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
                      <div data-tour={`tab-${activeTab}`} className="pb-8">
                        {activeTab === 'audit' && (
                          <ScopeAuditTab
                            items={analysis.auditItems}
                            roadblockers={analysis.roadblockers}
                            lenses={activeLenses}
                            enabledLensIds={enabledLensIds}
                            onHighlightQuote={(q) => setHighlightedQuote(q)}
                            onJumpToQuestion={handleJumpToQuestion}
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
                  )
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {showTour && !showAnalysisTour && (
        <SpotlightTour
          onFinish={() => {
            const uid = effectiveUid ?? getFirebaseAuth()?.currentUser?.uid ?? null;
            window.localStorage.setItem(getTourDoneKey(uid), 'true');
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
            const uid = effectiveUid ?? getFirebaseAuth()?.currentUser?.uid ?? null;
            window.localStorage.setItem(getAnalysisTourDoneKey(uid), 'true');
            setActiveTab('audit');
            setShowAnalysisTour(false);
          }}
        />
      )}
    </div>
  );
}
