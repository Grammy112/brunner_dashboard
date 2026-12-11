"""Geraetetypen und Rollen des Brunner Dashboards.

Eine Rolle ist ein Platz im Dashboard (z. B. "Puffer oben"), dem im Dialog eine Entitaet zugeordnet
wird. Zu jeder Rolle steht, aus welchem Register der Brunner-Modbus-Integration sie vorbelegt wird
(Registerkarte "Modbus Register BSH" 1.7, siehe brunnermap.py des Servers).

Diese Datei importiert bewusst nichts aus Home Assistant: Aus ihr werden auch die Uebersetzungen
erzeugt (tools/gen_translations.py).

Register-Angabe je Rolle:
  int / "1234+"      Register in der Quellgruppe ("+" = 32-Bit-Summe, die der Server bildet)
  "1234h"            Holding-Register, dessen Nummer es auch als Input-Register gibt (z. B. 3185)
  {Familie: reg}     je Gruppenfamilie verschieden (Kessel, EOS)
  ("bhz", reg)       fest aus einer anderen Gruppe (z. B. Kachelofenkreis fuer den Kaminofen)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

S = "sensor"
B = "binary_sensor"
SW = "switch"
N = "number"

TEMP = (S,)
VAL = (S,)
ONOFF = (B, SW, S)
WRITE_ONOFF = (SW, B, S)
WRITE_NUM = (N, S)


@dataclass(frozen=True)
class Role:
    """Ein Platz im Dashboard."""

    key: str
    de: str
    en: str
    reg: Any = None
    domains: tuple[str, ...] = VAL


@dataclass(frozen=True)
class Section:
    """Abschnitt im Dialog."""

    key: str
    de: str
    en: str
    roles: tuple[Role, ...]
    collapsed: bool = False


@dataclass(frozen=True)
class DeviceType:
    """Geraetetyp (Unterkonfiguration)."""

    key: str
    de: str
    en: str
    icon: str
    # Gruppen der Brunner-Modbus-Integration, aus denen vorbelegt werden kann
    groups: tuple[str, ...]
    sections: tuple[Section, ...] = field(default_factory=tuple)

    def roles(self) -> list[Role]:
        """Alle Rollen in Dialog-Reihenfolge."""
        return [r for s in self.sections for r in s.roles]


def family(group: str) -> str:
    """eos78_2 -> eos78."""
    return group.split("_")[0]


def group_base(group: str) -> int:
    """Registerversatz weiterer EOS: #2 = +10000, #3 = +20000."""
    if group.endswith("_2"):
        return 10000
    if group.endswith("_3"):
        return 20000
    return 0


def resolve_reg(role: Role, group: str | None) -> tuple[str, str] | None:
    """(Gruppe, Registerschluessel) fuer die Vorbelegung, oder None."""
    spec = role.reg
    if spec is None:
        return None
    if isinstance(spec, tuple):
        return spec[0], str(spec[1])
    if group is None:
        return None
    if isinstance(spec, dict):
        spec = spec.get(family(group))
        if spec is None:
            return None
    key = str(spec)
    suffix = key[-1] if key[-1:] in ("+", "h") else ""
    num = int(key.rstrip("+h")) + group_base(group)
    return group, f"{num}{suffix}"


# ------------------------------------------------------------------ Heizzentrale BHZ 3.0
_PERIODS = (
    ("heute", "heute", "today", 3),
    ("gestern", "gestern", "yesterday", 4),
    ("tage5", "letzte 5 Tage", "last 5 days", 5),
    ("wochen4", "letzte 4 Wochen", "last 4 weeks", 6),
    ("monate6", "letzte 6 Monate", "last 6 months", 7),
    ("jahr", "aktuelles Jahr", "current year", "8+"),
)
# Quelle: (Schluessel, de, en, Startregister des Blocks, Erzeugung?)
ENERGY_SOURCES = (
    ("ko", "Kachelofenkreis", "Stove circuit", 2990, True),
    ("we1", "Wärmeerzeuger 1", "Heat generator 1", 3181, True),
    ("solar", "Solar", "Solar thermal", 3301, True),
    ("pv", "PV → Puffer", "PV → buffer", 3330, True),
    ("hk1", "Heizkreis 1", "Heating circuit 1", 3211, False),
    ("hk2", "Heizkreis 2", "Heating circuit 2", 3241, False),
    ("ww", "Warmwasser", "Hot water", 3271, False),
)
PERIOD_KEYS = tuple(p[0] for p in _PERIODS)


