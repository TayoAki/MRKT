/** Koenig-style card templates and body styles for the post editor (SITE_SPEC 7.8). Shared with the public blog. */

/** Body of a new post: one empty paragraph for the caret. */
export const EMPTY_BODY = "<p><br></p>";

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

/** Cards that need a URL before they can be inserted. */
export const URL_CARDS: Partial<Record<CardId, string>> = {
  image: "Paste an image URL",
  youtube: "Paste a YouTube URL",
  bookmark: "Paste a link to bookmark",
};

const DASHED = "grid place-items-center rounded-md border border-dashed border-[#ced4d9] bg-[#fafafb] font-sans text-[14px] text-[#7c8b9a]";

function attr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function text(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** http(s) URL or null. */
export function httpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** The video id of a youtube.com / youtu.be link, or null. */
export function youtubeId(raw: string): string | null {
  const u = httpUrl(raw);
  if (!u) return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else id = /^\/(?:embed|shorts|live)\/([^/?#]+)/.exec(u.pathname)?.[1] ?? null;
  }
  return id && /^[\w-]{6,20}$/.test(id) ? id : null;
}

export type CardContext = { newsletter: string; domain: string; url?: string };

/** Card HTML inserted by the card menu; each is followed by an empty paragraph for the caret. Null when a URL card got a bad URL. */
export function cardHtml(id: CardId, ctx: CardContext): string | null {
  const newsletter = text(ctx.newsletter);
  switch (id) {
    case "image": {
      const u = ctx.url ? httpUrl(ctx.url) : null;
      if (!u) return null;
      return `<figure data-card="image" contenteditable="false"><img src="${attr(u.href)}" alt="" loading="lazy" class="w-full rounded-md"></figure>`;
    }
    case "gallery":
      return `<figure data-card="gallery" contenteditable="false"><div class="grid grid-cols-3 gap-2"><div class="${DASHED} aspect-square"></div><div class="${DASHED} aspect-square"></div><div class="${DASHED} aspect-square text-[13px]">Drop images</div></div></figure>`;
    case "button":
      return `<div data-card="button" contenteditable="false" class="flex justify-center py-2"><span class="rounded-full bg-[#15171a] px-5 py-2.5 font-sans text-[15px] font-semibold text-white">Subscribe to ${newsletter}</span></div>`;
    case "callout":
      return `<div data-card="callout" contenteditable="false" class="flex gap-3 rounded-lg bg-[#f1f3f4] px-5 py-4 font-sans text-[17px] leading-[1.6]"><span>💡</span><span>Members get the full report every Friday.</span></div>`;
    case "toggle":
      return `<div data-card="toggle" contenteditable="false" class="rounded-lg border border-[#dde1e5] px-5 py-4 font-sans"><p class="flex items-center justify-between text-[17px] font-semibold">What does it cost to switch?<span class="text-[#7c8b9a]">▾</span></p><p class="mt-2 text-[15px] text-[#626d79]">Collapsible content, shown when a reader opens it.</p></div>`;
    case "divider":
      return `<hr>`;
    case "signup":
      return `<div data-card="signup" contenteditable="false" class="rounded-lg bg-[#fee9f6] px-8 py-9 text-center font-sans"><p class="text-[22px] font-bold tracking-[-0.01em] text-[#15171a]">Sign up for ${newsletter}</p><p class="mt-1 text-[15px] text-[#626d79]">New posts in your inbox. No spam, unsubscribe any time.</p><span class="mx-auto mt-5 flex max-w-[360px] items-center rounded-full bg-white p-1 pl-4 text-left text-[14px] text-[#aeb7c1] shadow-sm">jamie@example.com<span class="ml-auto rounded-full bg-[#c2298a] px-4 py-2 font-semibold text-white">Subscribe</span></span></div>`;
    case "email":
      return `<div data-card="email" contenteditable="false" class="rounded-md border border-dashed border-[#ced4d9] px-5 py-4 font-sans text-[15px]"><p class="text-[11px] font-semibold tracking-wide text-[#7c8b9a] uppercase">Only in the email</p><p class="mt-1 text-[#394047]">Hi {first_name}, thanks for reading this week.</p></div>`;
    case "youtube": {
      const vid = ctx.url ? youtubeId(ctx.url) : null;
      if (!vid) return null;
      return `<figure data-card="youtube" contenteditable="false"><div class="aspect-video overflow-hidden rounded-md bg-[#15171a]"><iframe src="https://www.youtube-nocookie.com/embed/${vid}" title="YouTube video" class="h-full w-full" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div></figure>`;
    }
    case "bookmark": {
      const u = ctx.url ? httpUrl(ctx.url) : null;
      if (!u) return null;
      const host = text(u.hostname.replace(/^www\./, ""));
      const path = text(decodeURIComponent(u.pathname + u.search).slice(0, 120));
      return `<div data-card="bookmark" contenteditable="false" class="relative flex overflow-hidden rounded-md border border-[#dde1e5] font-sans"><div class="min-w-0 flex-1 p-5"><p class="text-[15px] font-semibold text-[#15171a]">${host}</p><p class="mt-1 truncate text-[14px] text-[#626d79]">${path === "/" ? host : path}</p><p class="mt-3 text-[13px] font-medium text-[#394047]">${host}</p></div><div class="w-[30%] bg-[linear-gradient(135deg,#fee9f6,#f2b9dc)]"></div><a href="${attr(u.href)}" class="absolute inset-0" target="_blank" rel="noopener noreferrer" aria-label="${attr(host)}"></a></div>`;
    }
  }
}
