/* SAXOFAXO — main.js
   1) i18n: Browser-Sprache erkennen, Auswahl in localStorage merken
   2) Mobile-Navigation
   3) DSGVO-konforme Video-Einbettung (2-Klick)
   4) Kontakt-Funnel (3 Schritte, Validierung, Zusammenfassung)
*/

/* Kam die Seite per View Transition, übernimmt der Übergang den Auftritt */
window.addEventListener("pagereveal", function (e) {
  if (e.viewTransition) document.documentElement.classList.add("vt-nav");
});

/* ---------- Anonyme Reichweitenmessung (eigene Zähler, First-Party) ----------
 * Sendet nur aggregierbare Werte an /api/stats: Pfad, Referrer-Domain,
 * Sprache, Ereignisname. Keine Cookies, keine IP-Speicherung, keine IDs.
 */
(function () {
  function send(payload) {
    try {
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/stats", body);
      } else if (window.fetch) {
        fetch("/api/stats", { method: "POST", body: body, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }
  window.SAXO_TRACK = function (eventName) { send({ e: eventName }); };

  /* Vorab gerenderte Seiten (Speculation Rules) zählen erst, wenn sie wirklich gezeigt werden */
  if (document.prerendering) { document.addEventListener("prerenderingchange", pageview, { once: true }); return; }
  pageview();
  function pageview() {
  var firstOfSession = false;
  try {
    if (!sessionStorage.getItem("saxo-vis")) {
      firstOfSession = true;
      sessionStorage.setItem("saxo-vis", "1");
    }
  } catch (e) {}
  var ref = "";
  try {
    if (document.referrer) {
      var h = new URL(document.referrer).hostname;
      if (h && h !== location.hostname) ref = h;
    }
  } catch (e) {}
  var lang = "de";
  try { lang = localStorage.getItem("saxofaxo-lang") || (navigator.language || "de"); } catch (e) {}
  send({
    p: document.body && document.body.hasAttribute("data-404") ? "/404/" : location.pathname,
    r: ref,
    l: lang.indexOf("de") === 0 ? "de" : "en",
    v: firstOfSession ? 1 : 0
  });
  }
})();

(function () {
  "use strict";

  /* ---------- 1) i18n ---------- */
  var STORAGE_KEY = "saxofaxo-lang";
  var dict = window.SAXO_I18N || { de: {}, en: {} };

  function detectLang() {
    /* ?lang=en|de (z. B. Links von den /en/-Seiten) hat Vorrang und wird gemerkt */
    var m = /[?&]lang=(de|en)\b/.exec(location.search || "");
    if (m) {
      try { localStorage.setItem(STORAGE_KEY, m[1]); } catch (e) { /* private mode */ }
      return m[1];
    }
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "de" || stored === "en") return stored;
    } catch (e) { /* private mode */ }
    /* Suchmaschinen sollen immer die deutsche Originalfassung sehen */
    if (/bot|crawl|spider|slurp|Google-InspectionTool|Lighthouse|Chrome-Lighthouse/i.test(navigator.userAgent || "")) return "de";
    var nav = (navigator.language || "de").toLowerCase();
    return nav.indexOf("de") === 0 ? "de" : "en";
  }

  function t(lang, key) {
    return (dict[lang] && dict[lang][key]) || (dict.de && dict.de[key]) || null;
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var val = t(lang, el.getAttribute("data-i18n"));
      if (val !== null) el.innerHTML = val;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var val = t(lang, el.getAttribute("data-i18n-placeholder"));
      if (val !== null) el.setAttribute("placeholder", val);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var val = t(lang, el.getAttribute("data-i18n-aria"));
      if (val !== null) el.setAttribute("aria-label", val);
    });
    // Meta / Title (nur wenn Seite Keys definiert)
    var titleKey = document.body.getAttribute("data-title-key");
    if (titleKey) {
      var titleVal = t(lang, titleKey);
      if (titleVal) document.title = titleVal;
    }
    var descKey = document.body.getAttribute("data-desc-key");
    if (descKey) {
      var meta = document.querySelector('meta[name="description"]');
      var descVal = t(lang, descKey);
      if (meta && descVal) meta.setAttribute("content", descVal);
    }
    // Switcher-Status
    document.querySelectorAll(".lang-switch button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === lang ? "true" : "false");
    });
    document.body.setAttribute("data-lang", lang);
  }

  var currentLang = detectLang();
  applyLang(currentLang);
  document.documentElement.classList.remove("i18n-wait");
  // Hook für nachträglich eingefügte Elemente (z. B. Hinweisbanner)
  window.SAXO_APPLY_LANG = function () { applyLang(currentLang); };

  document.querySelectorAll(".lang-switch button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      currentLang = btn.getAttribute("data-lang");
      try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (e) {}
      applyLang(currentLang);
    });
  });

  /* ---------- 2) Mobile-Navigation ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      document.body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        links.classList.remove("open");
        document.body.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- 3) Video 2-Klick-Einbettung ---------- */
  document.querySelectorAll(".video-cover").forEach(function (cover) {
    cover.addEventListener("click", function () {
      var wrap = cover.closest(".video-embed");
      var src = wrap.getAttribute("data-src");
      if (!src) return;
      var iframe = document.createElement("iframe");
      iframe.src = src;
      iframe.allow = "autoplay; fullscreen; picture-in-picture";
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute("loading", "lazy");
      iframe.title = wrap.getAttribute("data-title") || "Video";
      wrap.innerHTML = "";
      wrap.appendChild(iframe);
    });
  });

  /* ---------- 4) Kontakt-Funnel ---------- */
  var funnel = document.querySelector(".funnel form");
  if (!funnel) return;

  var steps = Array.prototype.slice.call(funnel.querySelectorAll("[data-step]"));
  var keys = Array.prototype.slice.call(document.querySelectorAll(".funnel-progress .key"));
  var rods = Array.prototype.slice.call(document.querySelectorAll(".funnel-progress .rod"));
  var current = 0;

  /* Turnstile erst rendern, wenn sein Container sichtbar ist –
     in display:none-Schritten rendert das Widget sonst gar nicht. */
  function renderTurnstile() {
    var slot = funnel.querySelector(".cf-turnstile");
    if (!slot || slot.dataset.rendered) return;
    if (!window.turnstile || !window.turnstile.render) {
      setTimeout(renderTurnstile, 300); // api.js lädt asynchron
      return;
    }
    slot.dataset.rendered = "1";
    window.turnstile.render(slot, {
      sitekey: slot.getAttribute("data-sitekey"),
      action: slot.getAttribute("data-action") || undefined,
      language: "auto",
      appearance: "always"
    });
  }

  function showStep(i) {
    current = i;
    if (i === steps.length - 1) renderTurnstile();
    if (i > 0 && window.SAXO_TRACK && !steps[i].dataset.tracked) {
      steps[i].dataset.tracked = "1";
      window.SAXO_TRACK("funnel_step_" + (i + 1));
    }
    steps.forEach(function (s, idx) { s.classList.toggle("active", idx === i); });
    keys.forEach(function (k, idx) {
      k.classList.toggle("active", idx === i);
      k.classList.toggle("done", idx < i);
    });
    rods.forEach(function (r, idx) { r.classList.toggle("done", idx < i); });
    var box = document.querySelector(".funnel");
    if (box && i > 0) box.scrollIntoView({ behavior: "smooth", block: "start" });
    if (i === steps.length - 1) buildSummary();
  }

  function markInvalid(fieldEl, invalid) {
    if (!fieldEl) return;
    fieldEl.classList.toggle("invalid", invalid);
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  }

  function validateStep(i) {
    var ok = true;
    var stepEl = steps[i];
    var stepErr = stepEl.querySelector(".step-err");

    if (i === 0) {
      var chosen = funnel.querySelector('input[name="anlass"]:checked');
      ok = !!chosen;
      if (stepErr) stepErr.classList.toggle("show", !ok);
    }
    if (i === 1) {
      var loc = funnel.querySelector('[name="ort"]');
      var guests = funnel.querySelector('[name="gaeste"]');
      var dat = funnel.querySelector('[name="datum"]');
      var fmts = funnel.querySelectorAll("input.js-format:checked");
      var locOk = loc.value.trim().length >= 2;
      var gOk = guests.value !== "";
      var dOk = dat.value !== "";
      var fOk = fmts.length > 0;
      markInvalid(loc.closest(".field"), !locOk);
      markInvalid(guests.closest(".field"), !gOk);
      markInvalid(dat.closest(".field"), !dOk);
      var fErr = funnel.querySelector('input[name="format"]').parentNode.querySelector(".err");
      if (fErr) fErr.classList.toggle("show", !fOk);
      ok = locOk && gOk && dOk && fOk;
    }
    if (i === 2) {
      var name = funnel.querySelector('[name="name"]');
      var mail = funnel.querySelector('[name="email"]');
      var phone = funnel.querySelector('[name="telefon"]');
      var consent = funnel.querySelector('[name="datenschutz"]');
      var nOk = name.value.trim().length >= 2;
      var mOk = validEmail(mail.value.trim());
      var pOk = phone.value.replace(/[^0-9]/g, "").length >= 6;
      var cOk = consent.checked;
      markInvalid(name.closest(".field"), !nOk);
      markInvalid(mail.closest(".field"), !mOk);
      markInvalid(phone.closest(".field"), !pOk);
      if (stepErr) stepErr.classList.toggle("show", !cOk);
      ok = nOk && mOk && pOk && cOk;
    }
    return ok;
  }

  function labelFor(inputName) {
    var el = funnel.querySelector('input[name="' + inputName + '"]:checked');
    if (!el) return "";
    var lbl = funnel.querySelector('label[for="' + el.id + '"] strong');
    return lbl ? lbl.textContent : el.value;
  }

  function buildSummary() {
    var parts = [];
    var anlass = labelFor("anlass");
    var fmtChecked = Array.prototype.slice.call(funnel.querySelectorAll("input.js-format:checked"));
    var format = fmtChecked.map(function (b) {
      var lbl = funnel.querySelector('label[for="' + b.id + '"] strong');
      return lbl ? lbl.textContent : b.value;
    }).join(" + ");
    var fmtHidden = funnel.querySelector('input[name="format"]');
    if (fmtHidden) fmtHidden.value = fmtChecked.map(function (b) { return b.value; }).join(" + ");
    var datum = funnel.querySelector('[name="datum"]').value;
    var ort = funnel.querySelector('[name="ort"]').value.trim();
    var gaeste = funnel.querySelector('[name="gaeste"]');
    var gaesteTxt = gaeste.selectedIndex > 0 ? gaeste.options[gaeste.selectedIndex].text : "";

    if (anlass) parts.push(anlass);
    if (format) parts.push(format);
    if (datum) {
      var d = new Date(datum + "T00:00:00");
      if (!isNaN(d)) {
        parts.push(d.toLocaleDateString(currentLang === "de" ? "de-DE" : "en-GB",
          { day: "2-digit", month: "2-digit", year: "numeric" }));
      }
    }
    if (ort) parts.push(ort);
    var venue = funnel.querySelector('[name="location"]');
    if (venue && venue.value.trim()) parts.push(venue.value.trim());
    if (gaesteTxt) parts.push(gaesteTxt + (currentLang === "de" ? " Gäste" : " guests"));

    var summary = parts.join(" · ");
    var box = document.getElementById("summary-text");
    if (box) box.textContent = summary;
    var hidden = funnel.querySelector('[name="zusammenfassung"]');
    if (hidden) hidden.value = summary;
    var subject = funnel.querySelector('[name="subject"]');
    if (subject) subject.value = "Neue Anfrage: " + summary;
    // Sprache für die Bestätigungsmail (submission-created-Function)
    var spr = funnel.querySelector('[name="sprache"]');
    if (spr) spr.value = currentLang;
  }

  funnel.addEventListener("click", function (e) {
    var next = e.target.closest("[data-next]");
    var back = e.target.closest("[data-back]");
    if (next) {
      e.preventDefault();
      if (validateStep(current)) {
        showStep(Math.min(current + 1, steps.length - 1));
      } else {
        var bad = steps[current].querySelector(".invalid input, .invalid select, .invalid textarea");
        if (bad) bad.focus({ preventScroll: false });
      }
    }
    if (back) {
      e.preventDefault();
      showStep(Math.max(current - 1, 0));
    }
  });

  // Format-Auswahl: Mehrfach möglich; "Noch offen" exklusiv; Empfang & Jazz-Ensemble je max. 1
  var fmtBoxes = Array.prototype.slice.call(funnel.querySelectorAll("input.js-format"));
  fmtBoxes.forEach(function (box) {
    box.addEventListener("change", function () {
      if (!box.checked) return;
      if (box.dataset.group === "open") {
        fmtBoxes.forEach(function (b) { if (b !== box) b.checked = false; });
      } else {
        fmtBoxes.forEach(function (b) {
          if (b === box) return;
          if (b.dataset.group === "open") b.checked = false;
          if ((box.dataset.group === "emp" || box.dataset.group === "jazz") && b.dataset.group === box.dataset.group) {
            b.checked = false;
          }
          if (box.dataset.group === "party" && b.dataset.group === "party") {
            var boxSolo = box.dataset.solo === "1";
            var bSolo = b.dataset.solo === "1";
            if (boxSolo !== bSolo) b.checked = false;
          }
        });
      }
      var err = funnel.querySelector('input[name="format"]');
      if (err) {
        var p = err.parentNode.querySelector(".err");
        if (p) p.classList.remove("show");
      }
    });
  });

  // Anlass-Auswahl springt automatisch weiter (weniger Klicks = besserer Funnel)
  funnel.querySelectorAll('input[name="anlass"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      var err = steps[0].querySelector(".step-err");
      if (err) err.classList.remove("show");
      setTimeout(function () { showStep(1); }, 250);
    });
  });

  funnel.addEventListener("submit", function (e) {
    if (!validateStep(2)) {
      e.preventDefault();
      return;
    }
    buildSummary();
    if (window.SAXO_TRACK) window.SAXO_TRACK("funnel_submit");
    var submitBtn = funnel.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add("is-sending");
      var lang = (document.documentElement.lang === "en" ? "en" : "de");
      submitBtn.textContent = lang === "en" ? "Sending\u2026" : "Wird gesendet\u2026";
    }
  });

  funnel.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var tag = e.target.tagName;
    if (tag === "TEXTAREA" || tag === "BUTTON") return;
    if (current < steps.length - 1) {
      e.preventDefault();
      var nextBtn = steps[current].querySelector("[data-next]");
      if (nextBtn) nextBtn.click();
    }
  });

  var dateInput = funnel.querySelector('input[type="date"]');
  if (dateInput) dateInput.min = new Date().toISOString().split("T")[0];

  /* Autosave: Eingaben überleben ein versehentliches Neuladen (nur diese Sitzung) */
  var AS_KEY = "saxofaxo-funnel";
  function saveDraft() {
    try {
      var data = {};
      funnel.querySelectorAll("input[name], select[name], textarea[name]").forEach(function (el) {
        if (el.type === "hidden" || el.name === "bot-field") return;
        if (el.type === "checkbox" || el.type === "radio") {
          if (el.checked) data[el.name + "::" + el.value] = 1;
        } else if (el.value) {
          data[el.name] = el.value;
        }
      });
      data.__step = current;
      sessionStorage.setItem(AS_KEY, JSON.stringify(data));
    } catch (e) {}
  }
  var draftRestored = false;
  function restoreDraft() {
    try {
      var raw = sessionStorage.getItem(AS_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      draftRestored = Object.keys(data).some(function (k) { return k !== "__step"; });
      funnel.querySelectorAll("input[name], select[name], textarea[name]").forEach(function (el) {
        if (el.type === "hidden" || el.name === "bot-field") return;
        if (el.type === "checkbox" || el.type === "radio") {
          if (data[el.name + "::" + el.value]) {
            el.checked = true;
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        } else if (data[el.name]) {
          el.value = data[el.name];
        }
      });
      if (typeof data.__step === "number" && data.__step > 0 && data.__step < steps.length) {
        showStep(data.__step);
      }
    } catch (e) {}
  }
  funnel.addEventListener("input", saveDraft);
  funnel.addEventListener("change", saveDraft);
  funnel.addEventListener("submit", function () {
    if (validateStep(2)) { try { sessionStorage.removeItem(AS_KEY); } catch (e) {} }
  });
  restoreDraft();

  /* Idempotenz: dieselbe Anfrage (Doppelklick, Zurück + erneut senden) wird
     vom Server nur einmal verarbeitet. Schlüssel gilt bis zur Danke-Seite. */
  var idem = funnel.querySelector('input[name="idem"]');
  if (!idem) { idem = document.createElement("input"); idem.type = "hidden"; idem.name = "idem"; funnel.appendChild(idem); }
  function idemKey() {
    var k = null;
    try { k = sessionStorage.getItem("saxo-idem"); } catch (e) {}
    if (!k) {
      if (window.crypto && crypto.randomUUID) k = crypto.randomUUID();
      else { var b = new Uint8Array(16); crypto.getRandomValues(b); k = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"); }
      try { sessionStorage.setItem("saxo-idem", k); } catch (e) {}
    }
    return k;
  }
  idem.value = idemKey();

  window.SAXO_FUNNEL = {
    restored: draftRestored,
    snapshot: function () { try { return sessionStorage.getItem(AS_KEY); } catch (e) { return null; } },
    clear: function () {
      funnel.reset();
      idem.value = idemKey();
      funnel.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach(function (el) { el.dispatchEvent(new Event("change", { bubbles: true })); });
      try { sessionStorage.removeItem(AS_KEY); } catch (e) {}
      showStep(0);
    },
    restoreFrom: function (snap) {
      if (!snap) return;
      try { sessionStorage.setItem(AS_KEY, snap); } catch (e) {}
      restoreDraft();
    }
  };

  /* Rückleitung vom Server (z. B. Spam-Schutz nicht bestanden): Hinweis zeigen,
     Eingaben sind dank Autosave noch da. */
  if (/[?&]fehler=/.test(location.search)) {
    var sendErr = document.createElement("p");
    sendErr.className = "step-err show";
    sendErr.setAttribute("role", "alert");
    sendErr.setAttribute("data-i18n", "funnel.err.send");
    sendErr.textContent = "Das Absenden hat nicht geklappt – Ihre Eingaben sind noch da. Bitte prüfen Sie die Spam-Schutz-Box und senden Sie erneut.";
    var prog = document.querySelector(".funnel-progress");
    if (prog) prog.parentNode.insertBefore(sendErr, prog);
    if (window.SAXO_APPLY_LANG) window.SAXO_APPLY_LANG();
  }

  /* Live-Validierung: sanft beim Verlassen des Felds, Fehler löschen beim Tippen */
  funnel.querySelectorAll(".field input, .field textarea").forEach(function (el) {
    el.addEventListener("blur", function () {
      var field = el.closest(".field");
      if (!field) return;
      var bad = false;
      if (el.required && !el.value.trim()) bad = true;
      if (el.type === "email" && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value)) bad = true;
      field.classList.toggle("invalid", bad);
    });
    el.addEventListener("input", function () {
      var field = el.closest(".field");
      if (field && field.classList.contains("invalid") && el.value.trim()) field.classList.remove("invalid");
    });
  });

  // Nach einer Server-Rückleitung (fehler=…) direkt auf dem letzten Schritt landen
  showStep(/[?&]fehler=/.test(location.search) ? steps.length - 1 : 0);
})();

