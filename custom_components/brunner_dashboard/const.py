"""Konstanten des Brunner Dashboards."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "brunner_dashboard"
SOURCE_DOMAIN: Final = "brunner_modbus"
VERSION: Final = "1.16.1"

SUBENTRY_DEVICE: Final = "device"

CONF_TYPE: Final = "type"
CONF_GROUP: Final = "group"
CONF_ENTITIES: Final = "entities"
CONF_EXTRA: Final = "extra"
CONF_DECLINED: Final = "declined"

# Pelletlager
CONF_SILO: Final = "silo"
CONF_SILO_TYPE: Final = "silo_typ"
CONF_SILO_KG: Final = "silo_kg"
CONF_SILO_WARN: Final = "silo_warn"
CONF_SILO_MODEL: Final = "silo_modell"
CONF_SILO_SLOPES: Final = "silo_schraegen"
SILO_NONE: Final = "keins"
DEFAULT_SILO_TYPE: Final = "maulwurftank"
DEFAULT_SILO_MODEL: Final = "medium_205"
DEFAULT_SILO_SLOPES: Final = "0"
DEFAULT_SILO_KG: Final = 6000
DEFAULT_SILO_WARN: Final = 20
# Kellerlager: Masse und Schraegen (eigener Dialogschritt)
CONF_KELLER: Final = "keller"
K_LENGTH: Final = "laenge_cm"
K_WIDTH: Final = "breite_cm"
K_HEIGHT: Final = "hoehe_cm"
K_FILL: Final = "fuellhoehe_cm"
K_SIDES: Final = "schraegen_seiten"
K_SLOPE: Final = "schraege_cm"
K_ANGLE: Final = "neigung"
K_DENSITY: Final = "schuettdichte"
K_CALC: Final = "kg_berechnet"
K_VOLUME: Final = "volumen_m3"
K_BACK: Final = "masse_aendern"
KELLER_DEFAULTS: Final = {
    K_LENGTH: 300,
    K_WIDTH: 250,
    K_HEIGHT: 230,
    K_SIDES: [],
    K_SLOPE: 60,
    K_ANGLE: 45,
    K_DENSITY: 650,
}
KELLER_FREE_CM: Final = 30  # Brunner: 30 cm unter der Decke frei
SILO_UNIQUE_SUFFIX: Final = "pelletlager"
SERVICE_REFILL: Final = "pellets_nachgefuellt"
SERVICE_SET_STOCK: Final = "pellets_bestand"

CONF_PANEL: Final = "panel"
CONF_PANEL_TITLE: Final = "panel_title"
CONF_PANEL_ICON: Final = "panel_icon"
CONF_HISTORY_HOURS: Final = "history_hours"

DEFAULT_PANEL_TITLE: Final = "Brunner"
DEFAULT_PANEL_ICON: Final = "mdi:fireplace"
DEFAULT_HISTORY_HOURS: Final = 24

PANEL_URL_PATH: Final = "brunner"
STUDIO_URL_PATH: Final = "brunner-studio"
FRONTEND_URL: Final = "/brunner_dashboard_static"
FRONTEND_SCRIPT: Final = "brunner-dashboard.js"
NO_GROUP: Final = "none"
