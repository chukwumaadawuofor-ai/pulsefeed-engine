(function () {
  const SUPABASE_URL = "https://pzaavnfswisvosgdfbgl.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_He61GsY9EO5I6Pf8D8pUZw_jgscYPNp";
  const BOT_DEEP_LINK = "https://t.me/Pulsefeednewsng_bot?start=livetv";

  const DEFAULT_FIXTURES = [
    {
      id: "fixture-scores-now",
      title: "Today's Football Fixtures, Kickoffs & Live Scores",
      competition: "Live Match Center • Instant View",
      stream_type: "scroll_scores",
      is_live: true
    },
    {
      id: "fixture-alerts-bot",
      title: "Get Live Goal & Match Kickoff Alerts on Telegram",
      competition: "PulseFeedNG • Instant Alerts",
      stream_type: "external",
      external_url: BOT_DEEP_LINK,
      broadcaster_name: "Alerts Bot",
      is_live: true
    }
  ];

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeHttps(url) {
    const clean = String(url || "").trim();
    return /^https:\/\//i.test(clean) ? clean : "";
  }

  function injectStyles() {
    if (document.getElementById("dtp-livetv-styles")) return;
    const style = document.createElement("style");
    style.id = "dtp-livetv-styles";
    style.textContent = `
      .dtp-tv-section {
        background: #11161d;
        border: 1px solid #262f3a;
        border-left: 3px solid #3fb950;
        border-radius: 12px;
        padding: 14px;
        margin: 14px auto;
        max-width: 720px;
      }
      .dtp-tv-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
      }
      .dtp-tv-title {
        font-size: 1rem;
        font-weight: 800;
        color: #ffffff;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .dtp-live-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #3fb950;
        box-shadow: 0 0 8px #3fb950;
        display: inline-block;
      }
      .dtp-tv-actions-top {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .dtp-tv-bot-pill {
        background: #132338;
        border: 1px solid #2b4c7e;
        color: #58a6ff;
        border-radius: 8px;
        padding: 6px 10px;
        font-size: 0.78rem;
        font-weight: 700;
        text-decoration: none;
        white-space: nowrap;
      }
      .dtp-tv-toggle {
        background: #19212b;
        border: 1px solid #262f3a;
        color: #cbd5e1;
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }
      .dtp-tv-sponsor {
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #161d26;
        border: 1px solid #263241;
        border-radius: 9px;
        padding: 8px 12px;
        margin-bottom: 10px;
        font-size: 0.8rem;
        color: #e2e8f0;
      }
      .dtp-tv-sponsor a {
        color: #58a6ff;
        font-weight: 700;
        text-decoration: none;
        white-space: nowrap;
      }
      .dtp-tv-drawer {
        display: none;
        margin-bottom: 12px;
        background: #0d1218;
        border: 1px solid #2b4c7e;
        border-radius: 10px;
        padding: 11px;
      }
      .dtp-tv-drawer-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
        font-size: 0.82rem;
        font-weight: 700;
        color: #58a6ff;
      }
      .dtp-tv-fixture-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .dtp-tv-fixture-item {
        background: #151c26;
        border: 1px solid #222c3a;
        border-radius: 8px;
        padding: 8px 10px;
        font-size: 0.84rem;
        color: #f3f6fa;
        line-height: 1.35;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      button.dtp-tv-fixture-item {
        width: 100%;
        text-align: left;
        cursor: pointer;
        font-family: inherit;
      }
      button.dtp-tv-fixture-item:hover {
        border-color: #3fb950;
        background: #192431;
      }
      .dtp-tv-player-wrap {
        display: none;
        margin-bottom: 12px;
        background: #0b0f14;
        border: 1px solid #262f3a;
        border-radius: 10px;
        overflow: hidden;
      }
      .dtp-tv-player-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        font-size: 0.82rem;
        color: #cbd5e1;
        border-bottom: 1px solid #1d242e;
      }
      .dtp-tv-now-playing {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dtp-tv-close {
        background: #238636;
        color: #fff;
        border: none;
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }
      .dtp-tv-aspect {
        position: relative;
        width: 100%;
        padding-top: 56.25%;
        background: #000;
      }
      .dtp-tv-aspect iframe {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border: 0;
      }
      .dtp-tv-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 9px;
      }
      .dtp-tv-card {
        background: #151b23;
        border: 1px solid #1d242e;
        border-radius: 10px;
        padding: 11px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }
      .dtp-tv-comp {
        font-size: 0.72rem;
        font-weight: 700;
        color: #8b98a9;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .dtp-tv-match {
        font-size: 0.9rem;
        font-weight: 700;
        color: #f3f6fa;
        line-height: 1.35;
      }
      .dtp-tv-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 38px;
        padding: 7px 12px;
        border-radius: 8px;
        font-size: 0.82rem;
        font-weight: 700;
        text-decoration: none;
        border: 1px solid #262f3a;
        background: #19212b;
        color: #58a6ff;
        cursor: pointer;
        touch-action: manipulation;
      }
      .dtp-tv-btn.embed {
        background: #238636;
        border-color: #3fb950;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  async function fetchStreams() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true&order=sort_order.asc,created_at.desc&limit=12`,
        {
          signal: controller.signal,
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`
          }
        }
      );
      if (!res.ok) return DEFAULT_FIXTURES;
      const rows = await res.json();
      return Array.isArray(rows) && rows.length ? rows : DEFAULT_FIXTURES;
    } catch {
      return DEFAULT_FIXTURES;
    } finally {
      clearTimeout(timer);
    }
  }

  function mountPlayer(container, youtubeId, title) {
    const cleanId = String(youtubeId || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!cleanId) return;
    const drawer = container.querySelector(".dtp-tv-drawer");
    if (drawer) drawer.style.display = "none";

    const wrap = container.querySelector(".dtp-tv-player-wrap");
    const label = container.querySelector(".dtp-tv-now-playing");
    const slot = container.querySelector(".dtp-tv-aspect");

    label.textContent = `▶ ${title}`;
    slot.innerHTML = `<iframe
      src="https://www.youtube-nocookie.com/embed/${cleanId}?autoplay=1&rel=0&modestbranding=1"
      title="${esc(title)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen></iframe>`;
    wrap.style.display = "block";
    wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function unmountPlayer(container) {
    const wrap = container.querySelector(".dtp-tv-player-wrap");
    const slot = container.querySelector(".dtp-tv-aspect");
    slot.innerHTML = "";
    wrap.style.display = "none";
  }

  function extractPageFixtures(tvSection) {
    const lines = [];
    const blocks = Array.from(document.querySelectorAll("section, div, article, li, tr"));
    for (const el of blocks) {
      if (el === tvSection || tvSection.contains(el)) continue;
      if (el.offsetHeight < 24 || el.offsetHeight > 260) continue;
      const txt = (el.innerText || "").replace(/\s+/g, " ").trim();
      if (!txt || txt.length > 140) continue;
      if (/\b\d{1,2}:\d{2}\b/.test(txt) && !/MATCH CENTER|Goal Alerts/i.test(txt)) {
        if (!lines.includes(txt)) lines.push(txt);
      }
      if (lines.length >= 6) break;
    }
    return lines;
  }

  function focusMatchingScore(fixtureText) {
    const scoreBox = document.querySelector(".live-scores-box") || document.getElementById("liveScoresStrip");
    if (!scoreBox) return;

    scoreBox.scrollIntoView({ behavior: "smooth", block: "center" });

    const words = String(fixtureText || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);

    const chips = Array.from(document.querySelectorAll(".match-chip"));
    chips.forEach((c) => {
      c.style.outline = "";
      c.style.outlineOffset = "";
    });

    const matchChip = chips.find((chip) => {
      const t = (chip.innerText || "").toLowerCase();
      return words.some((w) => t.includes(w));
    });

    if (matchChip) {
      matchChip.style.outline = "2px solid #3fb950";
      matchChip.style.outlineOffset = "2px";
      setTimeout(() => {
        matchChip.style.outline = "";
        matchChip.style.outlineOffset = "";
      }, 2500);
    }
  }

  function toggleFixturesDrawer(tvSection) {
    const playerWrap = tvSection.querySelector(".dtp-tv-player-wrap");
    if (playerWrap) unmountPlayer(tvSection);

    const drawer = tvSection.querySelector(".dtp-tv-drawer");
    const listEl = tvSection.querySelector(".dtp-tv-fixture-list");
    const fixtures = extractPageFixtures(tvSection);

    if (fixtures.length) {
      listEl.innerHTML = fixtures
        .map(
          (f) =>
            `<button type="button" class="dtp-tv-fixture-item" data-fixture="${esc(f)}">⚽ ${esc(f)} →</button>`
        )
        .join("");
    } else {
      listEl.innerHTML = `<div class="dtp-tv-fixture-item">⚽ Scroll down to <b>MATCH CENTER • TODAY</b> for live kickoff times &amp; scores, or tap <b>🤖 Alerts</b> for instant goal updates.</div>`;
    }

    const nextDisplay = drawer.style.display === "block" ? "none" : "block";
    drawer.style.display = nextDisplay;
    if (nextDisplay === "block") {
      drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function renderCards(grid, streams) {
    grid.innerHTML = streams
      .map((s) => {
        const isYt = s.stream_type === "youtube" && s.youtube_id;
        const safeUrl = safeHttps(s.external_url);

        if (isYt) {
          return `
            <div class="dtp-tv-card">
              <div>
                <div class="dtp-tv-comp">${esc(s.competition || "Live Fixture")}</div>
                <div class="dtp-tv-match">${esc(s.title)}</div>
              </div>
              <button type="button" class="dtp-tv-btn embed" data-yt="${esc(s.youtube_id)}" data-title="${esc(s.title)}">⚡ Watch Fixture Live</button>
            </div>
          `;
        }

        if (safeUrl) {
          const label = esc(s.broadcaster_name || "Open Fixture");
          return `
            <div class="dtp-tv-card">
              <div>
                <div class="dtp-tv-comp">${esc(s.competition || "Football Update")}</div>
                <div class="dtp-tv-match">${esc(s.title)}</div>
              </div>
              <a class="dtp-tv-btn" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">⚽ ${label} ↗</a>
            </div>
          `;
        }

        return `
          <div class="dtp-tv-card">
            <div>
              <div class="dtp-tv-comp">${esc(s.competition || "Live Match Center")}</div>
              <div class="dtp-tv-match">${esc(s.title)}</div>
            </div>
            <button type="button" class="dtp-tv-btn" data-action="scores">⚽ Jump to Live Fixtures</button>
          </div>
        `;
      })
      .join("");
  }

  function renderSponsor(section, streams) {
    const sponsorRow = streams.find((s) => s.sponsor_text);
    const bar = section.querySelector(".dtp-tv-sponsor");
    if (!sponsorRow) {
      bar.style.display = "none";
      return;
    }
    const safeSponsorUrl = safeHttps(sponsorRow.sponsor_url);
    const linkHtml = safeSponsorUrl
      ? `<a href="${esc(safeSponsorUrl)}" target="_blank" rel="noopener noreferrer">Check Out ↗</a>`
      : "";
    bar.innerHTML = `<span>⭐ <b>Featured:</b> ${esc(sponsorRow.sponsor_text)}</span>${linkHtml}`;
    bar.style.display = "flex";
  }

  async function initLiveTv() {
    injectStyles();

    const host =
      document.getElementById("live-tv-hub") ||
      document.querySelector(".container") ||
      document.body;

    const section = document.createElement("section");
    section.className = "dtp-tv-section";
    section.setAttribute("aria-label", "Live Football TV & Watch Hub");
    section.innerHTML = `
      <div class="dtp-tv-header">
        <div class="dtp-tv-title"><span class="dtp-live-dot"></span> Live Football TV &amp; Watch Hub</div>
        <div class="dtp-tv-actions-top">
          <a class="dtp-tv-bot-pill" href="${BOT_DEEP_LINK}" target="_blank" rel="noopener">🤖 Alerts</a>
          <button type="button" class="dtp-tv-toggle" data-collapsed="0">Hide</button>
        </div>
      </div>
      <div class="dtp-tv-sponsor"></div>
      <div class="dtp-tv-drawer">
        <div class="dtp-tv-drawer-head">
          <span>⚽ Today's Fixtures</span>
          <button type="button" class="dtp-tv-close dtp-drawer-close">✕ Close</button>
        </div>
        <div class="dtp-tv-fixture-list"></div>
      </div>
      <div class="dtp-tv-player-wrap">
        <div class="dtp-tv-player-bar">
          <span class="dtp-tv-now-playing">Live Fixture</span>
          <button type="button" class="dtp-tv-close dtp-player-close">✕ Close</button>
        </div>
        <div class="dtp-tv-aspect"></div>
      </div>
      <div class="dtp-tv-grid"></div>
    `;

    const topbar = host.querySelector(".topbar, header");
    if (topbar && topbar.nextSibling) {
      host.insertBefore(section, topbar.nextSibling);
    } else {
      host.prepend(section);
    }

    const toggleBtn = section.querySelector(".dtp-tv-toggle");
    const grid = section.querySelector(".dtp-tv-grid");
    const drawer = section.querySelector(".dtp-tv-drawer");
    const drawerClose = section.querySelector(".dtp-drawer-close");
    const playerClose = section.querySelector(".dtp-player-close");

    renderCards(grid, DEFAULT_FIXTURES);

    toggleBtn.addEventListener("click", () => {
      const collapsed = toggleBtn.dataset.collapsed === "1";
      grid.style.display = collapsed ? "grid" : "none";
      toggleBtn.dataset.collapsed = collapsed ? "0" : "1";
      toggleBtn.textContent = collapsed ? "Hide" : "Show Channels";
      if (!collapsed) {
        unmountPlayer(section);
        drawer.style.display = "none";
      }
    });

    drawer.addEventListener("click", (e) => {
      const item = e.target.closest("[data-fixture]");
      if (!item) return;
      drawer.style.display = "none";
      focusMatchingScore(item.dataset.fixture);
    });

    drawerClose.addEventListener("click", () => {
      drawer.style.display = "none";
    });

    playerClose.addEventListener("click", () => unmountPlayer(section));

    grid.addEventListener("click", (e) => {
      const ytBtn = e.target.closest("button[data-yt]");
      if (ytBtn) {
        mountPlayer(section, ytBtn.dataset.yt, ytBtn.dataset.title);
        return;
      }
      const scoresBtn = e.target.closest('button[data-action="scores"]');
      if (scoresBtn) {
        toggleFixturesDrawer(section);
      }
    });

    const liveStreams = await fetchStreams();
    renderCards(grid, liveStreams);
    renderSponsor(section, liveStreams);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLiveTv);
  } else {
    initLiveTv();
  }
})();
