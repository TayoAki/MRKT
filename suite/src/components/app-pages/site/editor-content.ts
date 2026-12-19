/** Default post, Koenig-style card templates and body styles for the post editor (SITE_SPEC 7.8). */

export const DEFAULT_TITLE = "How we replaced six tools with one";
export const DEFAULT_EXCERPT = "Our CRM, newsletter, blog, analytics, SEO and social calendar now share one customer record. Here is what changed.";
export const POST_SLUG = "how-we-replaced-six-tools-with-one";

export const DEFAULT_POST_BODY = [
  `<p>For three years our marketing ran on six tools. Contacts lived in one, newsletters in another, the blog in a third, and every report started with an export and ended with a spreadsheet nobody trusted.</p>`,
  `<p>Last spring we moved all of it into one place. The CRM, the newsletter, this website, analytics, keyword research and the social calendar now share one customer record, so a page view, an email open and a deal sit on the same timeline.</p>`,
  `<h2>What changed for the team</h2>`,
  `<p>The biggest change was not the tools, it was the Monday meeting. TK: add the before and after numbers from the weekly report.</p>`,
  `<p>We still export things sometimes. But when someone asks where a lead came from, the answer is one click away instead of an afternoon of copying columns between tabs.</p>`,
  `<p><br></p>`,
].join("");

/** Koenig body: Georgia 19/30, sans h2, card spacing. */
export const POST_PROSE = [
  "[&>*+*]:mt-7",
  "[&_h2]:mt-12 [&_h2]:font-sans [&_h2]:text-[26px] [&_h2]:leading-[1.3] [&_h2]:font-bold [&_h2]:tracking-[-0.012em]",
  "[&_h3]:mt-10 [&_h3]:font-sans [&_h3]:text-[21px] [&_h3]:leading-[1.35] [&_h3]:font-bold",
  "[&_a]:text-[#2fb8ee] [&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:border-l-[3px] [&_blockquote]:border-[#15171a] [&_blockquote]:pl-5 [&_blockquote]:italic",
  "[&_hr]:my-10 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-[#dde1e5]",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6",
].join(" ");

export type CardId = "image" | "gallery" | "button" | "callout" | "toggle" | "divider" | "signup" | "email" | "youtube" | "bookmark";

const DASHED = "grid place-items-center rounded-md border border-dashed border-[#ced4d9] bg-[#fafafb] font-sans text-[14px] text-[#7c8b9a]";

/** Card HTML inserted by the card menu; each is followed by an empty paragraph for the caret. */
export const CARD_HTML: Record<CardId, string> = {
  image: `<figure data-card="image" contenteditable="false"><div class="${DASHED} aspect-[16/9]">Click to select an image</div><figcaption class="mt-2 text-center font-sans text-[14px] text-[#aeb7c1]">Type caption for image (optional)</figcaption></figure>`,
  gallery: `<figure data-card="gallery" contenteditable="false"><div class="grid grid-cols-3 gap-2"><div class="${DASHED} aspect-square"></div><div class="${DASHED} aspect-square"></div><div class="${DASHED} aspect-square text-[13px]">Drop images</div></div></figure>`,
  button: `<div data-card="button" contenteditable="false" class="flex justify-center py-2"><span class="rounded-full bg-[#15171a] px-5 py-2.5 font-sans text-[15px] font-semibold text-white">Subscribe to Northwind Weekly</span></div>`,
  callout: `<div data-card="callout" contenteditable="false" class="flex gap-3 rounded-lg bg-[#f1f3f4] px-5 py-4 font-sans text-[17px] leading-[1.6]"><span>💡</span><span>Members get the full report every Friday.</span></div>`,
  toggle: `<div data-card="toggle" contenteditable="false" class="rounded-lg border border-[#dde1e5] px-5 py-4 font-sans"><p class="flex items-center justify-between text-[17px] font-semibold">What does it cost to switch?<span class="text-[#7c8b9a]">▾</span></p><p class="mt-2 text-[15px] text-[#626d79]">Collapsible content, shown when a reader opens it.</p></div>`,
  divider: `<hr>`,
  signup: `<div data-card="signup" contenteditable="false" class="rounded-lg bg-[#fee9f6] px-8 py-9 text-center font-sans"><p class="text-[22px] font-bold tracking-[-0.01em] text-[#15171a]">Sign up for Northwind Weekly</p><p class="mt-1 text-[15px] text-[#626d79]">One email a week about marketing that respects people.</p><span class="mx-auto mt-5 flex max-w-[360px] items-center rounded-full bg-white p-1 pl-4 text-left text-[14px] text-[#aeb7c1] shadow-sm">jamie@example.com<span class="ml-auto rounded-full bg-[#c2298a] px-4 py-2 font-semibold text-white">Subscribe</span></span></div>`,
  email: `<div data-card="email" contenteditable="false" class="rounded-md border border-dashed border-[#ced4d9] px-5 py-4 font-sans text-[15px]"><p class="text-[11px] font-semibold tracking-wide text-[#7c8b9a] uppercase">Only in the email</p><p class="mt-1 text-[#394047]">Hi {first_name}, thanks for reading this week.</p></div>`,
  youtube: `<figure data-card="youtube" contenteditable="false"><div class="grid aspect-video place-items-center rounded-md bg-[#15171a]"><span class="grid h-12 w-16 place-items-center rounded-2xl bg-[#ff0000] text-white">▶</span></div><figcaption class="mt-2 text-center font-sans text-[14px] text-[#aeb7c1]">Paste a YouTube URL</figcaption></figure>`,
  bookmark: `<div data-card="bookmark" contenteditable="false" class="flex overflow-hidden rounded-md border border-[#dde1e5] font-sans"><div class="min-w-0 flex-1 p-5"><p class="text-[15px] font-semibold text-[#15171a]">Six tools, one record</p><p class="mt-1 line-clamp-2 text-[14px] text-[#626d79]">Why every page view, open and deal should sit on the same timeline.</p><p class="mt-3 text-[13px] font-medium text-[#394047]">northwind.studio</p></div><div class="w-[30%] bg-[linear-gradient(135deg,#fee9f6,#f2b9dc)]"></div></div>`,
};
