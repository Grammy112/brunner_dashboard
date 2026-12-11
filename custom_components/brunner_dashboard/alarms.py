"""Alarmgrenzen der Kacheln als Schwellwert-Helfer (Integration "threshold") von Home Assistant.

Das Dashboard speichert selbst nichts: jede Grenze ist ein normaler Helfer unter
Einstellungen > Geraete & Dienste > Helfer. Angelegt und geaendert wird ueber die
Konfigurations- bzw. Optionsablaeufe des Helfers, damit dessen eigene Pruefungen greifen.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er

THRESHOLD = "threshold"


class AlarmError(Exception):
    """Grenze konnte nicht gesetzt werden."""


def _num(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        return float(v)
    except (TypeError, ValueError) as err:
        raise AlarmError(f"Keine Zahl: {v}") from err


def list_alarms(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Alle Schwellwert-Helfer mit Quelle, Grenzen und Alarm-Entitaet."""
    reg = er.async_get(hass)
    out = []
    for entry in hass.config_entries.async_entries(THRESHOLD):
        opt = {**entry.data, **entry.options}
        ents = er.async_entries_for_config_entry(reg, entry.entry_id)
        out.append(
            {
                "entry_id": entry.entry_id,
                "title": entry.title,
                "entity_id": opt.get("entity_id"),
                "lower": opt.get("lower"),
                "upper": opt.get("upper"),
                "hysteresis": opt.get("hysteresis", 0),
                "alarm_entity": ents[0].entity_id if ents else None,
                "disabled": entry.disabled_by is not None,
            }
        )
    return out


def _fit(result: dict[str, Any], data: dict[str, Any]) -> dict[str, Any]:
    """Nur Felder schicken, die das Formular dieser HA-Version kennt (leere weglassen)."""
    schema = result.get("data_schema")
    keys = {str(k) for k in schema.schema} if schema is not None else set(data)
    return {k: v for k, v in data.items() if k in keys and v is not None}


def _check(result: dict[str, Any]) -> None:
    if result.get("type") == FlowResultType.FORM and result.get("errors"):
        err = next(iter(result["errors"].values()))
        if err == "need_lower_upper":
            raise AlarmError("Mindestens eine Grenze (unten oder oben) angeben.")
        raise AlarmError(f"Helfer abgelehnt: {err}")
    if result.get("type") not in (FlowResultType.CREATE_ENTRY,):
        raise AlarmError(f"Unerwartete Antwort des Helfers: {result.get('type')}")


async def async_set_alarm(hass: HomeAssistant, msg: dict[str, Any]) -> dict[str, Any]:
    """Grenze anlegen (ohne entry_id) oder aendern (mit entry_id)."""
    entity_id = msg["entity_id"]
    if entity_id not in hass.states.async_entity_ids():
        raise AlarmError(f"Entität {entity_id} gibt es nicht.")
    lower, upper = _num(msg.get("lower")), _num(msg.get("upper"))
    if lower is None and upper is None:
        raise AlarmError("Mindestens eine Grenze (unten oder oben) angeben.")
    if lower is not None and upper is not None and lower >= upper:
        raise AlarmError("Die untere Grenze muss kleiner als die obere sein.")
    hyst = _num(msg.get("hysteresis")) or 0.0
    if hyst < 0:
        raise AlarmError("Die Hysterese darf nicht negativ sein.")
    data = {"entity_id": entity_id, "lower": lower, "upper": upper, "hysteresis": hyst}

    entry_id = msg.get("entry_id")
    if entry_id:
        entry = hass.config_entries.async_get_entry(entry_id)
        if entry is None or entry.domain != THRESHOLD:
            raise AlarmError("Diesen Helfer gibt es nicht mehr.")
        flow = hass.config_entries.options
        res = await flow.async_init(entry_id)
        res = await flow.async_configure(res["flow_id"], _fit(res, data))
        _check(res)
        name = (msg.get("name") or "").strip()
        if name and name != entry.title:
            hass.config_entries.async_update_entry(entry, title=name)
    else:
        name = (msg.get("name") or "").strip() or f"{entity_id} Alarm"
        flow = hass.config_entries.flow
        res = await flow.async_init(THRESHOLD, context={"source": "user"})
        if res.get("type") != FlowResultType.FORM:
            raise AlarmError("Der Schwellwert-Helfer ist nicht verfügbar.")
        res = await flow.async_configure(res["flow_id"], _fit(res, {"name": name, **data}))
        _check(res)
        entry_id = res["result"].entry_id
    return next((a for a in list_alarms(hass) if a["entry_id"] == entry_id), {"entry_id": entry_id})


async def async_delete_alarm(hass: HomeAssistant, entry_id: str) -> None:
    """Nur Schwellwert-Helfer duerfen hierueber geloescht werden."""
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or entry.domain != THRESHOLD:
        raise AlarmError("Diesen Helfer gibt es nicht.")
    await hass.config_entries.async_remove(entry_id)
