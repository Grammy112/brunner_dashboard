"""Eigene Karten aus Brunner Studio.

Gespeichert in .storage/brunner_dashboard.designs. Eine Karte:

    {
      "id": "k-1a2b3c", "title": "Heizzentrale kompakt", "icon": "mdi:fire", "columns": 4,
      "blocks": [
        {"id": "b1", "type": "text", "text": "Heizzentrale", "size": "l", "span": 4},
        {"id": "b2", "type": "gauge", "entity": "sensor.druck", "label": "Druck", "icon": "mdi:gauge",
         "color": "#1e88e5", "min": 0, "max": 3, "decimals": 1, "span": 1},
        {"id": "b3", "type": "switch", "entity": "switch.hk1", "label": "Heizkreis 1", "span": 2}
      ]
    }

Dargestellt wird sie mit der Karte custom:brunner-design-card (design: <id>), in der
Brunner-Seitenleiste und in jedem Home-Assistant-Dashboard.
"""

from __future__ import annotations

import re
import secrets
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN

STORAGE_KEY = f"{DOMAIN}.designs"
STORAGE_VERSION = 1
DATA_DESIGNS = f"{DOMAIN}_designs"

MAX_DESIGNS = 100
MAX_BLOCKS = 60
MAX_COLUMNS = 6
BLOCK_TYPES = ("tile", "gauge", "bar", "thermo", "switch", "step", "pump", "flame", "text")
TEXT_SIZES = ("s", "m", "l")

_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")
_ENTITY = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")
_ICON = re.compile(r"^[a-z0-9-]+:[a-z0-9-]+$")
_COLOR = re.compile(r"^(#[0-9a-fA-F]{3,8}|var\(--[a-z0-9-]+\))$")


class DesignError(ValueError):
    """Ungueltige Karte (Text fuer den Benutzer)."""


def _text(raw: Any, limit: int) -> str:
    return str(raw or "").strip()[:limit]


def _num(raw: Any) -> float | None:
    if raw in (None, ""):
        return None
    try:
        val = float(str(raw).replace(",", "."))
    except ValueError as err:
        raise DesignError(f"Keine Zahl: {raw}") from err
    if val != val or abs(val) > 1e9:  # NaN / unsinnig gross
        raise DesignError(f"Zahl außerhalb des Bereichs: {raw}")
    return val


def _block(raw: Any, columns: int, index: int) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise DesignError(f"Baustein {index + 1} ist ungültig.")
    kind = raw.get("type")
    if kind not in BLOCK_TYPES:
        raise DesignError(f"Baustein {index + 1}: unbekannte Art „{kind}“.")
    bid = str(raw.get("id") or f"b{index + 1}")
    if not _ID.match(bid):
        raise DesignError(f"Baustein {index + 1}: ungültige ID.")
    try:
        span = int(raw.get("span") or 1)
    except (TypeError, ValueError):
        span = 1
    out: dict[str, Any] = {"id": bid, "type": kind, "span": max(1, min(columns, span))}
    if kind == "text":
        out["text"] = _text(raw.get("text"), 120)
        out["size"] = raw.get("size") if raw.get("size") in TEXT_SIZES else "m"
        return out
    entity = str(raw.get("entity") or "").strip()
    if entity and not _ENTITY.match(entity):
        raise DesignError(f"Baustein {index + 1}: ungültige Entität „{entity}“.")
    out["entity"] = entity
    if label := _text(raw.get("label"), 60):
        out["label"] = label
    icon = str(raw.get("icon") or "").strip()
    if icon:
        if not _ICON.match(icon):
            raise DesignError(f"Baustein {index + 1}: ungültiges Symbol „{icon}“.")
        out["icon"] = icon
    if kind in ("tile", "gauge", "bar", "thermo", "pump", "flame"):
        color = str(raw.get("color") or "").strip()
        if color:
            if not _COLOR.match(color):
                raise DesignError(f"Baustein {index + 1}: ungültige Farbe „{color}“.")
            out["color"] = color
        lo, hi = _num(raw.get("min")), _num(raw.get("max"))
        if lo is not None and hi is not None and lo >= hi:
            raise DesignError(f"Baustein {index + 1}: Minimum muss kleiner als Maximum sein.")
        if lo is not None:
            out["min"] = lo
        if hi is not None:
            out["max"] = hi
        dec = raw.get("decimals")
        if dec not in (None, ""):
            try:
                out["decimals"] = max(0, min(3, int(dec)))
            except (TypeError, ValueError) as err:
                raise DesignError(f"Baustein {index + 1}: Nachkommastellen 0 bis 3.") from err
    return out


def clean_design(raw: Any) -> dict[str, Any]:
    """Karte pruefen und auf bekannte Felder beschraenken."""
    if not isinstance(raw, dict):
        raise DesignError("Ungültige Karte.")
    did = str(raw.get("id") or "").strip()
    if not did:
        did = f"k-{secrets.token_hex(3)}"
    if not _ID.match(did):
        raise DesignError("Ungültige Karten-ID.")
    title = _text(raw.get("title"), 80)
    try:
        columns = max(1, min(MAX_COLUMNS, int(raw.get("columns") or 4)))
    except (TypeError, ValueError):
        columns = 4
    blocks = raw.get("blocks") or []
    if not isinstance(blocks, list):
        raise DesignError("Bausteine müssen eine Liste sein.")
    if len(blocks) > MAX_BLOCKS:
        raise DesignError(f"Höchstens {MAX_BLOCKS} Bausteine je Karte.")
    out_blocks = [_block(b, columns, i) for i, b in enumerate(blocks)]
    ids = [b["id"] for b in out_blocks]
    if len(set(ids)) != len(ids):
        raise DesignError("Baustein-IDs sind doppelt.")
    out: dict[str, Any] = {"id": did, "title": title, "columns": columns, "blocks": out_blocks}
    icon = str(raw.get("icon") or "").strip()
    if icon:
        if not _ICON.match(icon):
            raise DesignError(f"Ungültiges Symbol „{icon}“.")
        out["icon"] = icon
    return out


async def async_load_designs(hass: HomeAssistant) -> None:
    store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    data = await store.async_load() or {}
    hass.data[DATA_DESIGNS] = {"store": store, "designs": dict(data.get("designs") or {})}


def get_designs(hass: HomeAssistant) -> list[dict[str, Any]]:
    data = hass.data.get(DATA_DESIGNS) or {"designs": {}}
    return sorted(data["designs"].values(), key=lambda d: (d.get("title") or "").lower())


async def async_save_design(hass: HomeAssistant, raw: Any) -> dict[str, Any]:
    data = hass.data[DATA_DESIGNS]
    design = clean_design(raw)
    if design["id"] not in data["designs"] and len(data["designs"]) >= MAX_DESIGNS:
        raise DesignError(f"Höchstens {MAX_DESIGNS} eigene Karten.")
    data["designs"][design["id"]] = design
    await data["store"].async_save({"designs": data["designs"]})
    return design


async def async_delete_design(hass: HomeAssistant, design_id: str) -> None:
    data = hass.data[DATA_DESIGNS]
    if data["designs"].pop(design_id, None) is None:
        raise DesignError("Karte nicht gefunden.")
    await data["store"].async_save({"designs": data["designs"]})
