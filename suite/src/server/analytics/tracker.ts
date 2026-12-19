import "server-only";

/**
 * The cookie-free tracker served at /t.js. Usage:
 *   <script defer src="https://mrkt.example/t.js" data-site="SITE_ID"></script>
 *
 * - Anonymous visitor id in localStorage (random, no PII); session id in sessionStorage with a
 *   30-minute idle timeout.
 * - Sends a pageview on load and on SPA navigations (pushState / replaceState / popstate).
 * - Referrer only when external; UTM tags from the URL.
 * - `mrkt.track(name, props?)` and `mrkt.identify(email)`; calls queued in `window.mrkt.q`
 *   before the script loaded are replayed.
 * - sendBeacon (falls back to fetch with keepalive). Off when Do Not Track is on, and on
 *   localhost unless the tag has `data-allow-localhost`.
 */
const SOURCE = String.raw`(function () {
  "use strict";
  var w = window, d = document, n = navigator, l = location, noop = function () {};
  if (w.mrkt && w.mrkt._loaded) return;
  var queued = (w.mrkt && w.mrkt.q) || [];
  var api = { _loaded: true, track: noop, identify: noop };
  w.mrkt = api;
  var s = d.currentScript;
  if (!s) return;
  var origin;
  try { origin = new URL(s.src, l.href).origin; } catch (e) { return; }
  var site = s.getAttribute("data-site") || "default";
  if (n.doNotTrack === "1" || w.doNotTrack === "1") return;
  var local = /^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0)$|\.localhost$/.test(l.hostname) || l.protocol === "file:";
  if (local && !s.hasAttribute("data-allow-localhost")) {
    if (w.console) console.info("[mrkt] Tracking is off on localhost. Add data-allow-localhost to the script tag to test.");
    return;
  }
  var IDLE = 30 * 60 * 1000, mem = {};
  function rid() {
    if (w.crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "");
    var a = "";
    for (var i = 0; i < 4; i++) a += Math.random().toString(36).slice(2, 8);
    return a;
  }
  function get(k, key) { try { return w[k].getItem(key); } catch (e) { return null; } }
  function put(k, key, v) { try { w[k].setItem(key, v); } catch (e) {} }
  function visitor() {
    var v = get("localStorage", "mrkt_vid") || mem.v;
    if (!v) { v = rid(); put("localStorage", "mrkt_vid", v); }
    return (mem.v = v);
  }
  function session() {
    var now = Date.now(), id = get("sessionStorage", "mrkt_sid") || mem.s;
    var last = +(get("sessionStorage", "mrkt_sat") || mem.t || 0);
    if (!id || now - last > IDLE) id = rid();
    put("sessionStorage", "mrkt_sid", id);
    put("sessionStorage", "mrkt_sat", String(now));
    mem.s = id; mem.t = now;
    return id;
  }
  function send(path, data) {
    var body = JSON.stringify(data), url = origin + path;
    try { if (n.sendBeacon && n.sendBeacon(url, body)) return; } catch (e) {}
    try { fetch(url, { method: "POST", body: body, keepalive: true, credentials: "omit", headers: { "Content-Type": "text/plain" } }).catch(noop); } catch (e) {}
  }
  function hit(type) {
    return { type: type, site: site, visitorId: visitor(), sessionId: session(), hostname: l.hostname, path: l.pathname, title: d.title };
  }
  function utm() {
    var q, u = {}, any = false, k = ["source", "medium", "campaign"];
    try { q = new URLSearchParams(l.search); } catch (e) { return; }
    for (var i = 0; i < k.length; i++) { var v = q.get("utm_" + k[i]); if (v) { u[k[i]] = v; any = true; } }
    return any ? u : undefined;
  }
  var last = null, first = true;
  function pageview() {
    if (l.pathname === last) return;
    last = l.pathname;
    var p = hit("pageview"), ref = first ? d.referrer : "";
    first = false;
    if (ref) { try { if (new URL(ref).hostname !== l.hostname) p.referrer = ref; } catch (e) {} }
    var u = utm();
    if (u) p.utm = u;
    send("/api/collect", p);
  }
  api.track = function (name, props) {
    if (!name) return;
    var p = hit("event");
    p.name = String(name).slice(0, 100);
    if (props && typeof props === "object") {
      var clean = {}, c = 0;
      for (var k in props) {
        var v = props[k], t = typeof v;
        if (c < 30 && Object.prototype.hasOwnProperty.call(props, k) && (t === "string" || t === "boolean" || (t === "number" && isFinite(v)))) {
          clean[String(k).slice(0, 50)] = t === "string" ? v.slice(0, 500) : v; c++;
        }
      }
      if (c) p.props = clean;
    }
    send("/api/collect", p);
  };
  api.identify = function (email) {
    if (!email) return;
    send("/api/identify", { site: site, visitorId: visitor(), email: String(email).trim(), path: l.pathname });
  };
  function hook(m) {
    var orig = history[m];
    if (typeof orig !== "function") return;
    history[m] = function () {
      var r = orig.apply(this, arguments);
      setTimeout(pageview, 100);
      return r;
    };
  }
  hook("pushState");
  hook("replaceState");
  w.addEventListener("popstate", function () { setTimeout(pageview, 100); });
  pageview();
  for (var i = 0; i < queued.length; i++) {
    var call = queued[i];
    if (call && typeof api[call[0]] === "function") api[call[0]].apply(api, [].slice.call(call, 1));
  }
})();
`;

/** Tracker source with indentation stripped (comments are never used inside it). */
export const TRACKER_JS = SOURCE.split("\n")
  .map((line) => line.trim())
  .filter(Boolean)
  .join("\n");
