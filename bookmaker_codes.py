import json
import os
import re
import requests

DTP_GLOBAL_PORTAL_URL = (
    os.environ.get("DTP_GLOBAL_PORTAL_URL", "https://dtp-global.github.io/").strip().rstrip("/")
    + "/"
)
BETLOY_API_KEY = os.environ.get("BETLOY_API_KEY", "").strip()
BETLOY_API_BASE = (
    os.environ.get("BETLOY_API_BASE", "https://api.betloy.com/v1").strip().rstrip("/")
)
BOOKMAKER_CODES_JSON = os.environ.get("BOOKMAKER_CODES_JSON", "").strip()

BOOKMAKER_REGISTRY = {
    "bet9ja": {
        "display_name": "Bet9ja",
        "betloy_slug": "bet9ja",
        "env_var": "BET9JA_BOOKING_CODE",
    },
    "sportybet": {
        "display_name": "SportyBet",
        "betloy_slug": "sportybet",
        "env_var": "SPORTYBET_BOOKING_CODE",
    },
    "1xbet": {
        "display_name": "1xBet",
        "betloy_slug": "1xbet",
        "env_var": "ONEXBET_BOOKING_CODE",
    },
    "msport": {
        "display_name": "MSport",
        "betloy_slug": "msport",
        "env_var": "MSPORT_BOOKING_CODE",
    },
}

_CONVERSION_CACHE: dict[tuple[str, str, str], str] = {}


def normalize_bookmaker_key(name: str) -> str:
    low = (name or "").strip().lower()
    if "bet9ja" in low:
        return "bet9ja"
    if "sporty" in low:
        return "sportybet"
    if "1xbet" in low or "one x" in low:
        return "1xbet"
    if "msport" in low or "m-sport" in low:
        return "msport"
    return "bet9ja"


def clean_code(code: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]", "", (code or "").strip()).upper()[:32]


def _load_configured_codes() -> dict[str, str]:
    codes: dict[str, str] = {}
    for key, meta in BOOKMAKER_REGISTRY.items():
        val = clean_code(os.environ.get(meta["env_var"], ""))
        if val:
            codes[key] = val

    if BOOKMAKER_CODES_JSON:
        try:
            parsed = json.loads(BOOKMAKER_CODES_JSON)
            if isinstance(parsed, dict):
                for k, v in parsed.items():
                    nk = normalize_bookmaker_key(str(k))
                    cv = clean_code(str(v or ""))
                    if cv:
                        codes[nk] = cv
        except Exception as exc:
            print(f"[BOOKER] BOOKMAKER_CODES_JSON parse skipped: {exc}")
    return codes


def _convert_via_betloy(seed_code: str, from_key: str, to_key: str) -> str:
    """Converts a single seed booking code to another bookmaker via Betloy API."""
    if not BETLOY_API_KEY or not seed_code or from_key == to_key:
        return ""

    cache_key = (seed_code, from_key, to_key)
    if cache_key in _CONVERSION_CACHE:
        return _CONVERSION_CACHE[cache_key]

    from_slug = BOOKMAKER_REGISTRY[from_key]["betloy_slug"]
    to_slug = BOOKMAKER_REGISTRY[to_key]["betloy_slug"]
    try:
        resp = requests.post(
            f"{BETLOY_API_BASE}/convert",
            headers={
                "Authorization": f"Bearer {BETLOY_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "code": seed_code,
                "from": from_slug,
                "to": to_slug,
            },
            timeout=20,
        )
        if not resp.ok:
            print(
                f"[BOOKER] Betloy {from_slug}->{to_slug} HTTP {resp.status_code}: {resp.text[:160]}"
            )
            _CONVERSION_CACHE[cache_key] = ""
            return ""

        payload = resp.json() if resp.text else {}
        data = payload.get("data") if isinstance(payload.get("data"), dict) else payload
        converted = clean_code(str(data.get("converted_code") or data.get("code") or ""))
        if converted:
            print(f"[BOOKER] Converted {from_slug} ({seed_code}) -> {to_slug} ({converted})")
        _CONVERSION_CACHE[cache_key] = converted
        return converted
    except Exception as exc:
        print(f"[BOOKER] Betloy request failed for {to_slug}: {exc}")
        _CONVERSION_CACHE[cache_key] = ""
        return ""


def resolve_bookmaker_codes(
    primary_bookmaker: str = "Bet9ja",
    seed_code: str = "",
    targets: list[str] | None = None,
) -> dict[str, dict]:
    """
    Resolves shop-ready booking codes across Bet9ja, SportyBet, 1xBet, and MSport:
    1. Uses explicit per-bookmaker secrets/inputs if present.
    2. Assigns `seed_code` to `primary_bookmaker`.
    3. If BETLOY_API_KEY is set and a seed code exists, converts it to the remaining bookmakers.
    """
    primary_key = normalize_bookmaker_key(primary_bookmaker)
    clean_seed = clean_code(seed_code)
    configured = _load_configured_codes()

    if clean_seed and primary_key not in configured:
        configured[primary_key] = clean_seed

    source_key = ""
    source_code = ""
    if primary_key in configured:
        source_key, source_code = primary_key, configured[primary_key]
    elif configured:
        source_key, source_code = next(iter(configured.items()))

    ordered_keys: list[str] = []
    for candidate in ([primary_key] + (targets or ["bet9ja", "sportybet", "1xbet", "msport"])):
        nk = normalize_bookmaker_key(candidate)
        if nk not in ordered_keys:
            ordered_keys.append(nk)

    results: dict[str, dict] = {}
    for key in ordered_keys:
        meta = BOOKMAKER_REGISTRY[key]
        code = configured.get(key, "")
        if not code and source_code and BETLOY_API_KEY:
            code = _convert_via_betloy(source_code, source_key, key)
        results[key] = {
            "name": meta["display_name"],
            "code": code,
        }

    return results


def format_booking_codes_block(resolved: dict[str, dict]) -> str:
    """Formats resolved booking codes into a clean text block branded for DTP Global."""
    lines = ["⚽ DTP Global Booking Codes"]
    for entry in resolved.values():
        name = entry.get("name", "Bookmaker")
        code = entry.get("code") or "—"
        lines.append(f"• {name}: {code}")
    lines.append(f"🌐 {DTP_GLOBAL_PORTAL_URL}")
    return "\n".join(lines)
