"""Dialoge: Dashboard einrichten, Geraete hinzufuegen und Entitaeten zuordnen."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryFlow,
    OptionsFlow,
    SubentryFlowResult,
)
from homeassistant.core import callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers.selector import (
    BooleanSelector,
    EntitySelector,
    EntitySelectorConfig,
    IconSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
)

from .const import (
    CONF_DECLINED,
    CONF_ENTITIES,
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
    CONF_SILO,
    CONF_SILO_KG,
    CONF_SILO_MODEL,
    CONF_SILO_SLOPES,
    CONF_SILO_TYPE,
    CONF_SILO_WARN,
    DEFAULT_SILO_KG,
    DEFAULT_SILO_MODEL,
    DEFAULT_SILO_SLOPES,
    DEFAULT_SILO_TYPE,
    DEFAULT_SILO_WARN,
    CONF_KELLER,
    K_ANGLE,
    K_BACK,
    K_CALC,
    K_DENSITY,
    K_FILL,
    K_HEIGHT,
    K_LENGTH,
    K_SIDES,
    K_SLOPE,
    K_WIDTH,
    KELLER_FREE_CM,
    NO_GROUP,
    SUBENTRY_DEVICE,
)
from .roles import (
    DEVICE_TYPES,
    GROUP_TITLES,
    KELLER_SIDES,
    SILO_ALIASES,
    SILO_TYPES,
    TANK_MODELS,
    DeviceType,
    tank_label,
)
from .silo import is_pellet, keller_dims, keller_volume
from .source import available_groups, suggest

try:  # ab HA 2025.8 laedt der Options-Flow den Eintrag selbst neu
    from homeassistant.config_entries import OptionsFlowWithReload as _OptionsBase
except ImportError:  # pragma: no cover
    _OptionsBase = OptionsFlow

CONF_NAME = "name"
EXTRA_SECTION = "weitere"


class BrunnerDashboardConfigFlow(ConfigFlow, domain=DOMAIN):
    """Einrichtung des Dashboards (einmalig)."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Seitenleiste und Verlauf festlegen; Geraete folgen als Unterkonfiguration."""
        if user_input is not None:
            return self.async_create_entry(
                title="Brunner Dashboard", data={}, options=_clean_options(user_input)
            )
        return self.async_show_form(step_id="user", data_schema=_options_schema({}))

    @classmethod
    @callback
    def async_get_supported_subentry_types(
        cls, config_entry: ConfigEntry
    ) -> dict[str, type[ConfigSubentryFlow]]:
        """Geraete werden als Unterkonfiguration angelegt."""
        return {SUBENTRY_DEVICE: DeviceSubentryFlow}

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> BrunnerDashboardOptionsFlow:
        """Optionen."""
        return BrunnerDashboardOptionsFlow()


class BrunnerDashboardOptionsFlow(_OptionsBase):
    """Seitenleiste und Verlauf aendern."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Optionen bearbeiten."""
        if user_input is not None:
            return self.async_create_entry(data=_clean_options(user_input))
        return self.async_show_form(
            step_id="init", data_schema=_options_schema(dict(self.config_entry.options))
        )


