// Small line icons for table actions. They inherit the text colour.
const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** Sparkles: build a demo. */
export const SparkIcon = () => (
  <svg {...base}><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" /></svg>
);

/** Circular arrow: try the demo again. */
export const RetryIcon = () => (
  <svg {...base}><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v5h-5" /></svg>
);

/** Cloud with an arrow: upload the demo to the live site. */
export const UploadIcon = () => (
  <svg {...base}><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 7.97" /><path d="M12 20v-8" /><path d="M9 14.5l3-3 3 3" /></svg>
);

/** Envelope with a pencil: write an email. */
export const MailIcon = () => (
  <svg {...base}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
);

/** Clock: send later. */
export const ClockIcon = () => (
  <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.500 2" /></svg>
);

/** Padlock: this needs the local machine. */
export const LockIcon = () => (
  <svg {...base}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

/** Eye: open the full analysis. */
export const EyeIcon = () => (
  <svg {...base}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
);

/** Bin: remove. */
export const TrashIcon = () => (
  <svg {...base}><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v6M14 11v6" /></svg>
);

/** Magnifier over a page: analyse a website. */
export const AnalyzeIcon = () => (
  <svg {...base}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5" /><path d="M14 3l5 5v2" /><circle cx="16.5" cy="16.5" r="3" /><path d="M21 21l-2.4-2.4" /></svg>
);

/** Square: stop. */
export const StopIcon = () => (
  <svg {...base}><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
);

/** Pencil: change the demo. */
export const PencilIcon = () => (
  <svg {...base}><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z" /><path d="M14 7l3 3" /></svg>
);

/** Arrow out of a box: open the demo. */
export const OpenIcon = () => (
  <svg {...base}><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);

/** Two sheets: copy. */
export const CopyIcon = () => (
  <svg {...base} width={14} height={14}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></svg>
);

/** Tick: done. */
export const CheckIcon = () => (
  <svg {...base} width={14} height={14}><path d="M5 12.5l4.5 4.5L19 7" /></svg>
);

export const PhoneIcon = () => (
  <svg {...base} width={15} height={15}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>
);

const SOCIAL: Record<string, React.ReactNode> = {
  Facebook: <path d="M15 3h-2a4 4 0 0 0-4 4v3H6v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2V3z" />,
  Instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
  LinkedIn: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 11v6M8 7.5h.01M12 17v-6M12 14a2.5 2.5 0 0 1 5 0v3" /></>,
  X: <><path d="M4 4l11.5 16H20L8.5 4H4z" /><path d="M4 20l6.5-6.8M20 4l-6.3 6.6" /></>,
  YouTube: <><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10 9.5l5 2.5-5 2.5v-5z" /></>,
  TikTok: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 3 2.5 4.7 5 5" />,
  Pinterest: <><circle cx="12" cy="12" r="9" /><path d="M11 8.5c3-1 5 1 4.3 3.3-.6 2-2.800 2.700-4 1.600M11.800 11L8.500 20" /></>,
  WhatsApp: <><path d="M4 20l1.3-4A8.5 8.5 0 1 1 8.500 19L4 20z" /><path d="M9 9c0 3 3 6 6 6l1-1.500-2-1-1 1c-1-.500-2-1.500-2.500-2.500l1-1-1-2L9 9z" /></>,
};

/** The brand's mark, or a chain link for a site without one here. */
export const SocialIcon = ({ name }: { name: string }) => (
  <svg {...base}>{SOCIAL[name] ?? <path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17" />}</svg>
);

/** Envelope with a pen: write the email. */
export const WriteEmailIcon = () => (
  <svg {...base}><path d="M20 12.5V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7" /><path d="M3 7l9 6 3-2" /><path d="M16.5 20.5l.5-2.500 4.500-4.500a1.400 1.400 0 0 1 2 2L19 20l-2.500.5z" /></svg>
);
