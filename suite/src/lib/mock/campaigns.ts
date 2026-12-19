import { at } from "@/lib/mock/now";

/** Email campaigns (SITE_SPEC 8). Shared by Home (7.1) and Email (7.4). */
export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "paused";

export type Campaign = {
  id: string;
  subject: string;
  list: string;
  status: CampaignStatus;
  recipients: number;
  /** 0–1, null when not sent yet. */
  openRate: number | null;
  clickRate: number | null;
  /** Naive local ISO: send date (sent), scheduled date (scheduled), last edit (draft/paused). */
  date: string;
};

export const CAMPAIGNS: Campaign[] = [
  { id: "e1", subject: "Spring launch: six tools, one record", list: "All subscribers", status: "scheduled", recipients: 4312, openRate: null, clickRate: null, date: at(5, 9, 0) },
  { id: "e2", subject: "Your setup checklist", list: "New signups", status: "sending", recipients: 386, openRate: 0.412, clickRate: 0.064, date: at(0, 10, 30) },
  { id: "e3", subject: "Field notes: what we shipped in November", list: "All subscribers", status: "sent", recipients: 4201, openRate: 0.541, clickRate: 0.082, date: at(-1, 7, 0) },
  { id: "e4", subject: "Webinar: owning your marketing data", list: "Engaged readers", status: "sent", recipients: 2604, openRate: 0.613, clickRate: 0.117, date: at(-9, 10, 0) },
  { id: "e5", subject: "Black Friday: 30% off Scale", list: "All subscribers", status: "sent", recipients: 4148, openRate: 0.478, clickRate: 0.069, date: at(-21, 8, 0) },
  { id: "e6", subject: "We changed our pricing (for the better)", list: "Customers", status: "sent", recipients: 912, openRate: 0.702, clickRate: 0.144, date: at(-28, 9, 30) },
  { id: "e7", subject: "January roadmap", list: "Customers", status: "draft", recipients: 912, openRate: null, clickRate: null, date: at(-2, 16, 40) },
  { id: "e8", subject: "Still interested?", list: "Dormant 90 days", status: "paused", recipients: 1187, openRate: 0.183, clickRate: 0.021, date: at(-4, 11, 0) },
];

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: "neutral" | "info" | "good" | "warn"; pulse?: boolean }> = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "info" },
  sending: { label: "Sending", tone: "info", pulse: true },
  sent: { label: "Sent", tone: "good" },
  paused: { label: "Paused", tone: "warn" },
};

export const SUBSCRIBERS = 4312;
