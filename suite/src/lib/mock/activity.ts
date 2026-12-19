import type { ModuleId } from "@/lib/modules";
import { at } from "@/lib/mock/now";

/** One entry on a contact's cross-module timeline. `text` may contain **bold** spans. */
export type TimelineItem = {
  id: string;
  module: ModuleId;
  text: string;
  at: string;
  /** Short display time used in the marketing card ("Today 9:42"). */
  when: string;
};

/** Maya Chen's timeline (SITE_SPEC 6.7 + 7.2), newest first. */
export const MAYA_TIMELINE: TimelineItem[] = [
  { id: "t1", module: "analytics", text: "Viewed **/pricing** for 3m 12s", at: at(0, 9, 42), when: "Today 9:42" },
  { id: "t2", module: "seo", text: "Arrived from Google for **open source crm**", at: at(0, 9, 40), when: "Today 9:40" },
  { id: "t3", module: "email", text: "Opened **Spring launch** and clicked 2 links", at: at(-1, 16, 12), when: "Yesterday" },
  { id: "t4", module: "social", text: "Clicked your LinkedIn post **Six tools, one record**", at: at(-3, 13, 5), when: "Mon" },
  { id: "t5", module: "site", text: "Read **How we replaced six tools with one**", at: at(-3, 12, 48), when: "Mon" },
  { id: "t6", module: "crm", text: "Deal **Lumen Labs · Annual** moved to Proposal", at: at(-6, 15, 30), when: "Fri" },
  { id: "t7", module: "email", text: "Registered for **Webinar: owning your marketing data**", at: at(-9, 10, 0), when: "Dec 8" },
  { id: "t8", module: "crm", text: "Meeting **Discovery call** with Ana Ruiz", at: at(-12, 14, 0), when: "Dec 5" },
  { id: "t9", module: "site", text: "Signed up from **/blog/six-tools-one-record**", at: at(-41, 10, 0), when: "Nov 6" },
  { id: "t10", module: "analytics", text: "First visit from **news.ycombinator.com**", at: at(-41, 9, 51), when: "Nov 6" },
];

/** Workspace activity feed for the Home page (7.1). `actor` is a person or teammate name. */
export type ActivityItem = {
  id: string;
  module: ModuleId;
  actor: string;
  text: string;
  at: string;
};

export const ACTIVITY: ActivityItem[] = [
  { id: "a1", module: "crm", actor: "Omar Haddad", text: "replied to **Following up on the Orbit pilot**", at: at(0, 10, 5) },
  { id: "a2", module: "analytics", actor: "Maya Chen", text: "viewed **/pricing** for 3m 12s", at: at(0, 9, 42) },
  { id: "a3", module: "social", actor: "Ana Ruiz", text: "scheduled **5 posts** for this week", at: at(0, 9, 10) },
  { id: "a4", module: "crm", actor: "Theo Park", text: "booked a demo for **Thursday 12:00**", at: at(0, 8, 15) },
  { id: "a5", module: "seo", actor: "MRKT", text: "found **3 critical issues** in the weekly site audit", at: at(0, 2, 12) },
  { id: "a6", module: "email", actor: "Liam O'Connor", text: "clicked **See the new pricing** in Spring launch", at: at(-1, 9, 2) },
  { id: "a7", module: "site", actor: "Ben Okoro", text: "published **Field notes: what we shipped in November**", at: at(-1, 8, 30) },
  { id: "a8", module: "crm", actor: "Clara Voss", text: "moved **Quantra Systems · Growth** to Proposal", at: at(-1, 15, 20) },
  { id: "a9", module: "email", actor: "MRKT", text: "finished sending **Field notes** to 4,201 subscribers", at: at(-1, 7, 0) },
  { id: "a10", module: "seo", actor: "MRKT", text: "**self hosted crm** moved up to position 4", at: at(-1, 6, 0) },
];
