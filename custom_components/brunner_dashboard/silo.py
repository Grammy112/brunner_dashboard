"""Pelletlager: Einstellungen je Kessel und Umrechnung der Pelletzaehler.

Der Energiemanager meldet keinen Fuellstand des Lagers, nur verbrauchte Pellets. Der Sensor
"Pelletlager" (sensor.py) zaehlt deshalb ab einer Befuellung mit: Bestand = eingetragene Menge
minus Verbrauch seither. Diese Datei importiert nichts aus Home Assistant ausser Typen.
"""

from __future__ import annotations

import math
from typing import Any

from .const import (
    CONF_GROUP,
    CONF_SILO,
    CONF_SILO_KG,
    CONF_SILO_MODEL,
    CONF_SILO_SLOPES,
    CONF_SILO_TYPE,
    CONF_SILO_WARN,
    CONF_TYPE,
    DEFAULT_SILO_KG,
    DEFAULT_SILO_MODEL,
    DEFAULT_SILO_SLOPES,
    DEFAULT_SILO_TYPE,
    DEFAULT_SILO_WARN,
    CONF_KELLER,
    K_ANGLE,
    K_CALC,
    K_DENSITY,
    K_FILL,
    K_HEIGHT,
    K_LENGTH,
    K_SIDES,
    K_SLOPE,
    K_VOLUME,
    K_WIDTH,
    KELLER_DEFAULTS,
    KELLER_FREE_CM,
    SILO_NONE,
)
from .roles import (
    KELLER_SIDES,
    PELLET_FAMILIES,
    SILO_ALIASES,
    SILO_SLOPES,
    SILO_TYPES,
    SLOPES_TO_SIDES,
    TANK_MODELS,
    family,
)

# Zaehler fuer den Verbrauch, in dieser Reihenfolge bevorzugt (Jahreszaehler setzt am seltensten zurueck)
COUNTER_ROLES = ("pellets_jahr", "pellets_heute")
# mehr als so viel kg in einem Schritt ist ein Messfehler (z. B. Einheitenwechsel), kein Verbrauch
MAX_STEP_KG = 2000.0


def is_pellet(data: dict[str, Any]) -> bool:
    """Kessel, der Pellets verfeuert (oder ohne Quelle angelegt wurde)."""
    if data.get(CONF_TYPE) != "kessel":
        return False
    group = data.get(CONF_GROUP)
    return group is None or family(group) in PELLET_FAMILIES


def keller_dims(raw: dict[str, Any] | None, old_slopes: str | None = None) -> dict[str, Any]:
    """Masse des Kellerlagers mit Vorgaben; fruehere Anzahl Schraegen wird zu Seiten."""
    raw = raw or {}
    dims: dict[str, Any] = {}
    for key in (K_LENGTH, K_WIDTH, K_HEIGHT, K_SLOPE, K_ANGLE, K_DENSITY):
        try:
            dims[key] = float(raw.get(key, KELLER_DEFAULTS[key]))
        except (TypeError, ValueError):
            dims[key] = float(KELLER_DEFAULTS[key])
    try:
        fill = float(raw[K_FILL]) if raw.get(K_FILL) not in (None, "") else None
    except (TypeError, ValueError):
        fill = None
    dims[K_FILL] = fill or None  # leer = Raumhoehe minus 30 cm, folgt der Raumhoehe
    sides = raw.get(K_SIDES)
    if sides is None:
        sides = SLOPES_TO_SIDES.get(str(old_slopes or "0"), [])
    dims[K_SIDES] = [s for s in KELLER_SIDES if s in sides]
    return dims


def keller_volume(dims: dict[str, Any]) -> dict[str, float]:
    """Nutzbares Volumen (m³) und Fassungsvermoegen (kg) eines Kellerlagers.

    Quader Laenge × Breite × max. Fuellhoehe, abzueglich der Schraegboeden: je Seite ein
    Dreiecksprisma (waagrechte Breite w, Hoehe w·tan(Neigung)); wo zwei Schraegen in einer Ecke
    zusammenstossen, ist der doppelt abgezogene Teil w²·h/3 wieder dazuzurechnen.
    """
    length = dims[K_LENGTH] / 100
    width = dims[K_WIDTH] / 100
    fill_cm = min(dims[K_FILL] or max(10.0, dims[K_HEIGHT] - KELLER_FREE_CM), dims[K_HEIGHT])
    fill = fill_cm / 100
    sides = set(dims[K_SIDES])
    tan = math.tan(math.radians(max(5.0, min(80.0, dims[K_ANGLE]))))
    w = dims[K_SLOPE] / 100 if sides else 0.0
    # Schraegen gegenueber duerfen sich hoechstens in der Mitte treffen
    if {"links", "rechts"} <= sides:
        w = min(w, length / 2)
    if {"vorne", "hinten"} <= sides:
        w = min(w, width / 2)
    w = min(w, length, width)
    h = w * tan
    if h > fill and tan:  # Schraege hoeher als die Fuellhoehe: nur der Teil darunter zaehlt
        h = fill
        w = h / tan
    room = length * width * fill
    slopes = 0.0
    for side in sides:
        run = width if side in ("links", "rechts") else length
        slopes += 0.5 * w * h * run
    corners = sum(
        1 for a in ("links", "rechts") for b in ("vorne", "hinten") if a in sides and b in sides
    )
    slopes -= corners * w * w * h / 3
    volume = max(0.0, room - slopes)
    kg = volume * dims[K_DENSITY]
    return {
        "raum_m3": round(room, 2),
        "schraegen_m3": round(slopes, 2),
        K_VOLUME: round(volume, 2),
        K_CALC: float(round(kg / 50) * 50),
        "schraege_hoehe_cm": round(h * 100),
        "schraege_breite_cm": round(w * 100),
        "fuellhoehe_eff_cm": round(fill_cm),
    }


