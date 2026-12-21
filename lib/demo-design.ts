// The design choices on the demo prompt screen: layouts, motion libraries and extra features, with the library each one uses.
// No server code here: the popup uses it too. 

export type Option = { value: string; label: string; hint: string; /** The instruction this option adds to the prompt. */ prompt: string };

export const MOTION_STYLES: Option[] = [
  { value: "gsap", label: "GSAP", hint: "GSAP + ScrollTrigger from cdnjs.", prompt: "" },
  { value: "framer-motion", label: "Framer Motion", hint: "Uses Motion, Framer Motion's library, in its plain-JavaScript build (these demos are not React).", prompt: "Framer Motion (as Motion's plain-JavaScript build, since this is not a React project): load https://cdn.jsdelivr.net/npm/motion@11/dist/motion.js with defer and use `const { animate, inView, stagger } = Motion` for spring and interaction animations." },
  { value: "lenis", label: "Lenis smooth scroll", hint: "Smooth, inertial page scrolling.", prompt: "Lenis smooth scrolling: load https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js (and dist/lenis.css) with defer. Do not start it when the visitor prefers reduced motion. Keep anchor links, keyboard scrolling and the mobile menu working; with GSAP, drive Lenis from gsap.ticker and call ScrollTrigger.update on scroll." },
  { value: "splittype", label: "SplitType text reveals", hint: "Animated headings, line by line.", prompt: "SplitType: load https://unpkg.com/split-type with defer, split only the hero heading and one or two important headings into lines or words, and animate them with transform and opacity (staggered, masked line reveals). Revert the split on resize, and show plain text for reduced motion." },
  { value: "lottie", label: "Lottie animations", hint: "Animated illustrations and icons.", prompt: "Lottie: use lottie-web (https://cdn.jsdelivr.net/npm/lottie-web@5/build/player/lottie_light.min.js) only where an animated illustration or icon adds value, lazy-loaded when it nears the viewport. Use small inline JSON animations, no autoplay for reduced motion, and a static fallback image." },
  { value: "rive", label: "Rive interactions", hint: "Interactive animated graphics.", prompt: "Rive: use @rive-app/canvas (https://unpkg.com/@rive-app/canvas) for at most one interactive animated element, lazy-loaded on view, with a static fallback. Skip it if no suitable .riv file is available." },
  { value: "swiper", label: "Swiper sliders", hint: "Touch sliders, galleries and carousels.", prompt: "Swiper: load https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js and swiper-bundle.min.css with defer for testimonials, galleries and carousels. Enable keyboard, a11y and pagination, set breakpoints for phone, tablet and desktop, and pause any autoplay on hover and for reduced motion." },
  { value: "autoanimate", label: "AutoAnimate", hint: "Smooth list and layout changes.", prompt: "AutoAnimate: load https://cdn.jsdelivr.net/npm/@formkit/auto-animate and call autoAnimate(el) on lists, filters, tabs and accordions whose children are added, removed or reordered. Do not use it on large lists." },
  { value: "css", label: "CSS animations", hint: "Native keyframes and transitions.", prompt: "CSS animations: use native transitions and @keyframes for simple entrances and state changes, animating transform and opacity only." },
  { value: "scroll-triggered", label: "Scroll-triggered", hint: "Content animates as it enters view.", prompt: "Scroll-triggered animations: reveal sections and cards as they enter the viewport (ScrollTrigger when GSAP is on, otherwise IntersectionObserver), once each." },
  { value: "parallax", label: "Parallax", hint: "Layers move at different speeds.", prompt: "Parallax: subtle depth on one or two images (at most about 10% travel), disabled on touch devices and for reduced motion." },
  { value: "micro", label: "Micro-interactions", hint: "Small feedback on hover, press and focus.", prompt: "Micro-interactions: clear hover, focus and press feedback on buttons, links, cards and form fields, 120-250ms with ease-out." },
];

