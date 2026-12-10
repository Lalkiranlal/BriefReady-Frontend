'use client';

import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, googleProvider } from '@/lib/firebase';
import { DOMAIN_OPTIONS, type DomainPreset } from '@/types/brief';
import { BriefReadyLogo } from './BriefReadyLogo';

interface OnboardingFlowProps {
  initialDomain: DomainPreset;
  initialStep?: 0 | 1 | 2;
  currentUser: User | null;
  onComplete: (selectedDomain: DomainPreset, isGuest?: boolean) => void;
}

const FIELD_OPTIONS = DOMAIN_OPTIONS.filter((opt) => opt.value !== 'AUTO');

const FIELD_SPECIALTIES: Record<DomainPreset, string[]> = {
  AUTO: ['Strategy', 'Design', 'Engineering', 'Operations', 'Other'],
  SOFTWARE_WEB: ['UI/UX Design', 'Frontend', 'Backend', 'Project management', 'Other'],
  VIDEO_PRODUCTION: ['Creative Direction', 'Editing', 'Motion & Sound', 'Production', 'Other'],
  GRAPHIC_BRAND: ['Brand Strategy', 'Visual Identity', 'Packaging', 'Account PM', 'Other'],
  COPYWRITING_MARKETING: ['Content Strategy', 'Copywriting', 'SEO', 'Editorial PM', 'Other'],
  ARCHITECTURE_EVENTS: ['Spatial Design', 'Materials', 'Vendor Coordination', 'Cost PM', 'Other'],
};

const DEFAULT_SPECIALTIES: Record<DomainPreset, string[]> = {
  AUTO: ['Strategy'],
  SOFTWARE_WEB: ['UI/UX Design', 'Frontend'],
  VIDEO_PRODUCTION: ['Creative Direction', 'Editing'],
  GRAPHIC_BRAND: ['Brand Strategy', 'Visual Identity'],
  COPYWRITING_MARKETING: ['Content Strategy', 'Copywriting'],
  ARCHITECTURE_EVENTS: ['Spatial Design', 'Materials'],
};

const WELCOME_PILLARS = [
  { num: '01', title: 'Zero-Assumption', desc: 'Quote-verified facts only' },
  { num: '02', title: '5 Lenses', desc: 'Auto-adapted to your craft' },
  { num: '03', title: 'Roadblockers', desc: 'Flags what stalls work' },
];

const GRID_POSITIONS = ['10%', '24%', '37%', '50%', '63%', '76%', '90%'];

