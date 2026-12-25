{
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Theme */
  const tbtns = () => $$("[data-theme-toggle]");
  const setTheme = (th, save) => {
    document.documentElement.dataset.theme = th;
    if (save) { try { localStorage.setItem("sp-theme", th); } catch (_) {} }
    tbtns().forEach(b => b.setAttribute("aria-label", th === "dark" ? "Switch to light theme" : "Switch to dark theme"));
    const m = $('meta[name="theme-color"]'); if (m) m.content = th === "dark" ? "#0f0f12" : "#f6f5f1";
  };
  setTheme(document.documentElement.dataset.theme || "light", false);

  /* Nav border, scroll progress, steps line */
  const nav = $(".nav"), prog = $(".sprog"), steps = $(".steps");
  const onScroll = () => {
    if (nav) nav.classList.toggle("is-scrolled", scrollY > 8);
    const max = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.setProperty("--sp", max > 0 ? (scrollY / max).toFixed(4) : 0);
    if (steps) {
      const r = steps.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.25)));
      steps.style.setProperty("--p", p.toFixed(3));
    }
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  const burger = $(".burger"), mnav = $(".mnav");
  if (burger && mnav) {
    const set = (open) => { mnav.classList.toggle("is-open", open); burger.setAttribute("aria-expanded", String(open)); mnav.setAttribute("aria-hidden", String(!open)); };
    burger.addEventListener("click", () => set(!mnav.classList.contains("is-open")));
    $$("a", mnav).forEach(a => a.addEventListener("click", () => set(false)));
    addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
  }

  /* Reveal on scroll */
  const revealer = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$(".rv, .bx").forEach(el => revealer.observe(el));

  /* Stacked table labels */
  $$("table.stack").forEach(t => {
    const heads = $$("thead th", t).map(th => th.textContent);
    $$("tbody tr", t).forEach(tr => [...tr.cells].forEach((c, i) => c.dataset.l = heads[i] || ""));
  });

  /* Page tabs (role=tab), with #hash support */
  $$("[data-tabs]").forEach(box => {
    const btns = $$(".tabs__bar [role=tab]", box);
    const select = (b, focus) => {
      btns.forEach(x => {
        const on = x === b;
        x.setAttribute("aria-selected", String(on));
        x.tabIndex = on ? 0 : -1;
        const p = document.getElementById(x.getAttribute("aria-controls"));
        if (p) p.hidden = !on;
      });
      if (focus) b.focus();
    };
    btns.forEach((b, i) => {
      b.addEventListener("click", () => select(b));
      b.addEventListener("keydown", e => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        select(btns[(i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length], true);
      });
    });
    const fromHash = () => { const b = btns.find(x => "#" + x.getAttribute("aria-controls") === location.hash); if (b) select(b); };
    fromHash();
    addEventListener("hashchange", fromHash);
  });

  /* Auto-cycling mini tabs (home bento) */
  $$("[data-cycle]").forEach(box => {
    const labels = $$(".mtabs__bar span", box), panes = $$(".mtabs__pane", box);
    let i = 0, timer = null;
    const show = n => { labels.forEach((l, k) => l.classList.toggle("on", k === n)); panes.forEach((p, k) => p.classList.toggle("on", k === n)); };
    const start = () => { if (!timer && !reduce.matches) timer = setInterval(() => { i = (i + 1) % panes.length; show(i); }, 2600); };
    const stop = () => { clearInterval(timer); timer = null; };
    show(0); start();
    reduce.addEventListener("change", () => reduce.matches ? stop() : start());
  });

  /* ---------- Generic mock behaviour ---------- */
  const isOn = (app, k) => { const t = $(`[data-pf="${k}"]`, app); return !t || t.getAttribute("aria-pressed") === "true"; };
  const markRows = (app) => $$("[data-row]", app).forEach(r => { if (!r.classList.contains("busy")) r.classList.toggle("off", !isOn(app, r.dataset.row)); });

  // Fake upload progress
  const showToast = (app, msg) => {
    const el = app && $(".mtoast", app);
    if (el) { el.textContent = msg; el.hidden = false; clearTimeout(el._h); el._h = setTimeout(() => el.hidden = true, 2600); }
  };
  const runPost = (app, btn, label, after) => {
    const rows = $$("[data-row]", app);
    const on = rows.filter(r => isOn(app, r.dataset.row));
    if (!on.length) return;
    btn.disabled = true;
    rows.forEach(r => { r.classList.remove("done"); $(".t i", r).style.width = "0"; $(".s", r).textContent = on.includes(r) ? "Waiting" : "Skipped"; r.classList.toggle("off", !on.includes(r)); });
    let left = on.length;
    on.forEach((r, n) => {
      r.classList.add("busy");
      const bar = $(".t i", r), st = $(".s", r);
      const dur = reduce.matches ? 300 : 1400 + n * 450 + Math.random() * 600;
      const t0 = performance.now() + n * 180;
      const tick = (now) => {
        const p = Math.max(0, Math.min(1, (now - t0) / dur));
        bar.style.width = (p * 100).toFixed(1) + "%";
        st.textContent = p <= 0 ? "Waiting" : p < 1 ? "Preparing " + Math.round(p * 100) + "%" : (label ? label(r.dataset.row) : "Posted ✓");
        if (p < 1) requestAnimationFrame(tick);
        else { r.classList.add("done"); r.classList.remove("busy"); if (--left === 0) { btn.disabled = false; if (after) after(); } }
      };
      requestAnimationFrame(tick);
    });
  };

  document.addEventListener("click", e => {
    const t = e.target;
    // Screen switching: [data-sw] container, [data-to] buttons, [data-is] panels
    const go = t.closest("[data-to]");
    if (go) {
      const box = go.closest("[data-sw]");
      if (box) {
        const to = go.dataset.to;
        $$("[data-is]", box).filter(p => p.closest("[data-sw]") === box).forEach(p => p.hidden = p.dataset.is !== to);
        $$("[data-to]", box).filter(x => x.closest("[data-sw]") === box && x.closest("nav, .dk__tabs")).forEach(x => x.setAttribute("aria-current", String(x.dataset.to === to)));
      }
    }
    // Theme
    if (t.closest("[data-theme-toggle]")) setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true);
    // Segmented control
    const sg = t.closest("[data-seg] > button");
    if (sg) {
      const box = sg.parentElement;
      $$("button", box).forEach(b => b.setAttribute("aria-pressed", String(b === sg)));
      if (box.hasAttribute("data-when")) { const tm = $(".dk__times", box.closest("[data-app]")); if (tm) tm.hidden = sg !== box.firstElementChild ? false : true; }
    }
    // Extension right-click menu
    const cx = t.closest("[data-ctx]"), menu = $(".ex__menu");
    if (menu && !t.closest(".ex__menu") && !menu.hidden) menu.hidden = true;
    else if (cx && !t.closest(".ex__menu")) { menu.hidden = false; }
    if (t.closest("[data-send-ctx]")) {
      menu.hidden = true;
      const app = t.closest("[data-app]"), pop = $("[data-popup]", app);
      pop.hidden = false; const d = $(".ex__done", app); d.hidden = false;
    }
    // Toggles
    const tg = t.closest("[data-toggle]");
    if (tg) {
      tg.setAttribute("aria-pressed", String(tg.getAttribute("aria-pressed") !== "true"));
      const app = tg.closest("[data-app], [data-demo]");
      if (app && tg.dataset.pf) markRows(app);
    }
    // Post
    const post = t.closest("[data-post]");
    if (post && !post.disabled) {
      const app = post.closest("[data-app]");
      runPost(app, post, null, () => {
        if (post.hasAttribute("data-notif")) { const n = $(".ph__notif", app); if (n) { n.hidden = false; clearTimeout(n._h); n._h = setTimeout(() => n.hidden = true, 3200); } }
        if (post.dataset.done) showToast(app, post.dataset.done);
      });
    }
    // Connect
    const con = t.closest("[data-connect]");
    if (con && !con.disabled) {
      con.disabled = true; con.textContent = "Connecting…";
      setTimeout(() => { const em = document.createElement("em"); em.className = "st ok"; em.textContent = "Connected"; con.replaceWith(em); }, reduce.matches ? 100 : 1100);
    }
    // Delete-all (two clicks)
    const del = t.closest("[data-del]");
    if (del && !del.disabled) {
      if (del.dataset.armed) { del.textContent = "Done (demo)"; del.disabled = true; }
      else {
        del.dataset.armed = "1"; del.textContent = "Click again to confirm";
        setTimeout(() => { if (!del.disabled) { delete del.dataset.armed; del.textContent = "Delete"; } }, 3500);
      }
    }
    // Phone: share sheet + toast
    const so = t.closest("[data-sheet-open]");
    if (so) { const s = $("[data-sheet]", so.closest("[data-app]")); if (s) s.hidden = false; }
    const sc = t.closest("[data-sheet-close]");
    if (sc) { const s = sc.closest("[data-sheet]"); if (s) s.hidden = true; }
    const toast = t.closest("[data-toast]");
    if (toast) {
      showToast(toast.closest("[data-app]"), toast.dataset.toast);
    }
    // Extension popup + send
    const ic = t.closest("[data-pop]");
    if (ic) {
      const pop = $("[data-popup]", ic.closest("[data-app]"));
      const open = pop.hidden;
      pop.hidden = !open; ic.setAttribute("aria-expanded", String(open));
    }
    const send = t.closest("[data-send]");
    if (send && !send.disabled) {
      const done = $(".ex__done", send.closest("[data-app]"));
      send.disabled = true; send.textContent = "Sending…";
      setTimeout(() => { done.hidden = false; send.textContent = "Sent"; setTimeout(() => { send.disabled = false; send.textContent = "Send to SabPost"; }, 2500); }, reduce.matches ? 100 : 900);
    }
  });

  /* ---------- Home demo ---------- */
  const demo = $("[data-demo]");
  if (demo) {
    const cap = $("#d-cap"), vis = $("#d-vis"), title = $("#d-title"), ig = $("#d-ig");
    const c = (k) => $(`[data-c="${k}"]`, demo);
    const update = () => {
      const txt = cap.value, first = txt.split("\n")[0].trim(), tags = (txt.match(/#[\p{L}\p{N}_]+/gu) || []).length;
      c("yt").textContent = `YouTube title ${first.length}/100`;
      c("yt").classList.toggle("over", first.length > 100);
      c("ig").textContent = `Instagram ${txt.length}/2200`;
      c("ig").classList.toggle("over", txt.length > 2200);
      c("tags").textContent = `${tags} hashtag${tags === 1 ? "" : "s"}${tags > 30 ? " (Instagram allows 30)" : ""}`;
      c("tags").classList.toggle("over", tags > 30);
      title.textContent = first.slice(0, 100) || "Your title";
      ig.textContent = txt.trim() || "Your caption";
    };
    cap.addEventListener("input", update); update();
    const btn = $("[data-go-post]", demo);
    btn.addEventListener("click", () => runPost(demo, btn, k => k === "yt" && vis.value !== "Public" ? "Ready · " + vis.value : "Ready ✓"));
    $("[data-reset]", demo).addEventListener("click", () => {
      $$("[data-row]", demo).forEach(r => { r.classList.remove("done", "off"); $(".t i", r).style.width = "0"; $(".s", r).textContent = "Ready"; });
      $$("[data-pf]", demo).forEach(x => x.setAttribute("aria-pressed", "true"));
    });
  }

  /* ---------- Export checker ---------- */
  const chk = $("[data-check]");
  if (chk) {
    const v = (id) => $("#" + id).value;
    const need = { 720: 5, 1080: 8, 1440: 16, 2160: 35 };
    const draw = () => {
      const res = +v("c-res"), shape = v("c-shape"), fps = v("c-fps"), br = +v("c-br"), aud = v("c-aud");
      $("#c-brv").textContent = br + " Mbps";
      const out = [];
      out.push(res === 720 ? ["warn", "Resolution", "720p looks soft on today's phones. Export 1080p or higher."]
        : res >= 1440 ? ["ok", "Resolution", "Great. YouTube gives higher-resolution uploads a sharper stream."]
        : ["ok", "Resolution", "1080p is the standard for Shorts and Reels."]);
      if (shape === "v") out.push(["ok", "Shape", "9:16 fills the screen as a YouTube Short, Instagram Reel and Facebook Reel."]);
      if (shape === "h") out.push(["warn", "Shape", "Fine as a normal YouTube video. In Reels it shows small with empty space, so make a 9:16 version for Instagram and Facebook."]);
      if (shape === "s" || shape === "p") out.push(["warn", "Shape", "Works in the Instagram and Facebook feed, but Reels crop it to 9:16. Keep important things in the middle."]);
      out.push(fps === "var" ? ["warn", "Frame rate", "Variable frame rate can stutter after processing. Choose constant 30 or 60."] : ["ok", "Frame rate", `Constant ${fps} fps plays smoothly everywhere.`]);
      out.push(br < need[res] ? ["warn", "Bitrate", `Low for ${res}p. Aim for at least ${need[res]} Mbps so the platforms have enough detail to work with.`] : ["ok", "Bitrate", `${br} Mbps is plenty for ${res}p.`]);
      out.push(aud === "other" ? ["warn", "Audio", "Use AAC. Other formats get converted and can lose quality or sync."] : ["ok", "Audio", aud === "ok" ? "AAC at 48 kHz is the safest choice." : "AAC at 44.1 kHz works fine. 48 kHz is the video standard."]);
      const warns = out.filter(o => o[0] === "warn").length;
      const score = $("#c-score");
      score.textContent = warns ? `${warns} thing${warns > 1 ? "s" : ""} to fix` : "Ready to post";
      score.classList.toggle("warn", !!warns);
      $("#c-sum").textContent = warns ? "SabPost would show these before posting." : "All platforms will be happy with this file.";
      $("#c-list").innerHTML = out.map(o => `<div class="ck ${o[0]}"><i>${o[0] === "ok" ? "✓" : "!"}</i><div><b>${o[1]}</b><p>${o[2]}</p></div></div>`).join("");
    };
    $$("select, input", chk).forEach(el => el.addEventListener("input", draw));
    draw();
  }

  /* ---------- More-apps filter ---------- */
  $$("[data-filter]").forEach(box => {
    const btns = $$("[data-f]", box), cards = $$(".appc", box);
    btns.forEach(b => b.addEventListener("click", () => {
      btns.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      cards.forEach(c => c.classList.toggle("hide", b.dataset.f !== "all" && c.dataset.k !== b.dataset.f));
    }));
  });

  /* ---------- Add your own app (demo) ---------- */
  const cf = $("[data-custom]");
  if (cf) {
    cf.addEventListener("submit", e => {
      e.preventDefault();
      const name = $("#cu-name").value.trim(), url = $("#cu-url").value.trim(), err = $("#cu-err");
      let ok = false;
      try { ok = /^https?:$/.test(new URL(url).protocol); } catch (_) { ok = false; }
      if (!name) { err.textContent = "Give the app a name."; return; }
      if (!ok) { err.textContent = "Paste a full link that starts with https://"; return; }
      err.textContent = "";
      const el = document.createElement("div");
      el.className = "cu-item";
      el.innerHTML = `<span class="pb pb--cu pb--sm"><b class="pb__t">${esc(name.charAt(0).toUpperCase())}</b></span><div><b>${esc(name)}</b><small>${esc(url)}</small></div><em>Added to Post to</em>`;
      $("#cu-list").prepend(el);
      cf.reset();
    });
  }

  /* ---------- Stepper ---------- */
  $$("[data-stepper]").forEach(box => {
    const dots = $$(".stp__dot", box), panels = $$(".stp__p", box), nodes = $$(".stp__n", box);
    let i = 0;
    const go = (n) => {
      i = Math.max(0, Math.min(panels.length - 1, n));
      panels.forEach((p, k) => p.hidden = k !== i);
      dots.forEach((d, k) => { d.classList.toggle("done", k < i); if (k === i) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current"); });
      const hl = +panels[i].dataset.hl;
      nodes.forEach(nd => nd.classList.toggle("on", +nd.dataset.n === hl));
      $("[data-prev]", box).disabled = i === 0;
      $("[data-next]", box).disabled = i === panels.length - 1;
    };
    dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
    $("[data-prev]", box).addEventListener("click", () => go(i - 1));
    $("[data-next]", box).addEventListener("click", () => go(i + 1));
    go(0);
  });

  /* ---------- App finder quiz ---------- */
  const quiz = $("[data-quiz]");
  if (quiz) {
    const qs = $$(".quiz__q", quiz), res = $(".quiz__r", quiz), bar = $(".quiz__bar i", quiz);
    const R = {
      win: ["Windows app", "You'll get the full studio: big files, every platform setting, scheduling and history. Add the Chrome extension later if you make videos in the browser.", "windows.html"],
      and: ["Android app", "Shoot, edit and post from one phone. Share straight from your gallery or editor, and send WhatsApp Status in one tap.", "android.html"],
      ext: ["Chrome extension + Windows app", "The extension grabs videos from browser tools in one click, and the Windows app on the same PC posts them.", "chrome.html"],
    };
    let step = 0, score = {};
    const show = () => {
      qs.forEach((q, k) => q.hidden = k !== step);
      res.hidden = step < qs.length;
      bar.style.width = (step / qs.length * 100) + "%";
      if (step >= qs.length) {
        const best = Object.keys(score).sort((a, b) => score[b] - score[a])[0] || "win";
        $("#q-name").textContent = R[best][0];
        $("#q-why").textContent = R[best][1];
        const ql = $("#q-link"); if (ql) ql.href = R[best][2];
      }
    };
    $$(".opt", quiz).forEach(o => o.addEventListener("click", () => { score[o.dataset.a] = (score[o.dataset.a] || 0) + 1; step++; show(); }));
    $("[data-restart]", quiz).addEventListener("click", () => { step = 0; score = {}; show(); });
    show();
  }

  /* ---------- FAQ search ---------- */
  const fq = $("#faq-q");
  if (fq) {
    const items = $$("[data-faq] details"), groups = $$("[data-faq] .faq-group"), n = $("#faq-n");
    fq.addEventListener("input", () => {
      const s = fq.value.trim().toLowerCase();
      let shown = 0;
      items.forEach(d => { const hit = !s || d.textContent.toLowerCase().includes(s); d.classList.toggle("hide", !hit); d.classList.add("in"); if (hit) shown++; if (s && hit) d.open = true; });
      groups.forEach(g => g.classList.toggle("hide", !$$("details:not(.hide)", g).length));
      n.textContent = s ? (shown ? `${shown} matching question${shown > 1 ? "s" : ""}` : "No match. Try another word.") : "";
    });
  }

  /* ---------- Download buttons (apps not released yet) ---------- */
  const dlg = $("#dl-dlg");
  if (dlg) {
    const D = {
      win: ["SabPost for Windows", "windows.html", "See what it can do"],
      and: ["SabPost for Android", "android.html", "See what it can do"],
      ext: ["SabPost for Chrome", "chrome.html", "See what it can do"],
    };
    const here = location.pathname.split("/").pop() || "index.html";
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-dl]");
      if (!b) return;
      const [t, page, go] = D[b.dataset.dl] || D.win;
      const p = $("#dl-p");
      if (!p.dataset.soon) p.dataset.soon = p.innerHTML;
      if (b.dataset.dl === "ext") {
        p.innerHTML = '<p><b>Your download has started.</b> Now add it to Chrome:</p><ol class="dlg__steps"><li>Open the zip file and click <b>Extract all</b>.</li><li>In a new tab, go to <b>chrome://extensions</b> and turn on <b>Developer mode</b> (top right).</li><li>Click <b>Load unpacked</b> and pick the <b>sabpost-chrome-extension</b> folder.</li><li>Pin SabPost from the puzzle icon, open a page with your video, and click it.</li></ol>';
      } else {
        p.innerHTML = p.dataset.soon;
      }
      $("#dl-t").textContent = b.dataset.dl === "ext" ? "Almost there" : t;
      $("#dl-i").innerHTML = b.querySelector("svg") ? b.querySelector("svg").outerHTML : "";
      const link = $("#dl-go");
      if (page === here) { link.href = "#how"; link.firstChild.textContent = "How to start "; }
      else { link.href = page; link.firstChild.textContent = go + " "; }
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    });
    dlg.addEventListener("click", e => {
      if (e.target === dlg || e.target.closest("[data-dlg-close]") || e.target.closest("#dl-go")) dlg.close ? dlg.close() : dlg.removeAttribute("open");
    });
  }

  /* ---------- Install the SabPost app (Windows + Android, from this site) ---------- */
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });
  window.addEventListener("appinstalled", () => { installEvt = null; });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-install]");
    if (!b) return;
    if (installEvt) {
      installEvt.prompt();
      const r = await installEvt.userChoice.catch(() => null);
      installEvt = null;
      if (r && r.outcome === "accepted") return;
    }
    const ua = navigator.userAgent;
    const android = /Android/i.test(ua), ios = /iPhone|iPad/i.test(ua);
    const chromium = /Chrome|Edg\//.test(ua) && !/OPR|SamsungBrowser/.test(ua);
    const standalone = matchMedia("(display-mode: standalone)").matches;
    let steps;
    if (standalone) steps = "<p>SabPost is already installed and open.</p>";
    else if (android) steps = '<p>Chrome did not show the install box. Do it from the menu:</p><ol class="dlg__steps"><li>Tap the <b>⋮</b> menu at the top right of Chrome.</li><li>Tap <b>Add to Home screen</b>, then <b>Install</b>.</li><li>Open SabPost from your home screen. It also shows up when you tap <b>Share</b> on a video.</li></ol>';
    else if (ios) steps = '<p>On iPhone, use Safari:</p><ol class="dlg__steps"><li>Tap the <b>Share</b> button.</li><li>Tap <b>Add to Home Screen</b>.</li></ol>';
    else if (chromium) steps = '<p>If it is already installed, open it from the Start menu. Otherwise:</p><ol class="dlg__steps"><li>Click the <b>install icon</b> at the right end of the address bar, or open the <b>⋮</b> menu.</li><li>Choose <b>Install SabPost</b> (in Chrome it can be under <b>Cast, save and share</b>; in Edge under <b>Apps</b>).</li><li>SabPost opens in its own window and gets a Start menu icon.</li></ol>';
    else steps = '<p>Installing works in <b>Google Chrome</b> or <b>Microsoft Edge</b>. Open this page in one of them and click Install again. You can also use SabPost right here in your browser.</p>';
    if (!dlg) return;
    $("#dl-t").textContent = standalone ? "Already installed" : "Install SabPost";
    $("#dl-i").innerHTML = b.querySelector("svg") ? b.querySelector("svg").outerHTML : "";
    const p = $("#dl-p");
    if (!p.dataset.soon) p.dataset.soon = p.innerHTML;
    p.innerHTML = steps;
    const link = $("#dl-go");
    link.href = "app.html"; link.firstChild.textContent = "Open SabPost in browser ";
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  });

  /* Year */
  $$("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
}