export const LAYOUTS: Option[] = [
  { value: "bento", label: "Bento grid", hint: "Tiles of mixed sizes.", prompt: "Bento grid for features or services: tiles of different sizes that reflect importance, with no empty cells at any breakpoint." },
  { value: "asymmetric", label: "Asymmetric grid", hint: "Off-balance columns.", prompt: "Asymmetric grid: uneven column spans (for example 7/5 or 8/4) that collapse to one column on mobile." },
  { value: "full-width", label: "Full-width sections", hint: "Edge-to-edge bands.", prompt: "Full-width sections: edge-to-edge bands with content held to a readable max width." },
  { value: "split", label: "Split layout", hint: "Two halves side by side.", prompt: "Split layout: paired halves of text and media, alternating sides where it helps the reading order." },
  { value: "editorial", label: "Editorial layout", hint: "Column grid like a magazine.", prompt: "Editorial layout: a 12-column grid with offset headings, pull quotes and captioned imagery." },
  { value: "masonry", label: "Masonry", hint: "Staggered columns.", prompt: "Masonry layout for galleries or posts: staggered columns of mixed heights with fixed aspect ratios so nothing shifts." },
  { value: "zigzag", label: "Zig-zag rows", hint: "Image and text alternate.", prompt: "Zig-zag rows: image and text alternate sides row by row, stacking image-first on mobile." },
  { value: "overlap", label: "Overlapping layers", hint: "Cards over images.", prompt: "Overlapping layers: cards or text panels that overlap large images by about 10 to 15%, with enough contrast and no clipped text on mobile." },
  { value: "sticky-side", label: "Sticky side column", hint: "Heading stays while content scrolls.", prompt: "Sticky side column: a heading or summary that stays in view while the content beside it scrolls (position: sticky), stacking on mobile." },
  { value: "timeline", label: "Timeline / steps", hint: "Numbered process.", prompt: "Timeline layout for process or history: numbered steps along a line, vertical on mobile." },
  { value: "cards", label: "Card-based", hint: "Content in repeatable cards.", prompt: "Card-based layout for repeatable content: equal heights, aligned actions, no cards nested inside cards." },
  { value: "carousel", label: "Carousel / slider", hint: "Swipeable row of slides.", prompt: "Carousel layout for testimonials, services or featured items: a swipeable slider (Swiper from jsDelivr, loaded with defer) with visible arrows and pagination, keyboard and touch support, 1 slide on phones, 2 on tablets, 3 on desktop, and no autoplay unless it pauses on hover and for reduced motion." },
  { value: "gallery-slider", label: "Gallery slider", hint: "Large images with thumbnails.", prompt: "Gallery slider: one large real image at a time with a thumbnail strip or counter, swipe and arrow-key navigation, fixed aspect ratio so nothing shifts." },
  { value: "horizontal-scroll", label: "Horizontal scroll row", hint: "Cards scroll sideways.", prompt: "Horizontal scroll row: cards in a scroll-snapping row (overflow-x with scroll-snap) with a partly visible next card as a cue; never hijack vertical scrolling." },
  { value: "pinned-story", label: "Pinned storytelling", hint: "Section pins while content changes.", prompt: "Pinned storytelling: one section pins for a short distance while its text and image steps change (ScrollTrigger pin on desktop only), stacking as plain sections on mobile and for reduced motion." },
  { value: "stacked-cards", label: "Stacking cards", hint: "Cards pile up as you scroll.", prompt: "Stacking cards: a few full-width cards that stick (position: sticky) and stack over each other as the visitor scrolls, with a small scale or dim on the covered card; plain vertical list on mobile." },
  { value: "tabs", label: "Tabs / accordion", hint: "Switch content in place.", prompt: "Tabs or accordion for services, pricing or FAQs: keyboard-accessible (arrow keys, aria-selected / aria-expanded), only one panel open at a time, animated with height or opacity without layout jumps." },
  { value: "alternating-bands", label: "Alternating color bands", hint: "Sections switch background.", prompt: "Alternating color bands: consecutive sections switch between two or three background tones from the palette to separate content, with consistent padding and enough contrast." },
  { value: "hero-media", label: "Full-bleed media sections", hint: "Big image or video backdrops.", prompt: "Full-bleed media sections: large real images behind short text with a contrast overlay, used for one or two statement sections, with text kept inside the safe area on every breakpoint." },
  { value: "centered-stack", label: "Centered single column", hint: "Narrow, focused reading flow.", prompt: "Centered single column: a narrow, focused flow with generous vertical spacing, one idea per screen, and wide media breaking out of the column occasionally." },
  { value: "feature-grid", label: "Icon feature grid", hint: "3 or 4 evenly spaced features.", prompt: "Icon feature grid: 3 or 4 columns of icon, short title and one-line description with even spacing, collapsing to 2 then 1 column." },
  { value: "before-after", label: "Before / after", hint: "Compare two images.", prompt: "Before / after: a draggable comparison of two real images with a keyboard-accessible handle (range input), same aspect ratio for both." },
];

