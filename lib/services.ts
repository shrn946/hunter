// The services on https://nyxens.com/services. Each ticked one gets its own email after an analysis.
export const SERVICES: Record<string, string> = {
  "web-design": "Web Design",
  "web-development": "Website Development",
  "app-development": "App Development",
  "digital-marketing": "Digital Marketing",
  "website-maintenance": "Website Maintenance",
};
export const ALL_SERVICES = Object.keys(SERVICES);
export const SERVICES_KEY = "services";
/** The emails written for one proposal, one per service. */
export const versionsKey = (proposalId: string) => `versions:${proposalId}`;
export type Versions = Record<string, { subject: string; body: string }>;

/** The ticked services; all of them until you untick some. */
export function savedServices(value: string | undefined) {
  if (value === undefined) return ALL_SERVICES;
  try {
    const list = JSON.parse(value) as unknown;
    return Array.isArray(list) ? ALL_SERVICES.filter((id) => list.includes(id)) : ALL_SERVICES;
  } catch {
    return ALL_SERVICES;
  }
}

const IDEAS: Record<string, [string, string]> = {
  "web-design": ["A fresh design for", "I had a look at your website and have some ideas for a cleaner design that is easier to use on phones."],
  "web-development": ["Your website, built to do more:", "I had a look at your website. We build websites that are quick, easy to update and able to take enquiries or bookings."],
  "app-development": ["An app idea for", "We build apps that let customers book, order or get in touch from their phone, and I think one could suit your business."],
  "digital-marketing": ["Getting more enquiries for", "We help businesses get found online and turn visitors into enquiries, through search and social media."],
  "website-maintenance": ["Looking after the website of", "We keep websites updated, backed up and secure, so that you do not have to think about it."],
};

/** Used when no email has been written for that service yet. */
export function standardEmail(id: string, business: string) {
  const [subject, idea] = IDEAS[id] ?? IDEAS["web-design"];
  return { subject: `${subject} ${business}`, body: `Hello ${business} team,\n\n${idea} Would you be open to a short chat about it?` };
}