class DeviceSubentryFlow(ConfigSubentryFlow):
    """Ein Geraet: Typ und Quelle waehlen, dann Entitaeten den Rollen zuordnen."""

    def __init__(self) -> None:
        """Init."""
        self._type: DeviceType | None = None
        self._group: str | None = None
        self._data: dict[str, Any] = {}  # gesammelt bis zum letzten Schritt
        self._title = ""
        self._old_silo: dict[str, Any] = {}
        self._calc: dict[str, float] = {}

    def _german(self) -> bool:
        return (self.hass.config.language or "de").startswith("de")

    def _used_unique_ids(self) -> set[str]:
        return {
            s.unique_id for s in self._get_entry().subentries.values() if s.unique_id
        }

    # ---------------------------------------------------------------- Schritt 1
    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Geraetetyp."""
        if user_input is not None:
            self._type = DEVICE_TYPES[user_input[CONF_TYPE]]
            return await self.async_step_source()
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_TYPE, default="bhz"): SelectSelector(
                        SelectSelectorConfig(
                            options=list(DEVICE_TYPES),
                            translation_key="device_type",
                            mode=SelectSelectorMode.LIST,
                        )
                    )
                }
            ),
        )

    async def async_step_source(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Aus welchem Brunner-Modbus-Geraet vorbelegt wird."""
        assert self._type is not None
        groups = available_groups(self.hass, self._type)
        used = self._used_unique_ids()
        free = [g for g in groups if f"{self._type.key}:{g}" not in used]
        if user_input is None and len(free) <= 1 and len(groups) <= 1:
            # nichts zu waehlen: einziges passendes Geraet (oder keines) nehmen
            self._group = free[0] if free else None
            return await self.async_step_roles()
        errors: dict[str, str] = {}
        if user_input is not None:
            group = user_input[CONF_GROUP]
            self._group = None if group == NO_GROUP else group
            if self._group and f"{self._type.key}:{self._group}" in used:
                errors[CONF_GROUP] = "already_configured"
            else:
                return await self.async_step_roles()
        none_label = "Keine Vorbelegung (alles selbst wählen)" if self._german() else (
            "No prefill (choose everything yourself)"
        )
        options = [SelectOptionDict(value=g, label=GROUP_TITLES.get(g, g)) for g in groups]
        options.append(SelectOptionDict(value=NO_GROUP, label=none_label))
        return self.async_show_form(
            step_id="source",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_GROUP, default=(free or [NO_GROUP])[0]): SelectSelector(
                        SelectSelectorConfig(options=options, mode=SelectSelectorMode.LIST)
                    )
                }
            ),
            errors=errors,
        )

    # ---------------------------------------------------------------- Schritt 2
    def _pellet(self) -> bool:
        return self._type is not None and is_pellet({"type": self._type.key, "group": self._group})

    def _silo_schema(self, silo: dict[str, Any]) -> vol.Schema:
        """Im Zuordnungsschritt nur Bauform und Warnschwelle; Groesse bzw. Masse folgen danach."""
        kind = silo.get(CONF_SILO_TYPE, DEFAULT_SILO_TYPE)
        kind = SILO_ALIASES.get(kind, kind)
        if kind not in SILO_TYPES:
            kind = DEFAULT_SILO_TYPE
        return vol.Schema(
            {
                vol.Required(CONF_SILO_TYPE, default=kind): SelectSelector(
                    SelectSelectorConfig(
                        options=list(SILO_TYPES),
                        translation_key="silo_type",
                        mode=SelectSelectorMode.LIST,
                    )
                ),
                vol.Required(
                    CONF_SILO_WARN, default=silo.get(CONF_SILO_WARN, DEFAULT_SILO_WARN)
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0, max=90, step=5, unit_of_measurement="%",
                        mode=NumberSelectorMode.SLIDER,
                    )
                ),
            }
        )

    def _roles_schema(
        self, name: str, current: dict[str, str], extra: list[str], silo: dict[str, Any] | None = None
    ) -> vol.Schema:
        assert self._type is not None
        fields: dict[Any, Any] = {vol.Required(CONF_NAME, default=name): TextSelector()}
        for sec in self._type.sections:
            inner: dict[Any, Any] = {}
            for role in sec.roles:
                marker = vol.Optional(
                    role.key, description={"suggested_value": current.get(role.key)}
                )
                inner[marker] = EntitySelector(EntitySelectorConfig(domain=list(role.domains)))
            fields[vol.Required(sec.key)] = section(
                vol.Schema(inner), {"collapsed": sec.collapsed}
            )
        if self._pellet():
            fields[vol.Required(CONF_SILO)] = section(
                self._silo_schema(silo or {}), {"collapsed": False}
            )
        fields[vol.Required(EXTRA_SECTION)] = section(
            vol.Schema(
                {
                    vol.Optional(CONF_EXTRA, description={"suggested_value": extra}): (
                        EntitySelector(EntitySelectorConfig(multiple=True))
                    )
                }
            ),
            {"collapsed": not extra},
        )
        return vol.Schema(fields)

    def _collect(self, user_input: dict[str, Any]) -> dict[str, Any]:
        assert self._type is not None
        entities: dict[str, str] = {}
        for sec in self._type.sections:
            for key, value in (user_input.get(sec.key) or {}).items():
                if value:
                    entities[key] = value
        extra = [e for e in (user_input.get(EXTRA_SECTION) or {}).get(CONF_EXTRA) or [] if e]
        # bewusst geleerte Vorschlaege merken, damit "Aendern" sie nicht wieder eintraegt
        declined = sorted(set(suggest(self.hass, self._type, self._group)) - set(entities))
        data = {
            CONF_TYPE: self._type.key,
            CONF_GROUP: self._group,
            CONF_ENTITIES: entities,
            CONF_EXTRA: extra,
            CONF_DECLINED: declined,
        }
        if self._pellet():
            silo = user_input.get(CONF_SILO) or {}
            # nach "Zurueck zur Zuordnung" die schon eingegebenen Lagerwerte behalten
            old = self._data.get(CONF_SILO) or self._old_silo
            data[CONF_SILO] = {
                CONF_SILO_TYPE: silo.get(CONF_SILO_TYPE, DEFAULT_SILO_TYPE),
                CONF_SILO_WARN: int(silo.get(CONF_SILO_WARN, DEFAULT_SILO_WARN)),
                # bis zum naechsten Schritt die bisherigen Werte behalten
                CONF_SILO_MODEL: old.get(CONF_SILO_MODEL, DEFAULT_SILO_MODEL),
                CONF_SILO_KG: old.get(CONF_SILO_KG),
                CONF_KELLER: keller_dims(old.get(CONF_KELLER), old.get(CONF_SILO_SLOPES)),
            }
        return data

    async def async_step_roles(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Entitaeten zuordnen (neues Geraet)."""
        assert self._type is not None
        if user_input is not None:
            unique_id = f"{self._type.key}:{self._group}" if self._group else None
            if unique_id and unique_id in self._used_unique_ids():
                return self.async_abort(reason="already_configured")
            self._data = self._collect(user_input)
            self._title = user_input[CONF_NAME].strip() or self._default_name()
            return await self._next_silo_step()
        proposal = suggest(self.hass, self._type, self._group)
        return self._show_roles(self._default_name(), proposal, [], len(proposal))

    def _default_name(self) -> str:
        assert self._type is not None
        if self._group:
            return GROUP_TITLES.get(self._group, self._group)
        return self._type.de if self._german() else self._type.en

    def _show_roles(
        self,
        name: str,
        current: dict[str, str],
        extra: list[str],
        prefilled: int,
        silo: dict[str, Any] | None = None,
    ) -> SubentryFlowResult:
        assert self._type is not None
        return self.async_show_form(
            step_id=f"roles_{self._type.key}",
            data_schema=self._roles_schema(name, current, extra, silo),
            # Pelletkessel: danach folgt Groesse bzw. Masse des Lagers -> Knopf "Weiter"
            last_step=False if self._pellet() else None,
            description_placeholders={
                "prefilled": str(prefilled),
                "total": str(len(self._type.roles())),
                "source": GROUP_TITLES.get(self._group, "–") if self._group else "–",
            },
        )

    # Fuer jeden Typ ein eigener Schritt, damit die Felder eigene Beschriftungen bekommen.
    async def async_step_roles_bhz(self, user_input=None) -> SubentryFlowResult:  # noqa: D102
        return await self._roles_step(user_input)

    async def async_step_roles_bsh(self, user_input=None) -> SubentryFlowResult:  # noqa: D102
        return await self._roles_step(user_input)

    async def async_step_roles_eos(self, user_input=None) -> SubentryFlowResult:  # noqa: D102
        return await self._roles_step(user_input)

    async def async_step_roles_kessel(self, user_input=None) -> SubentryFlowResult:  # noqa: D102
        return await self._roles_step(user_input)

    async def _roles_step(self, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        if self.source == "reconfigure":
            return await self.async_step_reconfigure(user_input)
        return await self.async_step_roles(user_input)

    # ---------------------------------------------------------------- Aendern
    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Zuordnung eines vorhandenen Geraets aendern."""
        subentry = self._get_reconfigure_subentry()
        self._type = DEVICE_TYPES[subentry.data[CONF_TYPE]]
        self._group = subentry.data.get(CONF_GROUP)
        self._old_silo = dict(subentry.data.get(CONF_SILO) or {})
        if user_input is not None:
            self._data = self._collect(user_input)
            self._title = user_input[CONF_NAME].strip() or subentry.title
            return await self._next_silo_step()
        current = dict(subentry.data.get(CONF_ENTITIES, {}))
        # neu hinzugekommene Register der Quelle nachtragen, ohne Vorhandenes zu ueberschreiben
        added = 0
        declined = set(subentry.data.get(CONF_DECLINED, []))
        for role, entity_id in suggest(self.hass, self._type, self._group).items():
            if role not in current and role not in declined:
                current[role] = entity_id
                added += 1
        return self._show_roles(
            subentry.title,
            current,
            list(subentry.data.get(CONF_EXTRA, [])),
            added,
            dict(subentry.data.get(CONF_SILO) or {}),
        )

    # ---------------------------------------------------------------- Pelletlager
    async def _next_silo_step(self) -> SubentryFlowResult:
        kind = (self._data.get(CONF_SILO) or {}).get(CONF_SILO_TYPE)
        if kind == "maulwurftank":
            return await self.async_step_silo_tank()
        if kind == "keller":
            return await self.async_step_silo_keller()
        return self._finish()

    def _finish(self) -> SubentryFlowResult:
        """Neues Geraet anlegen bzw. geaendertes speichern."""
        if self.source == "reconfigure":
            return self.async_update_and_abort(
                self._get_entry(),
                self._get_reconfigure_subentry(),
                title=self._title,
                data=self._data,
            )
        unique_id = f"{self._type.key}:{self._group}" if self._group else None
        return self.async_create_entry(title=self._title, data=self._data, unique_id=unique_id)

    # Zurueck/Abbrechen: Formulare kennen in Home Assistant nur einen Knopf; Menues zeigen
    # dagegen jede Wahl als eigenen Eintrag. Deshalb sind die Lager-Schritte Menues.
    def _nav(self) -> dict[str, str]:
        de = self._german()
        return {
            "silo_back": "← Zurück zur Zuordnung" if de else "← Back to assignment",
            "silo_cancel": "✕ Abbrechen – nichts speichern" if de else "✕ Cancel – save nothing",
        }

    async def async_step_silo_back(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Zurueck zum Zuordnungsschritt, mit den bisher gewaehlten Werten."""
        data = self._data
        return self._show_roles(
            self._title,
            dict(data.get(CONF_ENTITIES, {})),
            list(data.get(CONF_EXTRA, [])),
            len(data.get(CONF_ENTITIES, {})),
            dict(data.get(CONF_SILO) or {}),
        )

    async def async_step_silo_cancel(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Abbrechen, nichts speichern."""
        return self.async_abort(reason="cancelled")

    async def async_step_silo_tank(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Maulwurftank: Groesse antippen (Datenblatt), daraus das Fassungsvermoegen."""
        silo = self._data[CONF_SILO]
        current = silo.get(CONF_SILO_MODEL)
        options = {
            f"tank_{k}": f"{tank_label(k)}{'  ✓' if k == current else ''}" for k in TANK_MODELS
        }
        options.update(self._nav())
        return self.async_show_menu(step_id="silo_tank", menu_options=options)

    def _pick_tank(self, model: str) -> SubentryFlowResult:
        silo = self._data[CONF_SILO]
        silo[CONF_SILO_MODEL] = model
        silo[CONF_SILO_KG] = None
        return self._finish()

    async def async_step_silo_keller(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Kellerlager: Raummasse, max. Fuellhoehe und Schraegboeden."""
        silo = self._data[CONF_SILO]
        dims = dict(silo[CONF_KELLER])
        errors: dict[str, str] = {}
        if user_input is not None:
            dims.update({k: user_input[k] for k in (K_LENGTH, K_WIDTH, K_HEIGHT, K_SLOPE, K_ANGLE, K_DENSITY)})
            dims[K_SIDES] = list(user_input.get(K_SIDES) or [])
            fill = user_input.get(K_FILL)
            dims[K_FILL] = fill if fill else None
            if fill and fill > user_input[K_HEIGHT]:
                errors[K_FILL] = "fill_too_high"
            else:
                silo[CONF_KELLER] = keller_dims(dims)
                return await self.async_step_silo_keller_kg()

        def num(key: str, lo: float, hi: float, step: float, unit: str) -> Any:
            return {
                vol.Required(key, default=dims[key]): NumberSelector(
                    NumberSelectorConfig(
                        min=lo, max=hi, step=step, unit_of_measurement=unit,
                        mode=NumberSelectorMode.BOX,
                    )
                )
            }

        fields: dict[Any, Any] = {}
        fields.update(num(K_LENGTH, 50, 3000, 1, "cm"))
        fields.update(num(K_WIDTH, 50, 3000, 1, "cm"))
        fields.update(num(K_HEIGHT, 50, 600, 1, "cm"))
        fields[vol.Optional(K_FILL, description={"suggested_value": dims.get(K_FILL)})] = (
            NumberSelector(
                NumberSelectorConfig(
                    min=10, max=600, step=1, unit_of_measurement="cm", mode=NumberSelectorMode.BOX
                )
            )
        )
        fields[vol.Optional(K_SIDES, default=list(dims[K_SIDES]))] = SelectSelector(
            SelectSelectorConfig(
                options=list(KELLER_SIDES),
                translation_key="keller_sides",
                multiple=True,
                mode=SelectSelectorMode.LIST,
            )
        )
        fields.update(num(K_SLOPE, 0, 500, 1, "cm"))
        fields.update(num(K_ANGLE, 20, 70, 1, "°"))
        fields.update(num(K_DENSITY, 500, 800, 5, "kg/m³"))
        return self.async_show_form(
            step_id="silo_keller",
            data_schema=vol.Schema(fields),
            last_step=False,
            errors=errors,
            description_placeholders={"free": str(KELLER_FREE_CM)},
        )

    async def async_step_silo_keller_kg(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Ergebnis zeigen: uebernehmen, von Hand aendern, zurueck oder abbrechen."""
        silo = self._data[CONF_SILO]
        dims = silo[CONF_KELLER]
        calc = keller_volume(dims)
        de = self._german()

        def fmt(value: float, digits: int = 2) -> str:
            text = f"{value:,.{digits}f}"
            return text.replace(",", "X").replace(".", ",").replace("X", ".") if de else text

        options = {
            "keller_save": (f"✓ Übernehmen und speichern: {fmt(calc[K_CALC], 0)} kg" if de
                            else f"✓ Use and save: {fmt(calc[K_CALC], 0)} kg"),
        }
        manual = self._manual_kg()
        if manual and manual != calc[K_CALC]:
            options["keller_keep"] = (f"Bisherigen Wert behalten: {fmt(manual, 0)} kg" if de
                                      else f"Keep previous value: {fmt(manual, 0)} kg")
        options["keller_manual"] = "Fassungsvermögen von Hand eingeben" if de else "Enter capacity by hand"
        options["keller_dims"] = "← Maße ändern" if de else "← Change dimensions"
        options.update(self._nav())
        side_names = ", ".join(KELLER_SIDES[x][0 if de else 1] for x in dims[K_SIDES]) or (
            "keine" if de else "none"
        )
        return self.async_show_menu(
            step_id="silo_keller_kg",
            menu_options=options,
            description_placeholders={
                "laenge": fmt(dims[K_LENGTH] / 100),
                "breite": fmt(dims[K_WIDTH] / 100),
                "fuell": fmt(calc["fuellhoehe_eff_cm"] / 100),
                "raum": fmt(calc["raum_m3"]),
                "seiten": side_names,
                "schraegen": fmt(calc["schraegen_m3"]),
                "schraege_h": str(calc["schraege_hoehe_cm"]),
                "volumen": fmt(calc["volumen_m3"]),
                "dichte": fmt(dims[K_DENSITY], 0),
                "kg": fmt(calc[K_CALC], 0),
            },
        )

    def _manual_kg(self) -> float | None:
        """Von Hand eingetragenes Fassungsvermoegen, solange die Masse gleich geblieben sind."""
        old = self._old_silo
        if not old or old.get(CONF_SILO_TYPE) != "keller" or not old.get(CONF_SILO_KG):
            return None
        if keller_dims(old.get(CONF_KELLER), old.get(CONF_SILO_SLOPES)) != self._data[CONF_SILO][CONF_KELLER]:
            return None
        return float(old[CONF_SILO_KG])

    def _save_keller(self, kg: float) -> SubentryFlowResult:
        silo = self._data[CONF_SILO]
        calc = keller_volume(silo[CONF_KELLER])
        silo[CONF_SILO_KG] = float(kg)
        silo[CONF_KELLER] = {**silo[CONF_KELLER], K_CALC: calc[K_CALC]}
        return self._finish()

    async def async_step_keller_save(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Berechneten Wert speichern."""
        return self._save_keller(keller_volume(self._data[CONF_SILO][CONF_KELLER])[K_CALC])

    async def async_step_keller_keep(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Bisher von Hand eingetragenen Wert behalten."""
        return self._save_keller(self._manual_kg() or keller_volume(self._data[CONF_SILO][CONF_KELLER])[K_CALC])

    async def async_step_keller_dims(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Zurueck zu den Massen."""
        return await self.async_step_silo_keller()

    async def async_step_keller_manual(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Fassungsvermoegen von Hand; "zurueck" fuehrt wieder zur Berechnung."""
        if user_input is not None:
            return self._save_keller(user_input[CONF_SILO_KG])
        calc = keller_volume(self._data[CONF_SILO][CONF_KELLER])
        default = self._manual_kg() or calc[K_CALC]
        return self.async_show_form(
            step_id="keller_manual",
            last_step=True,
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_SILO_KG, default=default): NumberSelector(
                        NumberSelectorConfig(
                            min=100, max=100000, step=10, unit_of_measurement="kg",
                            mode=NumberSelectorMode.BOX,
                        )
                    ),
                }
            ),
            description_placeholders={"kg": str(int(calc[K_CALC]))},
        )


def _tank_step(model: str):
    async def step(self: DeviceSubentryFlow, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return self._pick_tank(model)

    step.__doc__ = f"Maulwurftank {model} gewaehlt."
    return step


# je Tankgroesse ein Menue-Schritt (Home Assistant ruft async_step_<Menuepunkt> auf)
for _model in TANK_MODELS:
    setattr(DeviceSubentryFlow, f"async_step_tank_{_model}", _tank_step(_model))


def _options_schema(current: dict[str, Any]) -> vol.Schema:
    """Seitenleiste (ja/nein, Titel, Symbol) und Verlaufszeitraum."""
    return vol.Schema(
        {
            vol.Required(CONF_PANEL, default=current.get(CONF_PANEL, True)): BooleanSelector(),
            vol.Optional(
                CONF_PANEL_TITLE,
                default=current.get(CONF_PANEL_TITLE, DEFAULT_PANEL_TITLE),
            ): TextSelector(),
            vol.Optional(
                CONF_PANEL_ICON,
                default=current.get(CONF_PANEL_ICON, DEFAULT_PANEL_ICON),
            ): IconSelector(),
            vol.Required(
                CONF_HISTORY_HOURS,
                default=current.get(CONF_HISTORY_HOURS, DEFAULT_HISTORY_HOURS),
            ): NumberSelector(
                NumberSelectorConfig(
                    min=0, max=168, step=1, unit_of_measurement="h",
                    mode=NumberSelectorMode.BOX,
                )
            ),
        }
    )


def _clean_options(user_input: dict[str, Any]) -> dict[str, Any]:
    """Eingaben bereinigen: leere Felder auf Standard, Stunden als ganze Zahl."""
    return {
        CONF_PANEL: bool(user_input.get(CONF_PANEL, True)),
        CONF_PANEL_TITLE: (user_input.get(CONF_PANEL_TITLE) or "").strip() or DEFAULT_PANEL_TITLE,
        CONF_PANEL_ICON: user_input.get(CONF_PANEL_ICON) or DEFAULT_PANEL_ICON,
        CONF_HISTORY_HOURS: int(user_input.get(CONF_HISTORY_HOURS, DEFAULT_HISTORY_HOURS) or 0),
    }