export type RolePerspective =
  | 'UI_UX'
  | 'FRONTEND'
  | 'BACKEND'
  | 'PROJECT_MANAGER'
  | 'ROADBLOCKER';

export type AuditDimension =
  | 'DELIVERABLES'
  | 'FEATURES'
  | 'CONTENT'
  | 'DESIGN'
  | 'TIMELINE'
  | 'CONSTRAINTS'
  | 'DONE_CRITERIA';

export type AuditStatus = 'CONFIRMED' | 'UNCLEAR' | 'MISSING';

export interface PerspectiveAuditItem {
  dimension: AuditDimension;
  perspective: RolePerspective;
  exactQuote: string | null;
  status: AuditStatus;
  finding: string;
  roadblockImpact?: string; // Populated when status is UNCLEAR or MISSING
  briefFieldValue: string;  // Confirmed value OR "To be confirmed"
}

export interface RoadblockerAlert {
  title: string;
  severity: 'HIGH' | 'MEDIUM';
  blockedRoles: RolePerspective[];
  whyItStallsWork: string;
  unblockingQuestionId: string;
}

export type QuestionPriority = 'P1' | 'P2' | 'P3';

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  whyItMatters: string;
  perspectives: RolePerspective[];
  unlocksPhase: string;
}

export interface ProjectTask {
  id: string;
  title: string;
  phase: string;
  perspectives: RolePerspective[];
  status: 'READY' | 'BLOCKED';
  blockedByQuestionId: string | null;
}

export interface DeliverableItem {
  id: string;
  label: string;
  confirmed: boolean;
  exactQuote: string | null;
}

export interface EditableBrief {
  projectTitle: string;
  summary: string;
  deliverables: DeliverableItem[];
  timeline: string;
  budgetOrTier: string;
  techStackOrConstraints: string;
  signOffOwner: string;
}

export interface VagueTermHighlight {
  phrase: string;
  reason: string;
  perspective: RolePerspective;
}

export interface AnalysisResponse {
  rawRequest: string;
  readinessScore: number;
  readinessLabel: 'Ready to Quote' | 'Needs Clarification' | 'High Risk — Do Not Start';
  auditItems: PerspectiveAuditItem[];
  roadblockers: RoadblockerAlert[];
  questions: ClientQuestion[];
  projectPlan: ProjectTask[];
  brief: EditableBrief;
  vagueTerms: VagueTermHighlight[];
  meta: {
    model: string;
    mode: 'gemini' | 'demo';
    guardrailsDowngradedCount: number;
  };
}

export const ROLE_META: Record<
  RolePerspective,
  { label: string; shortLabel: string; description: string; accentClass: string; badgeClass: string }
> = {
  UI_UX: {
    label: 'UI/UX Designer',
    shortLabel: 'UI/UX',
    description: 'Page count, user flows, responsiveness, brand assets, copy/imagery ownership.',
    accentClass: 'text-[#E3E3E3]',
    badgeClass: 'bg-[#262729] text-[#E3E3E3] border-[#3C3E42]',
  },
  FRONTEND: {
    label: 'Frontend Developer',
    shortLabel: 'Frontend',
    description: 'Interactive states, animations, device targets, accessibility, CMS vs. static.',
    accentClass: 'text-[#E3E3E3]',
    badgeClass: 'bg-[#262729] text-[#E3E3E3] border-[#3C3E42]',
  },
  BACKEND: {
    label: 'Backend Developer',
    shortLabel: 'Backend',
    description: 'Auth, database, third-party APIs, form handling, hosting, security.',
    accentClass: 'text-[#E3E3E3]',
    badgeClass: 'bg-[#262729] text-[#E3E3E3] border-[#3C3E42]',
  },
  PROJECT_MANAGER: {
    label: 'Project Manager',
    shortLabel: 'PM',
    description: 'Hard deadlines, milestones, budget/tier, revision rounds, sign-off.',
    accentClass: 'text-[#E3E3E3]',
    badgeClass: 'bg-[#262729] text-[#E3E3E3] border-[#3C3E42]',
  },
  ROADBLOCKER: {
    label: 'Problem Solver & Roadblocker Finder',
    shortLabel: 'Roadblockers',
    description: 'Contradictions, critical-path bottlenecks, scope-creep traps, prerequisites.',
    accentClass: 'text-[#E3E3E3]',
    badgeClass: 'bg-[#262729] text-[#E3E3E3] border-[#3C3E42]',
  },
};

export const DIMENSION_LABELS: Record<AuditDimension, string> = {
  DELIVERABLES: 'Deliverables & Scope',
  FEATURES: 'Functional Features',
  CONTENT: 'Content & Assets',
  DESIGN: 'Design & UX Direction',
  TIMELINE: 'Timeline & Milestones',
  CONSTRAINTS: 'Technical Constraints',
  DONE_CRITERIA: 'Definition of Done',
};
