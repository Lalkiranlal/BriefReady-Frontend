export interface SamplePreset {
  id: string;
  label: string;
  vertical: string;
  text: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'vague-web',
    label: 'Vague Web Dev Chat',
    vertical: 'Software & Web',
    text: `Hey! We need to build a modern website quickly for our new consulting brand. Nothing too complicated, just clean design, mobile friendly, maybe a contact form so leads can reach us. Can you share a quote ASAP?`,
  },
  {
    id: 'video-reels',
    label: 'Partial Video Editing Inquiry',
    vertical: 'Video & Content',
    text: `Hi! Need 3 cinematic reels from our raw event footage by Friday. Looking for that viral style with clean edits, upbeat music, and captions. We'll upload the Google Drive folder tonight—can you turn this around fast?`,
  },
  {
    id: 'brand-packaging',
    label: 'Brand & Packaging Email',
    vertical: 'Design & Brand',
    text: `Hello, we are looking for a clean logo and box design for our new coffee line. We want a minimalist, premium feel that really makes it pop on retail shelves. Ideally a few options to choose from before we print next month.`,
  },
];