def _energy_roles() -> tuple[Role, ...]:
    out = []
    for src, sde, sen, start, _gen in ENERGY_SOURCES:
        for pkey, pde, pen, off in _PERIODS:
            reg = f"{start + 8}+" if off == "8+" else start + off
            out.append(Role(f"{src}_{pkey}", f"{sde} {pde}", f"{sen} {pen}", reg))
    return tuple(out)


BHZ = DeviceType(
    "bhz", "Heizzentrale BHZ 3.0", "Heating centre BHZ 3.0", "mdi:water-boiler", ("bhz",),
    (
        Section("allgemein", "Allgemein", "General", (
            Role("aussen", "Außentemperatur", "Outdoor temperature", 2946, TEMP),
            Role("kessel", "Kessel Wasser", "Boiler water", 2947, TEMP),
            Role("druck", "Anlagendruck", "System pressure", 2958),
            Role("zaehler_leistung", "Gesamtleistung Zähler", "Meter total power", 3346),
        )),
        Section("puffer", "Pufferspeicher", "Buffer tank", (
            Role("puffer_oben", "Puffer oben", "Buffer top", 2943, TEMP),
            Role("puffer_mitte", "Puffer mitte", "Buffer middle", 2944, TEMP),
            Role("puffer_unten", "Puffer unten", "Buffer bottom", 2945, TEMP),
        )),
        Section("heizkreis1", "Heizkreis 1", "Heating circuit 1", (
            Role("hk1_vl", "Vorlauf IST", "Flow actual", 2941, TEMP),
            Role("hk1_soll", "Vorlauf SOLL", "Flow target", 2974, TEMP),
            Role("hk1_rl", "Rücklauf", "Return", 2954, TEMP),
            Role("hk1_pumpe", "Pumpe", "Pump", 2972, ONOFF),
            Role("hk1_ein", "Heizkreis ein/aus", "Circuit on/off", 3141, WRITE_ONOFF),
            Role("hk1_shift", "Wärmer/Kälter", "Warmer/colder", 3142, WRITE_NUM),
            Role("hk1_sommer", "Sommer ab", "Summer from", 3165, WRITE_NUM),
            Role("hk1_leistung", "Aktuelle Leistung", "Current power", 3211),
        )),
        Section("heizkreis2", "Heizkreis 2", "Heating circuit 2", (
            Role("hk2_vl", "Vorlauf IST", "Flow actual", 2942, TEMP),
            Role("hk2_soll", "Vorlauf SOLL", "Flow target", 2975, TEMP),
            Role("hk2_rl", "Rücklauf", "Return", 2955, TEMP),
            Role("hk2_pumpe", "Pumpe", "Pump", 2973, ONOFF),
            Role("hk2_ein", "Heizkreis ein/aus", "Circuit on/off", 3161, WRITE_ONOFF),
            Role("hk2_shift", "Wärmer/Kälter", "Warmer/colder", 3162, WRITE_NUM),
            Role("hk2_sommer", "Sommer ab", "Summer from", "3185h", WRITE_NUM),
            Role("hk2_leistung", "Aktuelle Leistung", "Current power", 3241),
        ), collapsed=True),
        Section("warmwasser", "Warmwasser", "Hot water", (
            Role("ww_vl", "Vorlauf", "Flow", 2966, TEMP),
            Role("ww_rl", "Rücklauf", "Return", 2967, TEMP),
            Role("ww_zirk", "Zirkulation Temperatur", "Circulation temperature", 2957, TEMP),
            Role("ww_pumpe", "Pumpe Zirkulation", "Circulation pump", 2971, ONOFF),
            Role("ww_taster", "Taster Zirkulation", "Circulation button", 2976, WRITE_ONOFF),
            Role("ww_leistung", "Aktuelle Leistung", "Current power", 3271),
        ), collapsed=True),
        Section("erzeuger", "Wärmeerzeuger & Solar", "Heat generators & solar", (
            Role("ko_leistung", "Kachelofenkreis Leistung", "Stove circuit power", 2990),
            Role("ko_rl", "Rücklauf Ofen", "Stove return", 2953, TEMP),
            Role("we1_leistung", "Wärmeerzeuger 1 Leistung", "Heat generator 1 power", 3181),
            Role("we1_vl", "Wärmeerzeuger 1 Vorlauf", "Heat generator 1 flow", 2964, TEMP),
            Role("we1_rl", "Wärmeerzeuger 1 Rücklauf", "Heat generator 1 return", 2965, TEMP),
            Role("we1_kessel", "Wärmeerzeuger 1 Kessel", "Heat generator 1 boiler", 2949, TEMP),
            Role("solar_koll", "Solar Kollektor", "Solar collector", 2956, TEMP),
            Role("solar_leistung", "Solar Leistung", "Solar power", 3301),
            Role("solar_vl", "Solar primär Vorlauf", "Solar primary flow", 2962, TEMP),
            Role("solar_rl", "Solar sekundär Rücklauf", "Solar secondary return", 2948, TEMP),
        ), collapsed=True),
        Section("pv_wp", "Wärmepumpe & PV", "Heat pump & PV", (
            Role("wp_cop", "Wärmepumpe COP", "Heat pump COP", 3384),
            Role("wp_inverter", "Wärmepumpe Verbrauch Inverter", "Heat pump inverter", 3385),
            Role("wp_anf", "Anforderung Wärmepumpe über PV", "Heat pump request via PV", 3348, ONOFF),
            Role("heizstab", "Leistung Heizstab", "Heating rod power", 3347),
            Role("pv_sperre", "Sperrkontakt PV extern", "PV lock contact", 3361, WRITE_ONOFF),
        ), collapsed=True),
        Section("ertraege", "Erträge & Verbräuche", "Yields & consumption",
                _energy_roles(), collapsed=True),
    ),
)

