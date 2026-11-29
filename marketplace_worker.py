import os
import requests
from datetime import datetime, timezone, timedelta
from supabase import create_client, Client

SUPABASE_URL = (os.environ.get("SUPABASE_URL") or "").strip()
SUPABASE_KEY = (os.environ.get("SUPABASE_KEY") or "").strip()
TELEGRAM_BOT_TOKEN = (os.environ.get("TELEGRAM_BOT_TOKEN") or "").strip()
TELEGRAM_CHANNEL_ID = (os.environ.get("TELEGRAM_CHANNEL_ID") or "").strip()

FALLBACK_IMAGE = "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800"


def get_supabase_client() -> Client:
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise RuntimeError("Missing SUPABASE_URL or SUPABASE_KEY environment variables.")
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def get_next_product(supabase: Client):
    # 1. Look for products that have NEVER been broadcasted
    unbroadcasted = (
        supabase.table("marketplace_products")
        .select("*")
        .eq("broadcasted", False)
        .limit(1)
        .execute()
    )

    if unbroadcasted.data:
        return unbroadcasted.data[0]

    # 2. If all products have been posted once, recycle the oldest one ONLY if > 7 days old
    seven_days_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    recyclable = (
        supabase.table("marketplace_products")
        .select("*")
        .lt("last_broadcasted", seven_days_ago)
        .order("last_broadcasted", desc=False)
        .limit(1)
        .execute()
    )

    if recyclable.data:
        return recyclable.data[0]

    return None


def send_telegram_drop(product):
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHANNEL_ID:
        print("[TG] Credentials not configured; skipping Telegram send.")
        return None

    title = str(product.get("title") or "Premium AI & SaaS Tool").strip()
    price = float(product.get("price_value") or 0)
    link = str(product.get("seller_contact") or "").strip()
    image_url = str(product.get("image_url") or "").strip() or FALLBACK_IMAGE

    caption = (
        f"🚀 <b>NEW DIGITAL ASSET & SOFTWARE DROP</b> 🚀\n\n"
        f"📦 <b>{title}</b>\n"
        f"💰 <b>Price:</b> ${price:,.2f} (Instant Digital Delivery)\n\n"
        f"🔥 Instant digital delivery. Scale your workflow or business instantly.\n\n"
        f"👉 <b>Get Access Here:</b> {link}\n\n"
        f"#DigitalProducts #AITools #USDeals #SaaS"
    )

    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendPhoto"
    payload = {
        "chat_id": TELEGRAM_CHANNEL_ID,
        "photo": image_url,
        "caption": caption,
        "parse_mode": "HTML",
    }

    response = requests.post(url, json=payload, timeout=20)

    # Fallback if image URL fails to load on Telegram servers
    if not response.ok and image_url != FALLBACK_IMAGE:
        payload["photo"] = FALLBACK_IMAGE
        response = requests.post(url, json=payload, timeout=20)

    if response.ok:
        return response.json()

    msg_res = requests.post(
        f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage",
        json={
            "chat_id": TELEGRAM_CHANNEL_ID,
            "text": caption,
            "parse_mode": "HTML",
            "disable_web_page_preview": False,
        },
        timeout=15,
    )
    msg_res.raise_for_status()
    return msg_res.json()


def run():
    supabase = get_supabase_client()
    product = get_next_product(supabase)
    if not product:
        print("No eligible products due for broadcast right now (all active items posted within 7 days). Skipping.")
        return

    product_id = product["id"]
    print(f"Broadcasting: {product.get('title')} (ID: {product_id})")

    send_telegram_drop(product)

    now_iso = datetime.now(timezone.utc).isoformat()
    update_res = (
        supabase.table("marketplace_products")
        .update({
            "broadcasted": True,
            "last_broadcasted": now_iso,
        })
        .eq("id", product_id)
        .execute()
    )

    if not update_res.data:
        raise RuntimeError(f"CRITICAL: Failed to update broadcast status in Supabase for ID {product_id}.")

    print("Broadcast sent and locked in Supabase successfully.")


if __name__ == "__main__":
    run()
