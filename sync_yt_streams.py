import os
import requests

YOUTUBE_API_KEY = os.environ["YOUTUBE_API_KEY"]

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
if SUPABASE_URL.endswith("/rest/v1"):
    SUPABASE_URL = SUPABASE_URL[: -len("/rest/v1")]

SUPABASE_SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]

MAX_STREAMS = 2

EUROPEAN_QUERIES = [
    "premier league live",
    "champions league live",
    "la liga serie a bundesliga live",
]

EUROPEAN_KEYWORDS = (
    "premier league",
    "champions league",
    "europa league",
    "conference league",
    "la liga",
    "serie a",
    "bundesliga",
    "ligue 1",
    "uefa",
    "fa cup",
    "carabao cup",
    "efl",
)

EXCLUDED_TERMS = (
    "watch along",
    "watchalong",
    "reaction",
    "podcast",
    "ea fc",
    "fc 25",
    "fc 26",
    "fifa",
    "efootball",
    "pes",
    "cricket",
    "t10",
    "ipl",
    "kabaddi",
    "clicnscores",
    "standings",
    "score updates",
    "real-time updates",
    "live score",
    "[live score]",
    "afc",
    "viettel",
    "persib",
    "karanjia",
    "ranchi",
    "ratu",
    "tournament",
)


def search_live_video_ids(query: str, max_results: int = 6) -> list[str]:
    resp = requests.get(
        "https://www.googleapis.com/youtube/v3/search",
        params={
            "key": YOUTUBE_API_KEY,
            "part": "snippet",
            "q": query,
            "type": "video",
            "eventType": "live",
            "videoCategoryId": "17",
            "videoEmbeddable": "true",
            "relevanceLanguage": "en",
            "order": "viewCount",
            "maxResults": max_results,
        },
        timeout=15,
    )
    if not resp.ok:
        raise RuntimeError(f"YouTube search {resp.status_code}: {resp.text}")
    items = resp.json().get("items", [])
    return [item["id"]["videoId"] for item in items if item.get("id", {}).get("videoId")]


def get_embeddable_live_videos(video_ids: list[str]) -> list[dict]:
    if not video_ids:
        return []
    resp = requests.get(
        "https://www.googleapis.com/youtube/v3/videos",
        params={
            "key": YOUTUBE_API_KEY,
            "part": "snippet,status,liveStreamingDetails",
            "id": ",".join(dict.fromkeys(video_ids)),
        },
        timeout=15,
    )
    if not resp.ok:
        raise RuntimeError(f"YouTube videos {resp.status_code}: {resp.text}")
    results = []
    for item in resp.json().get("items", []):
        snippet = item.get("snippet", {})
        status = item.get("status", {})
        title = snippet.get("title", "European Football Live").strip()
        title_lower = title.lower()

        if any(term in title_lower for term in EXCLUDED_TERMS):
            continue

        if snippet.get("liveBroadcastContent") == "live" and status.get("embeddable") is True:
            is_euro = any(kw in title_lower for kw in EUROPEAN_KEYWORDS)
            is_fixture = " vs " in title_lower or " v " in title_lower
            score = (0 if is_euro else 5) + (0 if is_fixture else 2)
            results.append(
                {
                    "id": f"yt-{item['id']}",
                    "title": title[:120],
                    "competition": snippet.get("channelTitle", "European Football")[:80],
                    "stream_type": "youtube",
                    "youtube_id": item["id"],
                    "is_live": True,
                    "sort_order": score,
                }
            )
    results.sort(key=lambda r: r["sort_order"])
    return results


def deactivate_stale_yt_streams(active_ids: set[str]) -> None:
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }
    resp = requests.get(
        f"{SUPABASE_URL}/rest/v1/live_streams?is_live=eq.true&select=id",
        headers=headers,
        timeout=15,
    )
    if not resp.ok:
        raise RuntimeError(f"Supabase GET {resp.status_code}: {resp.text}")
    existing_ids = {
        row["id"]
        for row in resp.json()
        if isinstance(row.get("id"), str) and row["id"].startswith("yt-")
    }
    stale_ids = sorted(existing_ids - active_ids)
    for stale_id in stale_ids:
        patch_resp = requests.patch(
            f"{SUPABASE_URL}/rest/v1/live_streams?id=eq.{stale_id}",
            headers=headers,
            json={"is_live": False},
            timeout=15,
        )
        if not patch_resp.ok:
            raise RuntimeError(f"Supabase PATCH {patch_resp.status_code}: {patch_resp.text}")


def upsert_live_streams(rows: list[dict]) -> None:
    if not rows:
        return
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/live_streams?on_conflict=id",
        headers=headers,
        json=rows,
        timeout=15,
    )
    if not resp.ok:
        raise RuntimeError(f"Supabase UPSERT {resp.status_code}: {resp.text}")


def main() -> None:
    collected_ids: list[str] = []
    for q in EUROPEAN_QUERIES:
        collected_ids.extend(search_live_video_ids(q, max_results=6))

    live_rows = get_embeddable_live_videos(collected_ids)[:MAX_STREAMS]
    active_ids = {row["id"] for row in live_rows}
    deactivate_stale_yt_streams(active_ids)
    upsert_live_streams(live_rows)
    print(f"Synced {len(live_rows)} European live YouTube streams.")


if __name__ == "__main__":
    main()