/**
 * Extra features that can be added on top of a site's own sections (their own sections stay).
 * `prompt` is the instruction handed to Claude. Existing content is never removed.
 */
const FEATURE_LIST = [
  { value: "home-slider", group: "Sliders", label: "Home page slider", prompt: "Home page slider: turn the hero into a slider of 3 to 4 slides built from the site's real headline, offer and images, with arrows, dots, swipe on touch, keyboard control and a pause on hover. No autoplay faster than 6 seconds." },
  { value: "services-tabs", group: "Content", label: "Services tabs", prompt: "Services tabs: present the existing services as accessible tabs (role=tablist, arrow-key navigation), each panel with the real description, image and a call to action. Stack as an accordion on phones." },
  { value: "reviews-carousel", group: "Sliders", label: "Reviews carousel", prompt: "Reviews carousel: show the site's real reviews in a swipeable carousel with the star rating and reviewer name. Never invent reviews." },
  { value: "before-after", group: "Image effects", label: "Before / after slider", prompt: "Before and after slider: a draggable compare slider for the site's own before and after or portfolio images, usable by keyboard and touch." },
  { value: "gallery-lightbox", group: "Image effects", label: "Gallery with lightbox", prompt: "Gallery with lightbox: the site's real images in a tidy grid that open in a lightbox with next, previous and close, keyboard and swipe support." },
  { value: "faq-accordion", group: "Content", label: "FAQ accordion", prompt: "FAQ accordion: the existing questions as an accessible accordion (button, aria-expanded), one open at a time." },
  { value: "pricing-toggle", group: "Content", label: "Pricing / package tabs", prompt: "Pricing tabs: the existing prices or packages grouped under tabs or a toggle, with a clear call to action on each. Only real prices from the site." },
  { value: "stats-counters", group: "Content", label: "Animated stats", prompt: "Animated stats: count-up figures (years, clients, projects) taken only from real numbers on the site, final number already in the HTML." },
  { value: "logo-marquee", group: "Sliders", label: "Logo / partner marquee", prompt: "Logo marquee: a slow, pausable strip of the site's real partner or client logos or accreditation badges." },
  { value: "sticky-cta", group: "Header and navigation", label: "Sticky call / book button", prompt: "Sticky action bar: a compact call or book button that stays reachable on phones, using the site's real phone number or booking link." },
  { value: "announcement-bar", group: "Header and navigation", label: "Announcement bar", prompt: "Announcement bar: a slim dismissible bar above the header for the site's real offer, hours or notice." },
  { value: "video-hero", group: "Content", label: "Video hero", prompt: "Video hero: a muted, looping, poster-first background video only if the site has real footage, otherwise a subtle image motion; never autoplay audio." },
  { value: "mega-menu", group: "Header and navigation", label: "Dropdown / mega menu", prompt: "Menu: keep every existing menu item, with accessible dropdowns for sub pages and a clean full-screen menu on phones." },
  { value: "image-reveal", group: "Image effects", label: "Images reveal on scroll", prompt: "Image reveal on scroll: as each image scrolls into view, fade and lift it in (opacity 0 to 1, translateY 24px to 0, about 0.7s ease-out) or unmask it with a clip-path wipe. Use one IntersectionObserver (or ScrollTrigger when GSAP is on), reveal each image once, stagger images in the same row by about 80ms, keep the hero image visible at once, set width and height so nothing shifts, load below-the-fold images with loading=lazy, and show everything immediately when prefers-reduced-motion is set or JavaScript is off." },
  { value: "back-to-top", group: "Header and navigation", label: "Back to top button", prompt: "Back to top: a small button that appears after scrolling and returns to the top smoothly, respecting reduced motion." },
  { value: "sticky-header", group: "Header and navigation", label: "Sticky header", prompt: "Sticky header: the header stays fixed at the top while scrolling. It shrinks a little (less padding, smaller logo) and gains a soft shadow after about 40px of scroll. Keep every menu item and the call button visible, never cover anchored sections (use scroll-margin-top), and animate only transform and opacity." },
  { value: "transparent-header", group: "Header and navigation", label: "Transparent header over the hero", prompt: "Transparent header: the header sits over the hero with light text and a clear background, then turns solid with dark text once the page scrolls past the hero. Check text contrast on both states." },
  { value: "hide-header", group: "Header and navigation", label: "Header hides on scroll down", prompt: "Smart header: the header slides out of view when scrolling down and slides back when scrolling up or near the top. Respect reduced motion and keep it keyboard reachable (focus inside it shows it)." },
  { value: "scroll-progress", group: "Header and navigation", label: "Scroll progress bar", prompt: "Scroll progress: a 3px bar at the top of the page in the accent colour that fills as the page is read. Use transform scaleX, not width, and hide it for reduced motion." },
  { value: "fade-slider", group: "Sliders", label: "Fade slider (crossfade)", prompt: "Fade slider: 3 to 4 slides that crossfade in place (no sideways movement), with the real headline, offer and image on each, dots, arrows, swipe, pause on hover and focus, and autoplay off for reduced motion." },
  { value: "kenburns-slider", group: "Sliders", label: "Ken Burns slider", prompt: "Ken Burns slider: full-width image slides with a slow zoom and pan (scale 1 to 1.08 over about 8s) and a crossfade between slides. Real images and headlines only, text kept readable with a scrim, autoplay off for reduced motion." },
  { value: "split-slider", group: "Sliders", label: "Split slider (text + image panels)", prompt: "Split slider: each slide is two panels, text on one side and an image on the other, that slide in from opposite directions. Real content only; dots and arrows are keyboard reachable." },
  { value: "thumbs-slider", group: "Sliders", label: "Slider with thumbnails", prompt: "Thumbnail slider: one large image with a row of clickable thumbnails below that sets the active slide. Use the site's real gallery images; arrow keys move between slides." },
  { value: "cards-carousel", group: "Sliders", label: "Multi-card carousel (peek next)", prompt: "Card carousel: several cards visible at once (3 on desktop, 2 on tablet, 1.2 on phones so the next card peeks in), scroll-snap, swipe, arrows and dots. Use it for services, team or products from the real content." },
  { value: "vertical-slider", group: "Sliders", label: "Vertical slider", prompt: "Vertical slider: slides stack and move up and down with a clear active indicator on the side, wheel and swipe support inside the block only (never trap page scroll), and arrow-key control." },
  { value: "testimonial-slider", group: "Sliders", label: "Testimonial slider", prompt: "Testimonial slider: one large real quote at a time with the reviewer name and star rating, fading between quotes, with dots and arrows. Never invent reviews." },
  { value: "reveal-clip", group: "Image effects", label: "Image reveal: wipe (clip-path)", prompt: "Image wipe reveal: each image is uncovered with a clip-path wipe (inset 0 0 100% 0 to 0) over about 0.9s as it enters view, with the image fully visible if clip-path or JavaScript is unavailable." },
  { value: "reveal-zoom", group: "Image effects", label: "Image reveal: zoom settle", prompt: "Image zoom reveal: images enter slightly enlarged and blurred-free (scale 1.12 to 1) with a fade, inside an overflow-hidden frame, about 1s ease-out, once per image." },
  { value: "hover-zoom", group: "Image effects", label: "Image hover zoom", prompt: "Image hover: images scale up gently (1.05) inside an overflow-hidden frame on hover, with a caption or arrow sliding in. Only behind @media (hover: hover) with a focus-visible equivalent." },
  { value: "image-parallax", group: "Image effects", label: "Image parallax", prompt: "Image parallax: two or three large images move slower than the page (about 8 to 10% travel) inside fixed-ratio frames. Disabled on touch devices and for reduced motion." },
  { value: "masonry-gallery", group: "Image effects", label: "Masonry gallery", prompt: "Masonry gallery: the site's real images in a columns layout of mixed heights (3 columns on desktop, 2 on tablet, 1 to 2 on phones) with set aspect ratios so nothing shifts, opening in a lightbox." },
  { value: "stack-cards", group: "Cards and sections", label: "Stacking cards on scroll (only if wanted)", prompt: "Stacking cards: cards pin and stack over each other as the page scrolls (position: sticky with a small top offset per card). Use it for one section only, keep all text readable, and turn it off on phones and for reduced motion." },
  { value: "overlay-cards", group: "Cards and sections", label: "Image cards with text overlay", prompt: "Image cards: each card is a real photo with the title and a short line over a dark gradient scrim, the whole card linking to its page, with an equal height and a visible focus state." },
  { value: "icon-grid", group: "Cards and sections", label: "Icon grid", prompt: "Icon grid: services or benefits as a clean grid of simple SVG icons with a short title and one line, without boxes around every item." },
  { value: "numbered-list", group: "Cards and sections", label: "Numbered list", prompt: "Numbered list: services or steps in a large-number list (01, 02, 03) with a title, one line and a thin divider between rows, no cards." },
  { value: "alternating-rows", group: "Cards and sections", label: "Alternating image and text rows", prompt: "Alternating rows: each service or story is a row with an image on one side and text on the other, switching sides each row and stacking image-first on phones." },
  { value: "featured-list", group: "Cards and sections", label: "One featured item plus a list", prompt: "Featured plus list: one large featured item (the main service or offer) beside a compact list of the others, collapsing to a single column on phones." },
  { value: "horizontal-rail", group: "Cards and sections", label: "Horizontal scroll rail", prompt: "Horizontal rail: cards in a single row that scrolls sideways with scroll-snap and visible edges, with keyboard access and a scrollbar or arrows. It does not hijack page scroll." },
  { value: "flip-cards", group: "Cards and sections", label: "Flip cards on hover", prompt: "Flip cards: a card turns over on hover or tap to show a short detail on the back (CSS 3D transform), with the same information reachable by keyboard and for reduced motion." },
  { value: "compare-columns", group: "Cards and sections", label: "Comparison columns", prompt: "Comparison columns: two or three plans, treatments or options side by side with a highlighted recommended column and a clear action in each, using only real details." },
  { value: "filter-gallery", group: "Cards and sections", label: "Filterable gallery", prompt: "Filterable gallery: a row of filter buttons (for example by service) above the gallery, showing only matching real images, with the active filter clear and keyboard usable." },
  { value: "accordion-services", group: "Cards and sections", label: "Services as an accordion", prompt: "Services accordion: the services as expandable rows, one open at a time, each with the real description and a call to action, built with buttons and aria-expanded." },
  { value: "hover-tabs", group: "Cards and sections", label: "Hover tabs", prompt: "Hover tabs: a row or column of tab labels (services, treatments or highlights) where hovering a label shows its panel with the real image and text. Also open the panel on focus and click so touch and keyboard users get it, use role=tablist, tab and tabpanel with arrow-key support, and on phones show the labels as tap tabs or an accordion." },
] as const;

