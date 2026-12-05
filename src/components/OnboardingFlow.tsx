'use client';

import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, googleProvider } from '@/lib/firebase';
import { DOMAIN_OPTIONS, type DomainPreset } from '@/types/brief';
import { BriefReadyLogo } from './BriefReadyLogo';
import { FigmaIcon, type FigmaIconName } from './FigmaIcon';

interface OnboardingFlowProps {
  initialDomain: DomainPreset;
  currentUser: User | null;
  onComplete: (selectedDomain: DomainPreset) => void;
}

const DOMAIN_ICONS: Record<DomainPreset, FigmaIconName> = {
  AUTO: 'star',
  SOFTWARE_WEB: 'code',
  VIDEO_PRODUCTION: 'play',
  GRAPHIC_BRAND: 'layers',
  COPYWRITING_MARKETING: 'edit',
  ARCHITECTURE_EVENTS: 'calendar',
};

const DOMAIN_SUBTITLES: Record<DomainPreset, string> = {
  AUTO: 'Automatically detect vertical & spin up 4 matching specialists',
  SOFTWARE_WEB: 'UI/UX, Frontend, Backend, PM + Roadblockers',
  VIDEO_PRODUCTION: 'Creative Dir., Editor, Sound/Motion, Producer + Roadblockers',
  GRAPHIC_BRAND: 'Brand Strategist, Identity, Packaging, Account PM + Roadblockers',
  COPYWRITING_MARKETING: 'Content Strategist, Copywriter, SEO Lead, Editorial PM + Roadblockers',
  ARCHITECTURE_EVENTS: 'Spatial Designer, Materials Lead, Vendor Lead, Cost PM + Roadblockers',
};

