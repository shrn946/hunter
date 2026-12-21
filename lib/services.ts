// The services on https://nyxens.com/services. Each ticked one gets its own email after an analysis.
export const SERVICES: Record<string, string> = {
  "seo-approval": "SEO approval",
  "website-redesign": "Website Redesign",
  "web-design": "Web Design",
  "web-development": "Website Development",
  "ecommerce-development": "E-commerce Development",
  "app-development": "App Development",
  "seo-services": "SEO Services",
  "digital-marketing": "Digital Marketing",
  "website-speed": "Website Speed Optimization",
  "website-maintenance": "Website Maintenance",
  "website-security": "Website Security",
  "bug-fixing": "Website Bug Fixing & Technical Support",
  "cro": "Conversion Rate Optimization (CRO)",
  "landing-page": "Landing Page Design",
  "hosting-migration": "Website Hosting & Migration",
  "content-ui": "Website Content & UI Improvements",
};

/** What each service offers. The writer reads these, so each email stays about its own service. */
export const DESCRIPTIONS: Record<string, string> = {
  "seo-approval": "Pitch SEO Services and ask the client to approve a free SEO audit. Same as ticking SEO Services.",
  "website-redesign": "Redesign the existing website: modern look, better UI/UX, responsive layouts and clearer calls to action.",
  "web-design": "Attractive, modern design that strengthens brand identity and keeps visitors engaged.",
  "web-development": "Custom build, new features, advanced functionality and integrations that scale.",
  "ecommerce-development": "Build or improve an online store: WooCommerce, product pages, checkout and payments.",
  "app-development": "A custom mobile or web application for how the business works.",
  "seo-services": "Technical and on-page SEO, site structure and keywords to grow organic traffic.",
  "digital-marketing": "Online visibility, engagement and lead generation.",
  "website-speed": "Faster loading, Core Web Vitals, image optimization and caching.",
  "website-maintenance": "Updates, backups, bug fixes, monitoring and support, month after month.",
  "website-security": "Find vulnerabilities, set up SSL and protect the site against common attacks.",
  "bug-fixing": "Fix broken layouts, JavaScript and PHP errors, plugin conflicts and responsive problems.",
  "cro": "Improve landing pages, calls to action, forms and user journeys to win more customers.",
  "landing-page": "High-converting landing pages for a service, campaign, promotion or lead generation.",
  "hosting-migration": "Move a website, set up hosting, transfer domains and fix hosting problems.",
  "content-ui": "Better page structure, typography, visual consistency and content presentation.",
};
export const ALL_SERVICES = Object.keys(SERVICES);
/** Nothing ticked is "No Service (General Email)", the default. */
const DEFAULT_SERVICES: string[] = [];
export const NO_SERVICE = "No Service (General Email)";
export const SERVICES_KEY = "services";
/** The emails written for one proposal, one per service. */
export const versionsKey = (proposalId: string) => `versions:${proposalId}`;
export type Versions = Record<string, { subject: string; body: string }>;

/** The ticked services; none (a general email) until you tick some. */
export function savedServices(value: string | undefined) {
  if (value === undefined) return DEFAULT_SERVICES;
  try {
    const list = JSON.parse(value) as unknown;
    return Array.isArray(list) ? ALL_SERVICES.filter((id) => list.includes(id)) : DEFAULT_SERVICES;
  } catch {
    return DEFAULT_SERVICES;
  }
}

const IDEAS: Record<string, [string, string]> = {
  "seo-approval": ["A free SEO audit for", "I had a look at how your website shows up in search. Could I run a free SEO audit for you? It would show what is holding you back on Google, and you would only need to say yes."],
  "website-redesign": ["A redesign idea for", "I had a look at your website and think a redesign could give it a modern look, a better layout on phones and clearer calls to action."],
  "web-design": ["A fresh design for", "I had a look at your website and have some ideas for a cleaner design that is easier to use on phones."],
  "web-development": ["Your website, built to do more:", "I had a look at your website. We build websites that are quick, easy to update and able to take enquiries or bookings."],
  "ecommerce-development": ["Selling online with", "We build and improve online stores, with clear product pages, a simple checkout and secure payments, and I think one could suit your business."],
  "app-development": ["An app idea for", "We build apps that let customers book, order or get in touch from their phone, and I think one could suit your business."],
  "seo-services": ["Getting found on Google:", "We improve the technical and on-page side of a website, its structure and its keywords, so more of the right people find you in search."],
  "digital-marketing": ["Getting more enquiries for", "We help businesses get found online and turn visitors into enquiries, through search and social media."],
  "website-speed": ["A faster website for", "I noticed your website could load faster. We improve loading times, Core Web Vitals and images, so visitors stay and search engines rank you higher."],
  "website-maintenance": ["Looking after the website of", "We keep websites updated, backed up and secure, so that you do not have to think about it."],
  "website-security": ["Keeping the website of", "We check a website for weak points, set up SSL and protect it against common attacks, so that you and your customers stay safe."],
  "bug-fixing": ["Fixing problems on the website of", "We fix broken layouts, script errors, plugin conflicts and phone display problems quickly, and stay on hand for support."],
  "cro": ["Turning more visitors into customers for", "We improve pages, calls to action, forms and the steps a visitor takes, so a larger share of visitors get in touch or buy."],
  "landing-page": ["A landing page for", "We design landing pages that focus on one service or offer and are built to bring in enquiries."],
  "hosting-migration": ["Hosting and moving the website of", "We move websites to better hosting, transfer domains and fix hosting problems, with no lost pages or email."],
  "content-ui": ["Polishing the website of", "We tidy page structure, typography and visual consistency, so your content is easier to read and looks more professional."],
};

/** Used when no email has been written for that service yet. */
export function standardEmail(id: string, business: string) {
  const [subject, idea] = IDEAS[id] ?? IDEAS["web-design"];
  return { subject: `${subject} ${business}`, body: `Hello ${business} team,\n\n${idea} Would you be open to a short chat about it?` };
}
