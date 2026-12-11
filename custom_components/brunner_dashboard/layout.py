"""Gestaltung aus dem Expertenmodus: Reihenfolge, Breite, Sichtbarkeit und Farben der Karten.

Gespeichert in .storage/brunner_dashboard.layout, damit alle Browser und Handys dieselbe Seite
sehen. Aufbau:

    {
      "show_empty": false,                       # Geraete ohne Werte trotzdem zeigen
      "theme": {"accent": "#c8102e", ...},       # Vorgaben fuer alle Karten (+ page_bg, temp_*)
      "cards": {"<sicht>/<karte>": {"hidden": bool, "width": 6, "title": "...", "icon": "mdi:..",
                                    "hide_title": bool, "style": {...}, "config": {...}}},
      "order": {"<sicht>": ["<karte>", ...]},
      "custom": {"<sicht>": [{"id": "eigen-...", "config": {...}}]}
    }
"""

from __future__ import annotations

import json
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN

STORAGE_KEY = f"{DOMAIN}.layout"
STORAGE_VERSION = 1
DATA_LAYOUT = f"{DOMAIN}_layout"

MAX_BYTES = 256_000
WIDTHS = (3, 4, 6, 8, 9, 12)

# Gestaltungswerte: Farben (auch Verlauf, var(--x)) oder Zahlen. Nur harmlose Zeichen,
# damit nichts ausser einem CSS-Wert hineinkommt.
_CSS_VALUE = re.compile(r"^[#\w\s(),.%+\-/]{1,200}$")
_KEY = re.compile(r"^[\w\-./|:+]{1,200}$")
STYLE_KEYS = {
    "accent", "accent2", "bg", "text", "text2", "tile", "divider", "icon", "border_color",
    "page_bg", "temp_cold", "temp_mid", "temp_warm", "temp_hot",
}
STYLE_NUMBERS = {
    "radius": (0, 40), "border_width": (0, 8), "font": (60, 200), "padding": (0, 48), "tiles": (70, 200),
}
# Groesse je Kachel: {"<kachel-schluessel>": Prozent}
_TILE_KEY = re.compile(r"^[a-z0-9-]{1,40}$")
TILE_SIZE_RANGE = (50, 250)
TILE_SIZE_MAX = 60
STYLE_CHOICES = {"shadow": ("default", "none", "soft", "strong"), "look": ("ha", "brunner")}


class LayoutError(ValueError):
    """Ungueltige Gestaltung."""


def _style(raw: Any) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if not isinstance(raw, dict):
        return out
    for key, val in raw.items():
        if key in STYLE_KEYS and isinstance(val, str) and val and _CSS_VALUE.match(val):
            out[key] = val.strip()
        elif key in STYLE_NUMBERS and isinstance(val, (int, float)) and not isinstance(val, bool):
            lo, hi = STYLE_NUMBERS[key]
            out[key] = max(lo, min(hi, float(val)))
        elif key in STYLE_CHOICES and val in STYLE_CHOICES[key]:
            out[key] = val
        elif key == "tile_sizes" and isinstance(val, dict):
            lo, hi = TILE_SIZE_RANGE
            sizes = {
                k: max(lo, min(hi, float(v)))
                for k, v in list(val.items())[:TILE_SIZE_MAX]
                if isinstance(k, str) and _TILE_KEY.match(k)
                and isinstance(v, (int, float)) and not isinstance(v, bool)
            }
            if sizes:
                out[key] = sizes
    return out


def _card(raw: Any) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if not isinstance(raw, dict):
        return out
    if raw.get("hidden"):
        out["hidden"] = True
    if raw.get("hide_title"):
        out["hide_title"] = True
    if raw.get("width") in WIDTHS:
        out["width"] = int(raw["width"])
    for key in ("title", "icon"):
        if isinstance(raw.get(key), str) and raw[key].strip():
            out[key] = raw[key].strip()[:120]
    style = _style(raw.get("style"))
    if style:
        out["style"] = style
    if isinstance(raw.get("config"), dict) and raw["config"]:
        out["config"] = raw["config"]
    return out


def clean_layout(raw: Any) -> dict[str, Any]:
    """Gestaltung pruefen und auf bekannte Felder beschraenken."""
    if not isinstance(raw, dict):
        raise LayoutError("Gestaltung muss ein Objekt sein")
    if len(json.dumps(raw)) > MAX_BYTES:
        raise LayoutError("Gestaltung ist zu groß")
    out: dict[str, Any] = {"show_empty": bool(raw.get("show_empty", False))}
    theme = _style(raw.get("theme"))
    if theme:
        out["theme"] = theme
    cards = {
        key: card
        for key, val in (raw.get("cards") or {}).items()
        if isinstance(key, str) and _KEY.match(key) and (card := _card(val))
    }
    if cards:
        out["cards"] = cards
    order = {
        view: [k for k in ids if isinstance(k, str) and _KEY.match(k)][:200]
        for view, ids in (raw.get("order") or {}).items()
        if isinstance(view, str) and _KEY.match(view) and isinstance(ids, list)
    }
    if order:
        out["order"] = order
    custom: dict[str, list[dict[str, Any]]] = {}
    for view, items in (raw.get("custom") or {}).items():
        if not (isinstance(view, str) and _KEY.match(view) and isinstance(items, list)):
            continue
        good = [
            {"id": it["id"], "config": it["config"]}
            for it in items
            if isinstance(it, dict)
            and isinstance(it.get("id"), str)
            and _KEY.match(it["id"])
            and isinstance(it.get("config"), dict)
            and isinstance(it["config"].get("type"), str)
        ]
        if good:
            custom[view] = good[:50]
    if custom:
        out["custom"] = custom
    return out


async def async_load_layout(hass: HomeAssistant) -> None:
    """Gespeicherte Gestaltung laden (einmal beim Start)."""
    store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    data = await store.async_load() or {}
    try:
        data = clean_layout(data)
    except LayoutError:
        data = {}
    hass.data[DATA_LAYOUT] = {"store": store, "data": data}


def get_layout(hass: HomeAssistant) -> dict[str, Any]:
    return (hass.data.get(DATA_LAYOUT) or {}).get("data", {})


async def async_save_layout(hass: HomeAssistant, raw: Any) -> dict[str, Any]:
    data = clean_layout(raw)
    holder = hass.data[DATA_LAYOUT]
    holder["data"] = data
    await holder["store"].async_save(data)
    return data