export function OnboardingFlow({
  initialDomain,
  currentUser,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedDomain, setSelectedDomain] = useState<DomainPreset>(initialDomain);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(getFirebaseAuth(), googleProvider);
      onComplete(selectedDomain);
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
      onComplete(selectedDomain);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setAuthError(msg.replace('Firebase: ', ''));
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#131314] text-[#E3E3E3] flex flex-col items-center justify-center p-5 animate-br-fade-in">
      <div className="w-full max-w-lg rounded-2xl border border-[#2E3033] bg-[#1E1F20] p-7 sm:p-8 shadow-2xl">
        {/* Step Progress Indicator (Steps 1-2) */}
        {step > 0 && (
          <div className="flex items-center justify-between mb-6">
            <BriefReadyLogo className="h-6 w-auto" />
            <div className="flex items-center gap-1.5">
              {[1, 2].map((s) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step
                      ? 'w-6 bg-[#E3E3E3]'
                      : s < step
                        ? 'w-3 bg-[#10A37F]'
                        : 'w-3 bg-[#2E3033]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* STEP 0: Simple Launch Screen */}
        {step === 0 && (
          <div className="text-center space-y-6 py-2">
            <div className="flex justify-center">
              <BriefReadyLogo animated className="h-14 w-auto" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-[#E3E3E3]">
                Turn Messy Client Requests Into Clear Scope
              </h1>
              <p className="text-xs text-[#9AA0A6] leading-relaxed max-w-md mx-auto">
                BriefReady audits any freelance inquiry through 5 specialist lenses without ever
                inventing assumptions.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-left">
              {[
                { icon: 'check' as FigmaIconName, title: 'Zero-Assumption', desc: 'Quote-verified facts only' },
                { icon: 'layers' as FigmaIconName, title: '5 Lenses', desc: 'Auto-adapted to your craft' },
                { icon: 'alarm' as FigmaIconName, title: 'Roadblockers', desc: 'Flags what stalls work' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#2E3033] bg-[#131314]/70 p-3 space-y-1"
                >
                  <FigmaIcon name={item.icon} className="w-4 h-4 text-[#E3E3E3]" />
                  <div className="text-xs font-medium text-[#E3E3E3]">{item.title}</div>
                  <div className="text-[10px] text-[#6E7277] leading-snug">{item.desc}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-colors"
              >
                Get Started
              </button>
              <button
                type="button"
                onClick={() => onComplete(selectedDomain)}
                className="w-full py-2 text-[11px] text-[#6E7277] hover:text-[#9AA0A6] transition-colors"
              >
                Skip setup and open workbench
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: Choose Primary Discipline */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6E7277]">
                Step 1 of 2
              </span>
              <h2 className="text-base font-semibold text-[#E3E3E3] mt-1">
                What kind of freelance work do you do?
              </h2>
              <p className="text-xs text-[#9AA0A6] mt-1">
                You can leave it on Auto-Detect or lock a default vertical.
              </p>
            </div>

            <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
              {DOMAIN_OPTIONS.map((opt) => {
                const active = selectedDomain === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedDomain(opt.value)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 ${
                      active
                        ? 'bg-[#262729] border-[#E3E3E3]/60 text-[#E3E3E3]'
                        : 'bg-[#131314]/60 border-[#2E3033] text-[#9AA0A6] hover:border-[#44474A] hover:text-[#E3E3E3]'
                    }`}
                  >
                    <FigmaIcon name={DOMAIN_ICONS[opt.value]} className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-medium text-[#E3E3E3]">{opt.label}</div>
                      <div className="text-[11px] text-[#6E7277] mt-0.5">
                        {DOMAIN_SUBTITLES[opt.value]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="text-xs text-[#9AA0A6] hover:text-[#E3E3E3]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => (currentUser ? onComplete(selectedDomain) : setStep(2))}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-colors"
              >
                {currentUser ? 'Open Workbench' : 'Continue'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Firebase Account Sign-In */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6E7277]">
                Step 2 of 2
              </span>
              <div className="flex items-center justify-between gap-3 mt-1">
                <h2 className="text-base font-semibold text-[#E3E3E3]">
                  {authMode === 'signin' ? 'Sign in to BriefReady' : 'Create your account'}
                </h2>
                <div className="flex items-center rounded-lg bg-[#131314] p-0.5 border border-[#2E3033] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signin');
                      setAuthError(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                      authMode === 'signin'
                        ? 'bg-[#262729] text-[#E3E3E3]'
                        : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                      authMode === 'signup'
                        ? 'bg-[#262729] text-[#E3E3E3]'
                        : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#9AA0A6] mt-1">
                Optional Firebase account sync—or continue as a guest anytime.
              </p>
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
              className="w-full py-2.5 px-4 rounded-xl text-xs font-medium bg-[#262729] hover:bg-[#2E3033] border border-[#3C3E42] text-[#E3E3E3] transition-colors disabled:opacity-50"
            >
              {authLoading ? 'Connecting...' : 'Continue with Google'}
            </button>

            <div className="flex items-center gap-3 text-[10px] text-[#6E7277] uppercase">
              <span className="flex-1 h-px bg-[#2E3033]" />
              <span>or with email</span>
              <span className="flex-1 h-px bg-[#2E3033]" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="w-full px-3 py-2 rounded-lg text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none focus:border-[#44474A]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ characters)"
                className="w-full px-3 py-2 rounded-lg text-xs bg-[#131314] border border-[#2E3033] text-[#E3E3E3] placeholder:text-[#6E7277] focus:outline-none focus:border-[#44474A]"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#E3E3E3] hover:bg-white text-[#131314] transition-colors disabled:opacity-50"
              >
                {authMode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] pt-1">
              <button
                type="button"
                onClick={() => setAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
                className="text-[#9AA0A6] hover:text-[#E3E3E3]"
              >
                {authMode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
              </button>
              <button
                type="button"
                onClick={() => onComplete(selectedDomain)}
                className="text-[#6E7277] hover:text-[#9AA0A6]"
              >
                Continue as Guest →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
