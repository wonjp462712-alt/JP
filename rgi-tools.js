/*!
 * Roblox Game Info — reader tools (2026-12-29)
 * 1) My favorites  (localStorage "rgi_favs")
 * 2) Recently viewed games (localStorage "rgi_recent", newest first, max 5)
 * 3) Share / copy link
 * 4) Add to Home screen banner + instructions sheet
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
    en: { copied: "Link copied", copyFail: "Couldn’t copy the link. Long-press the address bar to copy it.", remove: "Remove {name} from favorites" },
    ko: { copied: "링크를 복사했어요", copyFail: "링크를 복사하지 못했어요. 주소창을 길게 눌러 복사해 주세요.", remove: "{name} 즐겨찾기에서 빼기" },
    es: { copied: "¡Enlace copiado!", copyFail: "No se pudo copiar el enlace. Mantén pulsada la barra de direcciones para copiarlo.", remove: "Quitar {name} de favoritos" },
    pt: { copied: "Link copiado!", copyFail: "Não foi possível copiar o link. Toque e segure a barra de endereço para copiar.", remove: "Remover {name} dos favoritos" },
    ja: { copied: "リンクをコピーしました", copyFail: "リンクをコピーできませんでした。アドレスバーを長押ししてコピーしてください。", remove: "{name} をお気に入りから外す" },
    de: { copied: "Link kopiert", copyFail: "Der Link konnte nicht kopiert werden. Adressleiste lange drücken und kopieren.", remove: "{name} aus Favoriten entfernen" },
    fr: { copied: "Lien copié", copyFail: "Impossible de copier le lien. Appuyez longuement sur la barre d’adresse pour le copier.", remove: "Retirer {name} des favoris" },
    pl: { copied: "Skopiowano link", copyFail: "Nie udało się skopiować linku. Przytrzymaj pasek adresu, aby go skopiować.", remove: "Usuń {name} z ulubionych" },
    "zh-tw": { copied: "已複製連結", copyFail: "無法複製連結，請長按網址列手動複製。", remove: "從最愛移除 {name}" }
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
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Esc") closeInstallModal();
    });
  }

  /* ---------- global click delegation ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var fav = t.closest("[data-fav-toggle]");
    if (fav) { toggleFavorite(fav); return; }
    var share = t.closest("[data-share]");
    if (share) { onShareClick(share); return; }
    var copy = t.closest("[data-copy-link]");
    if (copy) { copyText(pageUrl()); return; }
    var go = t.closest("[data-rgi-install-go]");
    if (go) {
      if (deferredPrompt && deferredPrompt.prompt) {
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
    var close = t.closest("[data-rgi-install-close]");
    if (close) { closeInstallModal(); return; }
    var modal = installModal();
    if (modal && !modal.hidden && t === modal) closeInstallModal();
  });

  window.addEventListener("storage", function (e) {
    if (!e || e.key === FAVS_KEY || e.key === RECENT_KEY || e.key === null) {
      syncFavButtons();
      renderStrip();
    }
  });

  /* ---------- boot ---------- */
  recordRecent();
  syncFavButtons();
  renderStrip();
  var strip = document.querySelector("[data-rgi-personal]");
  if (strip) strip.addEventListener("click", onStripClick);
  initInstall();
})();
