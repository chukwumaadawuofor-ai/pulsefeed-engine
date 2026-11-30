import json
import os
import requests
from pywebpush import webpush, WebPushException

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
VAPID_PRIVATE_KEY = os.environ["VAPID_PRIVATE_KEY"]
VAPID_CLAIMS = {"sub": "mailto:admin@dtp-global.github.io"}

TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHANNEL_ID = os.environ.get("TELEGRAM_CHANNEL_ID", "").strip()

HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
}

LEAGUES = {
    "eng.1": "Premier League",
    "esp.1": "La Liga",
    "ita.1": "Serie A",
    "uefa.champions": "Champions League",
}


def format_scorebox_push(league_name: str, clock: str, home: str, away: str, h_score: int, a_score: int, side: str | None):
    h_mark = " ⚽" if side == "home" else ""
    a_mark = " ⚽" if side == "away" else ""
    title = f"⚽ GOAL • {home} {h_score}–{a_score} {away}"
    body = (
        f"{league_name.upper()} • {clock}\n"
        f"{home}: {h_score}{h_mark}\n"
        f"{away}: {a_score}{a_mark}"
    )
    return title, body


def send_telegram_scorebox(league_name: str, clock: str, home: str, away: str, h_score: int, a_score: int, side: str | None):
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHANNEL_ID:
        return
    h_mark = " ⚽" if side == "home" else ""
    a_mark = " ⚽" if side == "away" else ""
    msg = (
        f"🟢 <b>LIVE SCOREBOX • {league_name}</b> (<code>{clock}</code>)\n"
        f"<pre>"
        f"HOME  {home:<14} {h_score:>2}{h_mark}\n"
        f"AWAY  {away:<14} {a_score:>2}{a_mark}"
        f"</pre>\n"
        f"📊 <a href='https://dtp-global.github.io/?install=1'>Open DTP Global Live Scores</a>"
    )
    requests.post(
        f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage",
        json={
            "chat_id": TELEGRAM_CHANNEL_ID,
            "text": msg,
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        },
        timeout=10,
    )


def send_web_push(title: str, body: str, url: str, tag: str):
    res = requests.get(f"{SUPABASE_URL}/rest/v1/push_subscriptions?select=*", headers=HEADERS, timeout=15)
    subs = res.json() if res.ok else []
    payload = json.dumps({"title": title, "body": body, "url": url, "tag": tag})

    for sub in subs:
        sub_info = {
            "endpoint": sub["endpoint"],
            "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]},
        }
        try:
            webpush(
                subscription_info=sub_info,
                data=payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims=VAPID_CLAIMS,
            )
        except WebPushException as exc:
            if exc.response is not None and exc.response.status_code in (404, 410):
                requests.delete(
                    f"{SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.{requests.utils.quote(sub['endpoint'])}",
                    headers=HEADERS,
                    timeout=10,
                )


def run_worker():
    state_res = requests.get(f"{SUPABASE_URL}/rest/v1/match_alert_state?select=*", headers=HEADERS, timeout=15)
    existing = {row["match_id"]: row for row in (state_res.json() if state_res.ok else [])}

    for league_code, league_name in LEAGUES.items():
        url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{league_code}/scoreboard"
        r = requests.get(url, timeout=15)
        if not r.ok:
            continue

        for event in r.json().get("events", []):
            comp = (event.get("competitions") or [{}])[0]
            status_state = ((comp.get("status") or {}).get("type") or {}).get("state", "")
            clock = ((comp.get("status") or {}).get("displayClock")) or "LIVE"
            competitors = comp.get("competitors") or []
            if len(competitors) < 2:
                continue

            home = next((c for c in competitors if c.get("homeAway") == "home"), competitors[0])
            away = next((c for c in competitors if c.get("homeAway") == "away"), competitors[1])

            match_id = str(event.get("id"))
            home_name = home.get("team", {}).get("shortDisplayName", "Home")
            away_name = away.get("team", {}).get("shortDisplayName", "Away")
            home_score = int(home.get("score") or 0)
            away_score = int(away.get("score") or 0)

            prev = existing.get(match_id)
            if prev and status_state == "in":
                side = None
                if home_score > prev["home_score"]:
                    side = "home"
                elif away_score > prev["away_score"]:
                    side = "away"

                if side:
                    title, body = format_scorebox_push(
                        league_name, clock, home_name, away_name, home_score, away_score, side
                    )
                    send_web_push(
                        title=title,
                        body=body,
                        url="https://dtp-global.github.io/?install=1",
                        tag=f"goal-{match_id}-{home_score}-{away_score}",
                    )
                    send_telegram_scorebox(
                        league_name, clock, home_name, away_name, home_score, away_score, side
                    )

            requests.post(
                f"{SUPABASE_URL}/rest/v1/match_alert_state",
                headers={**HEADERS, "Prefer": "resolution=merge-duplicates"},
                json={
                    "match_id": match_id,
                    "home_team": home_name,
                    "away_team": away_name,
                    "home_score": home_score,
                    "away_score": away_score,
                    "status_state": status_state,
                },
                timeout=10,
            )


if __name__ == "__main__":
    run_worker()
