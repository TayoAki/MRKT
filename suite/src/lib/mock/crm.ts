import type { ModuleId, TagColor } from "@/lib/modules";
import { NOW, at } from "@/lib/mock/now";
import { mulberry32 } from "@/lib/mock/random";

/* ------------------------------------------------------------------ */
/* Companies                                                           */
/* ------------------------------------------------------------------ */

export type Company = {
  id: string;
  name: string;
  domain: string;
  industry: string;
  employees: number;
  arr: number;
  city: string;
};

export const COMPANIES: Company[] = [
  { id: "c1", name: "Lumen Labs", domain: "lumenlabs.io", industry: "Developer tools", employees: 84, arr: 6_200_000, city: "Berlin" },
  { id: "c2", name: "Brightline Health", domain: "brightline.health", industry: "Healthcare", employees: 320, arr: 41_000_000, city: "Boston" },
  { id: "c3", name: "Harbor & Pine", domain: "harborandpine.com", industry: "Retail", employees: 56, arr: 3_800_000, city: "Portland" },
  { id: "c4", name: "Quantra Systems", domain: "quantra.dev", industry: "Fintech", employees: 140, arr: 12_500_000, city: "London" },
  { id: "c5", name: "Fieldnote", domain: "fieldnote.app", industry: "Productivity", employees: 22, arr: 1_100_000, city: "Lisbon" },
  { id: "c6", name: "Orbit Freight", domain: "orbitfreight.com", industry: "Logistics", employees: 610, arr: 88_000_000, city: "Rotterdam" },
  { id: "c7", name: "Saltwater Studio", domain: "saltwater.studio", industry: "Design agency", employees: 18, arr: 2_400_000, city: "Sydney" },
  { id: "c8", name: "Kestrel Bank", domain: "kestrel.bank", industry: "Banking", employees: 1_200, arr: 230_000_000, city: "Toronto" },
  { id: "c9", name: "Mosaic Learning", domain: "mosaic.school", industry: "Education", employees: 75, arr: 5_600_000, city: "Austin" },
  { id: "c10", name: "Atlas Outdoor", domain: "atlasoutdoor.co", industry: "Consumer goods", employees: 210, arr: 19_000_000, city: "Denver" },
];

export const companyById = (id: string): Company => COMPANIES.find((c) => c.id === id) ?? COMPANIES[0];

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export type Stage = "lead" | "subscriber" | "mql" | "opportunity" | "customer" | "churned";

export const STAGES: Record<Stage, { label: string; color: TagColor }> = {
  lead: { label: "Lead", color: "gray" },
  subscriber: { label: "Subscriber", color: "sky" },
  mql: { label: "MQL", color: "purple" },
  opportunity: { label: "Opportunity", color: "orange" },
  customer: { label: "Customer", color: "green" },
  churned: { label: "Churned", color: "red" },
};

export type Person = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  companyId: string;
  jobTitle: string;
  stage: Stage;
  value: number;
  lastTouch: { module: ModuleId; label: string; at: string };
  score: number;
  owner: string;
  addedAt: string;
  city: string;
  country: string;
  tags: string[];
};

export const OWNERS = ["Ana Ruiz", "Ben Okoro", "Clara Voss"] as const;

