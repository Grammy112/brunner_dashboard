"""Brunner Dashboard: Seitenleiste, Karten und Dashboard-Strategie fuer den BRUNNER Energiemanager."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType

from .const import (
    CONF_EXTRA,
    CONF_GROUP,
    CONF_HISTORY_HOURS,
    CONF_PANEL,
    CONF_PANEL_ICON,
    CONF_PANEL_TITLE,
    CONF_TYPE,
    DEFAULT_HISTORY_HOURS,
    DEFAULT_PANEL_ICON,
    DEFAULT_PANEL_TITLE,
    DOMAIN,
    FRONTEND_SCRIPT,
    FRONTEND_URL,
    PANEL_URL_PATH,
    STUDIO_URL_PATH,
    SILO_UNIQUE_SUFFIX,
    SUBENTRY_DEVICE,
    VERSION,
)
from .const import CONF_SILO, KELLER_DEFAULTS, KELLER_FREE_CM
from .roles import DEVICE_TYPES, ENERGY_SOURCES, KELLER_SIDES, PERIOD_KEYS, TANK_MODELS, _PERIODS, tank_label
from .puffer import CONF_PUFFER, PufferError, clean_puffer, puffer_options, puffer_settings
from .silo import SiloError, clean_silo, is_pellet, silo_settings
from .alarms import AlarmError, async_delete_alarm, async_set_alarm, list_alarms
from .designs import DesignError, async_delete_design, async_load_designs, async_save_design, get_designs
from .layout import LayoutError, async_load_layout, async_save_layout, get_layout
from .source import device_entities, group_controls, own_entities

PLATFORMS = [Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

SCRIPT_URL = f"{FRONTEND_URL}/{FRONTEND_SCRIPT}?v={VERSION}"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Karten immer bereitstellen, auch fuer Dashboards ohne Seitenleiste."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_URL, str(Path(__file__).parent / "frontend"), False)]
    )
    frontend.add_extra_js_url(hass, SCRIPT_URL)
    websocket_api.async_register_command(hass, ws_config)
    websocket_api.async_register_command(hass, ws_silo_set)
    websocket_api.async_register_command(hass, ws_puffer_set)
    websocket_api.async_register_command(hass, ws_layout_set)
    websocket_api.async_register_command(hass, ws_alarms)
    websocket_api.async_register_command(hass, ws_alarm_set)
    websocket_api.async_register_command(hass, ws_alarm_delete)
    websocket_api.async_register_command(hass, ws_designs)
    websocket_api.async_register_command(hass, ws_design_set)
    websocket_api.async_register_command(hass, ws_design_delete)
    await async_load_layout(hass)
    await async_load_designs(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Seitenleiste anlegen."""
    if entry.options.get(CONF_PANEL, True):
        await panel_custom.async_register_panel(
            hass,
            webcomponent_name="brunner-panel",
            frontend_url_path=PANEL_URL_PATH,
            module_url=SCRIPT_URL,
            sidebar_title=entry.options.get(CONF_PANEL_TITLE, DEFAULT_PANEL_TITLE),
            sidebar_icon=entry.options.get(CONF_PANEL_ICON, DEFAULT_PANEL_ICON),
            require_admin=False,
            config={"entry_id": entry.entry_id},
        )
    # Brunner Studio: eigene Karten gestalten (nur Administratoren)
    await panel_custom.async_register_panel(
        hass,
        webcomponent_name="brunner-studio",
        frontend_url_path=STUDIO_URL_PATH,
        module_url=SCRIPT_URL,
        sidebar_title="Brunner Studio",
        sidebar_icon="mdi:view-dashboard-edit",
        require_admin=True,
        config={"entry_id": entry.entry_id},
    )
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # Geraete hinzufuegen/aendern: Seitenleiste mit neuen Daten laden
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def _async_reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Seitenleiste entfernen."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    for path in (PANEL_URL_PATH, STUDIO_URL_PATH):
        if path in hass.data.get(frontend.DATA_PANELS, {}):
            frontend.async_remove_panel(hass, path)
    return True