def silo_settings(data: dict[str, Any]) -> dict[str, Any] | None:
    """Lager-Einstellungen eines Geraets, None = kein Lager.

    Pelletkessel ohne gespeicherte Einstellung bekommen einen Maulwurftank Medium (5 t), damit
    das Lager nach dem Update ohne Dialog erscheint. Beim Maulwurftank ergibt sich das
    Fassungsvermoegen aus der Groesse (Datenblatt), beim Kellerlager aus der Eingabe.
    """
    if not is_pellet(data):
        return None
    raw = data.get(CONF_SILO) or {}
    kind = raw.get(CONF_SILO_TYPE, DEFAULT_SILO_TYPE)
    kind = SILO_ALIASES.get(kind, kind)
    if kind not in SILO_TYPES or kind == SILO_NONE:
        return None
    model = raw.get(CONF_SILO_MODEL, DEFAULT_SILO_MODEL)
    if model not in TANK_MODELS:
        model = DEFAULT_SILO_MODEL
    slopes = str(raw.get(CONF_SILO_SLOPES, DEFAULT_SILO_SLOPES))
    if slopes not in SILO_SLOPES:
        slopes = DEFAULT_SILO_SLOPES
    if kind == "maulwurftank":
        size, height, edge, capacity = TANK_MODELS[model]
        dims: dict[str, Any] = {"groesse": size, "hoehe_cm": height, "kante_cm": edge}
    else:
        keller = keller_dims(raw.get(CONF_KELLER), slopes)
        calc = keller_volume(keller)
        capacity = float(raw.get(CONF_SILO_KG) or calc[K_CALC] or DEFAULT_SILO_KG)
        dims = {CONF_KELLER: {**keller, **calc}}
    return {
        CONF_SILO_TYPE: kind,
        CONF_SILO_MODEL: model if kind == "maulwurftank" else None,
        CONF_SILO_KG: float(capacity),
        CONF_SILO_WARN: float(raw.get(CONF_SILO_WARN, DEFAULT_SILO_WARN)),
        **dims,
    }


def to_kg(value: Any, unit: str | None) -> float | None:
    """Zaehlerwert in kg; ohne Einheit gilt kg (Jahreszaehler des Servers hat keine)."""
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    unit = (unit or "").strip().lower()
    if unit == "t":
        return num * 1000.0
    if unit == "g":
        return num / 1000.0
    return num


def consumption_step(last: float | None, new: float) -> float:
    """Verbrauch zwischen zwei Zaehlerstaenden; ein kleinerer Stand heisst Ruecksetzen (Tag/Jahr)."""
    if last is None:
        return 0.0
    step = new - last if new >= last else new
    if step < 0 or step > MAX_STEP_KG:
        return 0.0
    return step


class SiloError(ValueError):
    """Ungueltige Lager-Eingabe (Schluessel fuer die Meldung im Dialog)."""


def clean_silo(raw: dict[str, Any]) -> dict[str, Any]:
    """Eingabe aus dem Dashboard-Dialog pruefen und so speichern wie der Einrichtungsdialog."""
    kind = raw.get(CONF_SILO_TYPE, DEFAULT_SILO_TYPE)
    kind = SILO_ALIASES.get(kind, kind)
    if kind not in SILO_TYPES:
        raise SiloError("type")
    try:
        warn = int(float(raw.get(CONF_SILO_WARN, DEFAULT_SILO_WARN)))
    except (TypeError, ValueError) as err:
        raise SiloError("warn") from err
    warn = max(0, min(90, warn))
    model = raw.get(CONF_SILO_MODEL) or DEFAULT_SILO_MODEL
    if model not in TANK_MODELS:
        raise SiloError("model")
    keller = keller_dims(raw.get(CONF_KELLER))
    limits = {K_LENGTH: (50, 3000), K_WIDTH: (50, 3000), K_HEIGHT: (50, 600), K_SLOPE: (0, 500),
              K_ANGLE: (20, 70), K_DENSITY: (500, 800)}
    for key, (lo, hi) in limits.items():
        if not lo <= keller[key] <= hi:
            raise SiloError(key)
    if keller[K_FILL] is not None and not 10 <= keller[K_FILL] <= keller[K_HEIGHT]:
        raise SiloError(K_FILL)
    calc = keller_volume(keller)
    data: dict[str, Any] = {
        CONF_SILO_TYPE: kind,
        CONF_SILO_WARN: warn,
        CONF_SILO_MODEL: model,
        CONF_SILO_KG: None,
        CONF_KELLER: {**keller, K_CALC: calc[K_CALC]},
    }
    if kind == "keller":
        kg = raw.get(CONF_SILO_KG)
        try:
            kg = float(kg) if kg not in (None, "") else calc[K_CALC]
        except (TypeError, ValueError) as err:
            raise SiloError(CONF_SILO_KG) from err
        if not 100 <= kg <= 100000:
            raise SiloError(CONF_SILO_KG)
        data[CONF_SILO_KG] = kg
    return data
