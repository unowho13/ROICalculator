// Site assistant chat widget (agent #1). Answers come only from this site's content.
// Boundaries (Joel, 2026-12-10): text only, no upload control, no files; answers shown as plain text;
// only links to this site are made clickable. Appears only where an endpoint is configured.
(() => {
  const ENVS = {
    prod: { api: "https://func-agents-prod-eus2-001.azurewebsites.net/api/chat", siteKey: "0x4AAAAAAGsuUkqy8fgLXV3t" },
    dev:  { api: "https://func-agents-dev-eus2-001-eebwd7exgec9gnbv.eastus2-01.azurewebsites.net/api/chat", siteKey: "0x4AAAAAAGsePK4bBaCDDmFs" },   // dev endpoint + Turnstile widget agents-dev (public key)
  };
  const host = location.hostname;
  const env = host === "applied-ai-center.com" || host === "www.applied-ai-center.com" ? ENVS.prod
    : /^proud-sand-0d8d5250f-[a-z0-9-]+\.eastus2\.5\.azurestaticapps\.net$/.test(host) || host === "localhost" ? ENVS.dev : null;
  if (!env || !env.api || !env.siteKey) return;

  const MAX = 500;
  const chatId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2, 10));
  const css = `
#aa-btn{display:inline-flex;align-items:center;gap:8px;position:fixed;right:18px;bottom:18px;z-index:50;background:#b84a14;color:#fff;border:0;border-radius:999px;padding:11px 16px;font:600 15px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2);cursor:pointer}
#aa-btn:hover{background:#9a3d10}
#aa-btn:focus-visible{outline:3px solid var(--accent,#0f5f78);outline-offset:2px}
#aa-panel button:focus-visible,#aa-panel textarea:focus-visible{outline:3px solid #0f5f78;outline-offset:2px}
#aa-panel{position:fixed;right:18px;bottom:72px;z-index:51;width:min(380px,calc(100vw - 36px));max-height:min(560px,calc(100vh - 100px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.2);font:15px/1.45 system-ui,sans-serif}
#aa-panel[hidden]{display:none}
#aa-head{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600}
#aa-close{background:none;border:0;font-size:20px;cursor:pointer;color:#334155}
#aa-log{overflow:auto;padding:10px 12px;flex:1;display:flex;flex-direction:column;gap:8px}
.aa-q{align-self:flex-end;background:#e1eff3;border-radius:10px;padding:7px 10px;max-width:85%;white-space:pre-wrap}
.aa-a{align-self:flex-start;background:#f1f5f9;border-radius:10px;padding:7px 10px;max-width:92%}.aa-a p{margin:0 0 6px}.aa-a p:last-of-type{margin-bottom:0}.aa-a ul{margin:0 0 6px;padding-left:18px}.aa-a li{margin:2px 0}.aa-thinking{color:#475569;font-style:italic}.aa-dots{display:inline-flex;gap:3px;margin-left:5px}.aa-dots i{width:5px;height:5px;border-radius:50%;background:#475569;animation:aa-b 1.2s infinite ease-in-out}.aa-dots i:nth-child(2){animation-delay:.2s}.aa-dots i:nth-child(3){animation-delay:.4s}@keyframes aa-b{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}@media (prefers-reduced-motion:reduce){.aa-dots i{animation:none;opacity:.6}}
.aa-a a{color:#0f5f78}
.aa-note{font-size:12.5px;color:#475569;padding:0 12px 6px}
#aa-form{display:flex;gap:6px;padding:8px 12px 12px;border-top:1px solid #e2e8f0}
#aa-in{flex:1;resize:none;height:64px;border:1px solid #94a3b8;border-radius:8px;padding:6px 8px;font:inherit}
#aa-send{background:#0f5f78;color:#fff;border:0;border-radius:8px;padding:0 14px;font-weight:600;cursor:pointer}
#aa-send:disabled{background:#94a3b8;cursor:default}`;
  const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

  const btn = document.createElement("button");
  btn.id = "aa-btn"; btn.type = "button"; btn.textContent = "Ask about this site";
  // The common "AI" sparkle, drawn in the button's text color and hidden from screen readers.
  btn.insertAdjacentHTML("afterbegin", '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M14 5.5l2.1 5.4 5.4 2.1-5.4 2.1L14 20.5l-2.1-5.4L6.5 13l5.4-2.1z"/><path d="M5 2.5v5M2.5 5h5"/></svg>');
  btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "aa-panel");
  const panel = document.createElement("section");
  panel.id = "aa-panel"; panel.hidden = true; panel.setAttribute("aria-label", "AI-Powered Site Assistant");
  panel.innerHTML = `<div id="aa-head"><span>AI-Powered Site Assistant</span><button id="aa-close" type="button" aria-label="Close">×</button></div>
<div id="aa-log" aria-live="polite"></div>
<p class="aa-note">You're chatting with an AI. Answers come only from this site's content, can be wrong, and are planning estimates, not advice. We log usage (tokens, cost, topic), never your question. Text only: no files. Please don't enter personal information.<span id="aa-ctx-note" hidden> Your calculator numbers are sent with each question and not stored.</span> <a href="/tools/ai-agent-roi-calculator/#about">Privacy</a></p>
<form id="aa-form"><label for="aa-in" class="visually-hidden" style="position:absolute;left:-9999px">Your question</label>
<textarea id="aa-in" autocomplete="off" maxlength="${MAX}" placeholder="Ask about the calculators, prices or Insights"></textarea>
<button id="aa-send" type="submit">Send</button></form><div id="aa-ts"></div>`;
  document.body.append(btn, panel);
  const $ = id => document.getElementById(id);

  // Scenario mode (v2): calculator pages expose window.aacContext(), the visitor's current numbers and what-if
  // alternatives computed by the page. Only numbers and fixed ids are sent; the endpoint refuses anything else.
  const ctx = () => { try { return typeof window.aacContext === "function" ? window.aacContext() : null; } catch (e) { return null; } };
  const ROI = location.pathname.startsWith("/tools/ai-agent-roi-calculator"), COST = location.pathname.startsWith("/tools/ai-project-cost-calculator");
  const HELP = typeof window.aacContext !== "function" && !ROI && !COST ? null
    : COST
      ? { intro: "I can see your estimate on this page. Ask about your build cost, team or how to finish sooner.", ph: "Ask about your estimate" }
      : { intro: "I can see your numbers on this page. Ask about your ROI, a cheaper model or platform, or how to cut costs.", ph: "Ask about your results, models or costs" };
  if (HELP) { $("aa-in").placeholder = HELP.ph; $("aa-ctx-note").hidden = false; }
  let greeted = false;

  // **bold** becomes <strong>; everything else stays text (textContent only, never HTML from the model).
  function rich(el, t) {
    String(t).split(/\*\*/).forEach((part, i) => {
      if (!part) return;
      if (i % 2) { const b = document.createElement("strong"); b.textContent = part; el.appendChild(b); }
      else el.appendChild(document.createTextNode(part));
    });
  }

  function add(cls, text, links) {
    const th = $("aa-thinking"); if (th) th.remove();
    const d = document.createElement("div"); d.className = cls;
    if (cls === "aa-a") {
      // Plain text only: blank-line paragraphs and "- " bullet lines become <p>/<ul> via textContent (no HTML from the model).
      let ul = null;
      for (const line of String(text).split("\n")) {
        const t = line.trim();
        if (!t) { ul = null; continue; }
        if (/^[-•*]\s+/.test(t)) {
          if (!ul) { ul = document.createElement("ul"); d.appendChild(ul); }
          const li = document.createElement("li"); rich(li, t.replace(/^[-•*]\s+/, "")); ul.appendChild(li);
        } else {
          ul = null; const para = document.createElement("p"); rich(para, t); d.appendChild(para);
        }
      }
    } else { d.textContent = text; }
    for (const u of links || []) {
      try {
        const url = new URL(u);
        if (url.protocol !== "https:" || !/(^|\.)applied-ai-center\.com$/.test(url.hostname)) continue;
        const a = document.createElement("a"); a.href = url.href; a.textContent = url.pathname === "/" ? "Open the ROI calculator" : url.pathname;
        d.append(document.createElement("br"), a);
      } catch (e) { /* not a URL: skip */ }
    }
    $("aa-log").appendChild(d); $("aa-log").scrollTop = $("aa-log").scrollHeight;
  }

  // Invisible Turnstile, loaded only when the panel is first opened; one fresh token per question.
  let widget, pending;
  function loadTurnstile() {
    if (window.turnstile || document.getElementById("aa-ts-js")) return;
    window.onAaTurnstile = () => {
      widget = turnstile.render("#aa-ts", { sitekey: env.siteKey, action: "assistant", execution: "execute", appearance: "interaction-only",
        callback: t => { if (pending) { pending.resolve(t); pending = null; } },
        "error-callback": code => { console.warn("Turnstile error", code); if (pending) { pending.resolve(""); pending = null; } return true; } });
    };
    const s = document.createElement("script"); s.id = "aa-ts-js"; s.async = true; s.defer = true;
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onAaTurnstile";
    document.head.appendChild(s);
  }
  function token() {
    return new Promise(resolve => {
      let waited = 0;
      const go = () => {
        // The script loads when the panel opens; give it up to 5 seconds if the first question is quick.
        if (!window.turnstile || widget === undefined) { if ((waited += 200) > 5000) return resolve(""); return setTimeout(go, 200); }
        pending = { resolve }; turnstile.reset(widget); turnstile.execute(widget);
      };
      go();
      setTimeout(() => { if (pending) { pending.resolve(""); pending = null; } }, 15000);
    });
  }

  function toggle(open) {
    panel.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    if (open) {
      if (HELP && !greeted) { add("aa-a", HELP.intro); greeted = true; }
      loadTurnstile(); $("aa-in").focus();
    } else btn.focus();
  }
  btn.addEventListener("click", () => toggle(panel.hidden));
  $("aa-close").addEventListener("click", () => toggle(false));
  // "Ask this site's agent" buttons on the home page stay hidden until the assistant is ready.
  document.querySelectorAll("[data-ask]").forEach(b => { b.classList.add("on"); b.addEventListener("click", () => toggle(true)); });
  panel.addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); });
  $("aa-in").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("aa-form").requestSubmit(); } });

  $("aa-form").addEventListener("submit", async e => {
    e.preventDefault();
    const q = $("aa-in").value.trim().slice(0, MAX);
    if (!q) return;
    $("aa-send").disabled = true; add("aa-q", q); $("aa-in").value = "";
    const th = document.createElement("div"); th.id = "aa-thinking"; th.className = "aa-a aa-thinking";
    th.setAttribute("role", "status"); th.textContent = "Thinking"; const dots = document.createElement("span"); dots.className = "aa-dots";
    dots.setAttribute("aria-hidden", "true"); for (let i = 0; i < 3; i++) dots.appendChild(document.createElement("i"));
    th.appendChild(dots); $("aa-log").appendChild(th); $("aa-log").scrollTop = $("aa-log").scrollHeight;
    try {
      const t = await token();
      if (!t) { add("aa-a", "Sorry, I couldn't check that you're a visitor and not a bot. Please try again."); return; }
      const r = await fetch(env.api, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit",
        body: JSON.stringify(Object.assign({ question: q, chatId, turnstileToken: t }, (c => c ? { context: c } : {})(ctx()))) });
      const d = await r.json().catch(() => ({}));
      if (d.answer) add("aa-a", d.answer, d.links);
      else if (r.status === 403) add("aa-a", "Sorry, I couldn't check that you're a visitor and not a bot. Please reload the page and try again.");
      else if (r.status === 429) add("aa-a", "You've reached the question limit for now. The FAQ on each calculator page covers the most common questions.");
      else add("aa-a", "Sorry, I couldn't answer that just now. Please try again in a minute.");
    } catch (err) {
      // Network or CORS failure: the request never got an answer.
      console.warn("Site assistant request failed", err && err.name);
      add("aa-a", "Sorry, I couldn't reach the assistant just now. Please try again in a minute.");
    } finally { const th2 = $("aa-thinking"); if (th2) th2.remove(); $("aa-send").disabled = false; }
  });
})();
