"""Diagnose: Geraete und Zuordnungen."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import CONF_TYPE
from .roles import DEVICE_TYPES
from .source import device_entities


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, Any]:
    """Optionen und Unterkonfigurationen (enthalten keine Geheimnisse)."""
    return {
        "options": dict(entry.options),
        "devices": [
            {
                "title": sub.title,
                "unique_id": sub.unique_id,
                "data": dict(sub.data),
                "missing": [
                    e for e in sub.data.get("entities", {}).values() if hass.states.get(e) is None
                ],
                # was das Dashboard tatsaechlich nutzt (verschwundene Entitaeten ersetzt)
                "effective": (
                    device_entities(hass, DEVICE_TYPES[sub.data[CONF_TYPE]], dict(sub.data))
                    if sub.data.get(CONF_TYPE) in DEVICE_TYPES
                    else {}
                ),
            }
            for sub in entry.subentries.values()
        ],
    }
