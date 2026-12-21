// The choices on the demo prompt screen. No server code here: the page's buttons use it too.
export const TYPES = { home: "Home page demo", full: "Full website demo" } as const;
export type DemoType = keyof typeof TYPES;

/** Skill folders in ~/.claude/skills that describe how to design a page. Only installed ones are offered. */
export const DESIGN_SKILLS: Record<string, string> = {
  impeccable: "Impeccable (polished, all-round)",
  "design-taste-frontend": "Taste (company websites, not generic)",
  "ui-ux-pro-max": "UI/UX Pro Max (layouts, palettes, fonts)",
  "emil-design-eng": "Emil (details and interaction polish)",
  "apple-design": "Apple style",
  "scrolltide-ai-studio": "Scrolltide (scroll-driven)",
  animate: "Animate (motion)",
};

import type { DesignChoices } from "./demo-design";

/** `design` and `editedPrompt` are optional: demos started before they existed have neither. */
export type DemoOptions = { type: DemoType; skill: string; model: string; fresh: boolean; design?: DesignChoices; editedPrompt?: string };
export const optionsKey = (demoId: string) => `demo-options:${demoId}`;

/** What a stopped analysis or proposal records, so the page can say "Stopped" and not "Failed". */
export const STOPPED = "Stopped by you.";