/** The library or technique an option is built with. Shown as a coloured badge in the Design popup. */

export type Lib = "GSAP" | "Swiper" | "Lenis" | "SplitType" | "Lottie" | "Rive" | "AutoAnimate" | "Motion" | "CSS" | "JavaScript";

export const LIB_STYLE: Record<Lib, string> = {
  GSAP: "border-green-300 bg-green-50 text-green-800",
  Swiper: "border-blue-300 bg-blue-50 text-blue-800",
  Lenis: "border-violet-300 bg-violet-50 text-violet-800",
  SplitType: "border-pink-300 bg-pink-50 text-pink-800",
  Lottie: "border-teal-300 bg-teal-50 text-teal-800",
  Rive: "border-orange-300 bg-orange-50 text-orange-800",
  AutoAnimate: "border-cyan-300 bg-cyan-50 text-cyan-800",
  Motion: "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-800",
  CSS: "border-slate-300 bg-slate-50 text-slate-700",
  JavaScript: "border-amber-300 bg-amber-50 text-amber-800",
};

/** Libraries per layout. Layouts not listed use plain CSS. */
export const LAYOUT_LIBS: Record<string, Lib[]> = {
  carousel: ["Swiper"],
  "gallery-slider": ["Swiper"],
  "pinned-story": ["GSAP"],
  tabs: ["JavaScript"],
  "before-after": ["JavaScript"],
};

