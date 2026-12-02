(() => {
  const SUPABASE_URL = "https://pzaavnfswisvosgdfbgl.supabase.co";
  const SUPABASE_KEY = "sb_publishable_He61GsY9EO5I6Pf8D8pUZw_jgscYPNp";
  const MAX_DISPLAY = 3;

  const MAJOR_KEYWORDS = [
    "chelsea",
    "manchester united",
    "man united",
    "man utd",
    "liverpool",
    "arsenal",
    "manchester city",
    "man city",
    "tottenham",
    "spurs",
    "newcastle",
    "aston villa",
    "real madrid",
    "barcelona",
    "atletico madrid",
    "bayern",
    "dortmund",
    "psg",
    "paris saint",
    "inter",
    "ac milan",
    "juventus",
    "napoli",
    "premier league",
    "epl",
    "champions league",
    "ucl",
    "europa league",
    "la liga",
    "serie a",
    "bundesliga",
    "fa cup",
    "carabao cup",
  ];

  const BLOCKED_WORDS = [
    "acl",
    "afc",
    "adivasi",
    "ngtc",
    "nashik",
    "lumbini",
    "cricket",
    "t10",
    "t20",
    "ipl",
    "bbl",
    "psl",
    "wicket",
    "kabaddi",
    "viettel",
    "persib",
    "karanjia",
    "ranchi",
    "ratu",
    "clicnscores",
    "live score",
    "[live score]",
    "u18",
    "u19",
    "u21",
    "women",
  ];

  let streamsList = [];
  let isHiddenByUser = false;
  let isModalOpen = false;

  function isLandscape() {
    return window.innerWidth > window.innerHeight;
  }

  function applyOrientationLayout() {
    const modal = document.getElementById("dtpWatchLiveModal");
    if (!modal || !isModalOpen) return;

    const box = modal.querySelector("#dtpWatchBox");
    const header = modal.querySelector("#dtpWatchHeader");
    const footer = modal.querySelector("#dtpWatchFooter");
    const stage = modal.querySelector("#dtpWatchStage");
    if (!box || !stage) return;

    if (isLandscape()) {
      modal.style.padding = "0";
      modal.style.background = "#000000";
      box.style.width = "100vw";
      box.style.height = "100vh";
      box.style.maxWidth = "100vw";
      box.style.borderRadius = "0";
      box.style.border = "none";
      box.style.display = "flex";
      box.style.flexDirection = "column";
      if (header) header.style.display = "none";
      if (footer) footer.style.display = "none";
      stage.style.width = "100%";
      stage.style.height = "100%";
      stage.style.flex = "1";
      stage.style.aspectRatio = "auto";

      const target = box.requestFullscreen ? box : modal;
      if (!document.fullscreenElement && target.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
      }
    } else {
      modal.style.padding = "14px";
      modal.style.background = "rgba(4,7,13,0.88)";
      box.style.width = "100%";
      box.style.height = "auto";
      box.style.maxWidth = "560px";
      box.style.borderRadius = "12px";
      box.style.border = "1px solid rgba(148,163,184,0.22)";
      box.style.display = "block";
      box.style.flexDirection = "";
      if (header) header.style.display = "flex";
      if (footer) footer.style.display = "flex";
      stage.style.width = "100%";
      stage.style.height = "auto";
      stage.style.flex = "";
      stage.style.aspectRatio = "16 / 9";

      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }

  function ensurePlayerModal() {
    let modal = document.getElementById("dtpWatchLiveModal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "dtpWatchLiveModal";
    modal.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:10000",
      "display:none",
      "align-items:center",
      "justify-content:center",
      "background:rgba(4,7,13,0.88)",
      "backdrop-filter:blur(4px)",
      "padding:14px",
    ].join(";");

    modal.innerHTML = `
      <div id="dtpWatchBox" style="width:100%;max-width:560px;background:#0d131f;color:#f8fafc;border:1px solid rgba(148,163,184,0.22);border-radius:12px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.75);">
        <div id="dtpWatchHeader" style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:12px 14px;background:#131c2e;border-bottom:1px solid rgba(148,163,184,0.16);">
          <div style="min-width:0;">
            <div style="display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#f87171;">
              <span style="width:7px;height:7px;border-radius:50%;background:#ef4444;display:inline-block;"></span>
              <span>DTP Network • Rotate for Fullscreen</span>
            </div>
            <div id="dtpWatchTitle" style="font-size:14px;font-weight:700;line-height:1.35;margin-top:4px;word-break:break-word;">Major Football Live</div>
            <div id="dtpWatchSub" style="font-size:12px;color:#94a3b8;margin-top:2px;">European Leagues</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <button id="dtpWatchFullBtn" type="button" style="background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;">Full</button>
            <button id="dtpWatchClose" type="button" aria-label="Close" style="background:#1e293b;color:#f8fafc;border:1px solid rgba(148,163,184,0.22);border-radius:8px;padding:6px 11px;font-size:13px;font-weight:700;cursor:pointer;">✕</button>
          </div>
        </div>
        <div id="dtpWatchStage" style="position:relative;width:100%;aspect-ratio:16/9;background:#000;display:flex;align-items:center;justify-content:center;"></div>
        <div id="dtpWatchFooter" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:#090d16;border-top:1px solid rgba(148,163,184,0.12);font-size:12px;color:#cbd5e1;">
          <span id="dtpWatchNote">Rotate phone for full screen</span>
          <a id="dtpWatchExternal" href="#" target="_blank" rel="noopener noreferrer" style="color:#60a5fa;font-weight:700;text-decoration:none;white-space:nowrap;">Watch on YouTube ↗</a>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector("#dtpWatchClose").addEventListener("click", closePlayer);
    modal.querySelector("#dtpWatchFullBtn").addEventListener("click", () => {
      const box = modal.querySelector("#dtpWatchBox");
      const target = box?.requestFullscreen ? box : modal;
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (target?.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
      }
    });
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePlayer();
    });

    window.addEventListener("orientationchange", () => {
      setTimeout(applyOrientationLayout, 120);
    });
    window.addEventListener("resize", applyOrientationLayout);

    return modal;
  }

  function closePlayer() {
    isModalOpen = false;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    const modal = document.getElementById("dtpWatchLiveModal");
    if (!modal) return;
    const stage = modal.querySelector("#dtpWatchStage");
    if (stage) stage.innerHTML = "";
    modal.style.display = "none";
  }

  function getYouTubeId(stream) {
    if (!stream) return "";
    if (typeof stream.youtube_id === "string" && stream.youtube_id.trim()) {
      return stream.youtube_id.trim();
    }
    if (typeof stream.id === "string" && stream.id.startsWith("yt-")) {
      return stream.id.slice(3).trim();
    }
    return "";
  }

  function isMajorMatch(stream) {
    const text = `${stream?.title || ""} ${stream?.competition || ""}`.toLowerCase();
    if (BLOCKED_WORDS.some((w) => text.includes(w))) return false;
    return MAJOR_KEYWORDS.some((kw) => text.includes(kw));
  }

  function openPlayer(stream) {
    const modal = ensurePlayerModal();
    const titleEl = modal.querySelector("#dtpWatchTitle");
    const subEl = modal.querySelector("#dtpWatchSub");
    const stageEl = modal.querySelector("#dtpWatchStage");
    const noteEl = modal.querySelector("#dtpWatchNote");
    const extEl = modal.querySelector("#dtpWatchExternal");

    const title = (stream?.title || "Major Football Live").trim();
    const competition = (stream?.competition || "European Leagues").trim();
    const ytId = getYouTubeId(stream);
    const ytWatchUrl = ytId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(title + " live")}`;

    titleEl.textContent = title;
    subEl.textContent = competition;
    extEl.href = ytWatchUrl;

    if (ytId) {
      noteEl.textContent = "Rotate phone for full screen or tap Watch on YouTube ↗";
      stageEl.innerHTML = `
        <iframe
          src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&playsinline=1&rel=0"
          title="${title.replace(/"/g, "&quot;")}"
          referrerpolicy="strict-origin-when-cross-origin"
          style="width:100%;height:100%;border:0;"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
        ></iframe>
      `;
    } else {
      noteEl.textContent = "Open on YouTube";
      stageEl.innerHTML = `
        <div style="padding:18px;text-align:center;color:#e2e8f0;font-size:13px;">
          <p style="margin:0 0 12px;">Open stream directly on YouTube.</p>
          <a href="${ytWatchUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:9px 15px;background:#2563eb;color:#ffffff;border-radius:8px;font-weight:700;text-decoration:none;">Watch on YouTube ↗</a>
        </div>
      `;
    }

    isModalOpen = true;
    modal.style.display = "flex";
    applyOrientationLayout();
  }

  function findInsertionAnchor() {
    const explicit =
      document.getElementById("live-tv-hub") ||
      document.getElementById("dtpLiveTvHub") ||
      document.querySelector("[data-live-tv-hub]");
    if (explicit) return { parent: explicit.parentNode, before: explicit, replace: explicit };

    const allEls = Array.from(document.querySelectorAll("section, div, article"));
    const matchCenter = allEls.find((el) =>
      (el.textContent || "").toUpperCase().includes("MATCH CENTER")
    );
    if (matchCenter && matchCenter.parentElement) {
      return { parent: matchCenter.parentElement, before: matchCenter, replace: null };
    }

    const mainFeed = document.querySelector("main") || document.body;
    return { parent: mainFeed, before: mainFeed.firstChild, replace: null };
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTvHub() {
    if (isHiddenByUser) return;

    const anchor = findInsertionAnchor();
    if (!anchor || !anchor.parent) return;

    if (anchor.replace) {
      anchor.replace.remove();
    }

    let hub = document.getElementById("dtpLiveTvHub");
    if (!hub) {
      hub = document.createElement("section");
      hub.id = "dtpLiveTvHub";
      anchor.parent.insertBefore(hub, anchor.before || null);
    }

    hub.style.cssText = [
      "margin:12px 0",
      "padding:14px",
      "border-radius:12px",
      "background:#0d131f",
      "border:1px solid rgba(148,163,184,0.18)",
      "border-left:4px solid #ef4444",
      "color:#f8fafc",
      "box-shadow:0 10px 26px rgba(0,0,0,0.45)",
    ].join(";");

    const visibleStreams = streamsList.slice(0, MAX_DISPLAY);

    const cardsHtml = visibleStreams
      .map((stream, idx) => {
        const title = escapeHtml(stream.title || "Major Football Live");
        const comp = escapeHtml((stream.competition || "EUROPEAN LEAGUES").toUpperCase());
        const ytId = escapeHtml(getYouTubeId(stream));
        return `
          <div style="margin-top:10px;padding:12px;border-radius:10px;background:#141e30;border:1px solid rgba(148,163,184,0.14);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:#93c5fd;text-transform:uppercase;">${comp}</span>
              <span style="font-size:10px;font-weight:800;letter-spacing:0.06em;padding:2px 7px;border-radius:999px;background:rgba(239,68,68,0.16);color:#f87171;">LIVE</span>
            </div>
            <div style="margin-top:6px;font-size:14px;font-weight:700;line-height:1.35;color:#f8fafc;">${title}</div>
            <button
              type="button"
              data-dtp-watch-idx="${idx}"
              data-youtube-id="${ytId}"
              style="margin-top:10px;width:100%;padding:10px 14px;border:none;border-radius:10px;background:#16a34a;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;"
            >
              <span>⚡ Watch Fixture Live</span>
            </button>
          </div>
        `;
      })
      .join("");

    hub.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="width:8px;height:8px;border-radius:50%;background:#ef4444;display:inline-block;"></span>
          <span style="font-size:14px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;line-height:1.25;">European Football TV</span>
        </div>
        <button
          id="dtpHideTvHubBtn"
          type="button"
          style="padding:5px 11px;border-radius:8px;border:1px solid rgba(148,163,184,0.2);background:#1a2438;color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer;"
        >Hide</button>
      </div>
      ${
        cardsHtml ||
        `<div style="margin-top:10px;padding:12px;border-radius:10px;background:#141e30;border:1px solid rgba(148,163,184,0.12);font-size:13px;color:#cbd5e1;">
          No major club live streams on YouTube right now — check Match Center below for today's fixtures.
        </div>`
      }
    `;

    const hideBtn = hub.querySelector("#dtpHideTvHubBtn");
    if (hideBtn) {
      hideBtn.onclick = () => {
        isHiddenByUser = true;
        hub.remove();
      };
    }

    hub.querySelectorAll("[data-dtp-watch-idx]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.getAttribute("data-dtp-watch-idx"));
        openPlayer(
          visibleStreams[idx] || {
            title: "Major Football Live",
            youtube_id: btn.getAttribute("data-youtube-id"),
          }
        );
      };
    });
  }

  async function fetchLiveStreams() {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true&order=sort_order.asc`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
        }
      );
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          streamsList = rows.filter((r) => Boolean(getYouTubeId(r)) && isMajorMatch(r));
        }
      }
    } catch (_) {}
    renderTvHub();
  }

  function init() {
    renderTvHub();
    fetchLiveStreams();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  const observer = new MutationObserver(() => {
    if (!isHiddenByUser && !document.getElementById("dtpLiveTvHub")) {
      renderTvHub();
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
