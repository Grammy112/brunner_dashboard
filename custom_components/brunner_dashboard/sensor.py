"""Sensor "Pelletlager": Bestand im Silo, gezaehlt ab der letzten Befuellung."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.helpers import config_validation as cv

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN, UnitOfMass
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_platform
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.util import dt as dt_util

from .const import (
    CONF_ENTITIES,
    CONF_TYPE,
    DOMAIN,
    CONF_SILO_KG,
    CONF_SILO_MODEL,
    CONF_SILO_TYPE,
    CONF_SILO_WARN,
    SERVICE_REFILL,
    SERVICE_SET_STOCK,
    SILO_UNIQUE_SUFFIX,
    SUBENTRY_DEVICE,
)
from .silo import COUNTER_ROLES, consumption_step, silo_settings, to_kg
from .roles import DEVICE_TYPES
from .source import device_entities, live_entity

ATTR_FILL = "bestand_bei_befuellung"
ATTR_CONSUMED = "verbraucht_seit_befuellung"
ATTR_COUNTER = "zaehlerstand"
ATTR_FILLED_AT = "befuellt_am"
ATTR_LAST_AMOUNT = "zuletzt_nachgefuellt"
ATTR_CAPACITY = "kapazitaet"
ATTR_PERCENT = "prozent"
ATTR_WARN = "warnschwelle"
ATTR_TYPE = "silo_typ"
ATTR_SOURCE = "zaehler"
ATTR_DELIVERIES = "lieferungen"
ATTR_LAST_COST = "zuletzt_kosten"
MAX_DELIVERIES = 30
COST_FIELDS = ("kosten", "preis_pro_t", "einblaspauschale", "nebenkosten", "mwst_satz")


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Je Pelletkessel mit Lager ein Sensor."""
    for sub in entry.subentries.values():
        if sub.subentry_type != SUBENTRY_DEVICE:
            continue
        settings = silo_settings(dict(sub.data))
        if settings is None:
            continue
        entity = PelletStockSensor(entry, sub, settings)
        try:
            async_add_entities([entity], config_subentry_id=sub.subentry_id)
        except TypeError:  # aeltere Versionen ohne Unterkonfigurationen bei Entitaeten
            async_add_entities([entity])

    platform = entity_platform.async_get_current_platform()
    platform.async_register_entity_service(
        SERVICE_REFILL,
        {
            vol.Required("menge"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
            vol.Optional("datum"): cv.date,
            vol.Optional("kosten"): vol.All(vol.Coerce(float), vol.Range(min=0, max=1000000)),
            vol.Optional("preis_pro_t"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
            vol.Optional("einblaspauschale"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
            vol.Optional("nebenkosten"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
            vol.Optional("mwst_satz"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100)),
            vol.Optional("preise_brutto"): cv.boolean,
        },
        "async_refill",
    )
    platform.async_register_entity_service(
        SERVICE_SET_STOCK,
        {vol.Required("bestand"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))},
        "async_set_stock",
    )


class PelletStockSensor(SensorEntity, RestoreEntity):
    """Pellets im Lager (kg)."""

    _attr_device_class = SensorDeviceClass.WEIGHT
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfMass.KILOGRAMS
    _attr_suggested_display_precision = 0
    _attr_icon = "mdi:silo"
    _attr_should_poll = False

    def __init__(self, entry: ConfigEntry, sub: ConfigSubentry, settings: dict[str, Any]) -> None:
        self._sub = sub
        self._settings = settings
        self._attr_unique_id = f"{sub.subentry_id}_{SILO_UNIQUE_SUFFIX}"
        self._attr_name = f"{sub.title} Pelletlager"
        self._fill: float | None = None  # Bestand bei der letzten Befuellung/Korrektur
        self._consumed = 0.0
        self._counter: float | None = None
        self._filled_at: str | None = None
        self._last_amount: float | None = None
        self._source: str | None = None
        self._deliveries: list[dict[str, Any]] = []

    # ---------------------------------------------------------------- Lebenszyklus
    async def async_added_to_hass(self) -> None:
        """Letzten Stand wiederherstellen und den Pelletzaehler verfolgen."""
        await super().async_added_to_hass()
        last = await self.async_get_last_state()
        if last is not None:
            attrs = last.attributes
            self._fill = _float(attrs.get(ATTR_FILL))
            self._consumed = _float(attrs.get(ATTR_CONSUMED)) or 0.0
            self._counter = _float(attrs.get(ATTR_COUNTER))
            self._filled_at = attrs.get(ATTR_FILLED_AT)
            self._last_amount = _float(attrs.get(ATTR_LAST_AMOUNT))
            saved = attrs.get(ATTR_DELIVERIES)
            if isinstance(saved, list):
                self._deliveries = [dict(d) for d in saved if isinstance(d, dict)][-MAX_DELIVERIES:]
        data = dict(self._sub.data)
        dtype = DEVICE_TYPES.get(data.get(CONF_TYPE))
        if dtype is not None:
            entities = device_entities(self.hass, dtype, data)
        else:
            entities = {r: live_entity(self.hass, e) for r, e in data.get(CONF_ENTITIES, {}).items()}
        for role in COUNTER_ROLES:
            if entities.get(role):
                self._source = entities[role]
                break
        if self._source is not None:
            self.async_on_remove(
                async_track_state_change_event(self.hass, [self._source], self._on_counter)
            )
            # Verbrauch waehrend HA aus war nachholen
            self._take(self.hass.states.get(self._source))

    @callback
    def _on_counter(self, event: Event[EventStateChangedData]) -> None:
        if self._take(event.data["new_state"]):
            self.async_write_ha_state()

    def _take(self, state: Any) -> bool:
        """Zaehlerstand uebernehmen; True, wenn sich etwas geaendert hat."""
        if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            return False
        value = to_kg(state.state, state.attributes.get("unit_of_measurement"))
        if value is None:
            return False
        step = consumption_step(self._counter, value)
        changed = step > 0 or self._counter != value
        self._counter = value
        if self._fill is not None:
            self._consumed += step
        return changed

    # ---------------------------------------------------------------- Dienste
    async def async_refill(
        self,
        menge: float,
        datum: Any = None,
        preise_brutto: bool | None = None,
        **costs: float,
    ) -> None:
        """Nachgefuellt: Menge kommt zum aktuellen Bestand dazu; Datum und Kosten werden gemerkt."""
        current = self.native_value or 0.0
        self._check_capacity(current + menge, menge=menge, current=current)
        self._fill = current + menge
        self._consumed = 0.0
        when = datum.isoformat() if datum is not None else dt_util.now().date().isoformat()
        self._filled_at = when
        self._last_amount = menge
        delivery: dict[str, Any] = {"datum": when, "menge": menge}
        for key in COST_FIELDS:
            if costs.get(key) is not None:
                delivery[key] = round(float(costs[key]), 2)
        if preise_brutto is not None:
            delivery["preise_brutto"] = bool(preise_brutto)
        self._deliveries = sorted(self._deliveries + [delivery], key=lambda d: d.get("datum", ""))[
            -MAX_DELIVERIES:
        ]
        self.async_write_ha_state()

    async def async_set_stock(self, bestand: float) -> None:
        """Bestand korrigieren (z. B. nach Sichtpruefung)."""
        self._check_capacity(bestand)
        self._fill = bestand
        self._consumed = 0.0
        self.async_write_ha_state()

    def _check_capacity(self, total: float, menge: float | None = None, current: float | None = None) -> None:
        """Ueberfuellung verhindern: mehr als das Fassungsvermoegen wird nicht angenommen."""
        capacity = self._settings.get(CONF_SILO_KG)
        if not capacity or total <= capacity + 0.5:
            return
        fmt = lambda v: f"{v:,.0f}".replace(",", ".")  # noqa: E731
        if menge is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="stock_over_capacity",
                translation_placeholders={"bestand": fmt(total), "kapazitaet": fmt(capacity)},
            )
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="refill_over_capacity",
            translation_placeholders={
                "menge": fmt(menge),
                "frei": fmt(max(0.0, capacity - (current or 0.0))),
                "kapazitaet": fmt(capacity),
            },
        )

    # ---------------------------------------------------------------- Zustand
    @property
    def native_value(self) -> float | None:
        if self._fill is None:
            return None
        return round(max(0.0, self._fill - self._consumed), 1)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        capacity = self._settings[CONF_SILO_KG]
        value = self.native_value
        return {
            ATTR_TYPE: self._settings[CONF_SILO_TYPE],
            "tank_modell": self._settings.get(CONF_SILO_MODEL),
            **_keller_attrs(self._settings.get("keller")),
            ATTR_CAPACITY: capacity,
            ATTR_WARN: self._settings[CONF_SILO_WARN],
            ATTR_PERCENT: round(min(100.0, value / capacity * 100), 1) if value is not None and capacity else None,
            ATTR_FILL: self._fill,
            ATTR_CONSUMED: round(self._consumed, 1),
            ATTR_COUNTER: self._counter,
            ATTR_FILLED_AT: self._filled_at,
            ATTR_LAST_AMOUNT: self._last_amount,
            ATTR_SOURCE: self._source,
            ATTR_LAST_COST: (self._deliveries[-1].get("kosten") if self._deliveries else None),
            ATTR_DELIVERIES: self._deliveries,
        }


def _keller_attrs(keller: dict[str, Any] | None) -> dict[str, Any]:
    if not keller:
        return {}
    return {
        "masse_cm": f"{keller['laenge_cm']:.0f} × {keller['breite_cm']:.0f} × {keller['hoehe_cm']:.0f}",
        "max_fuellhoehe_cm": keller.get("fuellhoehe_eff_cm"),
        "schraegen": keller.get("schraegen_seiten"),
        "volumen_m3": keller.get("volumen_m3"),
        "kapazitaet_berechnet": keller.get("kg_berechnet"),
    }


def _float(value: Any) -> float | None:
    try:
        return None if value is None else float(value)
    except (TypeError, ValueError):
        return None
