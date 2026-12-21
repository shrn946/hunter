// Puts a website into one business category from the words on it. No AI call: the analysis stays free and works on both sites.
export const OTHER = "Other / Uncategorized";
/** The one list of names used everywhere, so the same industry is never named two ways. */
const INDUSTRIES: Record<string, string> = {
  "Real Estate": "real_estate property properties realtor estate_agent for_sale rent listings mortgage",
  "Healthcare & Medical": "dentist dental dentistry orthodont implant clinic doctor physician gp medical_practice urgent_care health_centre physiotherap physio chiropract osteopath rehabilitation psychiatrist psycholog counselling counseling therapy therapist mental_health ophthalmolog optometr eye_clinic lasik hospital patient patients nurse surgeon surgery plastic_surgeon plastic_surgery gynecolog vet veterinary",
  "Restaurants & Food": "restaurant cafe menu catering bakery pizza bar dining takeaway chef coffee brewery",
  "E-commerce": "add_to_cart shop_online online_store checkout shipping free_delivery products collection basket",
  Education: "school college university tutoring course training academy students enrol enroll curriculum",
  Construction: "builder construction plumber plumbing electrician electrical roofing renovation carpentry painter hvac landscaping architect contractor",
  "Legal Services": "lawyer law_firm solicitor attorney legal barrister litigation conveyancing",
  "Finance & Accounting": "accountant accounting bookkeeping tax financial_adviser financial_planning insurance wealth loans investment",
  "Technology & Software": "software saas platform app_development it_services cloud cyber_security managed_it",
  "Travel & Tourism": "hotel travel tours resort accommodation booking holiday vacation tourism",
  Automotive: "car_dealer used_cars mechanic auto_repair automotive tyres vehicle servicing",
  "Beauty & Wellness": "skin_care skincare dermatolog facial botox filler aesthetic laser beauty salon cosmetic spa massage weight_loss fat_loss gym fitness personal_trainer yoga pilates nutrition diet",
  "Digital Agencies": "marketing_agency seo digital_marketing branding advertising web_design creative_agency web_development",
  Manufacturing: "manufacturer manufacturing factory industrial fabrication machinery supplier wholesale production engineering",
};

export const CATEGORY_NAMES = [...Object.keys(INDUSTRIES), OTHER];

const stems = Object.fromEntries(Object.entries(INDUSTRIES).map(([name, words]) => [name, words.split(/\s+/).map((w) => w.replace(/_/g, " "))]));
/** How often the word starts a word in the text (so "car" does not match "care"). */
const count = (text: string, phrase: string) => {
  let n = 0;
  for (let at = text.indexOf(phrase); at !== -1 && n < 20; at = text.indexOf(phrase, at + phrase.length)) if (!/[a-z0-9]/.test(text[at - 1] ?? " ")) n++;
  return n;
};

/** The best-matching category for what the site says about itself, or "Other / Uncategorized" when nothing stands out. `lead` is the title, description and headings, which count three times. */
export function categorize(lead: string, body: string) {
  const l = ` ${lead.toLowerCase()} `, b = ` ${body.toLowerCase().slice(0, 20000)} `;
  let best = "", top = 0, second = 0;
  for (const [name, words] of Object.entries(stems)) {
    let score = 0;
    for (const w of words) score += count(l, w) * 3 + count(b, w);
    if (score > top) { second = top; top = score; best = name; } else if (score > second) second = score;
  }
  return top >= 4 && top > second * 1.2 ? best : OTHER;
}
