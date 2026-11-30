const CACHE_NAME = "dtp-global-v4";
const SCORE_ENDPOINTS = [
  { slug: "uefa.champions", label: "UCL" },
  { slug: "eng.1", label: "EPL" },
  { slug: "esp.1", label: "La Liga" },
  { slug: "ita.1", label: "Serie A" },
  { slug: "ger.1", label: "Bundesliga" },
  { slug: "fra.1", label: "Ligue 1" },
  { slug: "caf.nations", label: "AFCON" }
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/* Background check when installed as a PWA on Android */
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "dtp-live-scores-sync") {
    event.waitUntil(checkLiveScoresInBackground());
  }
});

async function checkLiveScoresInBackground() {
  try {
    const responses = await Promise.all(
      SCORE_ENDPOINTS.map(async (lg) => {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/scoreboard`
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.events || []).map((ev) => {
          const comp = (ev.competitions && ev.competitions[0]) || {};
          const competitors = comp.competitors || [];
          const home = competitors.find((c) => c.homeAway === "home") || competitors[0] || {};
          const away = competitors.find((c) => c.homeAway === "away") || competitors[1] || {};
          const statusObj = ev.status || comp.status || {};
          const typeObj = statusObj.type || {};
          return {
            id: String(ev.id),
            league: lg.label,
            state: typeObj.state || "pre",
            clock: statusObj.displayClock || typeObj.shortDetail || "",
            homeName: (home.team && (home.team.shortDisplayName || home.team.name)) || "Home",
            awayName: (away.team && (away.team.shortDisplayName || away.team.name)) || "Away",
            homeScore: String(home.score ?? "0"),
            awayScore: String(away.score ?? "0")
          };
        });
      })
    );

    const liveMatches = responses.flat().filter((m) => m.state === "in");
    if (liveMatches.length > 0) {
      const top = liveMatches[0];
      const extra = liveMatches.length > 1 ? ` (+${liveMatches.length - 1} more live)` : "";
      await self.registration.showNotification(
        `🟢 LIVE (${top.league}): ${top.homeName} ${top.homeScore} - ${top.awayScore} ${top.awayName}`,
        {
          body: `${top.clock}${extra} — Tap to view all live scores on DTP Global`,
          icon: "./logo.jpg",
          badge: "./logo.jpg",
          tag: "dtp-bg-live-score",
          renotify: true,
          data: { url: "./index.html" }
        }
      );
    }
  } catch (err) {
    // Ignore transient network errors in background
  }
}

/* Standard Web Push listener (for instant server-triggered notifications when closed) */
self.addEventListener("push", (event) => {
  let payload = {
    title: "⚽ DTP Global Live Score",
    body: "New live match update available.",
    url: "./index.html"
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "./logo.jpg",
      badge: "./logo.jpg",
      tag: payload.tag || "dtp-push-score",
      renotify: true,
      data: { url: payload.url || "./index.html" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./index.html";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
