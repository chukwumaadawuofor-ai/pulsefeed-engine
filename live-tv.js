(() => {
  const SUPABASE_URL = "https://pzaavnfswisvosgdfbgl.supabase.co";
  const SUPABASE_KEY = "sb_publishable_He61GsY9EO5I6Pf8D8pUZw_jgscYPNp";

  let cachedStreams = [];

  function getOrCreateModal() {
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
      "background:rgba(0,0,0,0.85)",
      "padding:14px",
    ].join(";");

    modal.innerHTML = `
      <div style="width:100%;max-width:560px;background:#10151d;color:#f8fafc;border:1px solid rgba(255,255,255,0.14);border-radius:14px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.65);">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.1);">
          <div style="min-width:0;">
            <div id="dtpWatchTitle" style="font-size:14px;font-weight:700;line-height:1.35;word-break:break-word;">Live Fixture</div>
            <div id="dtpWatchSub" style="font-size:12px;color:#94a3b8;margin-top:3px;">DTP Global Live TV</div>
          </div>
          <button id="dtpWatchClose" type="button" aria-label="Close" style="flex-shrink:0;background:#1e293b;color:#fff;border:1px solid rgba(255,255,255,0.14);border-radius:8px;padding:6px 11px;font-size:13px;font-weight:700;cursor:pointer;">✕</button>
        </div>
        <div id="dtpWatchStage" style="position:relative;width:100%;aspect-ratio:16/9;background:#000;display:flex;align-items:center;justify-content:center;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;background:#0b0f15;font-size:12px;color:#cbd5e1;">
          <span id="dtpWatchNote">Live stream</span>
          <a id="dtpWatchExternal" href="#" target="_blank" rel="noopener noreferrer" style="color:#4ade80;font-weight:700;text-decoration:none;white-space:nowrap;">Watch on YouTube ↗</a>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector("#dtpWatchClose").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    return modal;
  }

  function closeModal() {
    const modal = document.getElementById("dtpWatchLiveModal");
    if (!modal) return;
    const stage = modal.querySelector("#dtpWatchStage");
    if (stage) stage.innerHTML = "";
    modal.style.display = "none";
  }

  function resolveYouTubeId(stream) {
    if (!stream) return "";
    if (typeof stream.youtube_id === "string" && stream.youtube_id.trim()) {
      return stream.youtube_id.trim();
    }
    if (typeof stream.id === "string" && stream.id.startsWith("yt-")) {
      return stream.id.slice(3).trim();
    }
    return "";
  }

  function launchPlayer(stream) {
    const modal = getOrCreateModal();
    const titleEl = modal.querySelector("#dtpWatchTitle");
    const subEl = modal.querySelector("#dtpWatchSub");
    const stageEl = modal.querySelector("#dtpWatchStage");
    const noteEl = modal.querySelector("#dtpWatchNote");
    const extEl = modal.querySelector("#dtpWatchExternal");

    const title = (stream?.title || "Live Football Stream").trim();
    const competition = (stream?.competition || "Live Broadcast").trim();
    const ytId = resolveYouTubeId(stream);
    const watchUrl =
      (stream?.external_url && stream.external_url.trim()) ||
      (ytId
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(title + " live")}`);

    titleEl.textContent = title;
    subEl.textContent = competition;
    extEl.href = watchUrl;

    if (ytId) {
      noteEl.textContent = "If video shows 'Unavailable' or 'Watch on YouTube', tap link on right.";
      stageEl.innerHTML = `
        <iframe
          src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&playsinline=1&rel=0"
          title="${title.replace(/"/g, "&quot;")}"
          style="width:100%;height:100%;border:0;"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
        ></iframe>
      `;
    } else {
      noteEl.textContent = "Opening external stream link";
      stageEl.innerHTML = `
        <div style="padding:18px;text-align:center;color:#e2e8f0;font-size:13px;">
          <p style="margin:0 0 12px;">No direct embed ID found for this fixture.</p>
          <a href="${watchUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:9px 15px;background:#22c55e;color:#052e16;border-radius:8px;font-weight:700;text-decoration:none;">Open Live Stream ↗</a>
        </div>
      `;
    }

    modal.style.display = "flex";
  }

  async function loadStreams() {
    if (cachedStreams.length > 0) return cachedStreams;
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
        if (Array.isArray(rows)) cachedStreams = rows;
      }
    } catch (_) {}
    return cachedStreams;
  }

  document.addEventListener(
    "click",
    async (event) => {
      const trigger = event.target.closest("button, a, [role='button']");
      if (!trigger) return;

      const text = (trigger.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (!text.includes("watch fixture live")) return;

      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }

      const container = trigger.closest(
        "[data-stream-id], [data-youtube-id], .live-stream-item, .stream-card, .tv-item, li, article, div"
      );
      const streamId =
        trigger.getAttribute("data-stream-id") ||
        container?.getAttribute("data-stream-id") ||
        "";
      const ytAttr =
        trigger.getAttribute("data-youtube-id") ||
        container?.getAttribute("data-youtube-id") ||
        "";

      const candidateTitle =
        trigger.getAttribute("data-title") ||
        container?.querySelector("h1, h2, h3, h4, .title, .stream-title, strong, b")?.textContent?.trim() ||
        "";

      const streams = await loadStreams();
      const found = streams.find(
        (s) =>
          (streamId && String(s.id) === String(streamId)) ||
          (ytAttr && resolveYouTubeId(s) === ytAttr) ||
          (candidateTitle &&
            typeof s.title === "string" &&
            s.title.toLowerCase().includes(candidateTitle.toLowerCase().slice(0, 24)))
      );

      launchPlayer(
        found || {
          id: streamId,
          title: candidateTitle || "Live Football Stream",
          youtube_id: ytAttr,
        }
      );
    },
    true
  );

  window.DTPWatchLive = {
    open: launchPlayer,
    close: closeModal,
  };
})();