export const PEOPLE: Person[] = [
  { id: "p1", firstName: "Maya", lastName: "Chen", email: "maya@lumenlabs.io", companyId: "c1", jobTitle: "Head of Growth", stage: "opportunity", value: 24000, lastTouch: { module: "analytics", label: "Viewed /pricing", at: at(0, 9, 42) }, score: 5, owner: "Ana Ruiz", addedAt: at(-41, 10), city: "Berlin", country: "DE", tags: ["ICP", "Webinar"] },
  { id: "p2", firstName: "Theo", lastName: "Park", email: "theo@lumenlabs.io", companyId: "c1", jobTitle: "CTO", stage: "opportunity", value: 0, lastTouch: { module: "crm", label: "Demo booked", at: at(0, 8, 15) }, score: 4, owner: "Ana Ruiz", addedAt: at(-39, 14), city: "Berlin", country: "DE", tags: ["ICP"] },
  { id: "p3", firstName: "Priya", lastName: "Nair", email: "priya@brightline.health", companyId: "c2", jobTitle: "VP Marketing", stage: "customer", value: 58000, lastTouch: { module: "email", label: "Opened Field notes", at: at(-1, 16, 5) }, score: 5, owner: "Ben Okoro", addedAt: at(-210, 9), city: "Boston", country: "US", tags: ["Enterprise"] },
  { id: "p4", firstName: "Jonas", lastName: "Weber", email: "jonas@quantra.dev", companyId: "c4", jobTitle: "Product Marketing Lead", stage: "mql", value: 0, lastTouch: { module: "seo", label: "Arrived via \"self hosted crm\"", at: at(-1, 11, 30) }, score: 4, owner: "Clara Voss", addedAt: at(-12, 12), city: "London", country: "GB", tags: ["Trial"] },
  { id: "p5", firstName: "Sofia", lastName: "Alvarez", email: "sofia@harborandpine.com", companyId: "c3", jobTitle: "Founder", stage: "customer", value: 12400, lastTouch: { module: "site", label: "Read Field notes: spring", at: at(-2, 19, 10) }, score: 4, owner: "Ana Ruiz", addedAt: at(-160, 10), city: "Portland", country: "US", tags: ["SMB"] },
  { id: "p6", firstName: "Liam", lastName: "O'Connor", email: "liam@orbitfreight.com", companyId: "c6", jobTitle: "Director of Demand Gen", stage: "opportunity", value: 0, lastTouch: { module: "email", label: "Clicked Spring launch", at: at(-1, 9, 2) }, score: 3, owner: "Ben Okoro", addedAt: at(-27, 15), city: "Rotterdam", country: "NL", tags: ["Enterprise"] },
  { id: "p7", firstName: "Amara", lastName: "Okafor", email: "amara@fieldnote.app", companyId: "c5", jobTitle: "Growth Marketer", stage: "subscriber", value: 0, lastTouch: { module: "social", label: "Clicked LinkedIn post", at: at(-3, 13, 40) }, score: 3, owner: "Clara Voss", addedAt: at(-8, 18), city: "Lisbon", country: "PT", tags: ["Newsletter"] },
  { id: "p8", firstName: "Kenji", lastName: "Watanabe", email: "kenji@kestrel.bank", companyId: "c8", jobTitle: "Head of Digital", stage: "mql", value: 0, lastTouch: { module: "analytics", label: "Viewed /security", at: at(-2, 10, 22) }, score: 4, owner: "Ben Okoro", addedAt: at(-19, 9), city: "Toronto", country: "CA", tags: ["Enterprise", "Security review"] },
  { id: "p9", firstName: "Elena", lastName: "Petrova", email: "elena@saltwater.studio", companyId: "c7", jobTitle: "Creative Director", stage: "customer", value: 9600, lastTouch: { module: "crm", label: "Renewal signed", at: at(-6, 15, 0) }, score: 5, owner: "Ana Ruiz", addedAt: at(-300, 11), city: "Sydney", country: "AU", tags: ["Agency"] },
  { id: "p10", firstName: "Noah", lastName: "Fischer", email: "noah@quantra.dev", companyId: "c4", jobTitle: "Marketing Ops", stage: "lead", value: 0, lastTouch: { module: "site", label: "Signed up from blog", at: at(-4, 8, 50) }, score: 2, owner: "Clara Voss", addedAt: at(-4, 8, 50), city: "London", country: "GB", tags: [] },
  { id: "p11", firstName: "Chloé", lastName: "Martin", email: "chloe@mosaic.school", companyId: "c9", jobTitle: "Communications Manager", stage: "subscriber", value: 0, lastTouch: { module: "email", label: "Opened Field notes", at: at(-1, 7, 45) }, score: 2, owner: "Ben Okoro", addedAt: at(-60, 10), city: "Austin", country: "US", tags: ["Newsletter"] },
  { id: "p12", firstName: "Diego", lastName: "Ramos", email: "diego@atlasoutdoor.co", companyId: "c10", jobTitle: "E-commerce Lead", stage: "opportunity", value: 0, lastTouch: { module: "crm", label: "Proposal sent", at: at(-2, 17, 30) }, score: 4, owner: "Ana Ruiz", addedAt: at(-33, 13), city: "Denver", country: "US", tags: ["ICP"] },
  { id: "p13", firstName: "Hannah", lastName: "Lee", email: "hannah@brightline.health", companyId: "c2", jobTitle: "Content Lead", stage: "customer", value: 0, lastTouch: { module: "site", label: "Commented on a post", at: at(-5, 12, 0) }, score: 3, owner: "Ben Okoro", addedAt: at(-180, 16), city: "Boston", country: "US", tags: [] },
  { id: "p14", firstName: "Omar", lastName: "Haddad", email: "omar@orbitfreight.com", companyId: "c6", jobTitle: "CMO", stage: "opportunity", value: 0, lastTouch: { module: "email", label: "Replied to follow-up", at: at(0, 10, 5) }, score: 5, owner: "Ben Okoro", addedAt: at(-27, 15), city: "Rotterdam", country: "NL", tags: ["Enterprise", "Decision maker"] },
  { id: "p15", firstName: "Isabel", lastName: "Costa", email: "isabel@fieldnote.app", companyId: "c5", jobTitle: "CEO", stage: "customer", value: 4800, lastTouch: { module: "crm", label: "Upgraded to Scale", at: at(-9, 11, 0) }, score: 4, owner: "Clara Voss", addedAt: at(-140, 9), city: "Lisbon", country: "PT", tags: ["SMB"] },
  { id: "p16", firstName: "Marcus", lastName: "Johnson", email: "marcus@kestrel.bank", companyId: "c8", jobTitle: "Brand Manager", stage: "lead", value: 0, lastTouch: { module: "social", label: "Followed on LinkedIn", at: at(-6, 18, 20) }, score: 2, owner: "Ben Okoro", addedAt: at(-6, 18, 20), city: "Toronto", country: "CA", tags: [] },
  { id: "p17", firstName: "Yuki", lastName: "Tanaka", email: "yuki@lumenlabs.io", companyId: "c1", jobTitle: "Developer Advocate", stage: "subscriber", value: 0, lastTouch: { module: "site", label: "Read How we replaced six tools", at: at(-3, 21, 15) }, score: 3, owner: "Ana Ruiz", addedAt: at(-50, 10), city: "Tokyo", country: "JP", tags: ["Newsletter"] },
  { id: "p18", firstName: "Fatima", lastName: "Zahra", email: "fatima@mosaic.school", companyId: "c9", jobTitle: "Head of Admissions", stage: "churned", value: 3200, lastTouch: { module: "email", label: "Unsubscribed", at: at(-14, 9, 0) }, score: 1, owner: "Clara Voss", addedAt: at(-400, 9), city: "Austin", country: "US", tags: [] },
  { id: "p19", firstName: "Lucas", lastName: "Silva", email: "lucas@atlasoutdoor.co", companyId: "c10", jobTitle: "Social Media Manager", stage: "mql", value: 0, lastTouch: { module: "social", label: "Shared your X post", at: at(-1, 14, 25) }, score: 3, owner: "Ana Ruiz", addedAt: at(-15, 11), city: "Denver", country: "US", tags: ["Webinar"] },
  { id: "p20", firstName: "Grace", lastName: "Kim", email: "grace@harborandpine.com", companyId: "c3", jobTitle: "Operations Lead", stage: "customer", value: 0, lastTouch: { module: "analytics", label: "Viewed /docs/import", at: at(0, 7, 55) }, score: 3, owner: "Ana Ruiz", addedAt: at(-150, 14), city: "Portland", country: "US", tags: [] },
  { id: "p21", firstName: "Arjun", lastName: "Mehta", email: "arjun@quantra.dev", companyId: "c4", jobTitle: "VP Growth", stage: "opportunity", value: 0, lastTouch: { module: "crm", label: "Meeting held", at: at(-1, 15, 0) }, score: 5, owner: "Clara Voss", addedAt: at(-21, 10), city: "London", country: "GB", tags: ["ICP", "Decision maker"] },
  { id: "p22", firstName: "Zoe", lastName: "Williams", email: "zoe@saltwater.studio", companyId: "c7", jobTitle: "Account Manager", stage: "subscriber", value: 0, lastTouch: { module: "email", label: "Opened Webinar invite", at: at(-7, 10, 10) }, score: 2, owner: "Ben Okoro", addedAt: at(-90, 10), city: "Sydney", country: "AU", tags: ["Newsletter"] },
  { id: "p23", firstName: "Mateo", lastName: "Rossi", email: "mateo@brightline.health", companyId: "c2", jobTitle: "SEO Specialist", stage: "lead", value: 0, lastTouch: { module: "seo", label: "Arrived via \"crm for startups\"", at: at(-2, 9, 15) }, score: 2, owner: "Clara Voss", addedAt: at(-2, 9, 15), city: "Milan", country: "IT", tags: [] },
  { id: "p24", firstName: "Ingrid", lastName: "Larsen", email: "ingrid@orbitfreight.com", companyId: "c6", jobTitle: "Procurement", stage: "mql", value: 0, lastTouch: { module: "analytics", label: "Viewed /pricing", at: at(-1, 16, 40) }, score: 3, owner: "Ben Okoro", addedAt: at(-11, 12), city: "Oslo", country: "NO", tags: ["Enterprise"] },
];

