import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BriefReady — Evidence-Grounded Scope Verification & Virtual Review Board',
  description:
    'Turn unstructured client requests into an auditable project brief, 5-perspective risk audit, conditional AI project plan, and deduplicated client questions.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#131314] text-[#E3E3E3] font-sans selection:bg-[#8AB4F8]/25 selection:text-[#E3E3E3]">
        {children}
      </body>
    </html>
  );
}