def _types_payload() -> dict[str, Any]:
    return {
        t.key: {
            "de": t.de,
            "en": t.en,
            "icon": t.icon,
            "sections": [
                {
                    "key": s.key,
                    "de": s.de,
                    "en": s.en,
                    "roles": [{"key": r.key, "de": r.de, "en": r.en} for r in s.roles],
                }
                for s in t.sections
            ],
        }
        for t in DEVICE_TYPES.values()
    }


def _energy_payload() -> dict[str, Any]:
    return {
        "sources": [
            {"key": k, "de": de, "en": en, "generation": gen}
            for k, de, en, _start, gen in ENERGY_SOURCES
        ],
        "periods": [{"key": k, "de": de, "en": en} for k, de, en, _o in _PERIODS],
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@callback
def ws_config(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Geraete und Zuordnungen fuer Karten, Strategie und Seitenleiste."""
    entries = [
        e for e in hass.config_entries.async_entries(DOMAIN) if e.state is ConfigEntryState.LOADED
    ]
    devices: list[dict[str, Any]] = []
    options: dict[str, Any] = {}
    registry = er.async_get(hass)
    for entry in entries:
        options = dict(entry.options)
        for sub in entry.subentries.values():
            if sub.subentry_type != SUBENTRY_DEVICE or sub.data.get(CONF_TYPE) not in DEVICE_TYPES:
                continue
            # gespeicherte Zuordnung, fehlende/verschwundene Rollen aus dem Vorschlag ergaenzt
            entities = device_entities(hass, DEVICE_TYPES[sub.data[CONF_TYPE]], dict(sub.data))
            silo = silo_settings(dict(sub.data))
            if silo is not None:
                silo["entity"] = registry.async_get_entity_id(
                    "sensor", DOMAIN, f"{sub.subentry_id}_{SILO_UNIQUE_SUFFIX}"
                )
            devices.append(
                {
                    "id": sub.subentry_id,
                    "name": sub.title,
                    "type": sub.data[CONF_TYPE],
                    "group": sub.data.get(CONF_GROUP),
                    "entities": entities,
                    # nur diese zaehlen fuer "Geraet liefert Werte" (ohne geliehene anderer Geraete)
                    "own": own_entities(hass, sub.data.get(CONF_GROUP), list(entities.values())),
                    # alle Schalter/Stellwerte des Geraets, auch ohne Rolle
                    "controls": group_controls(hass, sub.data.get(CONF_GROUP)),
                    "extra": list(sub.data.get(CONF_EXTRA, [])),
                    "silo": silo,
                    "puffer": puffer_settings(dict(sub.data)),
                    "pellet": is_pellet(dict(sub.data)),
                }
            )
    order = list(DEVICE_TYPES)
    devices.sort(key=lambda d: (order.index(d["type"]), d["name"].lower()))
    connection.send_result(
        msg["id"],
        {
            "version": VERSION,
            "layout": get_layout(hass),
            "configured": bool(entries),
            "history_hours": options.get(CONF_HISTORY_HOURS, DEFAULT_HISTORY_HOURS),
            "devices": devices,
            "types": _types_payload(),
            "energy": _energy_payload(),
            "periods": list(PERIOD_KEYS),
            "silo_options": _silo_options(),
            "puffer_options": puffer_options(),
        },
    )


def _silo_options() -> dict[str, Any]:
    """Auswahl fuer den Lager-Dialog im Dashboard."""
    return {
        "tanks": [
            {"key": k, "label": tank_label(k), "size": size, "height": h, "edge": e, "kg": kg}
            for k, (size, h, e, kg) in TANK_MODELS.items()
        ],
        "sides": [{"key": k, "de": de, "en": en} for k, (de, en) in KELLER_SIDES.items()],
        "keller_defaults": dict(KELLER_DEFAULTS),
        "free_cm": KELLER_FREE_CM,
    }


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/silo_set",
        vol.Required("subentry_id"): str,
        vol.Required("silo"): dict,
    }
)
@callback
def ws_silo_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Pelletlager eines Kessels aus dem Dashboard-Dialog speichern."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        sub = entry.subentries.get(msg["subentry_id"])
        if sub is None:
            continue
        if not is_pellet(dict(sub.data)):
            connection.send_error(msg["id"], "not_pellet", "Kein Pelletkessel")
            return
        try:
            silo = clean_silo(msg["silo"])
        except SiloError as err:
            connection.send_error(msg["id"], "invalid", str(err))
            return
        data = {**sub.data, CONF_SILO: silo}
        hass.config_entries.async_update_subentry(entry, sub, data=data)
        connection.send_result(msg["id"], silo_settings(data))
        return
    connection.send_error(msg["id"], "not_found", "Gerät nicht gefunden")


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/puffer_set",
        vol.Required("subentry_id"): str,
        vol.Required("puffer"): vol.Any(dict, None),
    }
)
@callback
def ws_puffer_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Pufferspeicher-Ausstattung eines Geraets speichern (None = zuruecksetzen)."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        sub = entry.subentries.get(msg["subentry_id"])
        if sub is None:
            continue
        data = dict(sub.data)
        if msg["puffer"] is None:
            data.pop(CONF_PUFFER, None)
        else:
            try:
                data[CONF_PUFFER] = clean_puffer(msg["puffer"])
            except PufferError as err:
                connection.send_error(msg["id"], "invalid", str(err))
                return
        hass.config_entries.async_update_subentry(entry, sub, data=data)
        connection.send_result(msg["id"], puffer_settings(data))
        return
    connection.send_error(msg["id"], "not_found", "Gerät nicht gefunden")


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/layout_set", vol.Required("layout"): dict}
)
@websocket_api.async_response
async def ws_layout_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Gestaltung aus dem Expertenmodus speichern (gilt fuer alle Benutzer)."""
    try:
        layout = await async_save_layout(hass, msg["layout"])
    except LayoutError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], layout)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/alarms"})