# ------------------------------------------------------------------ BSH
BSH = DeviceType(
    "bsh", "Hausenergie (BSH)", "Home energy (BSH)", "mdi:home-lightning-bolt", ("bsh",),
    (
        Section("haus", "Hausverbrauch", "Household", (
            Role("haus", "Verbrauch Haushalt", "Household power", 5421),
            Role("haus_rest", "Verbrauch ohne WP, E-Stab, E-Auto", "Power without HP, rod, EV", 5422),
            Role("haus_heute", "Verbrauch heute", "Consumption today", 5423),
            Role("haus_gestern", "Verbrauch gestern", "Consumption yesterday", 5424),
            Role("haus_5t", "Verbrauch 5 Tage", "Consumption 5 days", 5425),
        )),
        Section("netz_pv", "Netz & Photovoltaik", "Grid & PV", (
            Role("netz", "Leistung Netz", "Grid power", 5901),
            Role("netz_heute", "Netz-Bezug heute", "Grid import today", 5902),
            Role("netz_gestern", "Netz-Bezug gestern", "Grid import yesterday", 5903),
            Role("pv", "Leistung PV", "PV power", 5921),
            Role("pv_heute", "PV heute", "PV today", 5922),
            Role("pv_gestern", "PV gestern", "PV yesterday", 5923),
            Role("wr", "Wechselrichter Leistung", "Inverter power", 6061),
            Role("wr_heute", "Wechselrichter heute", "Inverter today", 6062),
        )),
        Section("verbraucher", "Große Verbraucher", "Large consumers", (
            Role("wp_netz", "Wärmepumpe Leistung Netz", "Heat pump grid power", 5981),
            Role("wp_pv", "Wärmepumpe Leistung PV", "Heat pump PV power", 6001),
            Role("wp_netz_heute", "Wärmepumpe Netz heute", "Heat pump grid today", 5982),
            Role("wp_pv_heute", "Wärmepumpe PV heute", "Heat pump PV today", 6002),
            Role("estab_netz", "E-Stab Leistung Netz", "Heating rod grid power", 5941),
            Role("estab_pv", "E-Stab Leistung PV", "Heating rod PV power", 5961),
            Role("estab_netz_heute", "E-Stab Netz heute", "Heating rod grid today", 5942),
            Role("estab_pv_heute", "E-Stab PV heute", "Heating rod PV today", 5962),
            Role("auto_netz", "E-Auto Leistung Netz", "EV grid power", 6021),
            Role("auto_pv", "E-Auto Leistung PV", "EV PV power", 6041),
            Role("auto_netz_heute", "E-Auto Netz heute", "EV grid today", 6022),
            Role("auto_pv_heute", "E-Auto PV heute", "EV PV today", 6042),
        ), collapsed=True),
    ),
)

