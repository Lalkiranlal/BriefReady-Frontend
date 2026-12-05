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
  onComplete: (selectedDomain: DomainPreset, mode: 'auth' | 'guest') => void;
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

  const finishOnboarding = (mode: 'auth' | 'guest') => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('briefready_onboarding_step');
      if (selectedSpecialties.length > 0) {
        window.localStorage.setItem(
          'briefready_specialties',
          JSON.stringify(selectedSpecialties)
        );
      }
    }
    onComplete(selectedDomain, mode);
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(getFirebaseAuth(), googleProvider);
      finishOnboarding('auth');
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
    try {
      const firebaseAuth = getFirebaseAuth();
      if (authMode === 'signin') {
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
      }
      finishOnboarding('auth');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setAuthError(msg.replace('Firebase: ', ''));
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
                <div className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E3E3E3]" />
                  <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#E3E3E3]">
                    A clearer start
                  </span>
                </div>

                <h1 className="text-3xl sm:text-[40px] font-semibold tracking-tight leading-[1.18] text-[#E3E3E3]">
                  Messy client request.
                  <br />
                  Meet a clearer scope.
                </h1>

                <p className="text-sm sm:text-base text-[#9AA0A6] leading-relaxed">
                  BriefReady audits any freelance inquiry through 5 specialist lenses without ever
                  inventing assumptions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {WELCOME_PILLARS.map((item) => (
                  <div
                    key={item.num}
                    className="rounded-[14px] border border-[#2E3033] bg-[#131314]/85 px-4 py-4 space-y-2"
                  >
                    <div className="text-[11px] font-mono font-medium text-[#9AA0A6]">
                      {item.num}
                    </div>
                    <div className="text-sm font-medium text-[#E3E3E3]">{item.title}</div>
                    <div className="text-xs text-[#6E7277] leading-snug">{item.desc}</div>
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
                <div className="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    onClick={() => finishOnboarding(currentUser ? 'auth' : 'guest')}
                    className="text-[13px] text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                  >
                    Skip setup and open workbench
                  </button>
                  <p className="text-xs text-[#6E7277]">
                    Your craft. Your context. A better brief.
                  </p>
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
                        onClick={() => (currentUser ? finishOnboarding('auth') : goToStep(2))}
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
                  Sign in to sync your work, or continue as a guest.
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
                <div className="rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-[11px] text-[#F87171]">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 rounded-xl text-xs font-medium bg-[#262729] hover:bg-[#2E3033] border border-[#3C3E42] text-[#E3E3E3] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Connecting...' : 'Continue with Google'}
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

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="font-medium text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => finishOnboarding('guest')}
                  className="text-[#9AA0A6] hover:text-[#E3E3E3] transition-colors cursor-pointer"
                >
                  Continue as guest →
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
