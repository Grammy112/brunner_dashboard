"""Pufferspeicher-Ausstattung: Anzahl, Groesse, Anschlussart und eigene Fuehler weiterer Speicher.

Gespeichert in der Unterkonfiguration des Geraets (wie das Pelletlager). Brunner bietet den Systemspeicher
mit 750, 1000, 1500 und 2000 Litern an; ein Standardspeicher gleicher Groesse verdoppelt das Volumen
(Parallelschaltung, 4 x DN 32). Ab drei Speichern Stern- oder Tichelmann-Anschluss.
"""

from __future__ import annotations

import re
from typing import Any

CONF_PUFFER = "puffer"

PUFFER_SIZES = (750, 1000, 1500, 2000)
PUFFER_LAYOUTS = ("kommunizierend", "stern", "tichelmann")
PUFFER_MAX = 3
PUFFER_POSITIONS = ("oben", "mitte", "unten")
DEFAULT_T_EMPTY = 30
DEFAULT_T_FULL = 85

_ENTITY = re.compile(r"^sensor\.[a-z0-9_]+$")


class PufferError(ValueError):
    """Ungueltige Puffer-Einstellung."""


def _int(raw: Any, lo: int, hi: int, what: str) -> int:
    try:
        val = int(round(float(raw)))
    except (TypeError, ValueError) as err:
        raise PufferError(f"{what}: keine Zahl.") from err
    if not lo <= val <= hi:
        raise PufferError(f"{what}: erlaubt {lo} bis {hi}.")
    return val


def clean_puffer(raw: Any) -> dict[str, Any]:
    """Einstellung pruefen und auf bekannte Felder beschraenken."""
    if not isinstance(raw, dict):
        raise PufferError("Ungültige Puffer-Einstellung.")
    count = _int(raw.get("anzahl", 1), 1, PUFFER_MAX, "Anzahl Speicher")
    liters_raw = raw.get("liter") or []
    if not isinstance(liters_raw, list) or not liters_raw:
        raise PufferError("Speichergröße fehlt.")
    liters = [_int(v, 100, 10000, f"Speicher {i + 1}") for i, v in enumerate(liters_raw[:count])]
    while len(liters) < count:  # weitere Speicher ohne Angabe: gleich gross wie der Systemspeicher
        liters.append(liters[0])
    layout = raw.get("anschluss") or "kommunizierend"
    if layout not in PUFFER_LAYOUTS:
        raise PufferError(f"Unbekannte Anschlussart „{layout}“.")
    t_empty = _int(raw.get("t_leer", DEFAULT_T_EMPTY), 10, 60, "Temperatur leer")
    t_full = _int(raw.get("t_voll", DEFAULT_T_FULL), 40, 95, "Temperatur voll")
    if t_full < t_empty + 10:
        raise PufferError("„Voll“ muss mindestens 10 °C über „leer“ liegen.")
    sensors: dict[str, dict[str, str]] = {}
    for key, pos_map in (raw.get("fuehler") or {}).items():
        if key not in ("2", "3") or int(key) > count or not isinstance(pos_map, dict):
            continue
        clean = {}
        for pos in PUFFER_POSITIONS:
            eid = str(pos_map.get(pos) or "").strip()
            if not eid:
                continue
            if not _ENTITY.match(eid):
                raise PufferError(f"Speicher {key}, Fühler {pos}: ungültige Entität „{eid}“.")
            clean[pos] = eid
        if clean:
            sensors[key] = clean
    out: dict[str, Any] = {"anzahl": count, "liter": liters, "anschluss": layout, "t_leer": t_empty, "t_voll": t_full}
    if sensors:
        out["fuehler"] = sensors
    return out


def puffer_settings(data: dict[str, Any]) -> dict[str, Any] | None:
    """Gespeicherte Einstellung eines Geraets, None = nicht eingerichtet."""
    raw = data.get(CONF_PUFFER)
    if not raw:
        return None
    try:
        return clean_puffer(raw)
    except PufferError:
        return None


def puffer_options() -> dict[str, Any]:
    """Auswahl fuer den Dialog im Dashboard."""
    return {
        "sizes": list(PUFFER_SIZES),
        "layouts": list(PUFFER_LAYOUTS),
        "max": PUFFER_MAX,
        "t_leer": DEFAULT_T_EMPTY,
        "t_voll": DEFAULT_T_FULL,
    }