export const personById = (id: string): Person | undefined => PEOPLE.find((p) => p.id === id);
export const fullName = (p: Pick<Person, "firstName" | "lastName">): string => `${p.firstName} ${p.lastName}`;

/** Workspace-wide total shown in the UI (the table shows the first 24 rows). */
export const PEOPLE_TOTAL = 2184;

/* ------------------------------------------------------------------ */
/* Deals                                                               */
/* ------------------------------------------------------------------ */

export type DealStage = "new" | "qualified" | "meeting" | "proposal" | "negotiation" | "won";

export const DEAL_STAGES: Array<{ id: DealStage; label: string; color: TagColor }> = [
  { id: "new", label: "New", color: "red" },
  { id: "qualified", label: "Qualified", color: "purple" },
  { id: "meeting", label: "Meeting", color: "sky" },
  { id: "proposal", label: "Proposal", color: "turquoise" },
  { id: "negotiation", label: "Negotiation", color: "orange" },
  { id: "won", label: "Won", color: "green" },
];

export type Deal = {
  id: string;
  name: string;
  companyId: string;
  contactId: string;
  amount: number;
  stage: DealStage;
  closeDate: string;
  probability: number;
};

/** Open deals (everything except Won) sum to $412,300. */
export const DEALS: Deal[] = [
  { id: "d1", name: "Orbit Freight · Enterprise", companyId: "c6", contactId: "p14", amount: 96000, stage: "negotiation", closeDate: at(14, 12), probability: 4 },
  { id: "d2", name: "Lumen Labs · Annual", companyId: "c1", contactId: "p1", amount: 24000, stage: "proposal", closeDate: at(9, 12), probability: 4 },
  { id: "d3", name: "Lumen Labs · Agency seats", companyId: "c1", contactId: "p2", amount: 18000, stage: "meeting", closeDate: at(30, 12), probability: 3 },
  { id: "d4", name: "Quantra Systems · Growth", companyId: "c4", contactId: "p21", amount: 42000, stage: "proposal", closeDate: at(21, 12), probability: 3 },
  { id: "d5", name: "Kestrel Bank · Pilot", companyId: "c8", contactId: "p8", amount: 55000, stage: "qualified", closeDate: at(45, 12), probability: 2 },
  { id: "d6", name: "Atlas Outdoor · Scale", companyId: "c10", contactId: "p12", amount: 31000, stage: "negotiation", closeDate: at(6, 12), probability: 4 },
  { id: "d7", name: "Orbit Freight · Analytics add-on", companyId: "c6", contactId: "p6", amount: 12500, stage: "meeting", closeDate: at(25, 12), probability: 3 },
  { id: "d8", name: "Mosaic Learning · Win-back", companyId: "c9", contactId: "p11", amount: 6800, stage: "new", closeDate: at(40, 12), probability: 1 },
  { id: "d9", name: "Quantra Systems · Training", companyId: "c4", contactId: "p4", amount: 9500, stage: "qualified", closeDate: at(35, 12), probability: 2 },
  { id: "d10", name: "Fieldnote · Expansion", companyId: "c5", contactId: "p15", amount: 14200, stage: "proposal", closeDate: at(12, 12), probability: 4 },
  { id: "d11", name: "Brightline Health · Renewal", companyId: "c2", contactId: "p3", amount: 58000, stage: "negotiation", closeDate: at(3, 12), probability: 5 },
  { id: "d12", name: "Kestrel Bank · Brand team", companyId: "c8", contactId: "p16", amount: 21000, stage: "new", closeDate: at(60, 12), probability: 1 },
  { id: "d13", name: "Atlas Outdoor · Social add-on", companyId: "c10", contactId: "p19", amount: 7300, stage: "new", closeDate: at(50, 12), probability: 2 },
  { id: "d14", name: "Saltwater Studio · Clients", companyId: "c7", contactId: "p22", amount: 8000, stage: "qualified", closeDate: at(28, 12), probability: 2 },
  { id: "d15", name: "Harbor & Pine · Upgrade", companyId: "c3", contactId: "p5", amount: 9000, stage: "meeting", closeDate: at(18, 12), probability: 3 },
  { id: "d16", name: "Brightline Health · Content", companyId: "c2", contactId: "p13", amount: 12400, stage: "won", closeDate: at(-5, 12), probability: 5 },
  { id: "d17", name: "Saltwater Studio · Renewal", companyId: "c7", contactId: "p9", amount: 9600, stage: "won", closeDate: at(-6, 15), probability: 5 },
  { id: "d18", name: "Fieldnote · Scale plan", companyId: "c5", contactId: "p15", amount: 4800, stage: "won", closeDate: at(-9, 11), probability: 5 },
];