/* ---------- Hero-Hintergrundvideo ----------
 * Selbst gehostete MP4 (/assets/video/hero.mp4). Blendet sanft ein, sobald
 * abspielbar; existiert die Datei (noch) nicht oder ist Datensparen aktiv,
 * bleibt einfach der Gradient-Hintergrund stehen. Kein Drittanbieter, kein Consent.
 */
(function () {
  var video = document.getElementById("hero-video");
  if (!video) return;

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  if (reduced || saveData) {
    video.removeAttribute("autoplay");
    video.remove();
    return;
  }

  video.addEventListener("canplay", function () {
    video.classList.add("is-playing");
  });
  video.addEventListener("error", function () {
    video.remove();
  }, true);
  // Nur ein Fehler der LETZTEN <source> bedeutet "keine abspielbare Quelle" –
  // scheitert nur die WebM-Variante, fällt der Browser selbst auf MP4 zurück.
  var srcs = video.querySelectorAll("source");
  var lastSrc = srcs[srcs.length - 1];
  if (lastSrc) lastSrc.addEventListener("error", function () { video.remove(); });
})();

/* ---------- Datenschutz-Hinweisbanner ----------
 * Diese Seite setzt keine Tracking-Cookies; der Banner informiert einmalig
 * (Sprachwahl-localStorage, 2-Klick-Videos) und merkt sich die Bestätigung.
 */
