# BriefReady Frontend

**Next.js + React + TypeScript Workbench for BriefReady**

This package contains the split-screen BriefReady web application, including the interactive source evidence highlighter, rich brief editor, conversational assistant, readiness breakdown, 5-perspective audit tabs, and Firebase Auth + Cloud Firestore session persistence.

---

## Features

- **Resizable & Rearrangeable Split-Screen Workbench:** Drag the center divider (`28%`–`68%`) to resize panes, swap pane order, or reorder right-pane sections.
- **Source Evidence & Rich Editor:**
  - **Evidence Mode:** Highlights vague buzzwords (amber) and high-risk blunders (red) with floating viewport-aligned inspection tooltips.
  - **Edit Mode:** Rich formatting toolbar (Undo/Redo, Headings, Bold, Italic, Lists, Checklists, Links, Find & Replace), inline AI suggestions, and `.docx`/`.pdf` export.
- **BriefReady Chat & Context:** Always-available chat bar to ask questions, flag non-brief documents, append client replies, and re-run analysis with full session context.
- **5-Perspective Review Tabs:** Roadblockers (with intentional/comment notes), Scope Audit, AI Project Plan (`READY` vs `BLOCKED` tasks), Client Questions (`P1`/`P2`/`P3` Email & Chat export), and Editable Brief.
- **Firebase Auth & Cloud Firestore:** Google Sign-In and Email/Password authentication, per-user session history (`users/{uid}/sessions`), message subcollections, uploaded file tracking, and local draft caching across page refreshes.

---

## Setup & Scripts

```bash
cp .env.example .env.local
npm install
npm run dev      # http://localhost:3000
npm run build    # Production build
npm start        # Start production server
```

### Environment Variables
- `BACKEND_URL` — Server-side proxy target for `/api/*` in production (defaults to `http://localhost:4000` in development).
- `NEXT_PUBLIC_FIRESTORE_DATABASE_ID` — Optional Firestore database ID override (defaults to `default`).

---

## License

Copyright (c) 2026 Kiran Lal K (BriefReady). All Rights Reserved. See [LICENSE](./LICENSE).