# ------------------------------------------------------------------ EOS (Kaminofen)
EOS = DeviceType(
    "eos", "Kaminofen (EOS)", "Stove (EOS)", "mdi:fireplace",
    ("eos78", "eos78_2", "eos78_3", "eos6", "eos6_2", "eos6_3"),
    (
        Section("ofen", "Kaminofen", "Stove", (
            Role("brennraum", "Temperatur Brennraum", "Combustion chamber", {"eos78": 4161, "eos6": 461}, TEMP),
            Role("schornstein", "Temperatur Schornstein", "Chimney", {"eos78": 4163, "eos6": 463}, TEMP),
            Role("kessel", "Temperatur Kessel Wasser", "Boiler water", {"eos78": 4162, "eos6": 462}, TEMP),
            Role("stufe", "Betriebsstufe", "Operating stage", {"eos78": 4226, "eos6": 526}),
            Role("tuer", "Türkontakt", "Door contact", {"eos78": 4168, "eos6": 468}, (B, S)),
            Role("batterie", "Batterie", "Battery", {"eos78": 4170, "eos6": 470}),
        )),
        Section("statistik", "Abbrände & Kachelofenkreis", "Burns & stove circuit", (
            Role("abbraende", "Anzahl der Abbrände", "Number of burns", {"eos78": 4311}),
            Role("nachlegen", "Anzahl der Nachlegevorgänge", "Number of refills", {"eos78": 4314}),
            Role("anheizfehler", "Anzahl der Anheizfehler", "Ignition errors", {"eos78": 4312}),
            Role("heizfehler", "Anzahl der Heizfehler", "Heating errors", {"eos78": 4313}),
            Role("ko_leistung", "Kachelofenkreis Leistung", "Stove circuit power", ("bhz", 2990)),
            Role("ko_heute", "Kachelofenkreis heute", "Stove circuit today", ("bhz", 2993)),
        )),
        Section("sensoren", "Weitere Fühler", "Further sensors", (
            Role("t4", "EOS Sensor T4", "EOS sensor T4", {"eos78": 4164, "eos6": 464}, TEMP),
            Role("t5", "EOS Sensor T5", "EOS sensor T5", {"eos6": 465}, TEMP),
            Role("t6", "EOS Sensor T6", "EOS sensor T6", {"eos78": 4166, "eos6": 466}, TEMP),
            Role("t7", "EOS Sensor T7", "EOS sensor T7", {"eos78": 4167, "eos6": 467}, TEMP),
        ), collapsed=True),
    ),
)