(function () {
  var KEY = "saxofaxo-consent-info";
  try {
    if (localStorage.getItem(KEY)) return;
  } catch (e) { return; }

  var depth = (location.pathname.match(/\/[^\/]+\//g) || []).length;
  var base = new Array(depth + 1).join("../");

  var banner = document.createElement("div");
  banner.className = "consent-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", "Datenschutz-Hinweis");
  banner.setAttribute("data-i18n-aria", "banner.label");
  banner.innerHTML =
    '<p><span class="cb-short" data-i18n="banner.short">Keine Tracking-Cookies.</span><span class="cb-long" data-i18n="banner.text">Diese Website verwendet keine Tracking-Cookies. Externe Videos (Vimeo/YouTube) laden erst nach Ihrem Klick, Ihre Sprachwahl wird lokal gespeichert. Das Anfrageformular ist durch Cloudflare Turnstile vor Spam geschützt.</span> ' +
    '<a href="' + base + 'datenschutz/"><span class="cb-long" data-i18n="banner.more">Details in der Datenschutzerklärung</span><span class="cb-short" data-i18n="banner.more.short">Details</span></a></p>' +
    '<button type="button" class="btn btn-primary" data-i18n="banner.ok">Verstanden</button>';
  document.body.appendChild(banner);

  // Übersetzung auf den nachträglich eingefügten Banner anwenden
  if (window.SAXO_APPLY_LANG) window.SAXO_APPLY_LANG();

  /* Fokussierte Elemente sollen nie hinter dem Banner landen */
  var root = document.documentElement;
  document.body.classList.add("has-banner");
  function syncPad() { root.style.setProperty("--banner-h", banner.offsetHeight + "px"); }
  syncPad();
  window.addEventListener("resize", syncPad);

  banner.querySelector("button").addEventListener("click", function () {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    window.removeEventListener("resize", syncPad);
    root.style.removeProperty("--banner-h");
    document.body.classList.remove("has-banner");
    banner.remove();
  });
})();


/* ---------- Referenzleiste: CSS-Animation + WCAG-Pause ----------
 * Die Bewegung läuft als reine CSS-Keyframe-Animation (GPU, robust in allen
 * Browsern). JS liefert nur noch die explizite Pause-Steuerung (WCAG 2.2.2).
 */
(function () {
  var track = document.querySelector(".marquee-track");
  if (!track) return;
  var marquee = track.closest(".marquee");
  if (!marquee) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var dict = window.SAXO_I18N || { de: {}, en: {} };
  var lang = document.documentElement.lang === "en" ? "en" : "de";
  function t(key, fb) { return (dict[lang] && dict[lang][key]) || fb; }

  var stopped = false;
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "marquee-toggle";
  btn.setAttribute("aria-pressed", "false");
  btn.setAttribute("aria-label", t("marquee.pause", "Laufband anhalten"));
  var iconPause = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="7" y="6" width="3.2" height="12" rx="0.8"/><rect x="13.8" y="6" width="3.2" height="12" rx="0.8"/></svg>';
  var iconPlay = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l10-6.5z"/></svg>';
  btn.innerHTML = iconPause;
  marquee.appendChild(btn);
  btn.addEventListener("click", function () {
    stopped = !stopped;
    track.classList.toggle("is-stopped", stopped);
    btn.setAttribute("aria-pressed", String(stopped));
    btn.setAttribute("aria-label", stopped ? t("marquee.play", "Laufband fortsetzen") : t("marquee.pause", "Laufband anhalten"));
    btn.innerHTML = stopped ? iconPlay : iconPause;
  });
})();

/* ---------- UX: aktive Seite in der Navigation markieren ---------- */
(function () {
  var path = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (!href || a.classList.contains("btn")) return;
    var target = new URL(href, location.href).pathname.replace(/index\.html$/, "");
    if (target === path) a.setAttribute("aria-current", "page");
  });
})();