export function OnboardingFlow({
  initialDomain,
  initialStep = 0,
  currentUser,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<0 | 1 | 2>(initialStep);
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward');
  const [craftStage, setCraftStage] = useState<'field' | 'specialties'>('field');
  const [craftDirection, setCraftDirection] = useState<'forward' | 'backward'>('forward');
  const [selectedDomain, setSelectedDomain] = useState<DomainPreset>(initialDomain);
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>(
    DEFAULT_SPECIALTIES[initialDomain] ?? []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (initialStep !== 0) {
      setStep(initialStep);
      return;
    }
    const savedStep = window.sessionStorage.getItem('briefready_onboarding_step');
    if (savedStep === '1' || savedStep === '2') {
      setStep(Number(savedStep) as 1 | 2);
    }
  }, [initialStep]);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuggestMode, setAuthSuggestMode] = useState<'signin' | 'signup' | null>(null);

  const specialtyOptions = FIELD_SPECIALTIES[selectedDomain];
  const selectedFieldLabel =
    DOMAIN_OPTIONS.find((d) => d.value === selectedDomain)?.label ?? 'Auto-Detect';

  const goToStep = (nextStep: 0 | 1 | 2) => {
    setStepDirection(nextStep >= step ? 'forward' : 'backward');
    if (nextStep === 1 && step === 0) {
      setCraftDirection('forward');
      setCraftStage('field');
    }
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('briefready_onboarding_step', String(nextStep));
    }
    setStep(nextStep);
  };

  const handleSelectDomain = (domain: DomainPreset) => {
    setSelectedDomain(domain);
    setSelectedSpecialties(DEFAULT_SPECIALTIES[domain] ?? []);
    setCraftDirection('forward');
    setCraftStage('specialties');
  };

  const toggleSpecialty = (item: string) => {
    setSelectedSpecialties((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const finishOnboarding = (isGuest = false) => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('briefready_onboarding_step');
      if (selectedSpecialties.length > 0) {
        window.localStorage.setItem(
          'briefready_specialties',
          JSON.stringify(selectedSpecialties)
        );
      }
    }
    onComplete(selectedDomain, isGuest);
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuggestMode(null);
    try {
      await signInWithPopup(getFirebaseAuth(), googleProvider);
      finishOnboarding();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg.replace('Firebase: ', ''));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuggestMode(null);
    try {
      const firebaseAuth = getFirebaseAuth();
      if (authMode === 'signin') {
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
      }
      finishOnboarding();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        authMode === 'signin' &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        setAuthError(
          'No registered account matched this email & password. Not registered yet?'
        );
        setAuthSuggestMode('signup');
      } else if (authMode === 'signup' && code === 'auth/email-already-in-use') {
        setAuthError('This email is already registered. Sign in instead?');
        setAuthSuggestMode('signin');
      } else {
        const msg = err instanceof Error ? err.message : 'Authentication failed.';
        setAuthError(msg.replace('Firebase: ', ''));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#131314] text-[#E3E3E3] flex flex-col justify-between px-5 sm:px-14 pt-7 pb-7 animate-br-fade-in">
      {/* Ambient Background: Green-only radial smudges + monochrome grid */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="animate-br-smudge-1 absolute -left-[220px] top-[28%] h-[820px] w-[820px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 163, 127, 0.17) 0%, rgba(11, 90, 69, 0.08) 44%, transparent 72%)',
          }}
        />
        <div
          className="animate-br-smudge-2 absolute right-[-180px] -top-[320px] h-[980px] w-[980px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(185, 245, 210, 0.09) 0%, rgba(16, 163, 127, 0.08) 38%, transparent 70%)',
          }}
        />
        <div
          className="animate-br-smudge-3 absolute left-[34%] -bottom-[260px] h-[680px] w-[680px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(13, 110, 86, 0.16) 0%, rgba(16, 163, 127, 0.05) 45%, transparent 72%)',
          }}
        />
        {GRID_POSITIONS.map((left) => (
          <div
            key={left}
            className="hidden md:block absolute top-0 bottom-0 w-px bg-white/[0.035]"
            style={{ left }}
          />
        ))}
      </div>

      {/* Top Brand Header */}
      <header className="relative z-10 flex items-center justify-between w-full">
        <BriefReadyLogo animated className="h-8 sm:h-9 w-auto" />
        <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.08em] text-[#9AA0A6] uppercase">
          Less back-and-forth. More clarity.
        </span>
      </header>

      {/* Centered Monochrome Onboarding Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center py-8">
        <div className="w-full max-w-[672px] rounded-[24px] border border-[#2E3033] bg-[#1E1F20]/90 backdrop-blur-xl px-6 py-7 sm:px-10 sm:py-9 shadow-2xl overflow-hidden">
          <div
            key={step}
            className={
              stepDirection === 'forward' ? 'animate-br-step-forward' : 'animate-br-step-backward'
            }
          >
          {/* Step Progress Header (Steps 1-2) */}
          {step > 0 && (
            <div className="flex items-center justify-between mb-6">
              <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9AA0A6]">
                Step {step} of 2
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2].map((s) => (
                  <span
                    key={s}
                    className={`h-1 rounded-full transition-all ${
                      s === step
                        ? 'w-6 bg-[#E3E3E3]'
                        : s < step
                          ? 'w-4 bg-[#9AA0A6]'
                          : 'w-4 bg-[#2E3033]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* STEP 0: Welcome */}
          {step === 0 && (
            <div className="space-y-7">
              <div className="space-y-3.5">
                <span className="block text-[11px] font-medium tracking-[0.12em] uppercase text-[#9AA0A6]">
                  A clearer start
                </span>

                <h1 className="text-3xl sm:text-[40px] font-semibold tracking-tight leading-[1.18] text-[#FFFFFF]">
                  Messy client request.
                  <br />
                  Meet a clearer scope.
                </h1>

                <p className="text-sm sm:text-base text-[#9AA0A6] leading-relaxed">
                  BriefReady audits any freelance inquiry through 5 specialist lenses without ever
                  inventing assumptions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-1">
                {WELCOME_PILLARS.map((item) => (
                  <div key={item.num} className="space-y-1.5">
                    <div className="text-[11px] font-mono font-medium text-[#6E7277]">
                      {item.num}
                    </div>
                    <div className="text-sm font-semibold text-[#E3E3E3]">{item.title}</div>
                    <div className="text-xs text-[#9AA0A6] leading-snug">{item.desc}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-3.5">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="w-full py-3.5 px-5 rounded-[12px] text-sm font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-all active:scale-[0.99] cursor-pointer"
                >
                  Get started →
                </button>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6E7277]">Your craft. Your context. A better brief.</span>
                  <button
                    type="button"
                    onClick={() => finishOnboarding(true)}
                    className="font-medium text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                  >
                    Try as guest →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 1: Field & Specialties (Two animated sub-steps) */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#E3E3E3]">
                  Make it fit your craft.
                </h2>
                <p className="text-sm text-[#9AA0A6]">
                  {craftStage === 'field'
                    ? 'First, choose the field that best matches your work.'
                    : 'Now select your specialties to tailor the 5 lenses.'}
                </p>
              </div>

              <div
                key={craftStage}
                className={
                  craftDirection === 'forward'
                    ? 'animate-br-step-forward space-y-6'
                    : 'animate-br-step-backward space-y-6'
                }
              >
                {craftStage === 'field' && (
                  <>
                    {/* 01. YOUR FIELD */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-[0.08em] text-[#9AA0A6]">
                          01. Your field
                        </span>
                        <span className="text-[#6E7277]">Choose one</span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {FIELD_OPTIONS.map((opt, idx) => {
                          const active = selectedDomain === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleSelectDomain(opt.value)}
                              style={{ animationDelay: `${idx * 35}ms` }}
                              className={`animate-br-chip-in inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-medium transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                                active
                                  ? 'bg-[#262729] border-[#E3E3E3]/70 text-[#E3E3E3]'
                                  : 'bg-[#131314]/80 border-[#2E3033] text-[#9AA0A6] hover:border-[#44474A] hover:text-[#E3E3E3]'
                              }`}
                            >
                              {active && <span className="text-[11px] leading-none">✓</span>}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectDomain('AUTO')}
                        className={`text-xs transition-colors cursor-pointer ${
                          selectedDomain === 'AUTO'
                            ? 'text-[#E3E3E3] font-medium'
                            : 'text-[#6E7277] hover:text-[#9AA0A6]'
                        }`}
                      >
                        Not sure? <span className="underline underline-offset-4">Use Auto-Detect</span>
                      </button>
                    </div>

                    {/* Stage 1 Footer Actions */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => goToStep(0)}
                        className="text-xs font-medium text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCraftDirection('forward');
                          setCraftStage('specialties');
                        }}
                        className="px-5 py-2.5 rounded-[10px] text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        Choose specialties →
                      </button>
                    </div>
                  </>
                )}

                {craftStage === 'specialties' && (
                  <>
                    {/* Selected Field Summary Pill */}
                    <div className="flex items-center justify-between rounded-xl border border-[#2E3033] bg-[#131314]/65 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#6E7277]">
                          01. Field
                        </span>
                        <span className="text-[#E3E3E3] font-medium">{selectedFieldLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCraftDirection('backward');
                          setCraftStage('field');
                        }}
                        className="text-[11px] text-[#9AA0A6] hover:text-[#E3E3E3] underline underline-offset-4 transition-colors cursor-pointer"
                      >
                        Change
                      </button>
                    </div>

                    {/* 02. YOUR SPECIALTIES */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-[0.08em] text-[#9AA0A6]">
                          02. Your specialties
                        </span>
                        <span className="text-[#6E7277]">
                          {selectedSpecialties.length} selected · Select all that apply
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {specialtyOptions.map((spec, idx) => {
                          const active = selectedSpecialties.includes(spec);
                          return (
                            <button
                              key={spec}
                              type="button"
                              onClick={() => toggleSpecialty(spec)}
                              style={{ animationDelay: `${idx * 35}ms` }}
                              className={`animate-br-chip-in inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-medium transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                                active
                                  ? 'bg-[#262729] border-[#E3E3E3]/70 text-[#E3E3E3]'
                                  : 'bg-[#131314]/80 border-[#2E3033] text-[#9AA0A6] hover:border-[#44474A] hover:text-[#E3E3E3]'
                              }`}
                            >
                              {active && <span className="text-[11px] leading-none">✓</span>}
                              <span>{spec}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* YOUR STARTING POINT */}
                    <div className="rounded-xl border border-[#2E3033] bg-[#131314]/85 px-4 py-3 space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#6E7277]">
                        Your starting point
                      </div>
                      <div className="text-xs text-[#E3E3E3]">
                        {selectedFieldLabel}
                        {selectedSpecialties.length > 0 && (
                          <span className="text-[#9AA0A6]">
                            {' '}
                            / {selectedSpecialties.join(' + ')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Stage 2 Footer Actions */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCraftDirection('backward');
                          setCraftStage('field');
                        }}
                        className="text-xs font-medium text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => (currentUser ? finishOnboarding() : goToStep(2))}
                        className="px-5 py-2.5 rounded-[10px] text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        {currentUser ? 'Open workbench →' : 'Continue →'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Sign In / Register */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#E3E3E3]">
                  {authMode === 'signin'
                    ? 'A clearer brief starts here.'
                    : 'Create your BriefReady account.'}
                </h2>
                <p className="text-sm text-[#9AA0A6]">
                  Sign in with Google or email to sync your sessions.
                </p>
              </div>

              {/* Segmented Toggle */}
              <div className="grid grid-cols-2 rounded-xl bg-[#131314] p-1 border border-[#2E3033]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-[#262729] text-[#E3E3E3]'
                      : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-[#262729] text-[#E3E3E3]'
                      : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                  }`}
                >
                  Register
                </button>
              </div>

              {authError && (
                <div className="rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-[11px] text-[#F87171] flex flex-col gap-1.5">
                  <span>{authError}</span>
                  {authSuggestMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode(authSuggestMode);
                        setAuthError(null);
                        setAuthSuggestMode(null);
                      }}
                      className="self-start text-[11px] font-semibold text-[#E3E3E3] underline hover:text-white cursor-pointer"
                    >
                      {authSuggestMode === 'signup'
                        ? 'Switch to Register →'
                        : 'Switch to Sign in →'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 rounded-xl text-xs font-medium bg-[#262729] hover:bg-[#2E3033] border border-[#3C3E42] text-[#E3E3E3] transition-colors disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2.5"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{authLoading ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[10px] tracking-[0.08em] text-[#6E7277] uppercase">
                <span className="flex-1 h-px bg-[#2E3033]" />
                <span>Or with email</span>
                <span className="flex-1 h-px bg-[#2E3033]" />
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-[#9AA0A6]" htmlFor="br-email">
                    Email address
                  </label>
                  <input
                    id="br-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none focus:border-[#44474A]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-[#9AA0A6]" htmlFor="br-password">
                    Password
                  </label>
                  <input
                    id="br-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (6+ characters)"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none focus:border-[#44474A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 px-4 rounded-xl text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {authMode === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              </form>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => finishOnboarding(true)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-medium text-[#9AA0A6] hover:text-[#E3E3E3] hover:bg-[#262729]/60 border border-[#2E3033] transition-colors disabled:opacity-50 cursor-pointer"
              >
                Continue as guest
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="font-medium text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                >
                  ← Back
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </main>

      {/* Bottom Page Footer */}
      <footer className="relative z-10 flex items-center justify-between w-full text-[#6E7277]">
        <span className="text-xs">Built for independent work.</span>
        <span className="text-[11px] font-medium tracking-[0.08em] uppercase">
          Brief in. Clarity out.
        </span>
      </footer>
    </div>
  );
}
