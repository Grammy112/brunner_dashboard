"""Vorbelegung aus der Brunner-Modbus-Integration (ueber die Entitaetsregistrierung).

Die Brunner-Modbus-Integration vergibt die eindeutige ID {entry_id}_{gruppe}_{IR|HR}{register}.
Daraus laesst sich ohne Zugriff auf deren Interna ablesen, welche Gruppen (Geraete) es gibt und
welche Entitaet zu welchem Register gehoert. Umbenannte Entitaets-IDs bleiben dabei erhalten.
"""

from __future__ import annotations

import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .const import CONF_DECLINED, CONF_ENTITIES, CONF_GROUP, SOURCE_DOMAIN
from .roles import DeviceType, resolve_reg

_UID = re.compile(r"^(?P<group>.+)_(?P<kind>IR|HR)(?P<key>\d+\+?)$")


def source_index(hass: HomeAssistant) -> dict[tuple[str, str], str]:
    """(Gruppe, Register) -> entity_id fuer alle Brunner-Modbus-Entitaeten."""
    registry = er.async_get(hass)
    entry_ids = [e.entry_id for e in hass.config_entries.async_entries(SOURCE_DOMAIN)]
    index: dict[tuple[str, str], str] = {}
    kinds: dict[tuple[str, str], str] = {}
    for ent in registry.entities.values():
        if ent.platform != SOURCE_DOMAIN or ent.config_entry_id not in entry_ids:
            continue
        prefix = f"{ent.config_entry_id}_"
        if not ent.unique_id.startswith(prefix):
            continue
        match = _UID.match(ent.unique_id[len(prefix):])
        if match is None:
            continue
        group, reg, kind = match["group"], match["key"], match["kind"]
        keys = [(group, reg)]
        if kind == "HR":
            # Holding-Register zusaetzlich unter "<reg>h" (Nummer gibt es evtl. auch als IR, z. B. 3185)
            keys.append((group, f"{reg}h"))
        for key in keys:
            if key not in index:
                index[key] = ent.entity_id
                kinds[key] = kind
            elif key[1] == reg and kind == "IR" and kinds.get(key) == "HR":
                # gleiche Nummer als IR und HR: die reine Nummer meint das Input-Register
                index[key] = ent.entity_id
                kinds[key] = kind
            elif kinds.get(key) == kind and ent.disabled_by is None and _disabled(registry, index[key]):
                # bei mehreren Servern gewinnt der erste; aktive Entitaeten vor deaktivierten
                index[key] = ent.entity_id
    return index


def _disabled(registry: er.EntityRegistry, entity_id: str) -> bool:
    ent = registry.async_get(entity_id)
    return ent is not None and ent.disabled_by is not None


def available_groups(hass: HomeAssistant, dtype: DeviceType) -> list[str]:
    """Gruppen der Brunner-Modbus-Integration, die zu diesem Geraetetyp passen."""
    groups = {group for group, _ in source_index(hass)}
    return [g for g in dtype.groups if g in groups]


def suggest(hass: HomeAssistant, dtype: DeviceType, group: str | None) -> dict[str, str]:
    """Vorschlag Rolle -> entity_id."""
    index = source_index(hass)
    out: dict[str, str] = {}
    for role in dtype.roles():
        ref = resolve_reg(role, group)
        if ref is None:
            continue
        entity_id = index.get(ref)
        if entity_id:
            out[role.key] = entity_id
    return out


def own_entities(hass: HomeAssistant, group: str | None, entity_ids: list[str]) -> list[str]:
    """Entitaeten, die zum Geraet selbst gehoeren.

    Manche Rollen leihen sich Werte eines anderen Geraets (z. B. Heizkreis-Pumpen der BHZ am Kessel,
    Kachelofenkreis am Kaminofen). Solche Werte sagen nichts darueber, ob das Geraet selbst
    Werte liefert. Fremde Entitaeten (nicht aus Brunner Modbus) zaehlen als eigene.
    """
    registry = er.async_get(hass)
    out = []
    for eid in entity_ids:
        ent = registry.async_get(eid)
        if ent is not None and ent.platform == SOURCE_DOMAIN and group:
            prefix = f"{ent.config_entry_id}_"
            match = _UID.match(ent.unique_id[len(prefix):]) if ent.unique_id.startswith(prefix) else None
            if match is not None and match["group"] != group:
                continue
        out.append(eid)
    return out