/* ---------- UX: Header verdichtet sich beim Scrollen ---------- */
(function () {
  var header = document.querySelector(".site-header");
  if (!header) return;
  var ticking = false;
  function update() {
    header.classList.toggle("scrolled", window.scrollY > 24);
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
  update();
})();

/* ---------- UX: sanftes Einblenden beim Scrollen (progressiv, barrierefrei) ---------- */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var targets = document.querySelectorAll(".section-head, .card, .testimonial, .index-row, .photo-band figure, .fmt, .quote, .fmt-photo, .dj-card, .release-cover, .release-body, .facts > div, .name-story");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add("in");
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  targets.forEach(function (t, idx) {
    /* Die erste Sektion tritt per CSS-Animation beim Laden auf */
    if (t.matches("main > section:first-child .section-head")) return;
    t.classList.add("js-reveal");
    if (t.matches(".photo-band figure, .fmt-photo, .dj-photo, .release-cover")) t.classList.add("rv-clip");
    t.style.transitionDelay = Math.min(idx % 4, 3) * 60 + "ms";
    io.observe(t);
  });
})();

/* ---------- Galerie: "Mehr anzeigen" (progressiv, ohne JS bleiben alle sichtbar) ---------- */
(function () {
  var grid = document.querySelector(".photo-grid");
  if (!grid) return;
  var photos = Array.prototype.slice.call(grid.querySelectorAll(".photo"));
  /* Zwei volle Reihen, je nach Spaltenzahl – keine angebrochene Zeile */
  var cols = (getComputedStyle(grid).gridTemplateColumns || "").split(" ").filter(Boolean).length || 3;
  var INITIAL = Math.max(4, cols * 2);
  if (photos.length <= INITIAL + 1) return;

  var hidden = photos.slice(INITIAL);
  hidden.forEach(function (p) { p.classList.add("is-hidden"); });

  var dict = window.SAXO_I18N || { de: {}, en: {} };
  var lang = document.documentElement.lang === "en" ? "en" : "de";
  var moreBtn = document.createElement("button");
  moreBtn.type = "button";
  moreBtn.className = "btn btn-ghost gallery-more";
  moreBtn.setAttribute("data-i18n", "media.photos.more");
  moreBtn.textContent = (dict[lang] && dict[lang]["media.photos.more"]) || "Mehr Fotos anzeigen";
  moreBtn.setAttribute("aria-expanded", "false");

  var slot = document.createElement("p");
  slot.className = "gallery-more-slot";
  grid.parentNode.insertBefore(slot, grid.nextSibling);
  slot.appendChild(moreBtn);

  moreBtn.addEventListener("click", function () {
    hidden.forEach(function (p, i) {
      p.classList.remove("is-hidden");
      p.classList.add("js-reveal");
      p.style.transitionDelay = Math.min(i, 5) * 50 + "ms";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { p.classList.add("in"); });
      });
    });
    moreBtn.setAttribute("aria-expanded", "true");
    slot.remove();
  });
})();