const SWIPER = ["home-slider", "reviews-carousel", "fade-slider", "kenburns-slider", "split-slider", "thumbs-slider", "cards-carousel", "vertical-slider", "testimonial-slider"];
const GSAP_FEATURES = ["image-reveal", "reveal-clip", "reveal-zoom", "image-parallax", "stats-counters"];
const JS_FEATURES = ["services-tabs", "faq-accordion", "pricing-toggle", "before-after", "gallery-lightbox", "filter-gallery", "accordion-services", "mega-menu", "scroll-progress", "hide-header", "back-to-top", "announcement-bar", "sticky-header", "transparent-header"];

function featureLibs(value: string): Lib[] {
  if (SWIPER.includes(value)) return value === "kenburns-slider" ? ["Swiper", "CSS"] : ["Swiper"];
  if (GSAP_FEATURES.includes(value)) return ["GSAP"];
  if (value === "filter-gallery") return ["JavaScript", "AutoAnimate"];
  if (JS_FEATURES.includes(value)) return ["JavaScript"];
  return ["CSS"];
}

const SWIPER_NOTE = " Build it with Swiper (load swiper-bundle.min.js and swiper-bundle.min.css from https://cdn.jsdelivr.net/npm/swiper@11 once, with defer), not hand-written slider code, with keyboard and touch support and any autoplay paused on hover and for reduced motion.";
const GSAP_NOTE = " Use GSAP ScrollTrigger when GSAP is on for this page; otherwise use IntersectionObserver and CSS.";

