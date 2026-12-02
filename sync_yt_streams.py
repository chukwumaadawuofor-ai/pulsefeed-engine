import os
import requests

YOUTUBE_API_KEY = os.environ["YOUTUBE_API_KEY"]

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
if SUPABASE_URL.endswith("/rest/v1"):
    SUPABASE_URL = SUPABASE_URL[: -len("/rest/v1")]

SUPABASE_SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]

MAX_STREAMS = 3

MAJOR_QUERIES = [
    "arsenal chelsea liverpool manchester united live football",
    "manchester city real madrid barcelona champions league live",
    "premier league uefa champions league big match live",
]

MAJOR_CLUBS_AND_COMPETITIONS = (
    # Top English Clubs (Most watched in Nigeria)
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
    # Top European Giants
    "real madrid",
    "barcelona",
    "atletico madrid",
    "bayern munich",
    "bayern",
    "borussia dortmund",
    "dortmund",
    "paris saint-germain",
    "paris saint germain",
    "psg",
    "inter milan",
    "ac milan",
    "juventus",
    "napoli",
    # Major Competitions
    "premier league",
    "champions league",
    "europa league",
    "la liga",
    "serie a",
    "bundesliga",
    "fa cup",
    "carabao cup",
)

TOP_PRIORITY_CLUBS = (
    "chelsea",
    "manchester united",
    "man united",
    "man utd",
    "liverpool",
    "arsenal",
    "manchester city",
    "man city",
    "real madrid",
    "barcelona",
    "bayern",
    "psg",
    "inter",
    "ac milan",
    "juventus",
)

EXCLUDED_TERMS = (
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
    "batting",
    "bowling",
    "overs",
    "kabaddi",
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
    "clicnscores",
    "standings",
    "score updates",
    "real-time updates",
    "live score",
    "[live score]",
    "scores 24/7",
    "stats & tables",
    "stats",
    "tables",
    "table",
    "group ",
    "bekazzone",
    "viettel",
    "persib",
    "karanjia",
    "ranchi",
    "ratu",
    "tournament",
    "u18",
    "u19",
    "u21",
    "women",
)


def search_live_video_ids(query: str, max_results: int = 8) -> list[str]:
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
        title = snippet.get("title", "Major Football Live").strip()
        channel = snippet.get("channelTitle", "European Football").strip()
        combined_lower = f"{title} {channel}".lower()

        if any(term in combined_lower for term in EXCLUDED_TERMS):
            continue

        if not any(kw in combined_lower for kw in MAJOR_CLUBS_AND_COMPETITIONS):
            continue

        if snippet.get("liveBroadcastContent") == "live" and status.get("embeddable") is True:
            has_top_club = any(club in combined_lower for club in TOP_PRIORITY_CLUBS)
            is_fixture = " vs " in title.lower() or " v " in title.lower()
            if has_top_club and is_fixture:
                priority = 1
            elif has_top_club:
                priority = 2
            elif is_fixture:
                priority = 3
            else:
                priority = 5

            results.append(
                {
                    "id": f"yt-{item['id']}",
                    "title": title[:120],
                    "competition": channel[:80],
                    "stream_type": "youtube",
                    "youtube_id": item["id"],
                    "is_live": True,
                    "sort_order": priority,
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
    for q in MAJOR_QUERIES:
        collected_ids.extend(search_live_video_ids(q, max_results=8))

    live_rows = get_embeddable_live_videos(collected_ids)[:MAX_STREAMS]
    active_ids = {row["id"] for row in live_rows}
    deactivate_stale_yt_streams(active_ids)
    upsert_live_streams(live_rows)
    print(f"Synced {len(live_rows)} major European live football streams.")


if __name__ == "__main__":
    main()