/* ---------- Eigene Videos: gestalteter Play-Button ----------
 * Ohne JS bleibt das native <video controls>. Mit JS liegt ein einziger
 * Button über dem Poster (ein Tab-Stopp, sichtbarer Fokus); erst nach dem
 * Start erscheint die Browser-Steuerung. */
(function () {
  var vids = document.querySelectorAll("video[controls]:not(#hero-video)");
  if (!vids.length) return;
  var pairs = [];
  function labelFor(v) {
    var card = v.closest(".card");
    var heading = card && card.querySelector("h2, h3");
    var fig = v.closest("figure");
    var cap = fig && fig.querySelector("figcaption");
    var parts = [];
    if (heading) parts.push(heading.textContent.trim());
    if (cap) parts.push(cap.textContent.replace(/\s+/g, " ").trim());
    var verb = document.documentElement.lang === "en" ? "Play video" : "Video abspielen";
    return verb + (parts.length ? ": " + parts.join(" – ") : "");
  }
  function relabel() {
    pairs.forEach(function (pv) { if (pv[0].isConnected) pv[0].setAttribute("aria-label", labelFor(pv[1])); });
  }
  vids.forEach(function (v) {
    var maxW = getComputedStyle(v).maxWidth;
    var wrap = document.createElement("div");
    wrap.className = "vwrap";
    if (maxW && maxW !== "none") wrap.style.maxWidth = maxW;
    v.parentNode.insertBefore(wrap, v);
    wrap.appendChild(v);
    v.controls = false;
    v.setAttribute("tabindex", "-1");

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "vplay";
    pairs.push([btn, v]);
    btn.innerHTML = '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M8 5v14l11-7z"/></svg></span>';
    wrap.appendChild(btn);
    btn.addEventListener("click", function () {
      v.controls = true;
      v.removeAttribute("tabindex");
      btn.remove();
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
      try { v.focus({ preventScroll: true }); } catch (e) { v.focus(); }
    });
  });
  relabel();
  /* Sprachwechsel: Überschriften werden neu gesetzt, Labels ziehen nach */
  if ("MutationObserver" in window) {
    new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
})();

/* ---------- UX: nur ein Video spielt gleichzeitig ---------- */
(function () {
  var videos = document.querySelectorAll("video:not(#hero-video)");
  if (videos.length < 2) return;
  videos.forEach(function (v) {
    v.addEventListener("play", function () {
      videos.forEach(function (other) {
        if (other !== v && !other.paused) other.pause();
      });
    });
  });
})();

/* ---------- Performance: Hero-Video pausiert außerhalb des Sichtfelds ---------- */
(function () {
  var video = document.getElementById("hero-video");
  if (!video || !("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!document.body.contains(video)) return;
      if (en.isIntersecting) {
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        video.pause();
      }
    });
  }, { threshold: 0.05 });
  io.observe(video);
})();