# ------------------------------------------------------------------ Kessel (BPH, BSV, Pelletikum, Scheitikum)
KESSEL = DeviceType(
    "kessel", "Kessel (Pellet/Scheitholz)", "Boiler (pellet/log)", "mdi:fire",
    ("bph", "bsv", "pellet", "scheit"),
    (
        Section("kessel", "Kessel & Puffer", "Boiler & buffer", (
            Role("brennraum", "Brennraum", "Combustion chamber", {"bph": 5062, "pellet": 1261}, TEMP),
            Role("puffer_oben", "Puffer oben", "Buffer top",
                 {"bph": 5066, "bsv": 1464, "pellet": 1265, "scheit": 1063}, TEMP),
            Role("puffer_mitte", "Puffer mitte", "Buffer middle",
                 {"bph": 5065, "bsv": 1461, "pellet": 1264, "scheit": 1061}, TEMP),
            Role("puffer_unten", "Puffer unten", "Buffer bottom",
                 {"bph": 5064, "bsv": 1463, "pellet": 1263, "scheit": 1062}, TEMP),
            Role("ww", "Warmwasserspeicher", "Hot water tank", {"bph": 5067, "pellet": 1266}, TEMP),
            Role("ww_soll", "Solltemperatur WW-Speicher", "Hot water target", {"bph": 5161, "bsv": 1561}, TEMP),
            Role("aussen", "Außentemperatur", "Outdoor temperature", {"bph": 5068, "bsv": 1465}, TEMP),
        )),
        Section("heizkreise", "Heizkreise", "Heating circuits", (
            Role("hk1_vl", "Heizkreis 1 Vorlauf", "Circuit 1 flow", {"bph": 5061, "bsv": 1462}, TEMP),
            Role("hk1_ein", "Heizkreis 1 ein/aus", "Circuit 1 on/off", {"bph": 5201, "bsv": 1581}, WRITE_ONOFF),
            Role("hk1_shift", "Heizkreis 1 wärmer/kälter", "Circuit 1 warmer/colder",
                 {"bph": 5202, "bsv": 1582}, WRITE_NUM),
            Role("hk2_vl", "Heizkreis 2 Vorlauf", "Circuit 2 flow", {"bph": 5069, "bsv": 1466}, TEMP),
            Role("hk2_ein", "Heizkreis 2 ein/aus", "Circuit 2 on/off", {"bph": 5221, "bsv": 1601}, WRITE_ONOFF),
            Role("hk2_shift", "Heizkreis 2 wärmer/kälter", "Circuit 2 warmer/colder",
                 {"bph": 5222, "bsv": 1602}, WRITE_NUM),
            # Pumpen meldet nur die Heizzentrale; vorbelegt aus der BHZ, im Dialog aenderbar
            Role("hk1_pumpe", "Heizkreis 1 Pumpe", "Circuit 1 pump", ("bhz", 2972), ONOFF),
            Role("hk2_pumpe", "Heizkreis 2 Pumpe", "Circuit 2 pump", ("bhz", 2973), ONOFF),
            Role("ww_pumpe", "Warmwasser Pumpe", "Hot water pump", ("bhz", 2971), ONOFF),
        ), collapsed=True),
        Section("pellets", "Pelletverbrauch", "Pellet consumption", (
            Role("pellets_heute", "Pellets heute", "Pellets today", {"bph": 5101, "pellet": 1301}),
            Role("pellets_gestern", "Pellets gestern", "Pellets yesterday", {"bph": 5102, "pellet": 1302}),
            Role("pellets_tage5", "Pellets letzte 5 Tage", "Pellets last 5 days", {"bph": 5103, "pellet": 1303}),
            Role("pellets_wochen4", "Pellets letzte 4 Wochen", "Pellets last 4 weeks",
                 {"bph": 5104, "pellet": 1304}),
            Role("pellets_monate6", "Pellets letzte 6 Monate", "Pellets last 6 months",
                 {"bph": 5105, "pellet": 1305}),
            Role("pellets_jahr", "Pellets aktuelles Jahr", "Pellets current year",
                 {"bph": "5107+", "pellet": "1307+"}),
        ), collapsed=True),
    ),
)

