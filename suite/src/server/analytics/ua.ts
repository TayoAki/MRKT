import "server-only";

/**
 * Tiny User-Agent parser for the collector: browser, OS and device class, plus bot detection.
 * Deliberately coarse (no versions): it only feeds the dashboard's breakdown tables.
 */

export type Device = "desktop" | "mobile" | "tablet";
export type ParsedUA = { browser: string; os: string; device: Device };

const BOT_RE =
  /bot\b|bot\/|crawl|spider|slurp|scrap|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|pagespeed|pingdom|uptime|monitor|statuscake|site24x7|facebookexternalhit|facebookcatalog|embedly|quora link preview|whatsapp|telegram|discord|skypeuripreview|slackbot|vkshare|preview|feedfetcher|feedly|newsblur|curl\/|wget\/|python-|python\/|aiohttp|httpx|go-http-client|okhttp|java\/|libwww|axios|node-fetch|undici|postmanruntime|insomnia|httpclient|ahrefs|semrush|mj12|dotbot|petalbot|bytespider|yandex(bot|images)|baiduspider|duckduckbot|applebot|bingpreview|gptbot|chatgpt|oai-searchbot|claudebot|claude-web|anthropic|perplexity|ccbot|cohere|amazonbot|google-extended|googleother|adsbot|mediapartners|apis-google/i;

/** True for crawlers, link previewers, monitors, headless browsers and HTTP libraries. */
export function isBot(ua: string | null | undefined): boolean {
  if (!ua || ua.length < 20) return true;
  return BOT_RE.test(ua);
}

function browserOf(ua: string): string {
  if (/Edg(e|A|iOS)?\//.test(ua)) return "Edge";
  if (/OPR\/|OPiOS\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/YaBrowser\//.test(ua)) return "Yandex";
  if (/Vivaldi\//.test(ua)) return "Vivaldi";
  if (/DuckDuckGo\//.test(ua)) return "DuckDuckGo";
  if (/FxiOS\/|Firefox\//.test(ua)) return "Firefox";
  if (/CriOS\/|Chrome\/|Chromium\//.test(ua)) return "Chrome";
  if (/MSIE |Trident\//.test(ua)) return "Internet Explorer";
  if (/Safari\//.test(ua) || (/AppleWebKit\//.test(ua) && /iPhone|iPad|iPod|Macintosh/.test(ua))) return "Safari";
  return "Other";
}

function osOf(ua: string): string {
  if (/Windows Phone/.test(ua)) return "Windows Phone";
  if (/Windows NT|Windows /.test(ua)) return "Windows";
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Android/.test(ua)) return "Android";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux|X11/.test(ua)) return "Linux";
  return "Other";
}

function deviceOf(ua: string): Device {
  if (/iPad|Tablet|PlayBook|Silk\/|Kindle|Nexus (7|9|10)\b|SM-T\d/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) return "tablet";
  if (/Mobi|iPhone|iPod|Windows Phone|Android.*Mobile|BlackBerry|Opera Mini/.test(ua)) return "mobile";
  return "desktop";
}

export function parseUserAgent(ua: string): ParsedUA {
  return { browser: browserOf(ua), os: osOf(ua), device: deviceOf(ua) };
}
