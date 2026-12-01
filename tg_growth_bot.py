import os
import requests
from datetime import datetime, timezone

BOT_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"].strip()
CHANNEL_ID = os.environ["TELEGRAM_CHANNEL_ID"].strip()
CHANNEL_URL = os.environ.get("TELEGRAM_CHANNEL_URL", "https://t.me/PulseFeedNG").strip()
BOT_USERNAME = os.environ.get("TELEGRAM_BOT_USERNAME", "PulseFeedNG_bot").strip().lstrip("@")
ADMIN_CHAT_ID = int(os.environ.get("TELEGRAM_ADMIN_ID", "0").strip() or 0)

SUPABASE_URL = os.environ["SUPABASE_URL"].strip().rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_KEY"].strip()

SITE_URL = "https://dtp-global.github.io/"
JOBS_URL = "https://dtp-global.github.io/jobs.html"

TG_API = f"https://api.telegram.org/bot{BOT_TOKEN}"
SB_HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
}


def tg_call(method: str, payload: dict) -> dict:
    res = requests.post(f"{TG_API}/{method}", json=payload, timeout=20)
    if not res.ok:
        print(f"Telegram API error on {method}: status={res.status_code} body={res.text}")
        if method == "sendMessage" and ("reply_markup" in payload or "parse_mode" in payload):
            fallback = {
                "chat_id": payload["chat_id"],
                "text": payload.get("text", "Welcome to DTP Global & PulseFeedNG!"),
            }
            retry = requests.post(f"{TG_API}/{method}", json=fallback, timeout=20)
            if retry.ok:
                return retry.json()
        res.raise_for_status()
    return res.json()


def sb_get_subscriber(chat_id: int) -> dict | None:
    res = requests.get(
        f"{SUPABASE_URL}/rest/v1/bot_subscribers?chat_id=eq.{chat_id}&select=chat_id,referred_by",
        headers=SB_HEADERS,
        timeout=15,
    )
    if res.ok:
        rows = res.json()
        return rows[0] if rows else None
    return None


def sb_upsert_subscriber(user: dict, source_tag: str, referred_by: int | None):
    chat_id = user["id"]
    existing = sb_get_subscriber(chat_id)
    is_new_user = existing is None

    row = {
        "chat_id": chat_id,
        "username": user.get("username") or "",
        "first_name": user.get("first_name") or "Friend",
        "last_seen_at": datetime.now(timezone.utc).isoformat(),
    }

    if is_new_user:
        row["source_tag"] = source_tag or "direct"
        if referred_by and referred_by != chat_id:
            row["referred_by"] = referred_by

    requests.post(
        f"{SUPABASE_URL}/rest/v1/bot_subscribers?on_conflict=chat_id",
        headers={**SB_HEADERS, "Prefer": "resolution=merge-duplicates,return=minimal"},
        json=row,
        timeout=15,
    )

    # Credit referrer only once when a brand-new user joins via their link
    if is_new_user and referred_by and referred_by != chat_id:
        requests.post(
            f"{SUPABASE_URL}/rest/v1/rpc/increment_referral_count",
            headers=SB_HEADERS,
            json={"referrer_chat_id": referred_by},
            timeout=15,
        )


def build_welcome_markup(chat_id: int) -> dict:
    clean_bot = BOT_USERNAME or "PulseFeedNG_bot"
    ref_link = f"https://t.me/{clean_bot}?start=ref_{chat_id}"
    share_text = "Watch live football updates, scorebox alerts & remote jobs on DTP Global:"
    share_url = (
        f"https://t.me/share/url?url={requests.utils.quote(ref_link)}"
        f"&text={requests.utils.quote(share_text)}"
    )
    clean_channel_url = CHANNEL_URL if CHANNEL_URL.startswith("https://") else "https://t.me/PulseFeedNG"

    return {
        "inline_keyboard": [
            [{"text": "📢 Join Official Telegram Channel", "url": clean_channel_url}],
            [
                {"text": "📺 Live TV & Scores", "url": f"{SITE_URL}?install=1"},
                {"text": "💼 Remote Jobs", "url": f"{JOBS_URL}?install=1"},
            ],
            [{"text": "🤝 Invite Friends (Share Link)", "url": share_url}],
        ]
    }