/** The extra features, each with the libraries it is built with. */
export const FEATURES = FEATURE_LIST.map((f) => {
  const libs = featureLibs(f.value);
  const note = libs.includes("Swiper") ? SWIPER_NOTE : libs.includes("GSAP") && !/ScrollTrigger/.test(f.prompt) ? GSAP_NOTE : "";
  return { ...f, libs, prompt: f.prompt + note };
});
export const FEATURE_GROUPS = [...new Set(FEATURES.map((f) => f.group))];

/** What was chosen on the prompt screen. Layouts and motion are option values; features are feature values. */
export type DesignChoices = { layouts: string[]; motion: string[]; features: string[] };
export const NO_CHOICES: DesignChoices = { layouts: [], motion: [], features: [] };

const GSAP_CDN = [
  "## GSAP implementation",
  "- Load GSAP 3.12.5 and ScrollTrigger from cdnjs with defer: https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js and https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
  "- Check window.gsap exists, then gsap.registerPlugin(ScrollTrigger). Add class js-motion to <html> only after that check, and scope every hidden start state in CSS to .js-motion so the page is complete without JavaScript.",
  "- Put all motion in one gsap.matchMedia(): \"(prefers-reduced-motion: no-preference)\" for motion, \"(min-width: 1024px)\" for pinned or horizontal effects. Return a cleanup from each.",
  "- Use timelines for sequences, ScrollTrigger with once: true for reveals, and call ScrollTrigger.refresh() after images and fonts load. The hero plays first, then content reveals as it enters view; one signature moment is better than every block moving the same way.",
];

const pick = (list: Option[], values: string[]) => list.filter((o) => values.includes(o.value) && o.prompt).map((o) => `- ${o.prompt}`);

/** Libraries the choices ask for, by the name used in the page's script tags. */
export function librariesChosen(c: DesignChoices) {
  const libs = new Set<Lib>();
  for (const l of c.layouts) for (const x of LAYOUT_LIBS[l] ?? []) libs.add(x);
  for (const f of FEATURES) if (c.features.includes(f.value)) for (const x of f.libs) libs.add(x);
  const byMotion: Record<string, Lib> = { gsap: "GSAP", "framer-motion": "Motion", lenis: "Lenis", splittype: "SplitType", lottie: "Lottie", rive: "Rive", swiper: "Swiper", autoanimate: "AutoAnimate" };
  for (const m of c.motion) if (byMotion[m]) libs.add(byMotion[m]);
  return [...libs].filter((l) => l !== "CSS" && l !== "JavaScript");
}