@callback
def ws_alarms(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Alarmgrenzen = Schwellwert-Helfer von Home Assistant."""
    connection.send_result(msg["id"], list_alarms(hass))


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/alarm_set",
        vol.Optional("entry_id"): str,
        vol.Required("entity_id"): cv.entity_id,
        vol.Optional("name"): str,
        vol.Optional("lower"): vol.Any(None, vol.Coerce(float)),
        vol.Optional("upper"): vol.Any(None, vol.Coerce(float)),
        vol.Optional("hysteresis"): vol.Any(None, vol.Coerce(float)),
    }
)
@websocket_api.async_response
async def ws_alarm_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Alarmgrenze anlegen oder aendern."""
    try:
        connection.send_result(msg["id"], await async_set_alarm(hass, msg))
    except AlarmError as err:
        connection.send_error(msg["id"], "invalid", str(err))


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alarm_delete", vol.Required("entry_id"): str}
)
@websocket_api.async_response
async def ws_alarm_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Alarmgrenze (Schwellwert-Helfer) loeschen."""
    try:
        await async_delete_alarm(hass, msg["entry_id"])
    except AlarmError as err:
        connection.send_error(msg["id"], "not_found", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})


# ---------------------------------------------------------------- Brunner Studio


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/designs"})
@callback
def ws_designs(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Alle eigenen Karten (fuer die Darstellung, jeder Benutzer)."""
    connection.send_result(msg["id"], get_designs(hass))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/design_set", vol.Required("design"): dict})
@websocket_api.async_response
async def ws_design_set(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Eigene Karte anlegen oder aendern."""
    try:
        design = await async_save_design(hass, msg["design"])
    except DesignError as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    connection.send_result(msg["id"], design)


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/design_delete", vol.Required("design_id"): str})
@websocket_api.async_response
async def ws_design_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Eigene Karte loeschen."""
    try:
        await async_delete_design(hass, msg["design_id"])
    except DesignError as err:
        connection.send_error(msg["id"], "not_found", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})

