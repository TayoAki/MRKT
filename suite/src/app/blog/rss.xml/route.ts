import { blogBase, blogSite, feedPosts } from "@/server/site/blog";
import { blogBody } from "@/server/site/render";

/** RSS 2.0 feed of the latest 30 published posts (full content). */
function xml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function cdata(s: string): string {
  return `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

export async function GET(request: Request) {
  const base = blogBase(new URL(request.url).origin);
  const [site, posts] = await Promise.all([blogSite(), feedPosts(30)]);
  const items = posts
    .map((p) => {
      const url = `${base}/blog/${p.slug}`;
      const html = blogBody(p.html)
        .map((s) => (s.type === "html" ? s.html : `<p><a href="${url}#subscribe">Subscribe to ${xml(site.newsletterName)}</a></p>`))
        .join("\n");
      return [
        "<item>",
        `<title>${xml(p.title)}</title>`,
        `<link>${xml(url)}</link>`,
        `<guid isPermaLink="true">${xml(url)}</guid>`,
        `<pubDate>${p.publishedAt.toUTCString()}</pubDate>`,
        p.authorName ? `<dc:creator>${xml(p.authorName)}</dc:creator>` : "",
        p.tag ? `<category>${xml(p.tag)}</category>` : "",
        `<description>${xml(p.excerpt)}</description>`,
        `<content:encoded>${cdata(html)}</content:encoded>`,
        "</item>",
      ]
        .filter(Boolean)
        .join("");
    })
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${xml(`${site.name} blog`)}</title>
<link>${xml(`${base}/blog`)}</link>
<atom:link href="${xml(`${base}/blog/rss.xml`)}" rel="self" type="application/rss+xml"/>
<description>${xml(`Writing from ${site.name}.`)}</description>
<language>en</language>
${posts[0] ? `<lastBuildDate>${posts[0].publishedAt.toUTCString()}</lastBuildDate>` : ""}
${items}
</channel>
</rss>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