DEVICE_TYPES: dict[str, DeviceType] = {t.key: t for t in (BHZ, BSH, EOS, KESSEL)}

# Pelletlager (nur Kessel): Bauform. Beide Varianten entnehmen mit dem Brunner Pellet-Maulwurf von oben.
SILO_TYPES: dict[str, tuple[str, str]] = {
    "keins": ("Kein Lager anzeigen", "Don't show storage"),
    "maulwurftank": (
        "Maulwurftank (Gewebetank im Stahlgestell) – Größe im nächsten Schritt",
        "Mole tank (fabric tank in steel frame) – size in the next step",
    ),
    "keller": (
        "Kellerlager mit Pellet-Maulwurf – Maße und Schrägen im nächsten Schritt",
        "Cellar store with pellet mole – dimensions and slopes in the next step",
    ),
}
# Fruehere Bauformen (Version 1.4.0) weiter lesen
SILO_ALIASES = {"sack": "maulwurftank", "gehaeuse": "keller"}

# Maulwurftank laut Brunner-Datenblatt 1.2: Groesse, Gestellhoehe, Grundflaeche und Inhalt
TANK_MODELS: dict[str, tuple[str, int, int, int]] = {
    # Schluessel: (Groesse, Hoehe cm, Kante cm, Inhalt kg)
    "small_170": ("Small", 170, 189, 2900),
    "small_190": ("Small", 190, 189, 3400),
    "small_205": ("Small", 205, 189, 3700),
    "small_220": ("Small", 220, 189, 4000),
    "medium_170": ("Medium", 170, 217, 4000),
    "medium_190": ("Medium", 190, 217, 4600),
    "medium_205": ("Medium", 205, 217, 5000),
    "medium_220": ("Medium", 220, 217, 5400),
    "large_170": ("Large", 170, 248, 5100),
    "large_190": ("Large", 190, 248, 5700),
    "large_205": ("Large", 205, 248, 6500),
    "large_220": ("Large", 220, 248, 7200),
}


def tank_label(key: str) -> str:
    """z. B. "Medium · 205 cm hoch · 217 × 217 cm · 5,0 t"."""
    size, height, edge, kg = TANK_MODELS[key]
    return f"{size} · {height} cm hoch · {edge} × {edge} cm · {kg / 1000:.1f} t".replace(".", ",")


# Schraegboeden im Kellerlager (45°, ab Seitenlaengen ueber 2,5 m)
SILO_SLOPES: dict[str, tuple[str, str]] = {
    "0": ("Keine Schrägen", "No slopes"),
    "1": ("Eine Schräge (45°)", "One slope (45°)"),
    "2": ("Zwei Schrägen (45°)", "Two slopes (45°)"),
}

# Seiten fuer Schraegboeden im Kellerlager (Laenge = links-rechts, Breite = vorne-hinten)
KELLER_SIDES: dict[str, tuple[str, str]] = {
    "links": ("Links", "Left"),
    "rechts": ("Rechts", "Right"),
    "vorne": ("Vorne", "Front"),
    "hinten": ("Hinten", "Back"),
}
# Fruehere Anzahl Schraegen (1.5.0) als Seiten lesen
SLOPES_TO_SIDES = {"0": [], "1": ["links"], "2": ["links", "rechts"]}

# Kesselgruppen, die Pellets verfeuern
PELLET_FAMILIES = ("bph", "pellet")

GROUP_TITLES = {
    "bhz": "Heizzentrale BHZ 3.0", "bsh": "BSH", "eos78": "EOS 7/8 #1", "eos78_2": "EOS 7/8 #2",
    "eos78_3": "EOS 7/8 #3", "eos6": "EOS 6 #1", "eos6_2": "EOS 6 #2", "eos6_3": "EOS 6 #3",
    "bph": "BPH Pelletheizung", "bsv": "BSV Scheitholzvergaser", "pellet": "Pelletikum",
    "scheit": "Scheitikum",
}
