/*!
 * Roblox Game Info — reader tools (2026-12-29)
 * 1) My favorites  (localStorage "rgi_favs")
 * 2) Recently viewed games (localStorage "rgi_recent", newest first, max 5)
 * 3) Share / copy link
 * 4) Add to Home screen banner + instructions sheet
 * 5) Used-code ticks next to each code (localStorage "rgi_used_codes")
 * 6) Privacy-safe GA4 button events (no personal data, no free-typed text)
 * No accounts, no server, no cookies, no service worker. Everything stays in this browser.
 */
(function () {
  "use strict";

  var FAVS_KEY = "rgi_favs";
  var RECENT_KEY = "rgi_recent";
  var MAX_RECENT = 5;
  var SLUG_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

  /* ---------- language ---------- */
  function langKey() {
    var l = (document.documentElement.getAttribute("lang") || "en").toLowerCase();
    if (l.indexOf("ko") === 0) return "ko";
    if (l.indexOf("es") === 0) return "es";
    if (l.indexOf("pt") === 0) return "pt";
    if (l.indexOf("ja") === 0) return "ja";
    if (l.indexOf("de") === 0) return "de";
    if (l.indexOf("fr") === 0) return "fr";
    if (l.indexOf("pl") === 0) return "pl";
    if (l.indexOf("zh") === 0) return "zh-tw";
    return "en";
  }
  var STR = {
    en: { copied: "Link copied", copyFail: "Couldn’t copy the link. Long-press the address bar to copy it.", remove: "Remove {name} from favorites", used: "Used", usedAria: "Mark {code} as used" },
    ko: { copied: "링크를 복사했어요", copyFail: "링크를 복사하지 못했어요. 주소창을 길게 눌러 복사해 주세요.", remove: "{name} 즐겨찾기에서 빼기", used: "사용함", usedAria: "{code} 코드를 사용함으로 표시" },
    es: { copied: "¡Enlace copiado!", copyFail: "No se pudo copiar el enlace. Mantén pulsada la barra de direcciones para copiarlo.", remove: "Quitar {name} de favoritos", used: "Usado", usedAria: "Marcar {code} como usado" },
    pt: { copied: "Link copiado!", copyFail: "Não foi possível copiar o link. Toque e segure a barra de endereço para copiar.", remove: "Remover {name} dos favoritos", used: "Usado", usedAria: "Marcar {code} como usado" },
    ja: { copied: "リンクをコピーしました", copyFail: "リンクをコピーできませんでした。アドレスバーを長押ししてコピーしてください。", remove: "{name} をお気に入りから外す", used: "使用済み", usedAria: "{code} を使用済みにする" },
    de: { copied: "Link kopiert", copyFail: "Der Link konnte nicht kopiert werden. Adressleiste lange drücken und kopieren.", remove: "{name} aus Favoriten entfernen", used: "Verwendet", usedAria: "{code} als verwendet markieren" },
    fr: { copied: "Lien copié", copyFail: "Impossible de copier le lien. Appuyez longuement sur la barre d’adresse pour le copier.", remove: "Retirer {name} des favoris", used: "Utilisé", usedAria: "Marquer {code} comme utilisé" },
    pl: { copied: "Skopiowano link", copyFail: "Nie udało się skopiować linku. Przytrzymaj pasek adresu, aby go skopiować.", remove: "Usuń {name} z ulubionych", used: "Użyty", usedAria: "Oznacz {code} jako użyty" },
    "zh-tw": { copied: "已複製連結", copyFail: "無法複製連結，請長按網址列手動複製。", remove: "從最愛移除 {name}", used: "已使用", usedAria: "將 {code} 標記為已使用" }
  };
  var L = STR[langKey()] || STR.en;

  /* ---------- storage ---------- */
  function cleanUrl(u) {
    if (typeof u !== "string") return "";
    if (u.charAt(0) === "/" && u.charAt(1) !== "/") return u;
    if (u.indexOf("https://rblxgameinfo.com/") === 0) return u;
    return "";
  }
  function validItem(x) {
    return x && typeof x === "object" && typeof x.slug === "string" && SLUG_RE.test(x.slug) &&
      typeof x.title === "string" && x.title.length > 0 && x.title.length <= 80 && cleanUrl(x.url) !== "";
  }
  function readList(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return [];
      var v = JSON.parse(raw);
      if (!Array.isArray(v)) return [];
      var out = [];
      for (var i = 0; i < v.length; i++) {
        if (validItem(v[i])) out.push({ slug: v[i].slug, title: v[i].title, url: cleanUrl(v[i].url) });
      }
      return out;
    } catch (e) { return []; }
  }
  function writeList(key, list) {
    try { window.localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function indexOfSlug(list, slug) {
    for (var i = 0; i < list.length; i++) if (list[i].slug === slug) return i;
    return -1;
  }

  /* ---------- privacy-safe GA4 events (no personal data, no free text) ---------- */
  function pagePath() {
    var p = (window.location && window.location.pathname) || "/";
    return p.length > 120 ? p.slice(0, 120) : p;
  }
  function trackEvent(name, params) {
    try {
      if (typeof window.gtag !== "function") return;
      var data = { page_path: pagePath() };
      if (params) {
        for (var k in params) {
          if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== "" && params[k] != null) data[k] = params[k];
        }
      }
      window.gtag("event", name, data);
    } catch (e) { /* analytics must never break the page */ }
  }
  function slugParam(v) {
    var s = String(v == null ? "" : v);
    return SLUG_RE.test(s) ? s : "";
  }
  function codeParam(btn) {
    var c = trimStr(btn && btn.getAttribute ? btn.getAttribute("data-copy") : "").replace(/\s+/g, " ");
    if (!c || c.length > 60) return "";
    return c;
  }
  function gameSlugFor(el) {
    var g = el && el.closest ? el.closest("[data-game]") : null;
    if (g) {
      var s = slugParam(g.getAttribute("data-game"));
      if (s) return s;
    }
    var fav = document.querySelector("[data-fav-toggle][data-slug]");
    if (fav) {
      var s2 = slugParam(fav.getAttribute("data-slug"));
      if (s2) return s2;
    }
    var p = (window.location && window.location.pathname) || "";
    if (/\/games\/operation-z-day\//.test(p)) return "operation-z-day";
    var m = p.match(/\/games\/([a-z0-9][a-z0-9-]*)\.html$/);
    return m ? slugParam(m[1]) : "";
  }
  function calcModeName(v) {
    return String(v) === "40" ? "pls_donate_40" : "standard_30";
  }
  function outboundHost(href) {
    try {
      var u = new URL(href, window.location.href);
      return (u.hostname || "").toLowerCase();
    } catch (e) { return ""; }
  }
  function outboundType(host, href) {
    var h = String(host || "").toLowerCase();
    if (!/(^|\.)roblox\.com$/.test(h)) return "other";
    var path = "";
    try { path = new URL(href, window.location.href).pathname || ""; } catch (e) { path = ""; }
    if (h === "www.roblox.com" || h === "roblox.com" || h === "web.roblox.com") {
      if (/^\/games(\/|$)/.test(path)) return "roblox_game";
      if (/^\/support(\/|$)/.test(path)) return "roblox_support";
      return "other";
    }
    if (/(^|\.)help\.roblox\.com$/.test(h) || h === "status.roblox.com") return "roblox_support";
    return "other";
  }
  function outboundPartner(host) {
    var h = String(host || "").toLowerCase();
    if (/(^|\.)coupang\.com$/.test(h)) return "coupang";
    if (h === "link.amazon" || h === "amzn.to" || /(^|\.)amazon\.com$/.test(h)) return "amazon";
    if (/(^|\.)ko-fi\.com$/.test(h)) return "kofi";
    return "other";
  }
  var PARTNER_EVENTS = {
    coupang: "affiliate_click_coupang",
    amazon: "affiliate_click_amazon",
    kofi: "support_click_kofi"
  };
  function trackOutbound(link) {
    var href = link && link.getAttribute ? link.getAttribute("href") || "" : "";
    if (!/^https?:\/\//i.test(href)) return;
    var host = outboundHost(href);
    var here = (window.location && window.location.hostname ? window.location.hostname : "").toLowerCase();
    if (!host || host === here || /(^|\.)rblxgameinfo\.com$/.test(host)) return;
    var partner = outboundPartner(host);
    var slug = gameSlugFor(link);
    trackEvent("outbound_link_click", {
      link_host: host,
      link_type: outboundType(host, href),
      partner: partner,
      game_slug: slug
    });
    if (PARTNER_EVENTS[partner]) {
      trackEvent(PARTNER_EVENTS[partner], {
        link_host: host,
        game_slug: slug
      });
    }
  }

  /* ---------- favorites toggle (game pages) ---------- */
  function syncFavButtons() {
    var favs = readList(FAVS_KEY);
    var btns = document.querySelectorAll("[data-fav-toggle]");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var on = indexOfSlug(favs, b.getAttribute("data-slug") || "") >= 0;
      b.className = b.className.replace(/\s*\bis-fav\b/g, "") + (on ? " is-fav" : "");
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var label = on ? b.getAttribute("data-label-done") : b.getAttribute("data-label-add");
      if (label) b.textContent = label;
    }
  }
  function toggleFavorite(btn) {
    var item = {
      slug: btn.getAttribute("data-slug") || "",
      title: btn.getAttribute("data-title") || "",
      url: cleanUrl(btn.getAttribute("data-url") || "")
    };
    if (!validItem(item)) return;
    var favs = readList(FAVS_KEY);
    var at = indexOfSlug(favs, item.slug);
    if (at >= 0) favs.splice(at, 1);
    else favs.unshift(item);
    writeList(FAVS_KEY, favs);
    syncFavButtons();
    renderStrip();
  }

  /* ---------- recent games (recorded on every game detail page) ---------- */
  function recordRecent() {
    var btn = document.querySelector("[data-fav-toggle]");
    if (!btn) return;
    var item = {
      slug: btn.getAttribute("data-slug") || "",
      title: btn.getAttribute("data-title") || "",
      url: cleanUrl(btn.getAttribute("data-url") || "")
    };
    if (!validItem(item)) return;
    var list = readList(RECENT_KEY).filter(function (x) { return x.slug !== item.slug; });
    list.unshift(item);
    writeList(RECENT_KEY, list.slice(0, MAX_RECENT));
  }

  /* ---------- favorites + recent strip (home & game hub) ---------- */
  function recentChip(item) {
    var a = document.createElement("a");
    a.className = "rgi-chip rgi-chip--recent";
    a.href = item.url;
    a.appendChild(document.createTextNode(item.title));
    return a;
  }
  function favChip(item) {
    var chip = document.createElement("span");
    chip.className = "rgi-chip rgi-chip--fav";
    var link = document.createElement("a");
    link.className = "rgi-chip-link";
    link.href = item.url;
    var star = document.createElement("span");
    star.className = "rgi-chip-star";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "★";
    link.appendChild(star);
    link.appendChild(document.createTextNode(item.title));
    var x = document.createElement("button");
    x.type = "button";
    x.className = "rgi-chip-x";
    x.setAttribute("data-fav-remove", item.slug);
    x.setAttribute("aria-label", L.remove.replace("{name}", item.title));
    x.appendChild(document.createTextNode("×"));
    chip.appendChild(link);
    chip.appendChild(x);
    return chip;
  }
  function renderStrip() {
    var root = document.querySelector("[data-rgi-personal]");
    if (!root) return;
    var favs = readList(FAVS_KEY);
    var recent = readList(RECENT_KEY);
    var favRow = root.querySelector("[data-rgi-favs-row]");
    var favBox = root.querySelector("[data-rgi-favs]");
    var recRow = root.querySelector("[data-rgi-recent-row]");
    var recBox = root.querySelector("[data-rgi-recent]");

    if (favRow && favBox) {
      while (favBox.firstChild) favBox.removeChild(favBox.firstChild);
      for (var i = 0; i < favs.length; i++) favBox.appendChild(favChip(favs[i]));
      favRow.hidden = favs.length === 0;
    }
    if (recRow && recBox) {
      while (recBox.firstChild) recBox.removeChild(recBox.firstChild);
      for (var j = 0; j < recent.length; j++) recBox.appendChild(recentChip(recent[j]));
      recRow.hidden = recent.length === 0;
    }
    root.hidden = favs.length === 0 && recent.length === 0;
  }
  function onStripClick(e) {
    var t = e.target;
    var btn = null;
    while (t && t !== e.currentTarget) {
      if (t.getAttribute && t.getAttribute("data-fav-remove") !== null) { btn = t; break; }
      t = t.parentNode;
    }
    if (!btn) return;
    var slug = btn.getAttribute("data-fav-remove");
    writeList(FAVS_KEY, readList(FAVS_KEY).filter(function (x) { return x.slug !== slug; }));
    trackEvent("fav_toggle", { game_slug: slugParam(slug), fav: false });
    renderStrip();
    syncFavButtons();
  }

  /* ---------- share + copy link ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.querySelector(".rgi-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast rgi-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    void el.offsetWidth;
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove("show"); }, 2200);
  }
  function pageUrl() {
    var c = document.querySelector('link[rel="canonical"]');
    if (c && c.href) return c.href;
    return window.location.href.split("#")[0];
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand("copy");
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text) {
    var done = function () { toast(L.copied); };
    var fail = function () { toast(legacyCopy(text) ? L.copied : L.copyFail); };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      try {
        navigator.clipboard.writeText(text).then(done, fail);
        return;
      } catch (e) { /* fall through */ }
    }
    fail();
  }
  function onShareClick(btn) {
    var url = pageUrl();
    var title = btn.getAttribute("data-title") || document.title;
    if (navigator.share) {
      try {
        navigator.share({ title: title, url: url }).catch(function (err) {
          if (err && err.name === "AbortError") return;
          copyText(url);
        });
        return;
      } catch (e) { /* fall through to copy */ }
    }
    copyText(url);
  }

  /* ---------- add to home screen ---------- */
  var deferredPrompt = null;
  var lastFocus = null;
  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  }
  function installModal() { return document.querySelector("[data-rgi-install-modal]"); }
  function openInstallModal() {
    var modal = installModal();
    if (!modal) return;
    var ua = navigator.userAgent || "";
    var ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    var android = /android/i.test(ua);
    var steps = modal.querySelectorAll("[data-install-step]");
    for (var i = 0; i < steps.length; i++) {
      var kind = steps[i].getAttribute("data-install-step");
      steps[i].hidden = !((kind === "ios" && ios) || (kind === "android" && android) || (kind === "other" && !ios && !android));
    }
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    var closer = modal.querySelector("[data-rgi-install-close]");
    if (closer) closer.focus();
  }
  function closeInstallModal() {
    var modal = installModal();
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function initInstall() {
    var banner = document.querySelector("[data-rgi-install]");
    if (banner && !isStandalone()) banner.hidden = false;
    window.addEventListener("beforeinstallprompt", function (e) {
      if (e && e.preventDefault) e.preventDefault();
      deferredPrompt = e;
      if (banner) banner.hidden = false;
    });
    window.addEventListener("appinstalled", function () {
      deferredPrompt = null;
      if (banner) banner.hidden = true;
      trackEvent("a2hs_installed", {});
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Esc") closeInstallModal();
    });
  }

  /* ---------- used-code ticks (game code tables, localStorage "rgi_used_codes") ---------- */
  var USED_KEY = "rgi_used_codes";
  var USED_MAX = 4000;
  var USED_CODE_MAX = 60;
  var USED_TICK = "\u2610";   /* ☐ */
  var USED_CHECK = "\u2713";  /* ✓ */
  function trimStr(v) { return String(v == null ? "" : v).replace(/^\s+|\s+$/g, ""); }
  function readUsed() {
    var out = {};
    try {
      var raw = window.localStorage.getItem(USED_KEY);
      if (!raw) return out;
      var v = JSON.parse(raw);
      if (!v || typeof v !== "object" || typeof v.length === "number") return out;
      var keys = Object.keys(v), n = 0;
      for (var i = 0; i < keys.length && n < USED_MAX; i++) {
        var k = keys[i];
        if (k === "__proto__" || k.length < 4 || k.length > 120 || k.indexOf("::") < 1) continue;
        if (v[k]) { out[k] = 1; n++; }
      }
    } catch (e) { /* ignore */ }
    return out;
  }
  function writeUsed(map) {
    try { window.localStorage.setItem(USED_KEY, JSON.stringify(map)); return true; } catch (e) { return false; }
  }
  function countUsed(map) {
    var n = 0;
    for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k)) n++;
    return n;
  }
  function usedRowSlug(row) {
    var g = row && row.closest ? row.closest("[data-game]") : null;
    if (g) return g.getAttribute("data-game") || "";
    var fav = document.querySelector("[data-fav-toggle][data-slug]");
    if (fav) return fav.getAttribute("data-slug") || "";
    var p = window.location.pathname || "";
    if (/\/games\/operation-z-day\//.test(p)) return "operation-z-day";
    var m = p.match(/\/games\/([a-z0-9][a-z0-9-]*)\.html$/);
    return m ? m[1] : "";
  }
  function syncUsed() {
    var map = readUsed();
    var btns = document.querySelectorAll("[data-used-toggle]");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var key = b.getAttribute("data-used-key") || "";
      var on = Object.prototype.hasOwnProperty.call(map, key);
      b.classList.toggle("is-used", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.textContent = (on ? USED_CHECK : USED_TICK) + " " + L.used;
      var row = b.closest ? b.closest("tr.code-row, li.cg-row") : null;
      if (row) row.classList.toggle("is-used", on);
    }
  }
  function toggleUsed(btn) {
    var key = btn.getAttribute("data-used-key") || "";
    if (!key) return;
    var map = readUsed();
    if (Object.prototype.hasOwnProperty.call(map, key)) delete map[key];
    else if (countUsed(map) < USED_MAX) map[key] = 1;
    writeUsed(map);
    syncUsed();
  }
  function initUsed() {
    var copies = document.querySelectorAll("tr.code-row [data-copy], li.cg-row [data-copy]");
    for (var i = 0; i < copies.length; i++) {
      var copy = copies[i];
      var row = copy.closest ? copy.closest("tr.code-row, li.cg-row") : null;
      if (!row) continue;
      /* rows that already have their own redeemed tick (EN Operation Z-Day) keep that one */
      if (row.querySelector("[data-code-used], [data-used-toggle]")) continue;
      var code = trimStr(copy.getAttribute("data-copy"));
      if (!code || code.length > USED_CODE_MAX) continue;
      var slug = usedRowSlug(row);
      if (!slug || !SLUG_RE.test(slug)) continue;
      var aria = L.usedAria.replace("{code}", code);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "used-btn";
      btn.setAttribute("data-used-toggle", "");
      btn.setAttribute("data-used-key", slug + "::" + code);
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("aria-label", aria);
      btn.setAttribute("title", aria);
      copy.parentNode.insertBefore(btn, copy.nextSibling);
      var cell = copy.closest ? copy.closest("td") : null;
      if (cell) cell.classList.add("has-used");
    }
    syncUsed();
  }

  /* ---------- global click delegation ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var outLink = t.closest("a[href]");
    if (outLink) trackOutbound(outLink);
    var fav = t.closest("[data-fav-toggle]");
    if (fav) {
      toggleFavorite(fav);
      trackEvent("fav_toggle", {
        game_slug: slugParam(fav.getAttribute("data-slug")) || gameSlugFor(fav),
        fav: fav.getAttribute("aria-pressed") === "true"
      });
      return;
    }
    var used = t.closest("[data-used-toggle]");
    if (used) {
      toggleUsed(used);
      var ukey = used.getAttribute("data-used-key") || "";
      trackEvent("code_used_toggle", {
        game_slug: slugParam(ukey.split("::")[0]) || gameSlugFor(used),
        used: used.classList.contains("is-used")
      });
      return;
    }
    var share = t.closest("[data-share]");
    if (share) {
      trackEvent("share_click", { method: "share" });
      onShareClick(share);
      return;
    }
    var copy = t.closest("[data-copy-link]");
    if (copy) {
      trackEvent("share_click", { method: "copy_link" });
      copyText(pageUrl());
      return;
    }
    var codeBtn = t.closest("[data-copy]");
    if (codeBtn) {
      trackEvent("code_copy", {
        game_slug: gameSlugFor(codeBtn),
        code_name: codeParam(codeBtn)
      });
    }
    var calcMode = t.closest("[data-calc-mode]");
    if (calcMode) {
      trackEvent("robux_calc_use", { mode: calcModeName(calcMode.getAttribute("data-calc-mode")) });
    }
    var calcPreset = t.closest("[data-calc-preset]");
    if (calcPreset) {
      var activeMode = document.querySelector('[data-calc-mode][aria-pressed="true"]');
      trackEvent("robux_calc_use", { mode: calcModeName(activeMode ? activeMode.getAttribute("data-calc-mode") : "30") });
    }
    var go = t.closest("[data-rgi-install-go]");
    if (go) {
      if (deferredPrompt && deferredPrompt.prompt) {
        trackEvent("a2hs_click", { method: "prompt" });
        var p = deferredPrompt;
        deferredPrompt = null;
        p.prompt();
        if (p.userChoice && p.userChoice.then) {
          p.userChoice.then(function (c) {
            if (c && c.outcome === "accepted") {
              var banner = document.querySelector("[data-rgi-install]");
              if (banner) banner.hidden = true;
            }
          }, function () {});
        }
      } else {
        trackEvent("a2hs_click", { method: "ios_guide" });
        openInstallModal();
      }
      return;
    }
    var dismiss = t.closest("[data-rgi-install-dismiss]");
    if (dismiss) {
      var b2 = document.querySelector("[data-rgi-install]");
      if (b2) b2.hidden = true;
      return;
    }
    var installBanner = t.closest("[data-rgi-install]");
    if (installBanner) {
      trackEvent("a2hs_click", { method: "banner" });
      return;
    }
    var close = t.closest("[data-rgi-install-close]");
    if (close) { closeInstallModal(); return; }
    var modal = installModal();
    if (modal && !modal.hidden && t === modal) closeInstallModal();
  });

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches("input[data-code-used]")) return;
    trackEvent("code_used_toggle", {
      game_slug: gameSlugFor(t),
      used: !!t.checked
    });
  });

  window.addEventListener("storage", function (e) {
    if (!e || e.key === FAVS_KEY || e.key === RECENT_KEY || e.key === null) {
      syncFavButtons();
      renderStrip();
    }
    if (!e || e.key === USED_KEY || e.key === null) syncUsed();
  });

  /* ---------- boot ---------- */
  recordRecent();
  syncFavButtons();
  renderStrip();
  initUsed();
  var strip = document.querySelector("[data-rgi-personal]");
  if (strip) strip.addEventListener("click", onStripClick);
  initInstall();
})();