def gone(hass: HomeAssistant, entity_id: str) -> bool:
    """Entitaet gibt es nicht mehr (weder in der Registry noch als Zustand).

    Passiert, wenn der Brunner-Modbus-Eintrag geloescht und neu angelegt wurde: die neuen
    Entitaeten haben andere eindeutige IDs und je nach Schreibfreigabe eine andere Plattform
    (switch.* statt binary_sensor.*).
    """
    return er.async_get(hass).async_get(entity_id) is None and hass.states.get(entity_id) is None


def device_entities(hass: HomeAssistant, dtype: DeviceType, data: dict[str, Any]) -> dict[str, str]:
    """Zuordnung Rolle -> entity_id eines Geraets, wie sie gerade gilt.

    Gespeicherte Zuordnung aus dem Dialog; Rollen ohne Eintrag (neuere Version) und Rollen,
    deren Entitaet es nicht mehr gibt, werden aus dem Vorschlag ergaenzt. Im Dialog bewusst
    geleerte Rollen bleiben leer.
    """
    entities = dict(data.get(CONF_ENTITIES, {}))
    declined = set(data.get(CONF_DECLINED, []))
    for role, eid in suggest(hass, dtype, data.get(CONF_GROUP)).items():
        if role in declined:
            continue
        if role not in entities or gone(hass, entities[role]):
            entities[role] = eid
    return {role: live_entity(hass, eid) for role, eid in entities.items()}


_LIVE_ORDER = ("switch", "number", "binary_sensor", "sensor")


def live_entity(hass: HomeAssistant, entity_id: str) -> str:
    """Gleiche Brunner-Modbus-Entitaet auf der aktuell aktiven Plattform.

    Schaltet der Server das Schreiben frei (BR_WRITE=1), wird aus sensor.* ein switch.* bzw.
    number.* mit derselben eindeutigen ID. Die Dialog-Zuordnung bleibt so gueltig.
    """
    registry = er.async_get(hass)
    ent = registry.async_get(entity_id)
    if ent is None or ent.platform != SOURCE_DOMAIN:
        return entity_id
    for domain in _LIVE_ORDER:
        other = registry.async_get_entity_id(domain, SOURCE_DOMAIN, ent.unique_id)
        if other is None:
            continue
        state = hass.states.get(other)
        if state is not None and state.state != "unavailable":
            return other
    return entity_id


CONTROL_DOMAINS = ("switch", "number", "select", "button")


def group_controls(hass: HomeAssistant, group: str | None) -> list[str]:
    """Alle Bedienelemente (Schalter, Stellwerte) eines Geraets aus Brunner Modbus.

    Unabhaengig von den Rollen des Dashboards: so erscheint auch ein Schalter, fuer den es
    (noch) keine Rolle gibt. Sortiert nach Registernummer, deaktivierte Entitaeten ausgelassen.
    """
    if not group:
        return []
    registry = er.async_get(hass)
    found: list[tuple[int, str]] = []
    for entry in hass.config_entries.async_entries(SOURCE_DOMAIN):
        prefix = f"{entry.entry_id}_"
        for ent in er.async_entries_for_config_entry(registry, entry.entry_id):
            if ent.disabled_by is not None or ent.domain not in CONTROL_DOMAINS:
                continue
            if not ent.unique_id.startswith(prefix):
                continue
            match = _UID.match(ent.unique_id[len(prefix):])
            if match is None or match["group"] != group:
                continue
            found.append((int(match["key"].rstrip("+")), ent.entity_id))
    return [eid for _, eid in sorted(found)]

