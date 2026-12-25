// SabPost web app: one video, one caption, ready for every platform. Everything stays on this device.
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem("sp-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sp-" + k, JSON.stringify(v)); } catch (e) {} }
  };

  var P = {
    yt: { name: "YouTube", color: "#ff3d33", url: "https://www.youtube.com/upload" },
    ig: { name: "Instagram", color: "#e1306c", url: "https://www.instagram.com/" },
    fb: { name: "Facebook", color: "#1877f2", url: "https://www.facebook.com/" },
    wa: { name: "WhatsApp", color: "#25d366", url: "https://web.whatsapp.com/" },
    li: { name: "LinkedIn", color: "#0a66c2", url: "https://www.linkedin.com/feed/" },
    x:  { name: "X", color: "#888", url: "https://x.com/compose/post" }
  };
  var ORDER = ["yt", "ig", "fb", "wa", "li", "x"];
  var TAG = /#[\p{L}\p{N}_]+/gu;
  var mobile = (navigator.userAgentData && navigator.userAgentData.mobile) || /Android|iPhone|iPad/i.test(navigator.userAgent);

  var state = { file: null, meta: null, id: null, done: {} };

  /* ---------- theme ---------- */
  var root = document.documentElement;
  function applyTheme(t) { root.dataset.theme = t; }
  // Same key and format as the website, so the theme matches.
  var savedTheme = null; try { savedTheme = localStorage.getItem("sp-theme"); } catch (e) {}
  applyTheme(savedTheme === "dark" || savedTheme === "light" ? savedTheme : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  $("#theme").addEventListener("click", function () { var t = root.dataset.theme === "dark" ? "light" : "dark"; applyTheme(t); try { localStorage.setItem("sp-theme", t); } catch (e) {} });

  /* ---------- toast ---------- */
  var tt;
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 2600); }

  /* ---------- tabs ---------- */
  $$(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".tabs button").forEach(function (x) { x.setAttribute("aria-selected", x === b); });
      $("#v-new").hidden = b.id !== "tab-new";
      $("#v-hist").hidden = b.id !== "tab-hist";
      if (b.id === "tab-hist") renderHistory();
    });
  });

  /* ---------- video ---------- */
  function fmtSize(n) { return n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB"; }
  function fmtTime(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  function setFile(f) {
    if (!f) return;
    if (f.type && f.type.indexOf("video") !== 0) { toast("That isn't a video file."); return; }
    state.file = f; state.done = {}; state.id = Date.now().toString(36);
    var v = $("#player");
    if (v.dataset.url) URL.revokeObjectURL(v.dataset.url);
    v.dataset.url = URL.createObjectURL(f);
    v.src = v.dataset.url;
    $("#vname").textContent = f.name || "Shared video";
    $("#vmeta").textContent = fmtSize(f.size);
    $("#vtips").innerHTML = "";
    $("#drop").hidden = true; $("#vid").hidden = false;
    v.onloadedmetadata = function () {
      var w = v.videoWidth, h = v.videoHeight, d = v.duration;
      state.meta = { w: w, h: h, d: d };
      $("#vmeta").textContent = fmtSize(f.size) + " · " + (w ? w + "×" + h + " · " : "") + (isFinite(d) ? fmtTime(d) : "");
      var tips = [];
      if (h > w) tips.push(["ok", "Vertical: good for Reels and Shorts"]);
      else if (w > h) tips.push(["", "Horizontal: best for YouTube and Facebook"]);
      if (h > w && d <= 180) tips.push(["ok", "Fits YouTube Shorts (3 min or less)"]);
      if (h > w && d > 180) tips.push(["warn", "Over 3 min: YouTube will post it as a normal video, not a Short"]);
      if (f.size > 1.5e9 && mobile) tips.push(["warn", "Big file: sharing can take a while"]);
      $("#vtips").innerHTML = tips.map(function (t) { return '<span class="' + t[0] + '">' + t[1] + "</span>"; }).join("");
    };
    renderOuts();
  }
  $("#file").addEventListener("change", function (e) { setFile(e.target.files[0]); e.target.value = ""; });
  $("#vchange").addEventListener("click", function () { $("#file").click(); });
  var drop = $("#drop");
  ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
  ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("over"); }); });
  drop.addEventListener("drop", function (e) { e.preventDefault(); setFile(e.dataTransfer.files[0]); });

  /* ---------- caption ---------- */
  var cap = $("#cap"), tags = $("#tags");
  cap.value = LS.get("draft", "");
  tags.value = LS.get("tags", "");
  cap.addEventListener("input", function () { LS.set("draft", cap.value); renderOuts(); });
  tags.addEventListener("input", function () { LS.set("tags", tags.value); renderOuts(); });

  function fullText() {
    var text = cap.value.trim();
    var have = (text.match(TAG) || []).map(function (t) { return t.toLowerCase(); });
    var add = tags.value.split(/[\s,]+/).filter(Boolean).map(function (t) { return t.charAt(0) === "#" ? t : "#" + t; })
      .filter(function (t) { return have.indexOf(t.toLowerCase()) === -1; });
    if (add.length) text += (text ? "\n\n" : "") + add.join(" ");
    return text;
  }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; }
  function limitTags(s, n) { var k = 0; return s.replace(TAG, function (m) { k++; return k > n ? "" : m; }).replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim(); }

  function build(key) {
    var text = fullText();
    var first = text.split("\n")[0].replace(TAG, "").trim();
    var tagN = (text.match(TAG) || []).length;
    var f = [], notes = [], main;
    if (key === "yt") {
      f.push(["Title", cut(first, 100), 100]); f.push(["Description", cut(text, 5000), 5000]);
      if (first.length > 100) notes.push("Title shortened to 100 characters.");
      main = text;
    } else if (key === "ig") {
      var t = tagN > 30 ? limitTags(text, 30) : text;
      if (tagN > 30) notes.push("Instagram allows 30 hashtags. Extra ones were removed.");
      t = cut(t, 2200); f.push(["Caption", t, 2200]); main = t;
    } else if (key === "x") {
      var xt = text;
      if (xt.length > 280) { xt = cut(limitTags(text, 3), 280); notes.push("Shortened to fit X's 280 characters."); }
      f.push(["Post", xt, 280]); main = xt;
    } else if (key === "li") {
      var lt = cut(text, 3000); f.push(["Post", lt, 3000]); main = lt;
    } else if (key === "wa") {
      var wt = limitTags(text, 5); f.push(["Message", wt, 0]); main = wt;
    } else {
      f.push(["Caption", text, 0]); main = text;
    }
    return { fields: f, notes: notes, main: main, title: first };
  }

  /* ---------- platforms ---------- */
  var chosen = LS.get("platforms", ["yt", "ig", "fb", "wa"]);
  $("#pfs").innerHTML = ORDER.map(function (k) {
    return '<button type="button" class="pf" data-k="' + k + '" aria-pressed="' + (chosen.indexOf(k) !== -1) + '"><i style="background:' + P[k].color + '"></i>' + P[k].name + "</button>";
  }).join("");
  $$(".pf").forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on);
      chosen = $$('.pf[aria-pressed="true"]').map(function (x) { return x.dataset.k; });
      LS.set("platforms", chosen); renderOuts();
    });
  });

  /* ---------- outputs ---------- */
  var canShareFiles = function () { try { return !!(state.file && navigator.canShare && navigator.canShare({ files: [state.file] })); } catch (e) { return false; } };

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (x) {} ta.remove(); return ok;
    }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function renderOuts() {
    var box = $("#outs");
    var share = canShareFiles();
    $("#howhint").textContent = !state.file ? "Choose a video and write your caption. Each platform gets its own ready text here."
      : share && mobile ? "Tap Share video: the caption is copied, then pick the app. Paste the caption there and post."
      : "Copy the text, open the site, pick your video file there, paste and post.";
    if (!chosen.length) { box.innerHTML = '<p class="hint">Pick at least one platform.</p>'; return; }
    box.innerHTML = chosen.map(function (k) {
      var o = build(k), done = state.done[k];
      return '<div class="out' + (done ? " done" : "") + '" data-k="' + k + '">' +
        '<div class="out__h"><span class="out__n"><i style="background:' + P[k].color + '"></i>' + P[k].name + "</span>" + (done ? '<span class="badge">Posted ✓</span>' : "") + "</div>" +
        o.fields.map(function (f, i) {
          var over = f[2] && f[1].length > f[2];
          return '<div class="fld"><div class="fld__l"><span>' + f[0] + '</span><span class="' + (over ? "bad" : "") + '">' + f[1].length + (f[2] ? "/" + f[2] : "") + "</span></div>" +
            '<div class="fld__v">' + (esc(f[1]) || "<em>Write a caption above</em>") + "</div></div>";
        }).join("") +
        o.notes.map(function (n) { return '<p class="note">' + n + "</p>"; }).join("") +
        '<div class="acts">' +
          (share ? '<button type="button" class="btn btn--main" data-a="share">Share video</button>' : "") +
          (!(share && mobile) ? '<a class="btn' + (share ? "" : " btn--main") + '" data-a="open" href="' + P[k].url + '" target="_blank" rel="noopener">Open ' + P[k].name + "</a>" : "") +
          o.fields.map(function (f, i) { return '<button type="button" class="btn" data-a="copy" data-i="' + i + '">Copy ' + f[0].toLowerCase() + "</button>"; }).join("") +
          '<button type="button" class="btn" data-a="done">' + (done ? "Undo" : "Mark posted") + "</button>" +
        "</div></div>";
    }).join("");
  }

  $("#outs").addEventListener("click", async function (e) {
    var b = e.target.closest("[data-a]"); if (!b) return;
    var k = b.closest(".out").dataset.k, o = build(k), a = b.dataset.a;
    if (a === "copy") { if (await copy(o.fields[+b.dataset.i][1])) toast(o.fields[+b.dataset.i][0] + " copied"); return; }
    if (a === "open") { if (o.main) { await copy(o.main); toast("Caption copied. Pick your video on " + P[k].name + " and paste."); } return; }
    if (a === "done") { if (state.done[k]) delete state.done[k]; else state.done[k] = Date.now(); saveHistory(); renderOuts(); return; }
    if (a === "share") {
      if (!state.file) return;
      if (o.main) await copy(o.main);
      try {
        await navigator.share({ files: [state.file], title: o.title || "Video", text: o.main });
        toast("Paste the caption in " + P[k].name + " and post. Then tap Mark posted.");
      } catch (err) {
        if (err && err.name !== "AbortError") toast("Sharing didn't work here. Use Open " + P[k].name + " instead.");
      }
    }
  });

  /* ---------- history ---------- */
  function saveHistory() {
    if (!state.file && !cap.value.trim()) return;
    var h = LS.get("history", []);
    var item = { id: state.id || Date.now().toString(36), name: state.file ? state.file.name : "Video", caption: fullText(), platforms: chosen.slice(), done: state.done, at: Date.now() };
    state.id = item.id;
    var i = h.findIndex(function (x) { return x.id === item.id; });
    if (i === -1) h.unshift(item); else h[i] = item;
    LS.set("history", h.slice(0, 50)); countHistory();
  }
  function countHistory() { $("#hcount").textContent = LS.get("history", []).length || ""; }
  function renderHistory() {
    var h = LS.get("history", []);
    $("#hempty").hidden = h.length > 0;
    $("#hlist").innerHTML = h.map(function (x) {
      return '<div class="hi" data-id="' + x.id + '"><div class="hi__t">' + esc(x.name) + "<span>" + new Date(x.at).toLocaleString() + '</span></div><div class="hi__c">' + esc(x.caption || "") + '</div><div class="hi__p">' +
        x.platforms.map(function (k) { return '<span class="' + (x.done && x.done[k] ? "ok" : "") + '">' + P[k].name + (x.done && x.done[k] ? " ✓" : "") + "</span>"; }).join("") +
        '</div><div class="acts"><button type="button" class="btn" data-h="reuse">Use caption again</button><button type="button" class="btn" data-h="del">Delete</button></div></div>';
    }).join("");
  }
  $("#hlist").addEventListener("click", function (e) {
    var b = e.target.closest("[data-h]"); if (!b) return;
    var id = b.closest(".hi").dataset.id, h = LS.get("history", []), x = h.find(function (y) { return y.id === id; });
    if (b.dataset.h === "del") { LS.set("history", h.filter(function (y) { return y.id !== id; })); renderHistory(); countHistory(); }
    if (b.dataset.h === "reuse" && x) { cap.value = x.caption; LS.set("draft", cap.value); $("#tab-new").click(); renderOuts(); toast("Caption loaded"); }
  });
  $("#finish").addEventListener("click", function () {
    saveHistory();
    state = { file: null, meta: null, id: null, done: {} };
    cap.value = ""; LS.set("draft", "");
    $("#vid").hidden = true; $("#drop").hidden = false; $("#player").removeAttribute("src");
    renderOuts(); window.scrollTo({ top: 0, behavior: "smooth" }); toast("Saved. Ready for the next video.");
  });

  /* ---------- install, offline, share target, open with ---------- */
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; $("#install").hidden = false; });
  window.addEventListener("appinstalled", function () { $("#install").hidden = true; toast("SabPost is installed"); });
  $("#install").addEventListener("click", async function () { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#install").hidden = true; });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});

  // Android: video shared into SabPost from Gallery or another app
  if (/[?&]shared=1/.test(location.search)) {
    var req = indexedDB.open("sabpost", 1);
    req.onupgradeneeded = function () { req.result.createObjectStore("shared"); };
    req.onsuccess = function () {
      var db = req.result, tx = db.transaction("shared", "readwrite"), st = tx.objectStore("shared"), g = st.get("last");
      g.onsuccess = function () {
        var d = g.result;
        if (d && d.file) { setFile(d.file); if (d.text && !cap.value.trim()) { cap.value = d.text; LS.set("draft", cap.value); renderOuts(); } toast("Video received"); }
        st.delete("last");
      };
    };
    history.replaceState(null, "", location.pathname);
  }
  // Windows: right-click a video file > Open with > SabPost
  if ("launchQueue" in window) {
    window.launchQueue.setConsumer(async function (p) { if (p.files && p.files.length) setFile(await p.files[0].getFile()); });
  }

  countHistory();
  renderOuts();
})();