def handle_start(message: dict, payload_arg: str):
    user = message["from"]
    chat_id = message["chat"]["id"]
    first_name = user.get("first_name") or "there"

    source_tag = payload_arg or "direct"
    referred_by = None
    if payload_arg.startswith("ref_") and payload_arg[4:].isdigit():
        referred_by = int(payload_arg[4:])
        source_tag = "referral"

    sb_upsert_subscriber(user, source_tag, referred_by)

    clean_bot = BOT_USERNAME or "PulseFeedNG_bot"
    personal_ref = f"https://t.me/{clean_bot}?start=ref_{chat_id}"
    text = (
        f"Welcome, <b>{first_name}</b>! 👋\n\n"
        f"You're connected to <b>DTP Global &amp; PulseFeedNG</b>:\n"
        f"• 📺 One-click Live Football TV &amp; score alerts\n"
        f"• 💼 Daily remote jobs &amp; creator marketplace\n"
        f"• 📰 Fast breaking global &amp; sports news\n\n"
        f"1️⃣ Tap <b>Join Official Telegram Channel</b> below.\n"
        f"2️⃣ Share your personal invite link:\n<code>{personal_ref}</code>"
    )
    tg_call(
        "sendMessage",
        {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "HTML",
            "reply_markup": build_welcome_markup(chat_id),
        },
    )


def handle_stats(chat_id: int):
    res = requests.get(
        f"{SUPABASE_URL}/rest/v1/bot_subscribers?select=chat_id,first_name,username,source_tag,referral_count&order=referral_count.desc&limit=500",
        headers=SB_HEADERS,
        timeout=15,
    )
    if not res.ok:
        tg_call("sendMessage", {"chat_id": chat_id, "text": f"❌ Could not fetch stats: {res.text}"})
        return

    rows = res.json()
    total_users = len(rows)
    total_referrals = sum(int(r.get("referral_count") or 0) for r in rows)

    source_counts = {}
    for r in rows:
        tag = r.get("source_tag") or "direct"
        source_counts[tag] = source_counts.get(tag, 0) + 1

    top_sources = "\n".join(
        f"• <b>{k}</b>: {v}" for k, v in sorted(source_counts.items(), key=lambda x: x[1], reverse=True)[:5]
    ) or "• None yet"

    top_refs = [r for r in rows if (r.get("referral_count") or 0) > 0][:5]
    top_ref_lines = "\n".join(
        f"• {r.get('first_name') or 'User'} (@{r.get('username') or 'no_user'}): <b>{r['referral_count']}</b>"
        for r in top_refs
    ) or "• No referrals yet"

    report = (
        f"📊 <b>DTP Global Bot Growth Stats</b>\n\n"
        f"👥 <b>Total Bot Users:</b> {total_users}\n"
        f"🤝 <b>Total Referred Joins:</b> {total_referrals}\n\n"
        f"<b>Traffic Sources:</b>\n{top_sources}\n\n"
        f"<b>Top Referrers:</b>\n{top_ref_lines}"
    )
    tg_call("sendMessage", {"chat_id": chat_id, "text": report, "parse_mode": "HTML"})