export const OPEN_PIPELINE = DEALS.filter((d) => d.stage !== "won").reduce((sum, d) => sum + d.amount, 0);

/* ------------------------------------------------------------------ */
/* Audience growth (Home, SITE_SPEC 7.1)                               */
/* ------------------------------------------------------------------ */

/** Contacts + subscribers today. */
export const AUDIENCE_TOTAL = 15_541;

/**
 * New audience members per day for the last 180 days (oldest first, today last).
 * Seeded and calibrated so the last 30 days add exactly 1,304.
 */
export const AUDIENCE_DAILY: number[] = (() => {
  const rand = mulberry32(7141);
  const weekday = [0.6, 1.1, 1.18, 1.12, 1.08, 0.94, 0.58];
  const today = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
  const raw = Array.from({ length: 180 }, (_, k) => {
    const back = 179 - k;
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    return 43 * Math.exp((-Math.log(1.14) / 30) * back) * weekday[d.getDay()] * (1 + 0.3 * (rand() - 0.5));
  });
  const last30 = raw.slice(-30).reduce((s, v) => s + v, 0);
  const out = raw.map((v) => Math.max(1, Math.round((v * 1304) / last30)));
  out[179] += 1304 - out.slice(-30).reduce((s, v) => s + v, 0);
  return out;
})();