/* ---------- UX: Zurück-nach-oben nach längerem Scrollen ---------- */
(function () {
  var dict = window.SAXO_I18N || { de: {}, en: {} };
  var lang = document.documentElement.lang === "en" ? "en" : "de";
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.setAttribute("aria-label", (dict[lang] && dict[lang]["a11y.top"]) || "Nach oben");
  btn.setAttribute("data-i18n-aria", "a11y.top");
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19V5m0 0l-6 6m6-6l6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(btn);
  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  /* Nur beim Hochscrollen zeigen: beim Lesen (runterscrollen) verdeckt er nichts */
  var ticking = false;
  var lastY = window.scrollY;
  function update() {
    var y = window.scrollY;
    if (y < window.innerHeight * 1.5 || y > lastY + 4) btn.classList.remove("show");
    else if (y < lastY - 4) btn.classList.add("show");
    lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
})();

/* ---------- Galerie-Lightbox: natives <dialog>, Pfeiltasten, ESC ---------- */
(function () {
  var grid = document.querySelector(".photo-grid");
  if (!grid) return;
  var dlg = document.createElement("dialog");
  if (typeof dlg.showModal !== "function") return; // sehr alte Browser: Galerie bleibt einfach klickfrei

  var dict = window.SAXO_I18N || { de: {}, en: {} };
  var lang = document.documentElement.lang === "en" ? "en" : "de";
  function t(key, fallback) { return (dict[lang] && dict[lang][key]) || fallback; }

  var photos = Array.prototype.slice.call(grid.querySelectorAll(".photo"));
  if (!photos.length) return;
  var current = 0;

  dlg.className = "lightbox";
  dlg.setAttribute("aria-label", t("lb.label", "Bildansicht"));
  dlg.innerHTML =
    '<button class="lb-close" type="button" aria-label="' + t("lb.close", "Schließen") + '">&times;</button>' +
    '<button class="lb-prev" type="button" aria-label="' + t("lb.prev", "Vorheriges Bild") + '">&larr;</button>' +
    '<figure class="lb-figure"><img alt=""><figcaption></figcaption></figure>' +
    '<button class="lb-next" type="button" aria-label="' + t("lb.next", "Nächstes Bild") + '">&rarr;</button>' +
    '<p class="lb-count" aria-hidden="true"></p>';
  document.body.appendChild(dlg);

  var img = dlg.querySelector("img");
  var cap = dlg.querySelector("figcaption");
  var count = dlg.querySelector(".lb-count");

  function show(i) {
    current = (i + photos.length) % photos.length;
    var src = photos[current].querySelector("img");
    img.src = src.currentSrc || src.src;
    img.alt = src.alt || "";
    var credit = photos[current].querySelector("figcaption");
    cap.textContent = credit ? credit.textContent : "";
    cap.style.display = credit ? "" : "none";
    count.textContent = (current + 1) + " / " + photos.length;
  }
  photos.forEach(function (p, i) {
    p.classList.add("lb-enabled");
    p.addEventListener("click", function () {
      show(i);
      dlg.showModal();
    });
  });
  dlg.querySelector(".lb-close").addEventListener("click", function () { dlg.close(); });
  dlg.querySelector(".lb-prev").addEventListener("click", function () { show(current - 1); });
  dlg.querySelector(".lb-next").addEventListener("click", function () { show(current + 1); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });
})();

/* ---------- Deep-Links: #faq-N öffnet das Akkordeon automatisch ---------- */
(function () {
  function openFromHash() {
    if (!location.hash) return;
    var el = document.querySelector(location.hash.replace(/[^#\w-]/g, ""));
    if (el && el.tagName === "DETAILS") {
      el.open = true;
      el.scrollIntoView({ block: "start" });
    }
  }
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
})();

/* ---------- Dynamische Inhalte aus dem Admin-Panel (/api/content) ---------- */
(function () {
  if (!window.fetch) return;
  var KEY = "saxo-content", cached = null;
  try { cached = localStorage.getItem(KEY); if (cached) apply(JSON.parse(cached)); } catch (e) {}
  fetch("/api/content", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.text() : null; })
    .then(function (txt) {
      if (!txt || txt === cached) return;
      try { localStorage.setItem(KEY, txt); } catch (e) {}
      apply(JSON.parse(txt));
    })
    .catch(function () {});

  function apply(d) {
      if (!d) return;

      /* Ankündigungs-Balken */
      var oldNote = document.querySelector(".site-note");
      if (oldNote) oldNote.remove();
      if (d.banner && d.banner.on && d.banner.text) {
        var note = document.createElement("div");
        note.className = "site-note";
        var span = document.createElement("span");
        span.textContent = d.banner.text;
        note.appendChild(span);
        if (d.banner.link && /^https?:\/\//.test(d.banner.link)) {
          var a = document.createElement("a");
          a.href = d.banner.link;
          a.target = "_blank";
          a.rel = "noopener";
          a.textContent = d.banner.linkLabel || "Mehr erfahren";
          note.appendChild(a);
        }
        var header = document.querySelector(".site-header");
        if (header && header.parentNode) header.parentNode.insertBefore(note, header.nextSibling);
      }

      /* Musik-Block (Über mich) */
      if (d.release) {
        var t = document.querySelector(".release-body h2");
        if (t && d.release.title) t.textContent = d.release.title;
        var ar = document.querySelector(".release-artists");
        if (ar && d.release.artists) ar.textContent = d.release.artists;
        var le = document.querySelector('[data-i18n="release.lede"], [data-content-lede]');
        if (le && d.release.lede) { le.textContent = d.release.lede; le.removeAttribute("data-i18n"); le.setAttribute("data-content-lede", ""); }
        if (d.release.link && /^https?:\/\//.test(d.release.link)) {
          var btn = document.querySelector('[data-i18n="release.btn"]');
          if (btn) btn.setAttribute("href", d.release.link);
          var cov = document.querySelector(".cover-frame a");
          if (cov) cov.setAttribute("href", d.release.link);
        }
      }

      /* Öffentliche Termine */
      if (d.termine && d.termine.length) {
        var box = document.querySelector("[data-termine-next]");
        if (box) {
          var today = new Date().toISOString().slice(0, 10);
          var next = d.termine.filter(function (t) { return t.datum && t.datum >= today; })
            .sort(function (a, b) { return a.datum < b.datum ? -1 : 1; });
          if (next.length) {
            box.textContent = "";
            next.forEach(function (t) {
              var row = document.createElement(t.link ? "a" : "div");
              row.className = "index-row";
              if (t.link) { row.href = t.link; row.target = "_blank"; row.rel = "noopener"; }
              var h = document.createElement("h3"); h.textContent = t.titel; row.appendChild(h);
              var p = document.createElement("p");
              var dt = t.datum.split("-").reverse().join(".");
              p.textContent = dt + (t.zeit ? " · " + t.zeit : "") + (t.ort ? " · " + t.ort : "");
              row.appendChild(p);
              var go = document.createElement("span"); go.className = "go"; go.setAttribute("aria-hidden", "true"); go.innerHTML = t.link ? "&rarr;" : "";
              row.appendChild(go);
              box.appendChild(row);
            });
            box.hidden = false;
            var empty = document.querySelector("[data-termine-empty]");
            if (empty) empty.hidden = true;
          }
        }
      }

      /* Referenz-Laufband */
      if (d.refs && d.refs.length) {
        document.querySelectorAll(".marquee-track ul").forEach(function (ul) {
          ul.textContent = "";
          d.refs.forEach(function (r) {
            var li = document.createElement("li");
            li.textContent = r;
            ul.appendChild(li);
          });
        });
      }
  }
})();

/* Danke-Seite: Anfrage ist durch, der nächste Versuch bekommt einen neuen Schlüssel */
if (/\/danke\/?$/.test(location.pathname)) { try { sessionStorage.removeItem("saxo-idem"); } catch (e) {} }

/* ---------- Fakten: Zahlen zählen beim Erscheinen hoch ---------- */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var facts = document.querySelectorAll(".facts strong");
  if (!facts.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      var el = en.target;
      var finalText = el.textContent;
      var match = finalText.match(/(\d+[,.]?\d*)/);
      if (!match) return;
      var raw = match[1];
      var decimal = raw.indexOf(",") > -1;
      var target = parseFloat(raw.replace(",", "."));
      var start = null;
      var DUR = 900;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / DUR, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        var val = target * eased;
        var shown = decimal ? val.toFixed(1).replace(".", ",") : String(Math.round(val));
        el.textContent = finalText.replace(raw, shown);
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = finalText;
      }
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  facts.forEach(function (f) { io.observe(f); });
})();

/* ---------- Eigener Audioplayer (Vorschau auf Über mich) ----------
 * Ohne JS bleibt das native <audio controls>. Mit JS: runder Play-Button,
 * Fortschritt als Schieberegler (Tastatur: Pfeiltasten), Laufzeit. */
(function () {
  var audios = document.querySelectorAll("audio[controls]");
  if (!audios.length) return;
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  audios.forEach(function (a) {
    var en = document.documentElement.lang === "en";
    var box = document.createElement("div");
    box.className = "aplayer";
    box.innerHTML =
      '<button type="button" class="aplayer-btn">' +
        '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z"/></svg>' +
        '<svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' +
      '</button>' +
      '<div class="aplayer-track">' +
        '<input class="aplayer-range" type="range" min="0" max="1000" step="1" value="0">' +
        '<span class="aplayer-time">0:00 / 0:00</span>' +
      '</div>';
    var btn = box.querySelector(".aplayer-btn");
    var range = box.querySelector(".aplayer-range");
    var time = box.querySelector(".aplayer-time");
    var name = a.getAttribute("aria-label") || "Audio";
    function labels() {
      en = document.documentElement.lang === "en";
      btn.setAttribute("aria-label", (a.paused ? (en ? "Play: " : "Abspielen: ") : (en ? "Pause: " : "Pausieren: ")) + (a.getAttribute("aria-label") || name));
      range.setAttribute("aria-label", en ? "Playback position" : "Wiedergabeposition");
    }
    function tick() {
      var d = a.duration, c = a.currentTime;
      var pct = d ? (c / d) * 100 : 0;
      if (!range.matches(":active")) range.value = Math.round(pct * 10);
      range.style.setProperty("--p", pct + "%");
      range.setAttribute("aria-valuetext", fmt(c) + " / " + fmt(d));
      time.textContent = fmt(c) + " / " + fmt(d);
    }
    a.parentNode.insertBefore(box, a);
    a.controls = false;
    a.hidden = true;
    btn.addEventListener("click", function () {
      if (a.paused) { var p = a.play(); if (p && p.catch) p.catch(function () {}); } else { a.pause(); }
    });
    a.addEventListener("play", function () {
      document.querySelectorAll("audio, video").forEach(function (o) { if (o !== a && !o.paused) o.pause(); });
      box.classList.add("is-playing"); labels();
    });
    a.addEventListener("pause", function () { box.classList.remove("is-playing"); labels(); });
    a.addEventListener("timeupdate", tick);
    a.addEventListener("loadedmetadata", tick);
    a.addEventListener("ended", function () { a.currentTime = 0; tick(); });
    range.addEventListener("input", function () {
      if (a.duration) a.currentTime = (range.value / 1000) * a.duration;
      tick();
    });
    labels(); tick();
    if ("MutationObserver" in window) {
      new MutationObserver(labels).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
  });
})();