def handle_admin_command(chat_id: int, text: str):
    if ADMIN_CHAT_ID and chat_id != ADMIN_CHAT_ID:
        return

    if text.startswith("/stats"):
        handle_stats(chat_id)

    elif text.startswith("/addstream"):
        raw = text.replace("/addstream", "", 1).strip()
        parts = [p.strip() for p in raw.split("|")]
        if len(parts) < 3 or not parts[0]:
            tg_call(
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": "Usage:\n<code>/addstream VIDEO_ID | Competition | Match Title</code>",
                    "parse_mode": "HTML",
                },
            )
            return

        video_id, competition, match_title = parts[0], parts[1], parts[2]
        res = requests.post(
            f"{SUPABASE_URL}/rest/v1/live_streams",
            headers={**SB_HEADERS, "Prefer": "return=minimal"},
            json={
                "title": match_title,
                "competition": competition,
                "stream_type": "youtube",
                "youtube_id": video_id,
                "broadcaster_name": "YouTube Live",
                "is_live": True,
                "sort_order": 0,
            },
            timeout=15,
        )
        if res.ok:
            tg_call(
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": f"✅ Live stream added:\n<b>{match_title}</b> ({competition})",
                    "parse_mode": "HTML",
                },
            )
        else:
            tg_call("sendMessage", {"chat_id": chat_id, "text": f"❌ Supabase error: {res.text}"})

    elif text.startswith("/clearstreams"):
        requests.patch(
            f"{SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true",
            headers={**SB_HEADERS, "Prefer": "return=minimal"},
            json={"is_live": False},
            timeout=15,
        )
        tg_call("sendMessage", {"chat_id": chat_id, "text": "🧹 Active live streams turned off."})

    elif text.startswith("/setsponsor"):
        raw = text.replace("/setsponsor", "", 1).strip()
        parts = [p.strip() for p in raw.split("|")]
        if len(parts) < 2 or not parts[0]:
            tg_call(
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": "Usage:\n<code>/setsponsor Get ViralHook AI Prompts | https://yourlink.com</code>",
                    "parse_mode": "HTML",
                },
            )
            return

        sponsor_text, sponsor_url = parts[0], parts[1]
        res = requests.patch(
            f"{SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true",
            headers={**SB_HEADERS, "Prefer": "return=representation"},
            json={"sponsor_text": sponsor_text, "sponsor_url": sponsor_url},
            timeout=15,
        )
        updated = res.json() if res.ok else []
        if not updated:
            requests.post(
                f"{SUPABASE_URL}/rest/v1/live_streams",
                headers={**SB_HEADERS, "Prefer": "return=minimal"},
                json={
                    "title": "FIFA+ Live Matches & Full Replays",
                    "competition": "Global Football • Free",
                    "stream_type": "external",
                    "external_url": "https://www.plus.fifa.com/",
                    "broadcaster_name": "FIFA+ Official",
                    "sponsor_text": sponsor_text,
                    "sponsor_url": sponsor_url,
                    "is_live": True,
                    "sort_order": 1,
                },
                timeout=15,
            )
        tg_call("sendMessage", {"chat_id": chat_id, "text": f"⭐ Live TV sponsor updated:\n{sponsor_text}"})

    elif text.startswith("/clearsponsor"):
        requests.patch(
            f"{SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true",
            headers={**SB_HEADERS, "Prefer": "return=minimal"},
            json={"sponsor_text": None, "sponsor_url": None},
            timeout=15,
        )
        tg_call("sendMessage", {"chat_id": chat_id, "text": "🧹 Live TV sponsor banner removed."})

    elif text.startswith("/poll"):
        raw = text.replace("/poll", "", 1).strip()
        parts = [p.strip() for p in raw.split("|") if p.strip()]
        if len(parts) < 3:
            tg_call(
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": "Usage:\n<code>/poll Who wins tonight? | Home Win | Draw | Away Win</code>",
                    "parse_mode": "HTML",
                },
            )
            return
        tg_call(
            "sendPoll",
            {
                "chat_id": CHANNEL_ID,
                "question": parts[0][:300],
                "options": parts[1:10],
                "is_anonymous": True,
            },
        )
        tg_call("sendMessage", {"chat_id": chat_id, "text": "📊 Poll posted to channel!"})


def process_updates():
    updates_resp = tg_call("getUpdates", {"timeout": 5, "allowed_updates": ["message"]})
    updates = updates_resp.get("result", [])
    if not updates:
        print("No new bot updates.")
        return

    max_update_id = 0
    for upd in updates:
        max_update_id = max(max_update_id, upd["update_id"])
        msg = upd.get("message")
        if not msg or "text" not in msg:
            continue

        chat_id = msg["chat"]["id"]
        text = msg["text"].strip()

        if text.startswith("/start"):
            parts = text.split(maxsplit=1)
            arg = parts[1].strip() if len(parts) > 1 else ""
            handle_start(msg, arg)
        elif text.startswith(("/stats", "/addstream", "/clearstreams", "/setsponsor", "/clearsponsor", "/poll")):
            handle_admin_command(chat_id, text)
        elif text.startswith("/invite"):
            clean_bot = BOT_USERNAME or "PulseFeedNG_bot"
            ref_link = f"https://t.me/{clean_bot}?start=ref_{chat_id}"
            tg_call(
                "sendMessage",
                {
                    "chat_id": chat_id,
                    "text": f"Share this invite link to bring friends into our channel:\n<code>{ref_link}</code>",
                    "parse_mode": "HTML",
                    "reply_markup": build_welcome_markup(chat_id),
                },
            )

    if max_update_id:
        tg_call("getUpdates", {"offset": max_update_id + 1, "timeout": 1})


if __name__ == "__main__":
    process_updates()