/** The design sections added to the prompt. Empty when nothing was chosen. */
export function designBrief(c: DesignChoices) {
  const layouts = pick(LAYOUTS, c.layouts);
  const features = FEATURES.filter((f) => c.features.includes(f.value)).map((f) => `- ${f.prompt}`);
  const styles = pick(MOTION_STYLES, c.motion);
  const libs = c.motion.filter((m) => ["lenis", "framer-motion", "splittype", "lottie", "rive", "swiper", "autoanimate"].includes(m));
  const gsap = c.motion.includes("gsap") || c.layouts.includes("pinned-story");
  const lines: string[] = [];
  if (layouts.length) lines.push("## Layout guidelines", ...layouts, "");
  if (features.length) lines.push("## Features to add (each one is required; real content only)", ...features, "");
  if (styles.length || libs.length || gsap || features.length || layouts.length) {
    lines.push("## Animation and interaction requirements");
    if (!gsap) lines.push("- Do not load GSAP or ScrollTrigger.");
    if (!gsap && !libs.length && !styles.length) lines.push("- Use only light CSS transitions for hover and focus states, plus at most a simple fade-in on scroll with IntersectionObserver.");
    lines.push(...styles,
      "- Motion must explain, guide or give feedback. Entrances 0.6-1.2s with strong ease-out curves; hover feedback 150-300ms. Animate transform, opacity and clip-path only, and never take over the wheel, keyboard or touch scrolling itself.",
      "- Respect prefers-reduced-motion: show content immediately and skip parallax, smooth scrolling, cursor and magnetic effects.",
      "- All content stays visible if a script fails to load: set hidden start states from JavaScript, after the library is confirmed.",
      "- Pick animation to suit the business category and the design: give the page one distinctive animation style, not every effect. Never add animation that has no purpose, never load the same library twice, and never animate many elements at once.",
      "- Performance: prefer transform and opacity, lazy-load heavy assets (Lottie, Rive, large images) when they near the viewport, keep scripts deferred so animation never delays page load, avoid layout shift, and make sure sliders, scrolling and animations work on phone and tablet.",
      "- Use each chosen library for its own job: GSAP for timelines and scroll animation, Lenis only when smooth scrolling improves the page (never scroll hijacking), SplitType for selected headings only, Swiper for sliders and galleries, Lottie or Rive only where an animated illustration adds value, AutoAnimate for simple list changes, Motion (the plain-JavaScript build of Framer Motion) for small UI transitions.", "");
    if (gsap) lines.push(...GSAP_CDN, "");
  }
  const libsUsed = librariesChosen(c);
  if (libsUsed.length) lines.push(`Library scripts are allowed for: ${libsUsed.join(", ")}. Load each once from the CDN address given above, with defer.`, "");
  return lines.length ? ["# Design brief", "Where this brief conflicts with the general rules about external scripts, this brief wins. Accessibility, performance and the ban on invented content always win.", "", ...lines].join("\n").trim() : "";
}

/** The choices an edited prompt still asks for: the settings check only wants what the prompt mentions. */
export function settingsCheck(html: string, c: DesignChoices, editedPrompt?: string) {
  const has = (re: RegExp) => re.test(html);
  const asked = (re: RegExp) => editedPrompt === undefined || re.test(editedPrompt);
  const need: [Lib, RegExp][] = [["GSAP", /gsap/i], ["Swiper", /swiper/i], ["Lenis", /lenis/i], ["SplitType", /split-?type/i], ["Lottie", /lottie/i], ["Rive", /rive/i], ["AutoAnimate", /auto-?animate/i], ["Motion", /motion/i]];
  const wanted: Lib[] = librariesChosen(c);
  const misses = need.filter(([lib, re]) => wanted.includes(lib) && asked(re) && !has(re)).map(([lib]) => `${lib} was chosen but the page does not use it.`);
  if (!has(/prefers-reduced-motion/i) && (wanted.length || c.motion.length)) misses.push("The page has no prefers-reduced-motion rule.");
  return misses;
}
