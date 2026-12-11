/*
 * Brunner Dashboard – Karten, Dashboard-Strategie und Seitenleiste fuer den BRUNNER Energiemanager.
 *
 * Karten (alle mit visuellem Editor, alle auch per YAML):
 *   custom:brunner-anlage-card     Anlagenbild: Erzeuger -> Puffer -> Verbraucher
 *   custom:brunner-puffer-card     Pufferspeicher mit Schichtung
 *   custom:brunner-heizkreis-card  Heizkreis 1/2 mit Bedienung (ein/aus, waermer/kaelter, Sommer ab)
 *   custom:brunner-kessel-card     Kessel (BPH, Pelletikum, BSV, Scheitikum): Kessel, Puffer-Ladung, Heizkreise
 *   custom:brunner-ofen-card       Kaminofen (EOS): Brennraum, Stufe, Tuer, Abbraende
 *   custom:brunner-energie-card    Hausenergie (BSH): PV, Netz, Haus, Waermepumpe, E-Stab, E-Auto
 *   custom:brunner-schema-card     Anlagenbild in den Farben des Brunner-Hydraulikschemas
 *   custom:brunner-ertraege-card   Ertraege/Verbraeuche bzw. Pelletverbrauch je Zeitraum
 *   custom:brunner-werte-card      alle Werte eines Abschnitts (oder "weitere")
 *   custom:brunner-bedienung-card  schreibende Register: Heizkreis ein/aus, waermer/kaelter, Sommer ab, Zirkulation, PV-Sperre
 *
 * Gemeinsame Optionen:  device: <Geraete-ID oder Name>   title: <Text>
 *                       entities: { rolle: entity_id }  (ueberschreibt die Zuordnung aus dem Dialog)
 * Strategie:            strategy: { type: custom:brunner, devices: [...], overview: true, history_hours: 24 }
 */

const VERSION = "1.17.4";

/* ------------------------------------------------------------------ Daten */
let _cfg = null;
let _cfgAt = 0;
let DATA_GEN = 0; // erhoeht nach Aenderungen an der Konfiguration (z. B. Pufferspeicher), Karten laden dann neu
function loadConfig(hass, force = false) {
  if (force || !_cfg || Date.now() - _cfgAt > 30000) {
    _cfgAt = Date.now();
    _cfg = hass.callWS({ type: "brunner_dashboard/config" }).catch((err) => {
      _cfg = null;
      throw err;
    });
  }
  return _cfg;
}

const isDe = (hass) =>
  String(hass?.locale?.language || hass?.language || navigator.language || "de").startsWith("de");

const T = {
  de: {
    notConfigured: "Das Brunner Dashboard ist noch nicht eingerichtet.",
    noDevice: "Kein passendes Gerät gefunden. Lege es unter Einstellungen › Geräte & Dienste › Brunner Dashboard › Gerät hinzufügen an.",
    noRoles: "Diesem Gerät sind hier noch keine Entitäten zugeordnet.",
    overview: "Übersicht",
    outdoor: "Außen",
    pressure: "Druck",
    flow: "Vorlauf",
    target: "Soll",
    ret: "Rücklauf",
    spread: "Spreizung",
    pump: "Pumpe",
    power: "Leistung",
    on: "Ein",
    off: "Aus",
    shift: "Wärmer/Kälter",
    summer: "Sommer ab",
    stage: "Betriebsstufe",
    door: "Tür",
    doorOpen: "offen",
    doorClosed: "zu",
    battery: "Batterie",
    chimney: "Schornstein",
    water: "Kessel Wasser",
    burns: "Abbrände",
    refills: "Nachlegen",
    errors: "Fehler",
    house: "Haus",
    grid: "Netz",
    pv: "PV",
    inverter: "Wechselrichter",
    heatpump: "Wärmepumpe",
    rod: "E-Stab",
    car: "E-Auto",
    today: "heute",
    gen: "Erzeugung",
    use: "Verbrauch",
    pellets: "Pellets",
    extra: "Weitere Werte",
    hk: "Heizkreis",
    ww: "Warmwasser",
    stove: "Kachelofen",
    we1: "Wärmeerzeuger 1",
    solar: "Solar",
    kessel: "Kessel",
    buffer: "Puffer",
    history: "Verlauf",
    device: "Gerät",
    title: "Titel (optional)",
    section: "Abschnitt",
    circuit: "Heizkreis",
    period: "Zeitraum",
    auto: "automatisch",
    writeHint: "Zum Bedienen in Brunner Modbus das Server-Passwort hinterlegen (und BR_WRITE=1 im Server).",
  },
  en: {
    notConfigured: "Brunner Dashboard has not been set up yet.",
    noDevice: "No matching device found. Add it under Settings › Devices & services › Brunner Dashboard › Add device.",
    noRoles: "No entities have been assigned for this card yet.",
    overview: "Overview",
    outdoor: "Outdoor",
    pressure: "Pressure",
    flow: "Flow",
    target: "Target",
    ret: "Return",
    spread: "Spread",
    pump: "Pump",
    power: "Power",
    on: "On",
    off: "Off",
    shift: "Warmer/colder",
    summer: "Summer from",
    stage: "Operating stage",
    door: "Door",
    doorOpen: "open",
    doorClosed: "closed",
    battery: "Battery",
    chimney: "Chimney",
    water: "Boiler water",
    burns: "Burns",
    refills: "Refills",
    errors: "Errors",
    house: "House",
    grid: "Grid",
    pv: "PV",
    inverter: "Inverter",
    heatpump: "Heat pump",
    rod: "Heating rod",
    car: "EV",
    today: "today",
    gen: "Generation",
    use: "Consumption",
    pellets: "Pellets",
    extra: "Further values",
    hk: "Heating circuit",
    ww: "Hot water",
    stove: "Stove",
    we1: "Heat generator 1",
    solar: "Solar",
    kessel: "Boiler",
    buffer: "Buffer",
    history: "History",
    device: "Device",
    title: "Title (optional)",
    section: "Section",
    circuit: "Heating circuit",
    period: "Period",
    auto: "automatic",
    writeHint: "To control, enter the server password in Brunner Modbus (and BR_WRITE=1 on the server).",
  },
};
const tr = (hass, key) => (isDe(hass) ? T.de : T.en)[key] ?? key;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const BAD = new Set(["unavailable", "unknown", "", undefined, null]);

/* Temperatur -> Farbe: blau (kalt) - violett - orange - rot (heiss), ohne Gruen */
const TEMP_STOPS = [
  [20, [33, 150, 243]],
  [35, [126, 87, 194]],
  [50, [255, 152, 0]],
  [70, [229, 57, 53]],
];
function tempColor(t) {
  if (t == null || Number.isNaN(t)) return "var(--disabled-color, #9e9e9e)";
  if (t <= TEMP_STOPS[0][0]) return `rgb(${TEMP_STOPS[0][1]})`;
  for (let i = 1; i < TEMP_STOPS.length; i++) {
    const [t1, c1] = TEMP_STOPS[i];
    const [t0, c0] = TEMP_STOPS[i - 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * f)).join(",")})`;
    }
  }
  return `rgb(${TEMP_STOPS[TEMP_STOPS.length - 1][1]})`;
}

const COMPACT_BELOW = 520;

/* Liefert die Entitaet einen Wert? (vorhanden und nicht unavailable/unknown) */
const stateOk = (hass, eid) => {
  const s = eid && hass?.states?.[eid];
  return !!s && !BAD.has(s.state);
};
/* Hat ein Geraet mindestens einen eigenen Wert? (dev.own: ohne Werte, die es sich von anderen Geraeten leiht) */
const devHasData = (hass, dev) => (dev.own || Object.values(dev.entities || {})).some((e) => stateOk(hass, e));

const CARD_TYPES = {
  anlage: ["bhz", "kessel"],
  schema: ["bhz", "kessel"],
  puffer: ["bhz", "kessel"],
  heizkreis: ["bhz", "kessel"],
  kessel: ["kessel"],
  ofen: ["eos"],
  energie: ["bsh"],
  ertraege: ["bhz", "kessel"],
  werte: ["bhz", "bsh", "eos", "kessel"],
  bedienung: ["bhz", "kessel"],
  silo: ["kessel"],
};

const BASE_CSS = `
  :host { display:block; --br-red:#c8102e; --br-red-soft:rgba(200,16,46,.12); }
  .hdr .pgear { margin-left:auto; background:none; border:none; cursor:pointer; color:var(--secondary-text-color); padding:6px; border-radius:50%; display:inline-flex; }
  .hdr .golink + .pgear { margin-left:4px; }
  .hdr .pgear:hover { background:var(--br-red-soft); color:var(--br-red); }
  .tks text { font-size:12px; }
  ha-card { padding:var(--br-pad, 16px); height:100%; box-sizing:border-box; container-type:inline-size; overflow:hidden; }
  /* Breitbild: Bild links, Werte und Bedienung rechts */
  .wide { display:block; }
  .wide .pic .svgbox { width:100%; }
  .wide .side > :first-child { margin-top:8px; }
  @container (min-width: 820px) {
    .wide { display:grid; grid-template-columns:minmax(0,1.25fr) minmax(0,1fr); gap:28px; align-items:stretch; }
    .wide .pic { display:flex; align-items:center; }
    /* rechte Spalte fuellt die ganze Hoehe der Grafik: Kacheln und Schalter verteilen sich gleichmaessig */
    .wide .side { display:flex; flex-direction:column; gap:10px; }
    .wide .side > * { flex:1 1 auto; margin-top:0 !important; }
    .wide .side .tile { display:flex; flex-direction:column; justify-content:center; }
    .wide .side .tile { padding:12px 16px; }
    .wide .side .tile .x { font-size:clamp(1.3em, 2.1cqw, 2.1em); }
    .wide .side .tile .l { font-size:clamp(.85em, 1.1cqw, 1.05em); }
    .wide .side > :first-child { margin-top:0; }
    .grid2 { grid-template-columns:repeat(auto-fit,minmax(170px,1fr)) !important; }
    .rows2 { columns:2; column-gap:40px; }
    .rows2 .row { break-inside:avoid; }
    .ctlgrid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr)); column-gap:12px; }
  }
  /* Brunner-Bedienelemente */
  .bctl { display:flex; align-items:center; gap:12px; padding:10px 14px; border-radius:14px;
          background: var(--secondary-background-color); margin:6px 0; }
  .bctl .ic { width:36px; height:36px; flex:none; border-radius:50%; display:flex; align-items:center; justify-content:center;
              background: var(--br-red-soft); color: var(--br-red); }
  .bctl .ic ha-icon { --mdc-icon-size:20px; }
  .bctl.ro .ic { background: rgba(127,127,127,.15); color: var(--secondary-text-color); }
  .bctl .lb { flex:1; min-width:0; }
  .bctl .lb .n { font-weight:500; }
  .bctl .lb .s { font-size:.82em; color: var(--secondary-text-color); }
  .bsw { position:relative; width:52px; height:30px; flex:none; border-radius:15px; border:none; padding:0; cursor:pointer;
         background: rgba(127,127,127,.35); transition: background .2s; }
  .bsw::after { content:""; position:absolute; top:3px; left:3px; width:24px; height:24px; border-radius:50%; background:#fff;
                box-shadow:0 1px 3px rgba(0,0,0,.35); transition:left .2s; }
  .bsw.on { background: var(--br-red); }
  .bsw.on::after { left:25px; }
  .bstep { display:flex; align-items:center; flex:none; border-radius:18px; overflow:hidden;
           background: var(--card-background-color); border:1px solid var(--divider-color); }
  .bstep button { border:none; background:none; width:36px; height:34px; font-size:20px; line-height:34px; cursor:pointer;
                  color: var(--br-red); padding:0; }
  .bstep button:hover { background: var(--br-red-soft); }
  .bstep .val { min-width:62px; text-align:center; font-weight:600; }
  .bbtn { border:none; border-radius:18px; padding:8px 16px; flex:none; cursor:pointer; font-weight:500;
          background: var(--br-red); color:#fff; }
  .bbtn.on { background: var(--br-red-soft); color: var(--br-red); }
  .bsw:disabled, .bstep button:disabled, .bbtn:disabled { cursor:not-allowed; opacity:.4; }
  .bstep button:disabled:hover { background:none; }
  .bscale { display:flex; gap:3px; margin-top:6px; }
  .bscale span { flex:1; height:5px; border-radius:3px; background: var(--divider-color); }
  .bscale span.neg { background:#488fc2; }
  .bscale span.pos { background: var(--br-red); }
  .bscale span.mid { background: var(--primary-text-color); opacity:.5; }
  .hdr { display:flex; align-items:center; gap:8px; margin-bottom:12px; }
  .hdr .t { font-size:1.15em; font-weight:500; flex:1; }
  .golink { display:inline-flex; align-items:center; gap:2px; padding:4px 6px 4px 12px; border-radius:16px; cursor:pointer;
            font-size:.88em; font-weight:500; white-space:nowrap; text-decoration:none;
            color: var(--br-red); background: var(--br-red-soft); margin-left:auto; }
  .golink ha-icon { --mdc-icon-size:18px; color: inherit; }
  .golink:hover { filter: brightness(.95); }
  .hdr ha-icon { color: var(--state-icon-color, var(--paper-item-icon-color)); }
  .muted { color: var(--secondary-text-color); }
  .hint { color: var(--secondary-text-color); font-size:.9em; }
  .warn { color: var(--warning-color, #ffa600); font-size:.85em; margin-top:8px; }
  .click { cursor:pointer; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; }
  .chip { display:inline-flex; align-items:center; gap:4px; padding:4px 10px; border-radius:16px;
          background: var(--secondary-background-color); font-size:.9em; cursor:pointer; }
  .chip ha-icon { --mdc-icon-size:18px; }
  .chip.on { background: rgba(229,57,53,.15); color: var(--error-color, #e53935); }
  .chip.sel { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .row { display:flex; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid var(--divider-color); }
  .row:last-child { border-bottom:none; }
  .row .n { flex:1; }
  .row .v { font-weight:500; white-space:nowrap; }
  .ctl { display:inline-flex; align-items:center; gap:4px; }
  .btn { border:none; border-radius:50%; width:30px; height:30px; cursor:pointer; font-size:18px; line-height:30px;
         background: var(--secondary-background-color); color: var(--primary-text-color); padding:0; }
  .btn:hover { background: var(--divider-color); }
  .tog { border:none; border-radius:14px; padding:4px 12px; cursor:pointer; font-weight:500;
         background: var(--secondary-background-color); color: var(--primary-text-color); }
  .tog.on { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .big { font-size:2em; font-weight:400; line-height:1.1; }
  .grid2 { display:grid; grid-template-columns: 1fr 1fr; gap:10px; }
  .tile { background: var(--secondary-background-color); border-radius:12px; padding:10px; }
  .tile .l { font-size:.85em; color: var(--secondary-text-color); }
  .tile .x { font-size:1.3em; font-weight:500; }
  /* Kachel mit Symbol und Mini-Anzeige. Die Kachel ist ihr eigener Container: Aufbau nach IHRER Breite,
     nicht nach der Karte (gleiche Kachel steht mal in 1, 2 oder 3 Spalten).
     schmal:  [Symbol] [Text]        breit (ab 300 px): [Symbol] [Text] [Anzeige]
                       [Anzeige]                                                   */
  .tile.ti { display:block !important; container: brtile / inline-size; padding:12px 14px; text-align:left; }
  .tile.ti .tin { display:grid; grid-template-columns:auto minmax(0,1fr); grid-template-areas:"ic t" ". viz";
                  gap:8px 12px; align-items:center; align-content:center; height:100%;
                  /* Groesse: Karte/alle Karten (--br-ts) mal einzelne Kachel (--tsi), beides im Expertenmodus */
                  --s: calc(var(--br-ts, 1) * var(--tsi, 1)); }
  /* waechst mit der Kachelbreite (cqw = 1 % der Kachel) */
  .tile.ti .tic { grid-area:ic; align-self:start; width:calc(clamp(40px, 26cqw, 76px) * var(--s)); height:calc(clamp(40px, 26cqw, 76px) * var(--s));
                  border-radius:50%; display:flex; align-items:center; justify-content:center;
                  background: color-mix(in srgb, var(--tc, var(--br-red)) 15%, transparent); color: var(--tc, var(--br-red)); }
  .tile.ti .tic ha-icon { --mdc-icon-size:calc(clamp(22px, 14cqw, 40px) * var(--s)); }
  .tile.ti .tt { grid-area:t; min-width:0; }
  .tile.ti .tin .tt .l { font-size:calc(clamp(12px, 7.2cqw, 17px) * var(--s)); line-height:1.3; overflow-wrap:anywhere; }
  .tile.ti .tin .tt .x { font-size:calc(clamp(19px, 15cqw, 40px) * var(--s)); line-height:1.2; font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .tile .lb { display:flex; align-items:center; gap:4px; }
  .bell { all:unset; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; margin:-4px 0;
          border-radius:50%; color: var(--secondary-text-color); opacity:.55; }
  .bell ha-icon { --mdc-icon-size:16px; }
  .bell:hover, .bell:focus-visible { opacity:1; background: var(--divider-color); }
  .bell.set { opacity:1; color: var(--br-red); }
  .bell.ring { opacity:1; color:#e53935; animation: brbell 1.2s ease-in-out infinite; }
  span.bell { cursor:default; }
  @media (pointer: coarse) {
    .bell { width:36px; height:36px; margin:-10px -6px; }
    .bell ha-icon { --mdc-icon-size:18px; }
    .chip[data-act], .chip[data-more] { min-height:34px; padding:4px 12px; }
  }
  @keyframes brbell { 0%,60%,100% { transform:rotate(0) } 10%,30% { transform:rotate(14deg) } 20%,40% { transform:rotate(-14deg) } }
  .tile.ti.alarm { box-shadow: inset 0 0 0 2px #e53935; background: color-mix(in srgb, #e53935 10%, var(--secondary-background-color)); }
  .tile.ti.alarm .x { color:#e53935 !important; }
  .tile.ti .viz { grid-area:viz; width:min(100%, calc(clamp(80px, 72cqw, 220px) * var(--s))); }
  .tile.ti .viz svg { display:block; width:100%; height:auto; overflow:visible; }
  .tile.ti .viz text { font-size:9px; }
  @container brtile (min-width: 260px) {
    .tile.ti .tin { grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:"ic t viz"; align-items:center; }
    .tile.ti .tic { align-self:center; width:calc(clamp(40px, 12cqw, 60px) * var(--s)); height:calc(clamp(40px, 12cqw, 60px) * var(--s)); }
    .tile.ti .tic ha-icon { --mdc-icon-size:calc(clamp(22px, 6.5cqw, 32px) * var(--s)); }
    .tile.ti .tin .tt .l { font-size:calc(clamp(12px, 3.6cqw, 15px) * var(--s)); }
    .tile.ti .tin .tt .x { font-size:calc(clamp(19px, 7cqw, 34px) * var(--s)); }
    .tile.ti .viz { width:min(40cqw, calc(clamp(80px, 26cqw, 150px) * var(--s))); }
  }
  @container brtile (max-width: 170px) {
    .tile.ti .tin { grid-template-columns:minmax(0,1fr); grid-template-areas:"ic" "t" "viz"; }
    .tile.ti .tic { width:34px; height:34px; }
  }
  svg text { fill: var(--primary-text-color); font-family: inherit; }
  svg .sub { fill: var(--secondary-text-color); }
  .flow { stroke-dasharray: 6 6; animation: dash 1s linear infinite; }
  @keyframes dash { to { stroke-dashoffset: -12; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  .spin { animation: spin 2s linear infinite; display:inline-block; }
  @keyframes brflick { to { transform: scale(.86,1.1); } }
  .flick { animation: brflick .45s ease-in-out infinite alternate; transform-origin:50% 85%; display:inline-block; }
  @media (prefers-reduced-motion: reduce) { .spin, .flick { animation:none; } }
  /* Icons als HTML-Ebene ueber der Grafik (foreignObject skaliert in Safari/iOS nicht mit) */
  .svgbox { position:relative; container-type:inline-size; margin:0 auto; }
  .svgbox > svg { display:block; width:100%; height:auto; }
  .svgbox > ha-icon { position:absolute; pointer-events:none; display:block; line-height:0; }
`;

/* ------------------------------------------------------------------ Grundklasse */
/* ------------------------------------------------------------------ Alarmgrenzen
   Jede Grenze ist ein Schwellwert-Helfer von HA (binary_sensor "an" = ausserhalb der Grenzen).
   Die Liste wird fuer alle Karten gemeinsam geladen und hoechstens jede Minute erneuert. */
/* Schluessel einer Kachel fuer die Groesse je Kachel (CSS-Variable --br-tsi-<key>) */
const tileKey = (t) => String(t || "").replace(/<[^>]*>/g, "").toLowerCase()
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "x";

const ALARMS = { list: null, at: 0, ver: 0, busy: null, subs: new Set() };
function alarmLoad(hass, force = false) {
  if (!hass?.callWS) return Promise.resolve([]);
  if (ALARMS.busy) return ALARMS.busy;
  if (!force && ALARMS.list && Date.now() - ALARMS.at < 60000) return Promise.resolve(ALARMS.list);
  ALARMS.busy = hass
    .callWS({ type: "brunner_dashboard/alarms" })
    .then((l) => { ALARMS.list = Array.isArray(l) ? l : []; })
    .catch(() => { ALARMS.list ||= []; })
    .finally(() => {
      ALARMS.at = Date.now();
      ALARMS.ver++;
      ALARMS.busy = null;
      for (const c of [...ALARMS.subs]) {
        if (!c.isConnected) { ALARMS.subs.delete(c); continue; }
        c._sig = null;
        c._update();
      }
    });
  return ALARMS.busy;
}
const alarmsFor = (eid) => (ALARMS.list || []).filter((a) => a.entity_id === eid && !a.disabled);
const alarmOn = (hass, a) => hass.states[a.alarm_entity]?.state === "on";
/* Vorschlag je Einheit: Hysterese, damit der Alarm nicht flattert */
const alarmHyst = (unit) => ({ bar: 0.1, "°C": 1, K: 1, kW: 0.2, W: 200, kWh: 1, kg: 5, t: 0.01, "%": 2 })[unit] ?? 0;

class BrunnerBaseCard extends HTMLElement {
  static cardKey = "werte";

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sig = null;
    this._data = null;
    this._ui = {};
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
  }

  /* Kompaktes Layout fuer schmale Karten (Handy): Grafiken mit eigenem, engerem Aufbau */
  connectedCallback() {
    if (!this._ro && window.ResizeObserver) {
      this._ro = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect?.width || 0;
        const compact = w > 0 && w < COMPACT_BELOW;
        if (compact !== !!this._compact) {
          this._compact = compact;
          this._sig = null;
          this._update();
        }
      });
    }
    this._ro?.observe(this);
  }

  disconnectedCallback() {
    this._ro?.disconnect();
  }

  /* Icon fuer eine SVG-Grafik vormerken (x/y = linke obere Ecke, s = Groesse, in viewBox-Einheiten) */
  ico(x, y, s, icon, color, cls = "") {
    (this._icons ||= []).push({ x, y, s, icon, color, cls });
    return "";
  }

  /* SVG mit den vorgemerkten Icons als prozentual positionierte HTML-Ebene */
  svgBox(W, H, inner, style = "") {
    const ic = this._icons || [];
    this._icons = [];
    const pc = (v, of) => ((v / of) * 100).toFixed(2);
    return `<div class="svgbox" style="${style}"><svg viewBox="0 0 ${W} ${H}">${inner}</svg>${ic
      .map(
        (i) =>
          `<ha-icon icon="${esc(i.icon)}" class="${i.cls}" style="left:${pc(i.x, W)}%;top:${pc(i.y, H)}%;width:${pc(i.s, W)}%;--mdc-icon-size:${pc(i.s, W)}cqw;color:${i.color}"></ha-icon>`
      )
      .join("")}</div>`;
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    this._config = { ...config };
    this._sig = null;
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static getConfigElement() {
    const el = document.createElement("brunner-card-editor");
    el.cardKey = this.cardKey;
    return el;
  }

  static getStubConfig() {
    return {};
  }

  async _update() {
    if (!this._hass || !this._config) return;
    if (!this._data || this._dataGen !== DATA_GEN) {
      try {
        this._dataGen = DATA_GEN;
        this._data = await loadConfig(this._hass);
      } catch (err) {
        this._renderMessage(`Brunner Dashboard: ${esc(err.message || err)}`);
        return;
      }
    }
    const dev = this._resolveDevice();
    this._dev = dev;
    const roles = this._roleMap();
    const sig = JSON.stringify([
      dev?.id,
      this._ui,
      !!this._compact,
      Object.values(roles).map((e) => {
        const s = this._hass.states[e];
        return s ? [s.state, s.attributes.unit_of_measurement] : null;
      }),
      ALARMS.ver,
      this._pufferSig(),
      // Kessel-Brennraum (Erzeuger "in Betrieb") und eigene Fuehler (Ersatz aus der Heizzentrale)
      (this._data.devices || []).map((d) => d.type === "kessel" && this._hass.states[d.entities?.brennraum]?.state),
      Object.values(dev?.entities || {}).map((e) => BAD.has(this._hass.states[e]?.state)),
      !!this._hass.user?.is_admin,
      Object.values(roles).flatMap((e) => alarmsFor(e).map((a) => this._hass.states[a.alarm_entity]?.state)),
    ]);
    if (sig === this._sig) return;
    this._sig = sig;
    if (!this._data.configured && !this._config.entities) {
      this._renderMessage(tr(this._hass, "notConfigured"));
      return;
    }
    if (!dev && !this._config.entities) {
      this._renderMessage(tr(this._hass, "noDevice"));
      return;
    }
    this._linkDone = false;
    this._render();
  }

  _resolveDevice() {
    const devs = this._data?.devices || [];
    const want = this._config.device;
    if (want) return devs.find((d) => d.id === want || d.name === want) || null;
    const types = CARD_TYPES[this.constructor.cardKey] || [];
    return devs.find((d) => types.includes(d.type)) || null;
  }

  get dtype() {
    return this._config.device_type || this._dev?.type;
  }

  _roleMap() {
    const silo = this._dev?.silo?.entity ? { silo: this._dev.silo.entity } : {};
    return { ...(this._dev?.entities || {}), ...this._fallbackRoles(), ...silo, ...(this._config.entities || {}) };
  }

  /* Am Kessel nicht angeschlossene Fuehler (Aussen, Heizkreis-Vorlauf, Warmwasser) aus der Heizzentrale
     derselben Anlage nehmen, solange der eigene Sensor keinen Wert hat. */
  _fallbackRoles() {
    if (this._dev?.type !== "kessel" || ["werte", "bedienung"].includes(this.constructor.cardKey)) return {};
    const bhz = (this._data?.devices || []).find((d) => d.type === "bhz");
    if (!bhz?.entities) return {};
    const own = this._dev.entities || {};
    const ok = (e) => !!e && !!this._hass.states[e] && !BAD.has(this._hass.states[e].state);
    const out = {};
    for (const [role, from] of [["aussen", "aussen"], ["hk1_vl", "hk1_vl"], ["hk2_vl", "hk2_vl"], ["ww", "ww_vl"]])
      if (!ok(own[role]) && ok(bhz.entities[from])) out[role] = bhz.entities[from];
    return out;
  }

  /* Pellet-/Gewichtswerte einheitlich in kg (Server liefert kg, t oder ohne Einheit) */
  kg(role) {
    const v = this.num(role);
    if (v == null) return null;
    const u = String(this.st(role)?.attributes?.unit_of_measurement || "").toLowerCase();
    return u === "t" ? v * 1000 : u === "g" ? v / 1000 : v;
  }

  fmtKg(v) {
    if (v == null || Number.isNaN(v)) return "–";
    const lang = this._hass.locale?.language;
    if (Math.abs(v) >= 1000) return `${(v / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} t`;
    return `${Math.round(v).toLocaleString(lang)} kg`;
  }

  /* mittlerer Pelletverbrauch je Tag: letzte 5 Tage, sonst 4 Wochen, sonst gestern */
  pelletRate() {
    for (const [role, days] of [["pellets_tage5", 5], ["pellets_wochen4", 28], ["pellets_gestern", 1]]) {
      const v = this.kg(role);
      if (v != null && v > 0) return v / days;
    }
    return null;
  }

  /* Lagerstand aus dem Sensor "Pelletlager" */
  silo() {
    const cfg = this._dev?.silo;
    if (!cfg) return null;
    const s = this.st("silo");
    const a = s?.attributes || {};
    const level = this.num("silo");
    const cap = Number(a.kapazitaet ?? cfg.silo_kg) || 0;
    const rate = this.pelletRate();
    const alias = { sack: "maulwurftank", gehaeuse: "keller" };
    const type = cfg.silo_typ || a.silo_typ;
    return {
      type: alias[type] || type,
      size: cfg.groesse || null,
      height: Number(cfg.hoehe_cm) || null,
      edge: Number(cfg.kante_cm) || null,
      keller: cfg.keller || null,
      cap,
      warn: Number(a.warnschwelle ?? cfg.silo_warn) || 0,
      level,
      pct: level != null && cap ? Math.max(0, Math.min(100, (level / cap) * 100)) : null,
      rate,
      days: level != null && rate ? level / rate : null,
      filledAt: a.befuellt_am || null,
      lastAmount: a.zuletzt_nachgefuellt ?? null,
      lastCost: a.zuletzt_kosten ?? null,
      entity: this.eid("silo"),
    };
  }

  eid(role) {
    return this._roleMap()[role];
  }

  has(role) {
    const e = this.eid(role);
    return !!e && !!this._hass.states[e];
  }

  st(role) {
    const e = this.eid(role);
    return e ? this._hass.states[e] : undefined;
  }

  num(role) {
    const s = this.st(role);
    if (!s || BAD.has(s.state)) return null;
    const v = parseFloat(s.state);
    return Number.isNaN(v) ? null : v;
  }

  isOn(role) {
    const s = this.st(role);
    if (!s) return false;
    if (["on", "open", "Ein", "Tür offen"].includes(s.state)) return true;
    const v = parseFloat(s.state);
    return !Number.isNaN(v) && v > 0;
  }

  fmt(role, digits) {
    const s = this.st(role);
    if (!s) return "–";
    if (BAD.has(s.state)) return "–";
    const v = parseFloat(s.state);
    if (!Number.isNaN(v) && /^-?[\d.]+(e[-+]?\d+)?$/i.test(s.state)) {
      const unit = s.attributes.unit_of_measurement || "";
      const d = digits ?? (Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 1);
      const txt = v.toLocaleString(this._hass.locale?.language || undefined, {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
      return unit ? `${txt} ${unit}` : txt;
    }
    if (this._hass.formatEntityState) return this._hass.formatEntityState(s);
    return s.state;
  }

  roleName(role) {
    const de = isDe(this._hass);
    const t = this._data?.types?.[this.dtype];
    for (const sec of t?.sections || []) {
      for (const r of sec.roles) if (r.key === role) return de ? r.de : r.en;
    }
    const s = this.st(role);
    return s?.attributes?.friendly_name || role;
  }

  /* ---- Kachel mit Symbol und Mini-Anzeige
     o = { l: Bezeichnung, x: Wert (HTML), sub, role (Klick -> Details), icon, color (Symbolfarbe),
           viz (SVG aus arc/bar/thermo), xcolor (Farbe des Werts) } */
  tileX(o) {
    const role = o.role || "";
    const a = this._alarmInfo(role);
    let viz = o.viz || "";
    if (a && viz) viz = this._limMarks(viz, a.lower, a.upper);
    const bell = !a
      ? ""
      : a.admin
        ? `<button class="bell ${a.on ? "ring" : a.set ? "set" : ""}" data-act="alarm" data-role="${esc(role)}" data-label="${esc(String(o.l).replace(/<[^>]*>/g, ""))}" title="${esc(a.title)}"><ha-icon icon="${a.on ? "mdi:bell-ring" : a.set ? "mdi:bell" : "mdi:bell-plus-outline"}"></ha-icon></button>`
        : `<span class="bell ${a.on ? "ring" : "set"}" title="${esc(a.title)}"><ha-icon icon="${a.on ? "mdi:bell-ring" : "mdi:bell"}"></ha-icon></span>`;
    const key = tileKey(o.key || role || o.l);
    return `<div class="tile ti ${role ? "click" : ""} ${a?.on ? "alarm" : ""}" ${role ? `data-more="${esc(role)}"` : ""} data-k="${key}" data-label="${esc(String(o.l).replace(/<[^>]*>/g, ""))}" style="--tc:${a?.on ? "#e53935" : o.color || "var(--br-red)"};--tsi:var(--br-tsi-${key}, 1)">
      <div class="tin"><div class="tic"><ha-icon icon="${esc(a?.on ? "mdi:alert" : o.icon || "mdi:information-outline")}"${o.icls && !a?.on ? ` class="${o.icls}"` : ""}></ha-icon></div>
      <div class="tt"><div class="l lb">${o.l}${bell}</div><div class="x"${o.xcolor ? ` style="color:${o.xcolor}"` : ""}>${o.x}</div>${o.sub ? `<div class="l">${o.sub}</div>` : ""}</div>
      ${viz ? `<div class="viz">${viz}</div>` : ""}</div></div>`;
  }

  /* Alarmgrenzen zu einer Rolle: null = keine Glocke (kein Zahlenwert, oder kein Admin und nichts gesetzt) */
  _alarmInfo(role) {
    if (!role || this._config.alarms === false) return null;
    const eid = this.eid(role);
    const s = eid && this._hass.states[eid];
    if (!s) return null;
    ALARMS.subs.add(this);
    if (!ALARMS.list || Date.now() - ALARMS.at > 60000) alarmLoad(this._hass);
    const list = alarmsFor(eid);
    const admin = !!this._hass.user?.is_admin;
    if (!list.length && (!admin || Number.isNaN(parseFloat(s.state)))) return null;
    const de = isDe(this._hass);
    const unit = s.attributes.unit_of_measurement || "";
    const f = (v) => `${Number(v).toLocaleString(this._hass.locale?.language)}${unit ? " " + unit : ""}`;
    const a = list[0];
    const lower = a?.lower ?? null;
    const upper = a?.upper ?? null;
    const title = !a
      ? de ? "Alarmgrenze festlegen" : "Set alarm limit"
      : [lower != null ? `${de ? "unter" : "below"} ${f(lower)}` : "", upper != null ? `${de ? "über" : "above"} ${f(upper)}` : ""]
          .filter(Boolean).join(" · ") + ` → ${a.alarm_entity || a.title}`;
    return { admin, set: !!a, on: list.some((x) => alarmOn(this._hass, x)), lower, upper, title };
  }

  /* Grenzen als rote Striche in die Mini-Anzeige zeichnen (Geometrie wie in vizArc/vizBar/vizThermo) */
  _limMarks(viz, lower, upper) {
    const m = /data-viz="(\w+)" data-a="([-\d.e]+)" data-b="([-\d.e]+)"/.exec(viz);
    if (!m) return viz;
    const [, kind, A, B] = m;
    const lo = Number(A), hi = Number(B);
    const fr = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1)));
    const RED = "#e53935";
    const mark = (v) => {
      if (v == null) return "";
      if (kind === "arc") {
        const t = Math.PI * fr(v), c = Math.cos(t), sn = Math.sin(t);
        const p = (r) => [(34 - r * c).toFixed(2), (32 - r * sn).toFixed(2)];
        const [x1, y1] = p(19), [x2, y2] = p(33);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      if (kind === "bar") {
        const x = (2 + fr(v) * 64).toFixed(1);
        return `<line x1="${x}" y1="10" x2="${x}" y2="30" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      if (kind === "thermo") {
        const y = (30 - 26 * fr(v)).toFixed(1);
        return `<line x1="27" y1="${y}" x2="45" y2="${y}" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      return "";
    };
    const add = mark(lower) + mark(upper);
    return add ? viz.replace(/<\/svg>\s*$/, `${add}</svg>`) : viz;
  }

  /* Farbiger Rahmen an der Aussenkante einer Box, der der Rundung folgt (wie eine Klammer).
     side "l" = linke Kante, "r" = rechte; r = Eckenradius der Box, tail = Laenge oben/unten nach der Rundung */
  edgeArc(bx, by, w, h, r, side, col, sw = 3.5, tail = 10) {
    const s = sw / 2;
    const rr = Math.max(1, r - s);
    const y0 = by + s, y1 = by + h - s;
    let d;
    if (side === "l") {
      const x = bx + s;
      d = `M${x + rr + tail} ${y0} H${x + rr} A${rr} ${rr} 0 0 0 ${x} ${y0 + rr} V${y1 - rr} A${rr} ${rr} 0 0 0 ${x + rr} ${y1} H${x + rr + tail}`;
    } else {
      const x = bx + w - s;
      d = `M${x - rr - tail} ${y0} H${x - rr} A${rr} ${rr} 0 0 1 ${x} ${y0 + rr} V${y1 - rr} A${rr} ${rr} 0 0 1 ${x - rr} ${y1} H${x - rr - tail}`;
    }
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  /* Halbkreis-Anzeige. zones: [[von, bis, Farbe], ...] im Wertebereich lo..hi; ohne zones ein Farbbogen */
  vizArc(v, lo, hi, color, zones = null) {
    if (v == null || Number.isNaN(v)) return "";
    const f = (x) => Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
    const R = 26, cx = 34, cy = 32;
    const pt = (fr) => [cx - R * Math.cos(Math.PI * fr), cy - R * Math.sin(Math.PI * fr)];
    const arc = (a, b, col, w) => {
      const [x1, y1] = pt(a), [x2, y2] = pt(b);
      return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="butt"/>`;
    };
    const fv = f(v);
    let out = arc(0, 1, "rgba(127,127,127,.22)", 7);
    if (zones) {
      out += zones.map(([a, b, col]) => arc(f(a), f(b), col, 7)).join("");
      const [nx, ny] = pt(fv);
      out += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(2)}" y2="${ny.toFixed(2)}" stroke="var(--primary-text-color)" stroke-width="2.4" stroke-linecap="round"/>
              <circle cx="${cx}" cy="${cy}" r="3.6" fill="var(--primary-text-color)"/>`;
    } else if (fv > 0.002) {
      out += arc(0, fv, color, 7);
    }
    return `<svg viewBox="0 0 68 38" data-viz="arc" data-a="${lo}" data-b="${hi}">${out}</svg>`;
  }

  /* Balken mit Schwellen. steps: [[ab Wert, Farbe], ...] aufsteigend; marks = Schwellenstriche */
  vizBar(v, max, steps, unit = "") {
    if (v == null || Number.isNaN(v)) return "";
    const top = Math.max(max, v);
    const col = [...steps].reverse().find(([from]) => v >= from)?.[1] || steps[0][1];
    const w = Math.max(0, Math.min(1, v / top)) * 64;
    const marks = steps.slice(1).map(([from]) => {
      const x = 2 + (from / top) * 64;
      return `<line x1="${x.toFixed(1)}" y1="13" x2="${x.toFixed(1)}" y2="27" stroke="var(--primary-text-color)" stroke-opacity=".45" stroke-width="1.2"/>`;
    }).join("");
    let lastX = -99;
    const lbl = steps.slice(1).map(([from]) => {
      const x = 2 + (from / top) * 64;
      if (x - lastX < 16 || x > 60) return "";
      lastX = x;
      return `<text x="${x.toFixed(1)}" y="38" text-anchor="middle" class="sub">${from}</text>`;
    }).join("");
    return `<svg viewBox="0 0 68 40" data-viz="bar" data-a="0" data-b="${top}"><rect x="2" y="16" width="64" height="8" rx="4" fill="rgba(127,127,127,.22)"/>
      <rect x="2" y="16" width="${w.toFixed(1)}" height="8" rx="4" fill="${col}"/>${marks}${lbl}
      ${unit ? `<text x="66" y="9" text-anchor="end" class="sub">${esc(unit)}</text>` : ""}</svg>`;
  }

  /* kleines Thermometer, Fuellung lo..hi in Temperaturfarbe */
  vizThermo(t, lo, hi) {
    if (t == null || Number.isNaN(t)) return "";
    const f = Math.max(0.06, Math.min(1, (t - lo) / (hi - lo)));
    const col = tempColor(t);
    const top = 4, bot = 30, h = (bot - top) * f;
    return `<svg viewBox="0 0 68 44" data-viz="thermo" data-a="${lo}" data-b="${hi}"><g transform="translate(26 0)">
      <rect x="4" y="${top}" width="8" height="${bot - top + 4}" rx="4" fill="rgba(127,127,127,.22)"/>
      <rect x="5.5" y="${(bot - h).toFixed(1)}" width="5" height="${(h + 4).toFixed(1)}" rx="2.5" fill="${col}"/>
      <circle cx="8" cy="36" r="6.5" fill="${col}"/>
      ${[0, 0.5, 1].map((k) => `<line x1="14" x2="18" y1="${(bot - (bot - top) * k).toFixed(1)}" y2="${(bot - (bot - top) * k).toFixed(1)}" stroke="var(--primary-text-color)" stroke-opacity=".4"/>`).join("")}
      </g></svg>`;
  }

  /* Bedienelement fuer schaltbare/einstellbare Rollen, sonst Anzeige */
  control(role) {
    const e = this.eid(role);
    const s = this.st(role);
    if (!e || !s) return "–";
    const dom = e.split(".")[0];
    if (dom === "switch" || dom === "input_boolean") {
      const on = s.state === "on";
      return `<button class="bsw ${on ? "on" : ""}" data-act="toggle" data-role="${esc(role)}" title="${tr(this._hass, on ? "on" : "off")}"
              ${BAD.has(s.state) ? "disabled" : ""}></button>`;
    }
    if (dom === "number" || dom === "input_number") {
      return `<span class="bstep"><button data-act="dec" data-role="${esc(role)}">−</button>
              <span class="val click" data-more="${esc(role)}">${esc(this.fmt(role))}</span>
              <button data-act="inc" data-role="${esc(role)}">+</button></span>`;
    }
    return `<span class="v click" data-more="${esc(role)}">${esc(this.fmt(role))}</span>`;
  }

  writable(role) {
    const e = this.eid(role);
    return !!e && /^(switch|number|input_boolean|input_number)\./.test(e);
  }

  /* ---- Brunner-Bedienelemente. Ohne Schreibfreigabe (Sensor statt Schalter) gleich aussehend, aber gesperrt. */
  _range(role) {
    const s = this.st(role);
    const a = s?.attributes || {};
    if (a.min != null && a.max != null) return [Number(a.min), Number(a.max), Number(a.step) || 1];
    if (/_shift$/.test(role)) return [-5, 5, 1];
    if (/_sommer$/.test(role)) return [5, 25, 1];
    return [0, 100, 1];
  }

  _signed(v, unit) {
    if (v == null) return "–";
    const n = Math.abs(v).toLocaleString(this._hass.locale?.language, { maximumFractionDigits: 1 });
    return `${v > 0 ? "+" : v < 0 ? "−" : "±"}${n} ${unit}`;
  }

  bCtl({ role, label, sub = "", icon = "mdi:tune", kind = "switch", onTxt, offTxt }) {
    if (!this.has(role)) return "";
    const h = this._hass;
    const w = this.writable(role);
    const ro = w ? "" : "disabled";
    const r = esc(role);
    let right = "";
    let extra = "";
    if (kind === "switch") {
      const on = this.isOn(role);
      sub = sub || (on ? onTxt || tr(h, "on") : offTxt || tr(h, "off"));
      right = `<button class="bsw ${on ? "on" : ""}" ${w ? `data-act="${on ? "off" : "on"}" data-role="${r}"` : ""} ${ro}
               aria-label="${esc(label)}"></button>`;
    } else if (kind === "button") {
      const on = this.isOn(role);
      right = `<button class="bbtn ${on ? "on" : ""}" ${w ? `data-act="on" data-role="${r}"` : ""} ${ro || (on ? "disabled" : "")}>
               ${on ? (isDe(h) ? "läuft" : "running") : isDe(h) ? "Starten" : "Start"}</button>`;
    } else {
      const v = this.num(role);
      const [lo, hi] = this._range(role);
      const txt = kind === "shift" ? this._signed(v, "K") : this.fmt(role, 0);
      right = `<span class="bstep"><button ${w ? `data-act="dec" data-role="${r}"` : ""} ${ro || (v != null && v <= lo ? "disabled" : "")}>−</button>
               <span class="val click" data-more="${r}">${esc(txt)}</span>
               <button ${w ? `data-act="inc" data-role="${r}"` : ""} ${ro || (v != null && v >= hi ? "disabled" : "")}>+</button></span>`;
      if (kind === "shift" && v != null) {
        const segs = [];
        for (let i = lo; i <= hi; i++) {
          const cls = i === 0 ? "mid" : i < 0 && i >= v ? "neg" : i > 0 && i <= v ? "pos" : "";
          segs.push(`<span class="${cls}"></span>`);
        }
        extra = `<div class="bscale">${segs.join("")}</div>`;
      }
    }
    return `<div class="bctl ${w ? "" : "ro"}">
      <div class="ic"><ha-icon icon="${esc(icon)}"></ha-icon></div>
      <div class="lb"><div class="n">${esc(label)}${w ? "" : ` <ha-icon icon="mdi:lock-outline" style="--mdc-icon-size:14px;opacity:.6"></ha-icon>`}</div>
        ${sub ? `<div class="s">${esc(sub)}</div>` : ""}${extra}</div>
      ${right}</div>`;
  }

  /* Bedienelemente eines Heizkreises */
  hkCtls(n) {
    const h = this._hass;
    const de = isDe(h);
    const p = `hk${n}_`;
    return [
      this.bCtl({ role: p + "ein", label: `${tr(h, "hk")} ${n}`, icon: "mdi:radiator", kind: "switch" }),
      this.bCtl({ role: p + "shift", label: tr(h, "shift"), sub: de ? "Verschiebung der Heizkurve" : "Heating curve offset", icon: "mdi:thermometer-plus", kind: "shift" }),
      this.bCtl({ role: p + "sommer", label: tr(h, "summer"), sub: de ? "Heizgrenze Außentemperatur" : "Outdoor heating limit", icon: "mdi:weather-sunny", kind: "temp" }),
    ].join("");
  }

  _onClick(ev) {
    const path = ev.composedPath();
    for (const el of path) {
      if (!(el instanceof HTMLElement || el instanceof SVGElement) || !el.dataset) continue;
      if (el.dataset.act === "alarm") {
        ev.stopPropagation();
        const dlg = document.createElement("brunner-alarm-dialog");
        document.body.appendChild(dlg);
        dlg.open(this, el.dataset.role, el.dataset.label || "");
        return;
      }
      if (el.dataset.act) {
        this._act(el.dataset.act, el.dataset.role, el.dataset.value);
        ev.stopPropagation();
        return;
      }
      if (el.dataset.go) {
        ev.stopPropagation();
        this._go(el.dataset.go);
        return;
      }
      if (el.dataset.more) {
        const entityId = this.eid(el.dataset.more) || el.dataset.more;
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
        return;
      }
      if (el === this.shadowRoot) return;
    }
  }

  /* Zum Geraet: in der Brunner-Seitenleiste deren Reiter, sonst die Sicht des Lovelace-Dashboards */
  _go(path) {
    const ev = new CustomEvent("brunner-open", { detail: { path }, bubbles: true, composed: true, cancelable: true });
    if (!this.dispatchEvent(ev)) return;
    const base = location.pathname.split("/").slice(0, 2).join("/");
    history.pushState(null, "", `${base}/${encodeURIComponent(path)}`);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _act(act, role, value) {
    if (act === "puffer-setup") {
      const dlg = document.createElement("brunner-puffer-dialog");
      document.body.appendChild(dlg);
      dlg.open(this);
      return;
    }
    if (act === "ui") {
      const [k, v] = value.split("=");
      this._ui = { ...this._ui, [k]: v };
      this._sig = null;
      this._update();
      return;
    }
    const e = this.eid(role);
    const s = this.st(role);
    if (!e || !s) return;
    const dom = e.split(".")[0];
    if (act === "toggle" || act === "on" || act === "off") {
      const svc = act === "toggle" ? "toggle" : act === "on" ? "turn_on" : "turn_off";
      this._hass.callService(dom === "input_boolean" ? "input_boolean" : dom, svc, { entity_id: e });
      return;
    }
    // Heizkurve und Sommergrenze in ganzen Schritten, auch wenn das Register Zehntel kann
    const step = /_(shift|sommer)$/.test(role) ? Math.max(1, Number(s.attributes.step) || 1) : Number(s.attributes.step) || 1;
    const min = s.attributes.min ?? -Infinity;
    const max = s.attributes.max ?? Infinity;
    const cur = parseFloat(s.state);
    if (Number.isNaN(cur)) return;
    const next = Math.round((cur + (act === "inc" ? step : -step)) / step) * step;
    this._hass.callService(dom, "set_value", { entity_id: e, value: Math.max(min, Math.min(max, +next.toFixed(3))) });
  }

  _renderMessage(msg) {
    this.shadowRoot.innerHTML = `<style>${BASE_CSS}</style><ha-card><div class="hint">${msg}</div></ha-card>`;
  }

  /* ---- Pufferspeicher-Ausstattung (Anzahl, Groesse, Anschluss), gespeichert am Geraet mit den Pufferfuehlern */
  _pufferHome() {
    const devs = this._data?.devices || [];
    const mine = ["puffer_oben", "puffer_mitte", "puffer_unten"].map((r) => this.eid(r)).filter(Boolean);
    if (!mine.length) return this._dev || null;
    const shares = (d) => ["puffer_oben", "puffer_mitte", "puffer_unten"].some((r) => mine.includes((d.entities || {})[r]));
    // schon eingerichtet an einem Geraet mit denselben Pufferfuehlern, sonst am Geraet, dem die Fuehler gehoeren
    return devs.find((d) => d.puffer && shares(d)) || devs.find((d) => mine.some((e) => (d.own || []).includes(e)) && shares(d)) || this._dev || null;
  }

  pufferCfg() {
    return this._pufferHome()?.puffer || null;
  }

  _pufferSig() {
    const c = this.pufferCfg();
    if (!c) return null;
    return [c, Object.values(c.fuehler || {}).flatMap((m) => Object.values(m)).map((e) => this._hass.states[e]?.state)];
  }

  /* Ladezustand aller Speicher: Temperaturen je Speicher, Prozent und kWh (Volumen x 1,163 Wh/(l·K) x Spreizung) */
  bufferState(cfg = this.pufferCfg()) {
    const tl = cfg?.t_leer ?? CHARGE_EMPTY;
    const tv = cfg?.t_voll ?? CHARGE_FULL;
    const POS = ["oben", "mitte", "unten"];
    const val = (e) => {
      const v = parseFloat(this._hass?.states[e]?.state);
      return Number.isFinite(v) ? v : null;
    };
    const main = Object.fromEntries(POS.map((p) => [p, this.has(`puffer_${p}`) ? this.num(`puffer_${p}`) : null]));
    const n = cfg?.anzahl || 1;
    const tanks = [];
    for (let i = 0; i < n; i++) {
      const map = i ? cfg?.fuehler?.[String(i + 1)] || null : null;
      const own = map ? Object.fromEntries(POS.map((p) => [p, map[p] ? val(map[p]) : null])) : null;
      const hasOwn = !!own && POS.some((p) => own[p] != null);
      const temps = i === 0 || !hasOwn ? main : own;
      const v = POS.map((p) => temps[p]).filter((x) => x != null);
      const avg = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      const liter = cfg?.liter?.[i] ?? null;
      const frac = avg == null ? null : Math.max(0, Math.min(1, (avg - tl) / (tv - tl)));
      const kwhMax = liter ? (liter * 1.163 * (tv - tl)) / 1000 : null;
      tanks.push({ n: i + 1, liter, temps, avg, shared: i > 0 && !hasOwn, map: hasOwn ? map : null,
        pct: frac == null ? null : frac * 100, kwh: frac == null || kwhMax == null ? null : kwhMax * frac, kwhMax });
    }
    const ok = tanks.filter((t) => t.avg != null);
    if (!ok.length) return null;
    const L = ok.reduce((a, t) => a + (t.liter || 1), 0);
    const avg = ok.reduce((a, t) => a + t.avg * (t.liter || 1), 0) / L;
    const kwhMax = tanks.every((t) => t.kwhMax != null) ? tanks.reduce((a, t) => a + t.kwhMax, 0) : null;
    const kwh = kwhMax != null && ok.length === tanks.length ? tanks.reduce((a, t) => a + t.kwh, 0) : null;
    const pct = kwh != null ? (kwh / kwhMax) * 100 : Math.max(0, Math.min(100, ((avg - tl) / (tv - tl)) * 100));
    return { cfg, tanks, avg, pct, kwh, kwhMax, tl, tv };
  }

  fmtKwh(v) {
    return `${Number(v).toLocaleString(this._hass?.locale?.language, { maximumFractionDigits: v < 10 ? 1 : 0 })} kWh`;
  }

  /* "2 × 1000 l" bzw. "1000 + 750 l" */
  bufferSize(buf) {
    const L = buf?.cfg?.liter;
    if (!L?.length) return "";
    const fmt = (v) => Number(v).toLocaleString(this._hass?.locale?.language);
    return L.length > 1 && L.every((v) => v === L[0]) ? `${L.length} × ${fmt(L[0])} l` : `${L.map(fmt).join(" + ")} l`;
  }

  /* Unterzeile der Kachel "Puffer geladen" */
  bufferSub(buf) {
    const de = isDe(this._hass);
    return buf.kwh != null ? `${this.fmtKwh(buf.kwh).replace(" kWh", "")} ${de ? "von" : "of"} ${this.fmtKwh(buf.kwhMax)}` : `Ø ${buf.avg.toFixed(0)} °C`;
  }

  /* weitere Speicher als versetzte Silhouetten hinter dem Hauptspeicher */
  _tankGhosts(tank, rx, buf, uid, colorFn = tempColor) {
    if (!buf || buf.tanks.length < 2) return "";
    const dx = Math.round(tank.w * 0.34);
    const dy = 6;
    const off = [0.14, 0.5, 0.86];
    return buf.tanks
      .slice(1)
      .map((t, j) => ({ t, k: j + 1 }))
      .reverse()
      .map(({ t, k }) => {
        const st = ["oben", "mitte", "unten"].map((p, i) => [t.temps[p], off[i]]).filter(([v]) => v != null);
        const stops = st.length ? st.map(([v, o]) => `<stop offset="${o}" stop-color="${colorFn(v)}"/>`).join("") : `<stop offset="0" stop-color="#bdbdbd"/>`;
        const more = t.map ? Object.values(t.map)[0] : this.eid("puffer_oben") ? "puffer_oben" : "";
        return `<defs><linearGradient id="gh${k}${uid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs>
          <g class="click" data-more="${esc(more)}" opacity="${t.shared ? 0.45 : 0.75}">
            <rect x="${tank.x + k * dx}" y="${tank.y - k * dy}" width="${tank.w}" height="${tank.h}" rx="${rx}" fill="url(#gh${k}${uid})" stroke="var(--divider-color)" stroke-width="2"/>
          </g>`;
      })
      .join("");
  }

  _pufferGear() {
    if (!this._hass?.user?.is_admin || !this._data || (!this.has("puffer_oben") && !this.has("puffer_mitte") && !this.has("puffer_unten"))) return "";
    const de = isDe(this._hass);
    return `<button class="pgear" data-act="puffer-setup" title="${de ? "Pufferspeicher einrichten" : "Set up buffer storage"}"><ha-icon icon="mdi:cog"></ha-icon></button>`;
  }

  /* Zahnrad an den ersten Kopf der Karte haengen */
  withGear(head) {
    const g = this._pufferGear();
    return head && g ? head.replace(/<\/div>$/, `${g}</div>`) : head;
  }

  header(title, icon) {
    const t = this._config.title ?? title;
    // Link zum Geraet (Uebersicht): nur im ersten Kopf der Karte
    let go = "";
    if (this._config.link && !this._linkDone) {
      this._linkDone = true;
      const de = isDe(this._hass);
      go = `<a class="golink" data-go="${esc(this._config.link)}" title="${de ? "Zum Gerät" : "Open device"}">${de ? "Details" : "Details"}<ha-icon icon="mdi:chevron-right"></ha-icon></a>`;
    }
    if (t === "" || t === false) return go ? `<div class="hdr"><span class="t"></span>${go}</div>` : "";
    icon = this._config.icon || icon;
    return `<div class="hdr">${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ""}<span class="t">${esc(t)}</span>${go}</div>`;
  }

  css() {
    return "";
  }

  /* Darstellung: "" = Home Assistant (Standard), "brunner" = Farben des Brunner-Hydraulikschemas.
     Aus der Kartenkonfiguration (look: brunner) oder aus dem Design im Brunner-Panel */
  _look() {
    return this._config?.look || this._brLook || "";
  }

  /* Zeichnet mit der gewaehlten Darstellung: Brunner-Temperaturverlauf nur waehrend des Zeichnens dieser Karte.
     wrap = false: body() liefert eigene ha-card-Elemente (Kessel-Karte) */
  _paint(wrap = true) {
    const b = this._look() === "brunner";
    const keep = b ? TEMP_STOPS.map(([t, c]) => [t, [...c]]) : null;
    if (b) BRUNNER_STOPS.forEach(([t, c], i) => { TEMP_STOPS[i][0] = t; TEMP_STOPS[i][1] = [...c]; });
    try {
      const body = this.body();
      // null = nichts anzuzeigen (z. B. nur nicht angeschlossene Fuehler): Karte ausblenden
      this.style.display = body === null ? "none" : "";
      if (body === null) {
        this.shadowRoot.innerHTML = "";
        return;
      }
      this.shadowRoot.innerHTML = `<style>${BASE_CSS}${b ? BRUNNER_LOOK_CSS : ""}${this.css()}</style>${wrap ? `<ha-card>${body}</ha-card>` : body}`;
    } finally {
      if (keep) keep.forEach(([t, c], i) => { TEMP_STOPS[i][0] = t; TEMP_STOPS[i][1] = c; });
    }
  }

  _render() {
    this._paint(true);
  }

  body() {
    return "";
  }
}

/* ------------------------------------------------------------------ Anlagenbild */
class BrunnerAnlageCard extends BrunnerBaseCard {
  static cardKey = "anlage";

  css() {
    return `
      .sch .pipe { fill:none; stroke-width:5; stroke-linecap:round; }
      .sch .pipe.off { opacity:.28; }
      .sch .dots { fill:none; stroke:#fff; stroke-width:2.2; stroke-linecap:round; stroke-dasharray:1.5 12; animation: brdots 1.1s linear infinite; }
      .sch .dots.rev { animation-direction: reverse; }
      @keyframes brdots { to { stroke-dashoffset:-27; } }
      .sch .fk { animation: brfk .45s ease-in-out infinite alternate; transform-origin:50% 85%; }
      @keyframes brfk { to { transform: scale(.86,1.1); } }
      .selfmade { display:flex; align-items:center; justify-content:flex-end; gap:4px; margin-top:6px; font-size:.75em; color: var(--secondary-text-color); opacity:.8; }
      .selfmade ha-icon { --mdc-icon-size:14px; }
      @media (prefers-reduced-motion: reduce) { .sch .dots, .sch .fk, .sch .spin { animation:none; } }`;
  }

  /* Anlagenbild im Brunner-Schema (fuer die Schema-Karte und die Darstellung "Brunner-Farben" der Anlagen-Karte) */
  /* narrow: Bild steht neben Kacheln (Anlagen-Karte im Breitbild) -> enger Aufbau wie am Handy, waechst mit der Spalte */
  _schemaPic(narrow = false) {
    const h = this._hass;
    const de = isDe(h);
    const { left, right } = this._items();
    const C = !!this._compact || narrow;
    const n = Math.max(left.length, right.length, 3);
    const W = C ? 420 : 900;
    const BW = C ? 150 : 236;
    const BH = C ? 56 : 66;
    const PITCH = C ? 70 : 84;
    const TOP = 34;
    const TW = C ? 66 : 120;
    const tank = { x: W / 2 - TW / 2, y: TOP, w: TW, h: n * PITCH - 14 };
    const H = tank.y + tank.h + 30;
    const uid = Math.random().toString(36).slice(2, 8);
    const IDLE = "var(--disabled-color, #bdbdbd)";
    const GAP = C ? 6 : 8; // halber Abstand Vorlauf/Ruecklauf
    const IC = C ? 20 : 24;
    const BADGE = C ? 30 : 40;
    const short = (txt) => (C ? String(txt).replace("Wärmeerzeuger", "Erzeuger").replace("Heat generator", "Generator").replace(/^Rücklauf /, "RL ").replace(/^Return /, "RL ") : txt);

    const kindOf = (it, sideL) => {
      const r = String(it.role || "");
      if (r.startsWith("solar")) return { vl: BRUNNER.solar, rl: BRUNNER.rl, edge: BRUNNER.solar, badge: "#8a6a00" };
      if (r.startsWith("heizstab")) return { vl: BRUNNER.vl, rl: BRUNNER.rl, edge: "#9e9e9e", badge: "#616161", power: true };
      if (r.startsWith("ww")) return { vl: BRUNNER.ww, rl: BRUNNER.kw, edge: BRUNNER.ww, badge: "#b5530a" };
      return sideL ? { vl: BRUNNER.vl, rl: BRUNNER.rl, edge: BRUNNER.vl, badge: BRUNNER.vl } : { vl: BRUNNER.vl, rl: BRUNNER.rl, edge: BRUNNER.rl, badge: BRUNNER.rl };
    };

    const row = (it, i, m, side) => {
      const sideL = side === "l";
      const k = kindOf(it, sideL);
      const cy = TOP + ((n - m) * PITCH) / 2 + i * PITCH + (BH - 14) / 2 + 7;
      const bx = sideL ? 4 : W - 4 - BW;
      // Leitungen laufen bis zur Puffermitte unter den Speicher: so schliessen sie auch an der Rundung sauber an
      const x1 = sideL ? bx + BW : W / 2;
      const x2 = sideL ? W / 2 : bx;
      const vx1 = sideL ? bx + BW : tank.x + tank.w;
      const vx2 = sideL ? tank.x : bx;
      const on = !!it.active;
      let pipes;
      if (k.power) {
        // Heizstab: Strom statt Wasser, gelb gestrichelt
        pipes = `<path d="M${x1},${cy} H${x2}" fill="none" stroke="${on ? BRUNNER.solar : IDLE}" stroke-width="2.5" stroke-dasharray="7 6"/>`;
      } else {
        const yv = cy - GAP;
        const yr = cy + GAP;
        // Vorlauf fliesst vom Erzeuger zum Puffer bzw. vom Puffer zum Verbraucher (beides nach rechts), Ruecklauf zurueck
        pipes = `
          <path class="pipe ${on ? "" : "off"}" d="M${x1},${yv} H${x2}" stroke="${k.vl}"/>
          <path class="pipe ${on ? "" : "off"}" d="M${x1},${yr} H${x2}" stroke="${k.rl}"/>
          ${on ? `<path class="dots" d="M${x1},${yv} H${x2}"/><path class="dots rev" d="M${x1},${yr} H${x2}"/>` : ""}`;
      }
      let pump = "";
      if (it.pump) {
        const pOn = this.isOn(it.pump);
        const px = (vx1 + vx2) / 2;
        const py = cy - GAP;
        const pr = C ? 10 : 13;
        pump = `<g class="click" data-more="${esc(it.pump)}">
          <circle cx="${px}" cy="${py}" r="${pr}" fill="var(--card-background-color, #fff)" stroke="${pOn ? k.vl : IDLE}" stroke-width="2.5"/>
          ${this.ico(px - pr * 0.75, py - pr * 0.75, pr * 1.5, "mdi:pump", pOn ? k.vl : "var(--secondary-text-color)", pOn ? "spin" : "")}</g>`;
      }
      const tx = bx + (sideL ? 14 : 10) + BADGE + (C ? 6 : 10);
      const bcx = bx + (sideL ? 14 : 10) + BADGE / 2;
      const flame = /^(ko_|brennraum|we1_|kessel)/.test(String(it.role || ""));
      return `${pipes}${pump}
        <g class="click" data-more="${esc(it.role)}">
          <rect x="${bx}" y="${cy - BH / 2}" width="${BW}" height="${BH}" rx="14" fill="var(--secondary-background-color)"/>
          ${on ? this.edgeArc(bx, cy - BH / 2, BW, BH, 14, side, k.edge, 4, C ? 12 : 16) : ""}
          <circle cx="${bcx}" cy="${cy}" r="${BADGE / 2}" fill="${on ? k.badge : IDLE}" fill-opacity="${on ? 0.15 : 0.25}"/>
          ${this.ico(bcx - IC / 2, cy - IC / 2, IC, it.icon, on ? k.badge : "var(--secondary-text-color)", on && flame ? "fk" : "")}
          <text x="${tx}" y="${cy - (it.sub ? 12 : 6)}" font-size="${C ? 11 : 13}" class="sub">${esc(short(it.name))}</text>
          <text x="${tx}" y="${cy + (it.sub ? 8 : 14)}" font-size="${C ? 16 : 21}" font-weight="500">${esc(it.val)}</text>
          ${it.sub ? `<text x="${tx}" y="${cy + (C ? 21 : 25)}" class="sub" font-size="${C ? 10 : 11.5}">${esc(short(it.sub))}</text>` : ""}
        </g>`;
    };

    const layers = [
      ["puffer_oben", this.num("puffer_oben"), 0.14],
      ["puffer_mitte", this.num("puffer_mitte"), 0.5],
      ["puffer_unten", this.num("puffer_unten"), 0.86],
    ].filter(([r]) => this.has(r));
    const stops = layers.length
      ? layers.map(([, t, o]) => `<stop offset="${o}" stop-color="${brunnerTemp(t)}"/>`).join("")
      : `<stop offset="0" stop-color="${IDLE}"/>`;
    const pill = ([role, , o]) => {
      const y = tank.y + tank.h * o;
      const pw = Math.min(tank.w - (C ? 8 : 24), C ? 58 : 84);
      return `<g class="click" data-more="${role}">
        <rect x="${W / 2 - pw / 2}" y="${y - 13}" width="${pw}" height="26" rx="13" fill="rgba(0,0,0,.28)"/>
        <text x="${W / 2}" y="${y + 5.5}" text-anchor="middle" font-size="${C ? 13 : 16}" font-weight="700" style="fill:#fff">${esc(this.fmt(role, 0))}</text></g>`;
    };
    const vals = layers.map(([, t]) => t).filter((t) => t != null);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    const buf = this.bufferState();
    const charge = buf?.pct ?? null;
    const p = this.num("druck");
    const pBad = p != null && (p < 1.0 || p > 2.5);
    const top = [];
    if (this.has("aussen")) top.push(`<tspan class="click" data-more="aussen">${tr(h, "outdoor")} ${esc(this.fmt("aussen"))}</tspan>`);
    if (this.has("druck")) top.push(`<tspan class="click" data-more="druck"${pBad ? ` style="fill:#e53935;font-weight:600"` : ""}>${tr(h, "pressure")} ${esc(this.fmt("druck"))}${pBad ? (de ? " !" : " !") : ""}</tspan>`);
    return this.svgBox(W, H, `
        <defs>
          <linearGradient id="g${uid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
          <linearGradient id="s${uid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".25"/>
            <stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
        </defs>
        <text x="${W / 2}" y="16" text-anchor="middle" class="sub" font-size="${C ? 12 : 14}" style="white-space:pre">${top.join("<tspan>   ·   </tspan>")}</text>
        ${this._tankGhosts(tank, tank.w / 2, buf, uid, brunnerTemp)}
        ${left.map((it, i) => row(it, i, left.length, "l")).join("")}
        ${right.map((it, i) => row(it, i, right.length, "r")).join("")}
        <g class="click" data-more="${layers[0]?.[0] || "puffer_oben"}">
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w / 2}" fill="url(#g${uid})" stroke="rgba(0,0,0,.08)" stroke-width="3"/>
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w / 2}" fill="url(#s${uid})"/>
        </g>
        ${layers.map(pill).join("")}
        <text x="${W / 2}" y="${tank.y + tank.h + 20}" text-anchor="middle" class="sub" font-size="${C ? 12 : 13}">${tr(h, "buffer")}${buf?.cfg ? ` ${this.bufferSize(buf)}` : ""}${charge != null ? ` · ${charge.toFixed(0)} %${C ? "" : ` ${de ? "geladen" : "charged"}`}` : ""}${buf?.kwh != null ? ` · ${this.fmtKwh(buf.kwh)}` : avg != null && !C ? ` · Ø ${avg.toFixed(0)} °C` : ""}</text>
      `);
  }

  _note() {
    if (this._config.hide_note) return "";
    const de = isDe(this._hass);
    return `<div class="selfmade"><ha-icon icon="mdi:home-assistant"></ha-icon>${de ? "Selfmade für Home Assistant · Farben nach dem Brunner-Hydraulikschema" : "Self-made for Home Assistant · colours after the Brunner hydraulic scheme"}</div>`;
  }

  getCardSize() {
    return 6;
  }

  /* Wer ist "Waermeerzeuger 1"? Die Heizzentrale meldet keinen Typ. Antwortet per Modbus genau ein Kessel
     (BPH, Pelletikum, BSV, Scheitikum), ist er es. Mit "generator: <Name>" in der Kartenkonfiguration festlegbar. */
  _generator() {
    const de = isDe(this._hass);
    const FAM = {
      bph: ["Pellets", "pellets", "mdi:grain"],
      pellet: ["Pellets", "pellets", "mdi:grain"],
      bsv: ["Scheitholz", "log wood", "mdi:fire"],
      scheit: ["Scheitholz", "log wood", "mdi:fire"],
    };
    if (this._config.generator) return { name: String(this._config.generator), type: "", icon: "mdi:fire" };
    const ks = (this._data?.devices || []).filter((d) => d.type === "kessel" && devHasData(this._hass, d));
    if (ks.length !== 1) return null;
    const fam = FAM[String(ks[0].group || "").split("_")[0]];
    const bs = this._hass.states[ks[0].entities?.brennraum];
    const t = bs && !BAD.has(bs.state) ? parseFloat(bs.state) : NaN;
    return { name: ks[0].name, type: fam ? (de ? fam[0] : fam[1]) : "", icon: fam ? fam[2] : "mdi:fire", burning: t > 80 };
  }

  _items() {
    const h = this._hass;
    const left = [];
    const right = [];
    if (this.dtype === "kessel") {
      if (this.has("brennraum") || this.has("puffer_oben"))
        left.push({ name: tr(h, "kessel"), icon: "mdi:fire", val: this.has("brennraum") ? this.fmt("brennraum") : "", role: "brennraum", active: (this.num("brennraum") ?? 0) > 80 });
      for (const n of [1, 2])
        if (this.has(`hk${n}_vl`))
          right.push({ name: `${tr(h, "hk")} ${n}`, icon: "mdi:radiator", val: this.fmt(`hk${n}_vl`), role: `hk${n}_vl`, active: this.has(`hk${n}_ein`) ? this.isOn(`hk${n}_ein`) : true });
      if (this.has("ww"))
        right.push({ name: tr(h, "ww"), icon: "mdi:water-thermometer", val: this.fmt("ww"), role: "ww", active: false });
      return { left, right };
    }
    const gen = [
      ["ko_leistung", "stove", "mdi:fireplace"],
      ["we1_leistung", "we1", "mdi:fire"],
      ["solar_leistung", "solar", "mdi:solar-panel-large"],
      ["heizstab", "rod", "mdi:heating-coil"],
    ];
    const we = this._generator();
    for (const [role, label, icon] of gen) {
      if (!this.has(role)) continue;
      const item = { name: tr(h, label), icon, val: this.fmt(role), role, active: (this.num(role) ?? 0) > 0.05 };
      if (role === "we1_leistung" && we) {
        // echter Erzeuger statt "Waermeerzeuger 1"; darunter Funktion und Brennstoff
        item.name = we.name;
        item.icon = we.icon;
        item.sub = [isDe(h) ? "Erzeuger 1" : "Generator 1", we.type].filter(Boolean).join(" · ");
        // ohne Waermemengenzaehler meldet die Heizzentrale 0 kW, auch wenn der Kessel brennt
        if (!item.active && we.burning) {
          item.active = true;
          item.val = isDe(h) ? "in Betrieb" : "running";
        }
      }
      left.push(item);
    }
    if (this.num("kessel") != null && !left.length)
      left.push({ name: tr(h, "kessel"), icon: "mdi:fire", val: this.fmt("kessel"), role: "kessel", active: false });
    for (const n of [1, 2]) {
      if (!this.has(`hk${n}_vl`) && !this.has(`hk${n}_pumpe`)) continue;
      const role = this.has(`hk${n}_vl`) ? `hk${n}_vl` : `hk${n}_pumpe`;
      right.push({
        name: `${tr(h, "hk")} ${n}`,
        icon: "mdi:radiator",
        val: this.has(`hk${n}_vl`) ? this.fmt(`hk${n}_vl`) : "",
        sub: this.has(`hk${n}_soll`) ? `${tr(h, "target")} ${this.fmt(`hk${n}_soll`)}` : "",
        role,
        pump: this.has(`hk${n}_pumpe`) ? `hk${n}_pumpe` : null,
        active: this.has(`hk${n}_pumpe`) ? this.isOn(`hk${n}_pumpe`) : (this.num(`hk${n}_leistung`) ?? 0) > 0.05,
      });
    }
    if (this.has("ww_vl") || this.has("ww_leistung") || this.has("ww_pumpe")) {
      const role = this.has("ww_vl") ? "ww_vl" : this.has("ww_leistung") ? "ww_leistung" : "ww_pumpe";
      right.push({
        name: tr(h, "ww"),
        icon: "mdi:water-thermometer",
        val: this.has("ww_vl") ? this.fmt("ww_vl") : this.fmt(role),
        sub: this.has("ww_rl") ? `${tr(h, "ret")} ${this.fmt("ww_rl")}` : "",
        role,
        pump: this.has("ww_pumpe") ? "ww_pumpe" : null,
        active: (this.num("ww_leistung") ?? 0) > 0.05 || (this.has("ww_pumpe") && this.isOn("ww_pumpe")),
      });
    }
    return { left, right };
  }

  body() {
    const h = this._hass;
    const { left, right } = this._items();
    const tO = this.num("puffer_oben");
    const tM = this.num("puffer_mitte");
    const tU = this.num("puffer_unten");
    const n = Math.max(left.length, right.length, 3);
    const C = !!this._compact;
    const PITCH = C ? 64 : 70;
    const BW = C ? 112 : 148;
    const BH = C ? 52 : 56;
    const W = C ? 340 : 460;
    const TOP = 34;
    const TW = C ? 62 : 78;
    const tank = { w: TW, x: W / 2 - TW / 2, y: TOP, h: n * PITCH - 14 };
    const IC = C ? 20 : 24; // Icongroesse
    const TX = C ? 32 : 42; // Textabstand im Kasten
    const short = (txt) => (C ? txt.replace("Wärmeerzeuger", "Erzeuger").replace("Heat generator", "Generator").replace(/^Rücklauf /, "RL ").replace(/^Return /, "RL ") : txt);
    const H = tank.y + tank.h + 30;
    const uid = Math.random().toString(36).slice(2, 8);
    const HOT = "var(--error-color, #e53935)";
    const brunner = this._look() === "brunner";
    const GEN = brunner ? BRUNNER.vl : "#ff7043";
    const IDLE = "var(--disabled-color, #bdbdbd)";

    const box = (it, i, m, side) => {
      const cy = TOP + ((n - m) * PITCH) / 2 + i * PITCH + (BH - 14) / 2 + 7;
      const bx = side === "l" ? 4 : W - 4 - BW;
      const x1 = side === "l" ? bx + BW : bx;
      const x2 = side === "l" ? tank.x : tank.x + tank.w;
      const y = Math.max(tank.y + 20, Math.min(tank.y + tank.h - 20, cy));
      const col = it.active ? (side === "l" ? GEN : HOT) : IDLE;
      const path = `M${x1},${cy} L${(x1 + x2) / 2},${cy} L${(x1 + x2) / 2},${y} L${x2},${y}`;
      const mx = (x1 + x2) / 2;
      const pumpOn = it.pump && this.isOn(it.pump);
      return `
        <path d="${path}" fill="none" stroke="var(--secondary-background-color)" stroke-width="8" stroke-linejoin="round"/>
        <path d="${path}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" class="${it.active ? "flow" : ""}"/>
        ${
          it.pump
            ? `<g class="click" data-more="${esc(it.pump)}">
                 <circle cx="${mx}" cy="${cy}" r="11" fill="var(--card-background-color, #fff)" stroke="${pumpOn ? HOT : IDLE}" stroke-width="2"/>
                 ${this.ico(mx - 9, cy - 9, 18, "mdi:pump", pumpOn ? HOT : "var(--secondary-text-color)", pumpOn ? "spin" : "")}
               </g>`
            : ""
        }
        <g class="click" data-more="${esc(it.role)}">
          <rect x="${bx}" y="${cy - BH / 2}" width="${BW}" height="${BH}" rx="12" fill="var(--secondary-background-color)"/>
          ${it.active ? this.edgeArc(bx, cy - BH / 2, BW, BH, 12, side, col) : ""}
          ${this.ico(bx + (C ? 7 : 10), cy - IC / 2, IC, it.icon, it.active ? col : "var(--secondary-text-color)")}
          <text x="${bx + TX}" y="${cy - (it.sub ? 10 : 5)}" font-size="${C ? 11 : 12}" class="sub">${esc(short(it.name))}</text>
          <text x="${bx + TX}" y="${cy + (it.sub ? 7 : 13)}" font-size="${C ? 15 : 16}" font-weight="600">${esc(it.val)}</text>
          ${it.sub ? `<text x="${bx + TX}" y="${cy + 21}" class="sub" font-size="${this._compact ? 12 : 11}">${esc(short(it.sub))}</text>` : ""}
        </g>`;
    };

    const layers = [
      ["puffer_oben", tO, 0.16],
      ["puffer_mitte", tM, 0.5],
      ["puffer_unten", tU, 0.84],
    ].filter(([r]) => this.has(r));
    const stops = layers.length
      ? layers.map(([, t, o]) => `<stop offset="${o}" stop-color="${tempColor(t)}"/>`).join("")
      : `<stop offset="0" stop-color="${IDLE}"/>`;
    const pill = ([role, , o]) => {
      const y = tank.y + tank.h * o;
      return `<g class="click" data-more="${role}">
        <rect x="${tank.x + (C ? 6 : 10)}" y="${y - 12}" width="${tank.w - (C ? 12 : 20)}" height="24" rx="12" fill="rgba(0,0,0,.28)"/>
        <text x="${tank.x + tank.w / 2}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="600" style="fill:#fff">${esc(this.fmt(role, 0))}</text>
      </g>`;
    };
    const vals = layers.map(([, t]) => t).filter((t) => t != null);
    const avg = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
    const top = [];
    if (this.has("aussen")) top.push(`<tspan class="click" data-more="aussen">${tr(h, "outdoor")} ${esc(this.fmt("aussen"))}</tspan>`);
    if (this.has("druck")) top.push(`<tspan class="click" data-more="druck">${tr(h, "pressure")} ${esc(this.fmt("druck"))}</tspan>`);
    const title = this._dev?.name || tr(h, "buffer");
    const de = isDe(h);
    const sumKw = (items) => items.reduce((a, it) => a + (it.role && /leistung|heizstab/.test(it.role) ? this.num(it.role) ?? 0 : 0), 0);
    const genKw = sumKw(left);
    const useKw = ["hk1_leistung", "hk2_leistung", "ww_leistung"].reduce((a, r) => a + (this.num(r) ?? 0), 0);
    const buf = this.bufferState();
    const charge = buf?.pct ?? null;
    const kw = (v) => `${v.toLocaleString(h.locale?.language, { maximumFractionDigits: 1 })} kW`;
    const p = this.num("druck");
    const pCol = p == null ? null : p < 1.0 || p > 2.5 ? "#e53935" : p < 1.3 || p > 2.2 ? "#fb8c00" : "#43a047";
    const side = [
      charge != null ? this.tileX({ l: de ? "Puffer geladen" : "Buffer charge", x: `${charge.toFixed(0)} %`, sub: this.bufferSub(buf),
        icon: charge < 25 ? "mdi:battery-low" : charge < 60 ? "mdi:battery-medium" : "mdi:battery-high", color: tempColor(buf.avg),
        viz: this.vizArc(charge, 0, 100, tempColor(buf.avg)) }) : "",
      left.length ? this.tileX({ l: de ? "Erzeugung" : "Generation",
        x: genKw > 0.05 || !left.some((i) => i.active) ? kw(genKw) : de ? "in Betrieb" : "running",
        sub: left.filter((i) => i.active).map((i) => i.name).join(", ") || (de ? "keine aktiv" : "none active"),
        icon: "mdi:fire", color: GEN, viz: this.vizBar(genKw, 10, [[0, GEN]], "kW") }) : "",
      useKw ? this.tileX({ l: de ? "Verbrauch" : "Consumption", x: kw(useKw), icon: "mdi:radiator", color: useKw >= 6 ? "#e53935" : useKw >= 3 ? "#fb8c00" : "#1e88e5",
        sub: useKw >= 6 ? (de ? "hoch" : "high") : useKw >= 3 ? (de ? "mittel" : "medium") : (de ? "niedrig" : "low"),
        viz: this.vizBar(useKw, 10, [[0, "#1e88e5"], [3, "#fb8c00"], [6, "#e53935"]], "kW") }) : "",
      this.has("aussen") ? this.tileX({ l: tr(h, "outdoor"), x: esc(this.fmt("aussen")), role: "aussen",
        icon: (this.num("aussen") ?? 10) < 3 ? "mdi:snowflake-thermometer" : "mdi:thermometer", color: tempColor((this.num("aussen") ?? 10) + 15),
        viz: this.vizThermo(this.num("aussen"), -20, 40) }) : "",
      this.has("druck") ? this.tileX({ l: tr(h, "pressure"), x: esc(this.fmt("druck")), role: "druck", icon: "mdi:gauge", color: pCol || undefined,
        sub: p == null ? "" : p < 1.0 ? (de ? "zu niedrig" : "too low") : p > 2.5 ? (de ? "zu hoch" : "too high") : p < 1.3 || p > 2.2 ? (de ? "prüfen" : "check") : "ok",
        viz: this.vizArc(p, 0, 3, null, [[0, 1.0, "#e53935"], [1.0, 1.3, "#fb8c00"], [1.3, 2.2, "#43a047"], [2.2, 2.5, "#fb8c00"], [2.5, 3, "#e53935"]]) }) : "",
      this.num("kessel") != null ? this.tileX({ l: this.roleName("kessel"), x: esc(this.fmt("kessel")), role: "kessel",
        icon: "mdi:thermometer-water", color: tempColor(this.num("kessel")), viz: this.vizThermo(this.num("kessel"), 20, 90) }) : "",
    ].filter(Boolean);
    return `
      ${this.withGear(this.header(title, "mdi:water-boiler"))}
      <div class="wide${brunner ? " sch" : ""}"><div class="pic">
      ${brunner ? this._schemaPic(side.length > 0) : this.svgBox(W, H, `
        <defs>
          <linearGradient id="g${uid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
          <linearGradient id="s${uid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".3" stop-color="#fff" stop-opacity=".28"/>
            <stop offset=".55" stop-color="#fff" stop-opacity=".0"/></linearGradient>
        </defs>
        <text x="${W / 2}" y="16" text-anchor="middle" class="sub" font-size="12" style="white-space:pre">${top.join("<tspan>   ·   </tspan>")}</text>
        ${this._tankGhosts(tank, tank.w * 0.44, buf, uid)}
        ${left.map((it, i) => box(it, i, left.length, "l")).join("")}
        ${right.map((it, i) => box(it, i, right.length, "r")).join("")}
        <g class="click" data-more="${layers[0]?.[0] || "puffer_oben"}">
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w * 0.44}" fill="url(#g${uid})"
                stroke="var(--divider-color)" stroke-width="2"/>
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w * 0.44}" fill="url(#s${uid})"/>
        </g>
        ${layers.map(pill).join("")}
        <text x="${W / 2}" y="${tank.y + tank.h + 18}" text-anchor="middle" class="sub" font-size="12">${tr(h, "buffer")}${buf?.cfg ? ` ${this.bufferSize(buf)}` : ""}${avg != null ? ` · Ø ${avg.toFixed(0)} °C` : ""}</text>
      `)}</div>
      ${side.length ? `<div class="side"><div class="grid2">${side.join("")}</div></div>` : ""}
      </div>${brunner ? this._note() : ""}`;
  }
}

/* ------------------------------------------------------------------ Anlagenbild im Brunner-Schema
   Gleiche Rollen und Erkennung wie die Anlagen-Karte, gezeichnet wie im Brunner-Hydraulikschema:
   Vorlauf weinrot, Ruecklauf dunkelblau, Warmwasser orange, Solar gelb, Puffer mit dem Brunner-Verlauf.
   Weisse Punkte laufen, solange Waerme fliesst; Pumpen drehen sich, solange sie laufen. */
const BRUNNER_LOOK_CSS = `:host { --br-red:#ee312e; --br-red-soft:rgba(238,49,46,.12); }
  .sch .pipe { fill:none; stroke-width:5; stroke-linecap:round; }
  .sch .pipe.off { opacity:.28; }
  .sch .dots { fill:none; stroke:#fff; stroke-width:2.2; stroke-linecap:round; stroke-dasharray:1.5 12; animation: brdots 1.1s linear infinite; }
  .sch .dots.rev { animation-direction: reverse; }
  @keyframes brdots { to { stroke-dashoffset:-27; } }
  @media (prefers-reduced-motion: reduce) { .sch .dots { animation:none; } }`;
const BRUNNER = { vl: "#a50021", rl: "#1f477d", ww: "#ea700d", kw: "#0070c0", solar: "#ffc000", wt: "#009900", bhz: "#644d3d" };
const BRUNNER_STOPS = [
  [20, [0, 112, 191]],
  [40, [138, 98, 168]],
  [58, [223, 62, 106]],
  [75, [255, 0, 0]],
];
function brunnerTemp(t) {
  if (t == null || Number.isNaN(t)) return "var(--disabled-color, #9e9e9e)";
  const S = BRUNNER_STOPS;
  if (t <= S[0][0]) return `rgb(${S[0][1]})`;
  for (let i = 1; i < S.length; i++) {
    const [t1, c1] = S[i];
    const [t0, c0] = S[i - 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * f)).join(",")})`;
    }
  }
  return `rgb(${S[S.length - 1][1]})`;
}

class BrunnerSchemaCard extends BrunnerAnlageCard {
  static cardKey = "schema";

  body() {
    const de = isDe(this._hass);
    return `${this.withGear(this.header(this._dev?.name || (de ? "Anlagenbild" : "System diagram"), "mdi:water-boiler"))}<div class="sch">${this._schemaPic()}</div>${this._note()}`;
  }
}

/* ------------------------------------------------------------------ Puffer */
class BrunnerPufferCard extends BrunnerBaseCard {
  static cardKey = "puffer";

  /* Zeichnung aller Speicher nebeneinander mit Verbindungsleitungen je Anschlussart.
     Hoehe nach Volumen (Wurzel), unten buendig. */
  _pufferSvg(buf) {
    const de = isDe(this._hass);
    const tanks = buf?.tanks?.length ? buf.tanks : [{ n: 1, temps: {}, liter: null, shared: false }];
    const n = tanks.length;
    const TW = 64, GAP = n > 1 ? 40 : 0, TOP = 18, HMAX = 176, PAD = 14;
    const Lmax = Math.max(...tanks.map((t) => t.liter || 1000));
    const W = PAD * 2 + n * TW + (n - 1) * GAP;
    const H = TOP + HMAX + 46;
    const uid = Math.random().toString(36).slice(2, 8);
    const off = { oben: 0.14, mitte: 0.5, unten: 0.86 };
    const geo = tanks.map((t, i) => {
      const hh = Math.max(110, HMAX * Math.sqrt((t.liter || Lmax) / Lmax));
      return { x: PAD + i * (TW + GAP), y: TOP + HMAX - hh, w: TW, h: hh };
    });
    const layout = buf?.cfg?.anschluss || "kommunizierend";
    const pipe = (d, c) => `<path d="${d}" fill="none" stroke="var(--secondary-background-color)" stroke-width="7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    const tAt = (t, f) => t.temps[f < 0.3 ? "oben" : f < 0.7 ? "mitte" : "unten"] ?? t.avg;
    let links = "";
    if (n > 1) {
      if (layout === "kommunizierend") {
        // 4 Verbindungen zwischen Nachbarn (Brunner: 4 x DN 32)
        for (let i = 0; i < n - 1; i++) {
          const A = geo[i], B = geo[i + 1];
          for (const f of [0.1, 0.36, 0.64, 0.9]) {
            const y = Math.max(A.y, B.y) + Math.min(A.h, B.h) * f;
            links += pipe(`M${A.x + A.w / 2},${y} H${B.x + B.w / 2}`, tempColor(tAt(tanks[i], f)));
          }
        }
      } else {
        // Sammelleitungen oben (Vorlauf) und unten (Ruecklauf); Tichelmann: Ruecklauf auf der Gegenseite
        const yT = TOP - 8, yB = TOP + HMAX + 8;
        const xs = geo.map((g) => g.x + g.w / 2);
        const hot = tempColor(tanks[0].temps.oben ?? tanks[0].avg);
        const cold = tempColor(tanks[0].temps.unten ?? tanks[0].avg);
        const xL = layout === "stern" ? xs[0] - TW / 2 - 6 : 4;
        const xR = layout === "stern" ? xs[0] - TW / 2 - 6 : W - 4;
        links += pipe(`M${xL},${yT} H${xs[n - 1]}`, hot) + pipe(`M${layout === "stern" ? xR : xs[0]},${yB} H${layout === "stern" ? xs[n - 1] : xR}`, cold);
        geo.forEach((g, i) => {
          links += pipe(`M${xs[i]},${yT} V${g.y + 6}`, hot) + pipe(`M${xs[i]},${g.y + g.h - 6} V${yB}`, cold);
        });
      }
    }
    const body = tanks
      .map((t, i) => {
        const g = geo[i];
        const st = Object.entries(off).filter(([p]) => t.temps[p] != null);
        const stops = st.length ? st.map(([p, o]) => `<stop offset="${o}" stop-color="${tempColor(t.temps[p])}"/>`).join("") : `<stop offset="0" stop-color="var(--disabled-color, #bdbdbd)"/>`;
        const more = i === 0 ? this.eid("puffer_oben") || this.eid("puffer_mitte") || "" : t.map ? Object.values(t.map)[0] : "";
        const name = n === 1 ? tr(this._hass, "buffer") : i === 0 ? (de ? "System" : "System") : `${de ? "Speicher" : "Tank"} ${i + 1}`;
        return `<defs><linearGradient id="t${i}${uid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
            <linearGradient id="s${i}${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
          <g class="${more ? "click" : ""}" ${more ? `data-more="${esc(more)}"` : ""} opacity="${t.shared ? 0.6 : 1}">
            <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="${g.w * 0.46}" fill="url(#t${i}${uid})" stroke="var(--divider-color)" stroke-width="2" ${t.shared ? 'stroke-dasharray="5 4"' : ""}/>
            <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="${g.w * 0.46}" fill="url(#s${i}${uid})"/>
            ${t.pct != null ? `<rect x="${g.x + g.w / 2 - 22}" y="${g.y + g.h / 2 - 12}" width="44" height="24" rx="12" fill="rgba(0,0,0,.28)"/><text x="${g.x + g.w / 2}" y="${g.y + g.h / 2 + 5}" text-anchor="middle" font-size="13" font-weight="700" style="fill:#fff">${t.pct.toFixed(0)} %</text>` : ""}
          </g>
          <text x="${g.x + g.w / 2}" y="${TOP + HMAX + 26}" text-anchor="middle" font-weight="600">${esc(name)}</text>
          <text x="${g.x + g.w / 2}" y="${TOP + HMAX + 41}" text-anchor="middle" class="sub">${t.liter ? `${Number(t.liter).toLocaleString(this._hass.locale?.language)} l` : ""}</text>`;
      })
      .join("");
    return this.svgBox(W, H, `<g class="tks">${links}${body}</g>`, `max-width:${Math.min(100, (W / 330) * 100).toFixed(0)}%;margin:0 auto`);
  }

  body() {
    const h = this._hass;
    const de = isDe(h);
    const rows = [
      ["puffer_oben", de ? "oben" : "top"],
      ["puffer_mitte", de ? "mitte" : "middle"],
      ["puffer_unten", de ? "unten" : "bottom"],
    ].filter(([r]) => this.has(r));
    const head = this.withGear(this.header(tr(h, "buffer"), "mdi:storage-tank"));
    if (!rows.length) return `${head}<div class="hint">${tr(h, "noRoles")}</div>`;
    const buf = this.bufferState();
    const extra = ["kessel", "ww", "ww_soll"].filter((r) => this.num(r) != null);
    const dot = (t) => `<span style="width:12px;height:12px;border-radius:50%;background:${tempColor(t)}"></span>`;
    const multi = (buf?.tanks.length || 1) > 1;
    const own = (buf?.tanks || []).slice(1).filter((t) => t.map);
    const layoutName = { kommunizierend: de ? "kommunizierend" : "communicating", stern: de ? "Sternschaltung" : "star", tichelmann: "Tichelmann" };
    const sum = [];
    if (buf) {
      sum.push(`<div class="row"><span class="n">${de ? "Ladung" : "Charge"}</span><span class="v">${buf.pct.toFixed(0)} %</span></div>`);
      if (buf.kwh != null) sum.push(`<div class="row"><span class="n">${de ? "Wärmeinhalt" : "Stored heat"}</span><span class="v">${esc(this.bufferSub(buf))}</span></div>`);
      sum.push(`<div class="row"><span class="n muted">Ø</span><span class="v muted">${buf.avg.toFixed(1)} °C</span></div>`);
    }
    const hint = !buf?.cfg && this._pufferGear()
      ? `<button class="bbtn" data-act="puffer-setup" style="margin-top:8px"><ha-icon icon="mdi:cog"></ha-icon>${de ? "Speichergröße einrichten" : "Set up tank size"}</button>`
      : buf?.cfg ? `<div class="muted" style="font-size:.85em;margin-top:6px">${esc(this.bufferSize(buf))}${multi ? ` · ${layoutName[buf.cfg.anschluss]}` : ""}${multi && buf.tanks.some((t) => t.shared) ? ` · ${de ? "gestrichelt: Werte wie Systemspeicher" : "dashed: values as system tank"}` : ""}</div>` : "";
    return `
      ${head}
      <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
        <div style="flex:${multi ? "1 1 240px" : "0 0 110px"}">${this._pufferSvg(buf)}</div>
        <div style="flex:1 1 180px">
          ${multi ? `<div class="muted" style="font-size:.85em">${de ? "Systemspeicher" : "System tank"}</div>` : ""}
          ${rows
            .map(([r, l]) => `<div class="row click" data-more="${r}">${dot(this.num(r))}<span class="n">${esc(l)}</span><span class="v">${esc(this.fmt(r))}</span></div>`)
            .join("")}
          ${own
            .map(
              (t) => `<div class="muted" style="font-size:.85em;margin-top:6px">${de ? "Speicher" : "Tank"} ${t.n}</div>${Object.entries(t.map)
                .map(([p, e]) => `<div class="row click" data-more="${esc(e)}">${dot(t.temps[p])}<span class="n">${esc(p)}</span><span class="v">${t.temps[p] != null ? `${t.temps[p].toLocaleString(h.locale?.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C` : "–"}</span></div>`)
                .join("")}`
            )
            .join("")}
          ${sum.join("")}
          ${extra.map((r) => `<div class="row click" data-more="${r}"><span class="n">${esc(this.roleName(r))}</span><span class="v">${esc(this.fmt(r))}</span></div>`).join("")}
          ${hint}
        </div>
      </div>`;
  }
}

/* ------------------------------------------------------------------ Pufferspeicher einrichten
   Anzahl (1-3), Groesse je Speicher (Brunner-Systemspeicher 750-2000 l oder frei), Anschlussart,
   optionale eigene Fuehler weiterer Speicher, Temperaturen fuer leer/voll. Speichern ueber brunner_dashboard/puffer_set. */
class BrunnerPufferDialog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  open(card) {
    this._card = card;
    this._hass = card._hass;
    this._home = card._pufferHome();
    this._opt = card._data?.puffer_options || { sizes: [750, 1000, 1500, 2000], layouts: ["kommunizierend", "stern", "tichelmann"], max: 3, t_leer: 30, t_voll: 85 };
    const cur = this._home?.puffer;
    const l0 = cur?.liter?.[0] || 1000;
    this._had = !!cur;
    this._d = {
      anzahl: cur?.anzahl || 1,
      liter: [0, 1, 2].map((i) => cur?.liter?.[i] || l0),
      anschluss: cur?.anschluss || "kommunizierend",
      t_leer: cur?.t_leer ?? this._opt.t_leer,
      t_voll: cur?.t_voll ?? this._opt.t_voll,
      fuehler: { 2: { ...(cur?.fuehler?.["2"] || {}) }, 3: { ...(cur?.fuehler?.["3"] || {}) } },
    };
    this._err = "";
    this._busy = false;
    this._render();
    this.shadowRoot.querySelector("dialog").showModal();
  }

  get de() {
    return isDe(this._hass);
  }

  _close() {
    this.shadowRoot.querySelector("dialog")?.close();
    this.remove();
  }

  _payload() {
    const d = this._d;
    const out = { anzahl: d.anzahl, liter: d.liter.slice(0, d.anzahl).map(Number), anschluss: d.anzahl > 1 ? d.anschluss : "kommunizierend", t_leer: Number(d.t_leer), t_voll: Number(d.t_voll) };
    const f = {};
    for (const k of ["2", "3"]) {
      if (Number(k) > d.anzahl) continue;
      const m = Object.fromEntries(Object.entries(d.fuehler[k]).filter(([, e]) => e));
      if (Object.keys(m).length) f[k] = m;
    }
    if (Object.keys(f).length) out.fuehler = f;
    return out;
  }

  _sensors() {
    return Object.entries(this._hass.states)
      .filter(([id, s]) => id.startsWith("sensor.") && /°C|°F/.test(s.attributes?.unit_of_measurement || ""))
      .map(([id, s]) => ({ id, name: s.attributes.friendly_name || id }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  _kwhText() {
    const de = this.de;
    const d = this._d;
    const L = d.liter.slice(0, d.anzahl).reduce((a, v) => a + Number(v || 0), 0);
    const dt = Number(d.t_voll) - Number(d.t_leer);
    if (!(L > 0) || !(dt > 0)) return "";
    const kwh = (L * 1.163 * dt) / 1000;
    return `${L.toLocaleString(this._hass.locale?.language)} l ${de ? "zwischen" : "between"} ${d.t_leer} ${de ? "und" : "and"} ${d.t_voll} °C ≈ ${this._card.fmtKwh(kwh)}`;
  }

  _preview() {
    // Zeichnung der Puffer-Karte, auch wenn der Dialog aus einer anderen Karte geoeffnet wurde
    return BrunnerPufferCard.prototype._pufferSvg.call(this._card, this._card.bufferState(this._payload()));
  }

  _body() {
    const de = this.de;
    const d = this._d;
    const sens = d.anzahl > 1 ? this._sensors() : [];
    const tank = (i) => {
      const v = Number(d.liter[i]);
      const std = this._opt.sizes.includes(v);
      return `<div class="tg"><div class="lbl">${de ? "Speicher" : "Tank"} ${i + 1} · ${i === 0 ? (de ? "Systemspeicher" : "System tank") : de ? "Standardspeicher" : "Standard tank"}</div>
        <div class="tgr">${this._opt.sizes
          .map((l) => `<button class="tile ${v === l ? "sel" : ""}" data-a="liter" data-i="${i}" data-v="${l}"><b>${l.toLocaleString(this._hass.locale?.language)} l</b></button>`)
          .join("")}</div>
        <label class="fld" style="margin-top:8px">${de ? "Andere Größe" : "Other size"}${std ? "" : `<em>${de ? "eigene" : "custom"}</em>`}
          <div class="inp"><input type="number" min="100" max="10000" step="50" data-k="liter" data-i="${i}" value="${std ? "" : v}" placeholder="${de ? "z. B. 800" : "e.g. 800"}"><i>l</i></div></label>
        ${i > 0 ? `<div class="tgh">${de ? "Fühler (optional, sonst gelten die Werte des Systemspeichers)" : "Sensors (optional, otherwise the system tank's values apply)"}</div>
          <div class="grid3">${["oben", "mitte", "unten"]
            .map(
              (p) => `<label class="fld">${de ? p : { oben: "top", mitte: "middle", unten: "bottom" }[p]}<div class="inp"><select data-k="fuehler" data-i="${i + 1}" data-p="${p}">
                <option value="">–</option>${sens.map((s) => `<option value="${esc(s.id)}" ${d.fuehler[i + 1][p] === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div></label>`
            )
            .join("")}</div>` : ""}
      </div>`;
    };
    const layouts = {
      kommunizierend: [de ? "Kommunizierend" : "Communicating", de ? "4 Verbindungen zwischen den Speichern – Brunner: bis 2 Speicher" : "4 links between the tanks – Brunner: up to 2 tanks", "mdi:swap-horizontal"],
      stern: [de ? "Sternschaltung" : "Star", de ? "jeder Speicher einzeln am Verteiler – ab 3 Speichern" : "each tank on its own manifold branch – from 3 tanks", "mdi:source-branch"],
      tichelmann: ["Tichelmann", de ? "gleich lange Wege, Rücklauf auf der Gegenseite – ab 3 Speichern" : "equal path lengths, return on the far side – from 3 tanks", "mdi:vector-polyline"],
    };
    return `
      <div class="cols">
        <div>
          <div class="lbl">${de ? "Anzahl Pufferspeicher" : "Number of buffer tanks"}</div>
          <div class="tgr" style="grid-template-columns:repeat(${this._opt.max},minmax(0,1fr))">${Array.from({ length: this._opt.max }, (_, k) => k + 1)
            .map((k) => `<button class="tile ${d.anzahl === k ? "sel" : ""}" data-a="anzahl" data-v="${k}"><b>${k}</b><small>${k === 1 ? (de ? "Speicher" : "tank") : de ? "Speicher" : "tanks"}</small></button>`)
            .join("")}</div>
          ${Array.from({ length: d.anzahl }, (_, i) => tank(i)).join("")}
          ${d.anzahl > 1 ? `<div class="lbl">${de ? "Anschluss" : "Connection"}</div>${Object.entries(layouts)
            .map(([k, [t, sub, ic]]) => `<button class="opt ${d.anschluss === k ? "sel" : ""}" data-a="anschluss" data-v="${k}"><ha-icon icon="${ic}"></ha-icon><span><b>${t}</b><small>${sub}</small></span><ha-icon class="chk" icon="${d.anschluss === k ? "mdi:radiobox-marked" : "mdi:radiobox-blank"}"></ha-icon></button>`)
            .join("")}` : ""}
          <div class="lbl">${de ? "Ladezustand" : "Charge level"}</div>
          <div class="grid3" style="grid-template-columns:1fr 1fr">
            <label class="fld">${de ? "Leer bei" : "Empty at"}<div class="inp"><input type="number" min="10" max="60" data-k="t_leer" value="${d.t_leer}"><i>°C</i></div></label>
            <label class="fld">${de ? "Voll bei" : "Full at"}<div class="inp"><input type="number" min="40" max="95" data-k="t_voll" value="${d.t_voll}"><i>°C</i></div></label>
          </div>
          <div class="tgh" data-o="kwh">${esc(this._kwhText())}</div>
        </div>
        <div>
          <div class="pv" data-o="preview">${this._preview()}</div>
          <div class="calc" style="margin-top:14px">${de
            ? "Brunner bietet den Systemspeicher mit 750, 1000, 1500 und 2000 l an. Ein Standardspeicher gleicher Größe verdoppelt das Volumen (parallel an 4 × DN 32). Der Wärmeinhalt wird aus Volumen und Mitteltemperatur berechnet (1,163 Wh je Liter und Kelvin)."
            : "Brunner offers the system tank in 750, 1000, 1500 and 2000 l. A standard tank of the same size doubles the volume (in parallel on 4 × DN 32). Stored heat is calculated from volume and mean temperature (1.163 Wh per litre and kelvin)."}</div>
        </div>
      </div>`;
  }

  _render(keepScroll = true) {
    const de = this.de;
    const inner = `
        <header><ha-icon icon="mdi:storage-tank"></ha-icon><div><div class="t">${de ? "Pufferspeicher einrichten" : "Set up buffer storage"}</div><div class="s">${esc(this._home?.name || "")}</div></div>
          <button class="x" data-a="cancel" title="${de ? "Abbrechen" : "Cancel"}"><ha-icon icon="mdi:close"></ha-icon></button></header>
        <main>${this._body()}</main>
        ${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}
        <footer>
          ${this._had ? `<button class="b text" data-a="reset">${de ? "Zurücksetzen" : "Reset"}</button>` : ""}
          <span class="sp"></span>
          <button class="b text" data-a="cancel">${de ? "Abbrechen" : "Cancel"}</button>
          <button class="b fill" data-a="save" ${this._busy ? "disabled" : ""}>${this._busy ? (de ? "Speichere …" : "Saving …") : de ? "Speichern" : "Save"}</button>
        </footer>`;
    let dlg = this.shadowRoot.querySelector("dialog");
    if (!dlg) {
      this.shadowRoot.innerHTML = `<style>${BASE_CSS}${this._card.css()}${SILO_DIALOG_CSS}
        .inp select { flex:1; min-width:0; border:none; outline:none; background:none; padding:9px 6px; font:inherit; color:inherit; }
        .tile b { font-size:1.05em; } .tgr { margin-bottom:4px; }</style><dialog></dialog>`;
      dlg = this.shadowRoot.querySelector("dialog");
      dlg.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        this._close();
      });
      dlg.addEventListener("click", (ev) => this._click(ev));
      dlg.addEventListener("input", (ev) => this._input(ev));
      dlg.addEventListener("change", (ev) => this._input(ev));
    }
    const st = dlg.querySelector("main")?.scrollTop || 0;
    dlg.innerHTML = inner;
    if (keepScroll) dlg.querySelector("main").scrollTop = st;
  }

  _refresh() {
    const pv = this.shadowRoot.querySelector('[data-o="preview"]');
    if (pv) pv.innerHTML = this._preview();
    const k = this.shadowRoot.querySelector('[data-o="kwh"]');
    if (k) k.textContent = this._kwhText();
  }

  _input(ev) {
    const el = ev.target;
    const k = el?.dataset?.k;
    if (!k) return;
    const d = this._d;
    if (k === "liter") {
      if (el.value === "") return;
      d.liter[Number(el.dataset.i)] = Number(el.value);
      if (ev.type === "change") return this._render();
    } else if (k === "fuehler") d.fuehler[el.dataset.i][el.dataset.p] = el.value;
    else d[k] = el.value === "" ? d[k] : Number(el.value);
    this._err = "";
    this._refresh();
  }

  _validate() {
    const de = this.de;
    const p = this._payload();
    if (p.liter.some((v) => !(v >= 100 && v <= 10000))) return de ? "Speichergröße: 100 bis 10.000 l." : "Tank size: 100 to 10,000 l.";
    if (!(p.t_leer >= 10 && p.t_leer <= 60) || !(p.t_voll >= 40 && p.t_voll <= 95)) return de ? "Leer: 10–60 °C, voll: 40–95 °C." : "Empty: 10–60 °C, full: 40–95 °C.";
    if (p.t_voll < p.t_leer + 10) return de ? "„Voll“ muss mindestens 10 °C über „leer“ liegen." : "“Full” must be at least 10 °C above “empty”.";
    return "";
  }

  async _send(puffer) {
    const de = this.de;
    if (!this._home) {
      this._err = de ? "Kein Gerät mit Pufferfühlern gefunden." : "No device with buffer sensors found.";
      return this._render();
    }
    this._busy = true;
    this._render();
    try {
      await this._hass.callWS({ type: "brunner_dashboard/puffer_set", subentry_id: this._home.id, puffer });
    } catch (e) {
      this._busy = false;
      this._err = `${de ? "Speichern fehlgeschlagen" : "Saving failed"}: ${e.message || e.code || e}`;
      return this._render();
    }
    this._close();
    const want = puffer ? JSON.stringify(puffer.liter) + puffer.anzahl : null;
    const card = this._card;
    const id = this._home.id;
    // Unterkonfiguration wird neu geladen: warten, bis die neue Einstellung geliefert wird
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 400));
      try {
        const data = await loadConfig(card._hass, true);
        const p = data.devices.find((x) => x.id === id)?.puffer;
        if ((p ? JSON.stringify(p.liter) + p.anzahl : null) === want) {
          DATA_GEN++;
          card._data = data;
          card._dataGen = DATA_GEN;
          card._sig = null;
          card._update();
          return;
        }
      } catch (e) {
        /* waehrend des Neuladens */
      }
    }
  }

  _click(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.a);
    if (!el) return;
    const a = el.dataset.a;
    const v = el.dataset.v;
    const d = this._d;
    if (a === "cancel") return this._close();
    if (a === "anzahl") {
      d.anzahl = Number(v);
      if (d.anzahl >= 3 && d.anschluss === "kommunizierend") d.anschluss = "stern";
      if (d.anzahl < 3 && d.anschluss !== "kommunizierend" && !this._home?.puffer) d.anschluss = "kommunizierend";
      return this._render();
    }
    if (a === "liter") {
      const old = d.liter[0];
      d.liter[Number(el.dataset.i)] = Number(v);
      // weitere Speicher folgen dem Systemspeicher, solange sie gleich gross waren (Brunner: gleiche Groesse)
      if (el.dataset.i === "0") for (let i = 1; i < 3; i++) if (d.liter[i] === old) d.liter[i] = Number(v);
      return this._render();
    }
    if (a === "anschluss") {
      d.anschluss = v;
      return this._render();
    }
    if (a === "reset") return this._send(null);
    if (a === "save") {
      const err = this._validate();
      if (err) {
        this._err = err;
        return this._render();
      }
      return this._send(this._payload());
    }
  }
}

/* ------------------------------------------------------------------ Heizkreis */
class BrunnerHeizkreisCard extends BrunnerBaseCard {
  static cardKey = "heizkreis";

  body() {
    const h = this._hass;
    const n = String(this._config.circuit || 1);
    const p = `hk${n}_`;
    const any = ["vl", "soll", "rl", "pumpe", "ein", "shift", "sommer", "leistung"].some((k) => this.has(p + k));
    const head = this.header(`${tr(h, "hk")} ${n}`, "mdi:radiator");
    if (!any) return `${head}<div class="hint">${tr(h, "noRoles")}</div>`;
    const vl = this.num(p + "vl");
    const soll = this.num(p + "soll");
    const rl = this.num(p + "rl");
    const pumpOn = this.has(p + "pumpe") && this.isOn(p + "pumpe");
    const pct = vl != null ? Math.max(0, Math.min(100, ((vl - 15) / 60) * 100)) : 0;
    const sollPct = soll != null ? Math.max(0, Math.min(100, ((soll - 15) / 60) * 100)) : null;
    const ctrls = ["ein", "shift", "sommer"].filter((k) => this.has(p + k));
    const anyReadOnly = ctrls.some((k) => !this.writable(p + k));
    return `
      ${head}
      <div class="wide"><div>
      <div style="display:flex;align-items:flex-end;gap:16px">
        <div class="click" data-more="${p}vl" style="flex:1">
          <div class="muted">${tr(h, "flow")}</div>
          <div class="big" style="color:${tempColor(vl)}">${esc(this.fmt(p + "vl"))}</div>
          ${this.has(p + "soll") ? `<div class="muted">${tr(h, "target")} ${esc(this.fmt(p + "soll"))}</div>` : ""}
        </div>
        ${
          this.has(p + "pumpe")
            ? `<div class="chip ${pumpOn ? "on" : ""}" data-more="${p}pumpe">
                <ha-icon icon="mdi:pump" class="${pumpOn ? "spin" : ""}"></ha-icon>${tr(h, "pump")} ${tr(h, pumpOn ? "on" : "off")}</div>`
            : ""
        }
      </div>
      ${
        vl != null
          ? `<div style="position:relative;height:8px;border-radius:4px;background:var(--secondary-background-color);margin:12px 0 4px">
               <div style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;border-radius:4px;background:linear-gradient(90deg,${tempColor(20)},${tempColor(vl)})"></div>
               ${sollPct != null ? `<div title="${tr(h, "target")}" style="position:absolute;left:${sollPct}%;top:-4px;width:2px;height:16px;background:var(--primary-text-color)"></div>` : ""}
             </div>`
          : ""
      }
      <div class="grid2" style="margin-top:10px">
        ${this.has(p + "rl") ? this.tileX({ l: tr(h, "ret"), x: esc(this.fmt(p + "rl")), role: p + "rl", icon: "mdi:thermometer-chevron-down", color: tempColor(rl), viz: this.vizThermo(rl, 15, 60) }) : ""}
        ${vl != null && rl != null ? this.tileX({ l: tr(h, "spread"), x: `${(vl - rl).toFixed(1)} K`, icon: "mdi:arrow-expand-vertical", color: "#7e57c2",
            sub: vl - rl < 3 ? (isDe(h) ? "gering" : "low") : vl - rl > 15 ? (isDe(h) ? "groß" : "high") : "ok",
            viz: this.vizBar(vl - rl, 20, [[0, "#fb8c00"], [3, "#43a047"], [15, "#fb8c00"]]) }) : ""}
        ${this.has(p + "leistung") ? this.tileX({ l: tr(h, "power"), x: esc(this.fmt(p + "leistung")), role: p + "leistung", icon: "mdi:lightning-bolt", color: "#e53935",
            viz: this.vizBar(this.num(p + "leistung"), 10, [[0, "#e53935"]], "kW") }) : ""}
        ${this.has(p + "vl") && this.has(p + "soll") ? (() => {
            const d = vl != null && soll != null ? vl - soll : null;
            const col = d == null ? undefined : Math.abs(d) <= 1 ? "#43a047" : Math.abs(d) <= 3 ? "#fb8c00" : "#e53935";
            return this.tileX({ l: `${tr(h, "flow")} − ${tr(h, "target")}`, x: d != null ? d.toFixed(1) + " K" : "–", icon: "mdi:target", color: col,
              sub: d == null ? "" : Math.abs(d) <= 1 ? (isDe(h) ? "im Soll" : "on target") : d > 0 ? (isDe(h) ? "zu warm" : "too warm") : (isDe(h) ? "zu kalt" : "too cold"),
              viz: d == null ? "" : this.vizArc(Math.max(-5, Math.min(5, d)), -5, 5, null, [[-5, -3, "#e53935"], [-3, -1, "#fb8c00"], [-1, 1, "#43a047"], [1, 3, "#fb8c00"], [3, 5, "#e53935"]]) });
          })() : ""}
      </div>
      </div>
      ${ctrls.length ? `<div class="side">${this.hkCtls(n)}</div>` : ""}
      </div>
      ${anyReadOnly ? `<div class="warn">${tr(h, "writeHint")}</div>` : ""}`;
  }
}

/* ------------------------------------------------------------------ Kaminofen (EOS) */
class BrunnerOfenCard extends BrunnerBaseCard {
  static cardKey = "ofen";

  /* Betriebsstufe: 5 Segmente (Stufe 1-5), Ruhe = alle aus, Tuer offen = rot */
  _stage() {
    const h = this._hass;
    const s = this.st("stufe");
    const txt = this.fmt("stufe");
    const raw = String(s?.state ?? "");
    let n = 0;
    const m = /(\d)/.exec(raw);
    if (m && !/^\d+$/.test(raw)) n = +m[1];
    else if (/^\d+$/.test(raw)) n = Math.max(0, +raw - 1); // Rohwert 2..6 = Stufe 1..5
    if (n > 5) n = 0;
    const door = /T[üu]r|door/i.test(raw) || raw === "1";
    const seg = [1, 2, 3, 4, 5]
      .map((i) => `<span style="flex:1;height:8px;border-radius:4px;background:${
        door ? "var(--error-color,#e53935)" : i <= n ? `hsl(${40 - i * 7},100%,${60 - i * 3}%)` : "var(--secondary-background-color)"}"></span>`)
      .join("");
    return `<div class="click" data-more="stufe" style="margin-top:8px">
      <div style="display:flex;justify-content:space-between"><span class="muted">${tr(h, "stage")}</span><b>${esc(txt)}</b></div>
      <div style="display:flex;gap:4px;margin-top:4px">${seg}</div></div>`;
  }

  body() {
    const h = this._hass;
    const t = this.num("brennraum");
    const hot = t == null ? 0 : Math.max(0, Math.min(1, (t - 50) / 650));
    const doorOpen = this.has("tuer") && this.isOn("tuer");
    const scale = 0.25 + hot * 0.75;
    const flame = hot > 0.02
      ? `<g transform="translate(60 150) scale(${scale.toFixed(2)}) translate(-60 -150)">
           <path d="M60 60 C85 95 95 115 85 140 C80 152 70 158 60 158 C50 158 40 152 35 140 C25 115 40 100 50 80 C52 95 58 100 62 104 C64 90 62 75 60 60Z"
                 fill="hsl(${(40 - hot * 30).toFixed(0)},100%,${(55 - hot * 5).toFixed(0)}%)"/>
           <path d="M60 100 C72 115 75 130 68 145 C65 151 62 153 60 153 C55 153 50 149 49 142 C47 130 55 120 60 100Z" fill="hsl(55,100%,70%)"/>
         </g>`
      : "";
    const chip = (role, icon, label, cls = "") =>
      this.num(role) != null ? `<span class="chip ${cls}" data-more="${role}"><ha-icon icon="${icon}"></ha-icon>${label} ${esc(this.fmt(role))}</span>` : "";
    // Kachelofenkreis nur, wenn die Heizzentrale dafuer einen Waermemengenzaehler hat (sonst immer 0)
    const ko = ["ko_leistung", "ko_heute"].some((r) => (this.num(r) ?? 0) > 0);
    const counters = [
      ["abbraende", "burns"],
      ["nachlegen", "refills"],
      ["anheizfehler", "errors"],
      ["heizfehler", "errors"],
    ].filter(([r]) => this.has(r));
    return `
      ${this.header(this._dev?.name || tr(h, "stove"), "mdi:fireplace")}
      <div style="display:flex;gap:16px;align-items:center">
        <svg viewBox="0 0 120 180" width="110" height="165" class="click" data-more="brennraum">
          <rect x="10" y="10" width="100" height="160" rx="10" fill="var(--secondary-background-color)" stroke="var(--divider-color)" stroke-width="3"/>
          <rect x="22" y="40" width="76" height="120" rx="6" fill="${hot > 0.02 ? `rgba(255,${(140 - hot * 100).toFixed(0)},0,${(0.15 + hot * 0.35).toFixed(2)})` : "rgba(0,0,0,.25)"}"
                stroke="${doorOpen ? "var(--error-color,#e53935)" : "var(--divider-color)"}" stroke-width="${doorOpen ? 4 : 2}"/>
          ${flame}
          <rect x="30" y="18" width="60" height="10" rx="3" fill="var(--divider-color)"/>
        </svg>
        <div style="flex:1">
          <div class="muted">${isDe(h) ? "Brennraum" : "Combustion chamber"}</div>
          <div class="big click" data-more="brennraum" style="color:${t != null && t > 100 ? "var(--error-color,#e53935)" : "inherit"}">${esc(this.fmt("brennraum", 0))}</div>
          ${this.has("stufe") ? this._stage() : ""}
          <div class="chips" style="margin-top:10px">
            ${this.has("tuer") ? `<span class="chip ${doorOpen ? "on" : ""}" data-more="tuer"><ha-icon icon="${doorOpen ? "mdi:door-open" : "mdi:door-closed"}"></ha-icon>${tr(h, "door")} ${tr(h, doorOpen ? "doorOpen" : "doorClosed")}</span>` : ""}
            ${chip("schornstein", "mdi:smoke", tr(h, "chimney"))}
            ${chip("kessel", "mdi:water-thermometer", tr(h, "water"))}
            ${chip("batterie", "mdi:battery", tr(h, "battery"))}
          </div>
        </div>
      </div>
      ${
        counters.length || (ko && this.has("ko_leistung"))
          ? `<div class="grid2" style="margin-top:12px">
              ${ko && this.has("ko_leistung") ? `<div class="tile click" data-more="ko_leistung"><div class="l">${esc(this.roleName("ko_leistung"))}</div><div class="x">${esc(this.fmt("ko_leistung"))}</div></div>` : ""}
              ${ko && this.has("ko_heute") ? `<div class="tile click" data-more="ko_heute"><div class="l">${esc(this.roleName("ko_heute"))}</div><div class="x">${esc(this.fmt("ko_heute"))}</div></div>` : ""}
              ${counters.map(([r]) => `<div class="tile click" data-more="${r}"><div class="l">${esc(this.roleName(r))}</div><div class="x">${esc(this.fmt(r, 0))}</div></div>`).join("")}
            </div>`
          : ""
      }`;
  }
}

/* ------------------------------------------------------------------ Kessel (BPH, Pelletikum, BSV, Scheitikum) */
/* Ladezustand des Puffers aus der mittleren Temperatur: 30 °C = leer, 85 °C = voll */
const CHARGE_EMPTY = 30;
const CHARGE_FULL = 85;

class BrunnerKesselCard extends BrunnerBaseCard {
  static cardKey = "kessel";

  getCardSize() {
    return 7;
  }

  css() {
    return `
      :host { container: brrow / inline-size; }
      .split { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; }
      .pic-card .pic { display:flex; align-items:center; justify-content:center; }
      .pic-card .svgbox { width:100%; }
      .side-card { display:flex; flex-direction:column; }
      .side-card .fill { display:flex; flex-direction:column; gap:10px; flex:1 1 auto; container: brside / inline-size; }
      .side-card .tiles { display:grid; grid-template-columns:repeat(var(--n),minmax(0,1fr)); gap:10px; }
      /* zu wenig Platz fuer 3 Kacheln nebeneinander: 2 Spalten, eine uebrige Kachel ueber die volle Breite */
      @container brside (max-width: 620px) {
        .side-card .tiles { grid-template-columns:repeat(2,minmax(0,1fr)); }
        .side-card .tiles > :last-child:nth-child(odd) { grid-column:1 / -1; }
      }
      @container brside (max-width: 300px) {
        .side-card .tiles { grid-template-columns:minmax(0,1fr); }
      }
      .side-card .ctlgrid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:10px; }
      .side-card .ctlgrid .bctl { margin:0; }
      .side-card .tile { display:flex; flex-direction:column; justify-content:center; }
      @container brrow (min-width: 900px) {
        .split { grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); }
        .pic-card { display:flex; flex-direction:column; }
        .pic-card .pic { flex:1 1 auto; }
        /* rechte Karte so hoch wie die Anlage: Kacheln und Schalter verteilen sich */
        .side-card .fill > * { flex:1 1 auto; }
        .side-card .tiles, .side-card .ctlgrid { align-content:stretch; }
        .side-card .tile .x { font-size:clamp(1.3em, 1.6cqw, 1.9em); }
      }`;
  }

  _render() {
    this._paint(false);
  }

  get fuel() {
    const fam = String(this._config.fuel || this._dev?.group || "").split("_")[0];
    return fam === "bsv" || fam === "scheit" ? "log" : "pellet";
  }

  _charge() {
    return this.bufferState();
  }

  /* Kessel-Zeichnung (links). Pellet: Vorratsbehaelter + Brenner, Scheitholz: Fuellraum mit Scheiten. */
  _boiler(x, y, w, h, hot, uid) {
    const de = isDe(this._hass);
    const glow = hot > 0.02;
    const fire = `hsl(${(42 - hot * 30).toFixed(0)},100%,${(56 - hot * 6).toFixed(0)}%)`;
    const flame = (cx, by, s) =>
      `<g transform="translate(${cx} ${by}) scale(${s.toFixed(2)})">
         <path d="M0 -46 C14 -28 20 -16 14 -4 C11 2 6 5 0 5 C-6 5 -11 2 -14 -4 C-19 -16 -10 -24 -5 -34 C-4 -26 -1 -22 2 -20 C3 -28 2 -36 0 -46Z" fill="${fire}"/>
         <path d="M0 -22 C7 -14 8 -7 5 -1 C3 2 1 3 0 3 C-3 3 -5 1 -6 -2 C-7 -8 -3 -14 0 -22Z" fill="hsl(55,100%,72%)"/>
       </g>`;
    const winX = x + 18;
    const winY = y + h * 0.42;
    const winW = w - 36;
    const winH = h * 0.4;
    let inner = "";
    if (this.fuel === "pellet") {
      inner = `
        <rect x="${winX + 8}" y="${winY + winH - 12}" width="${winW - 16}" height="6" rx="3" fill="var(--divider-color)"/>
        ${glow ? flame(winX + winW / 2, winY + winH - 12, 0.45 + hot * 0.65) : ""}`;
    } else {
      const log = (lx, ly, lw) =>
        `<rect x="${lx}" y="${ly}" width="${lw}" height="11" rx="5.5" fill="#8d6e63" stroke="#5d4037" stroke-width="1.5"/>
         <circle cx="${lx + lw - 6}" cy="${ly + 5.5}" r="3.5" fill="#d7ccc8" stroke="#5d4037" stroke-width="1"/>`;
      const by = winY + winH - 16;
      inner = `${log(winX + 8, by, winW - 22)}${log(winX + 14, by - 12, winW - 28)}
        ${glow ? flame(winX + winW / 2, by - 6, 0.35 + hot * 0.6) : ""}`;
    }
    const hopper =
      this.fuel === "pellet"
        ? `<g>
             <path d="M${x + w - 6} ${y + 10} h28 v${h * 0.34} l-14 14 l-14 -14 Z" fill="var(--secondary-background-color)" stroke="var(--divider-color)" stroke-width="2"/>
             <path d="M${x + w - 3} ${y + 10 + h * 0.14} h22 v${h * 0.2} l-11 11 l-11 -11 Z" fill="#a1887f" opacity=".85"/>
             <text x="${x + w + 8}" y="${y + 4}" text-anchor="middle" class="sub" font-size="${this._compact ? 12 : 11}">${de ? "Pellets" : "Pellets"}</text>
           </g>`
        : "";
    return `
      ${hopper}
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="var(--secondary-background-color)" stroke="var(--divider-color)" stroke-width="2"/>
      <rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h * 0.22}" rx="6" fill="var(--card-background-color,#fff)" opacity=".7"/>
      <rect x="${winX}" y="${winY}" width="${winW}" height="${winH}" rx="8"
            fill="${glow ? `rgba(255,${(150 - hot * 100).toFixed(0)},0,${(0.12 + hot * 0.3).toFixed(2)})` : "rgba(0,0,0,.22)"}"
            stroke="${glow ? "#ff7043" : "var(--divider-color)"}" stroke-width="2"/>
      <clipPath id="w${uid}"><rect x="${winX}" y="${winY}" width="${winW}" height="${winH}" rx="8"/></clipPath>
      <g clip-path="url(#w${uid})">${inner}</g>`;
  }

  body() {
    const h = this._hass;
    const de = isDe(h);
    const uid = Math.random().toString(36).slice(2, 8);
    let W = 460;
    const brunner = this._look() === "brunner";
    const IDLE = "var(--disabled-color, #bdbdbd)";
    const HOT = brunner ? BRUNNER.vl : "var(--error-color, #e53935)";
    const GEN = brunner ? BRUNNER.vl : "#ff7043";
    const t = this.num("brennraum");
    const ch = this._charge();
    // Brennt? Pellet: Brennraum > 80 °C. Scheitholz ohne Brennraumfuehler: unbekannt -> ruhig darstellen.
    const hot = t == null ? 0 : Math.max(0, Math.min(1, (t - 60) / 640));
    const burning = t != null && t > 80;

    // Verbraucher rechts
    const right = [];
    for (const n of [1, 2]) {
      if (!this.has(`hk${n}_vl`) && !this.has(`hk${n}_ein`)) continue;
      const on = this.has(`hk${n}_ein`) ? this.isOn(`hk${n}_ein`) : true;
      right.push({
        name: `${tr(h, "hk")} ${n}`,
        icon: "mdi:radiator",
        val: this.has(`hk${n}_vl`) ? this.fmt(`hk${n}_vl`) : tr(h, on ? "on" : "off"),
        sub: this.has(`hk${n}_ein`) ? tr(h, on ? "on" : "off") : "",
        role: this.has(`hk${n}_vl`) ? `hk${n}_vl` : `hk${n}_ein`,
        pump: this.has(`hk${n}_pumpe`) ? `hk${n}_pumpe` : null,
        active: this.has(`hk${n}_pumpe`) ? on && this.isOn(`hk${n}_pumpe`) : on && (this.num(`hk${n}_vl`) ?? 30) > 25,
      });
    }
    if (this.has("ww") || this.has("ww_soll")) {
      right.push({
        name: tr(h, "ww"),
        icon: "mdi:water-thermometer",
        val: this.has("ww") ? this.fmt("ww") : this.fmt("ww_soll"),
        sub: this.has("ww") && this.has("ww_soll") ? `${tr(h, "target")} ${this.fmt("ww_soll")}` : !this.has("ww") ? tr(h, "target") : "",
        role: this.has("ww") ? "ww" : "ww_soll",
        pump: this.has("ww_pumpe") ? "ww_pumpe" : null,
        active: this.has("ww_pumpe")
          ? this.isOn("ww_pumpe")
          : this.has("ww") && this.has("ww_soll") ? (this.num("ww") ?? 0) < (this.num("ww_soll") ?? 0) : false,
      });
    }
    const rows = Math.max(right.length, 3);
    const C = !!this._compact;
    if (C) W = 340;
    const PITCH = C ? 62 : 66;
    const TOP = 30;
    const tank = C ? { w: 58, x: 128, y: TOP, h: rows * PITCH - 12 } : { w: 74, x: 196, y: TOP, h: rows * PITCH - 12 };
    const H = tank.y + tank.h + 28;
    const boiler = C ? { x: 4, y: TOP + 6, w: 86, h: Math.min(tank.h - 6, 170) } : { x: 8, y: TOP + 6, w: 118, h: Math.min(tank.h - 6, 190) };
    const BW = C ? 116 : 140; // Platz zwischen Puffer und Kaesten fuer die Pumpen
    const BH = C ? 52 : 54;
    const IC = C ? 20 : 24;
    const TX = C ? 32 : 42;
    if (!right.length) W = tank.x + tank.w + 8; // nur Kessel + Puffer: schmaler, mittig

    // Leitung Kessel -> Puffer
    const by = boiler.y + boiler.h * 0.28;
    const genPath = `M${boiler.x + boiler.w},${by} L${tank.x},${by}`;
    const genCol = burning ? GEN : IDLE;

    const box = (it, i) => {
      const cy = TOP + ((rows - right.length) * PITCH) / 2 + i * PITCH + BH / 2;
      const bx = W - 4 - BW;
      const ty = Math.max(tank.y + 20, Math.min(tank.y + tank.h - 20, cy));
      const col = it.active ? HOT : IDLE;
      const mx = (tank.x + tank.w + bx) / 2;
      const path = `M${tank.x + tank.w},${ty} L${mx},${ty} L${mx},${cy} L${bx},${cy}`;
      const pumpOn = it.pump && this.isOn(it.pump);
      const PR = C ? 9 : 11;
      const PI = C ? 14 : 18;
      // Brunner-Farben: Vorlauf/Ruecklauf als Leitungspaar (Warmwasser orange/blau), bis unter den Puffer gefuehrt
      const ww = String(it.role).startsWith("ww");
      const vlc = ww ? BRUNNER.ww : BRUNNER.vl;
      const rlc = ww ? BRUNNER.kw : BRUNNER.rl;
      const edge = brunner ? (it.active ? (ww ? BRUNNER.ww : BRUNNER.rl) : IDLE) : col;
      const G = C ? 4 : 5;
      const x0 = tank.x + tank.w / 2;
      const pipes = brunner
        ? `<path class="pipe ${it.active ? "" : "off"}" d="M${x0},${cy - G} H${bx}" stroke="${vlc}"/>
           <path class="pipe ${it.active ? "" : "off"}" d="M${x0},${cy + G} H${bx}" stroke="${rlc}"/>
           ${it.active ? `<path class="dots" d="M${x0},${cy - G} H${bx}"/><path class="dots rev" d="M${x0},${cy + G} H${bx}"/>` : ""}`
        : `<path d="${path}" fill="none" stroke="var(--secondary-background-color)" stroke-width="8" stroke-linejoin="round"/>
        <path d="${path}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" class="${it.active ? "flow" : ""}"/>`;
      const py = brunner ? cy - G : cy;
      const pc = brunner ? vlc : HOT;
      return `
        ${pipes}
        ${
          it.pump
            ? `<g class="click" data-more="${esc(it.pump)}">
                 <circle cx="${mx}" cy="${py}" r="${PR}" fill="var(--card-background-color, #fff)" stroke="${pumpOn ? pc : IDLE}" stroke-width="2"/>
                 ${this.ico(mx - PI / 2, py - PI / 2, PI, "mdi:pump", pumpOn ? pc : "var(--secondary-text-color)", pumpOn ? "spin" : "")}
               </g>`
            : ""
        }
        <g class="click" data-more="${esc(it.role)}">
          <rect x="${bx}" y="${cy - BH / 2}" width="${BW}" height="${BH}" rx="12" fill="var(--secondary-background-color)"/>
          ${it.active ? this.edgeArc(bx, cy - BH / 2, BW, BH, 12, "r", edge) : ""}
          ${this.ico(bx + (C ? 7 : 10), cy - IC / 2, IC, it.icon, it.active ? edge : "var(--secondary-text-color)")}
          <text x="${bx + TX}" y="${cy - (it.sub ? 9 : 4)}" font-size="${C ? 11 : 12}" class="sub">${esc(it.name)}</text>
          <text x="${bx + TX}" y="${cy + (it.sub ? 8 : 13)}" font-size="${C ? 15 : 16}" font-weight="600">${esc(it.val)}</text>
          ${it.sub ? `<text x="${bx + TX}" y="${cy + 21}" class="sub" font-size="${this._compact ? 12 : 11}">${esc(it.sub)}</text>` : ""}
        </g>`;
    };

    const layers = [
      ["puffer_oben", 0.16],
      ["puffer_mitte", 0.5],
      ["puffer_unten", 0.84],
    ].filter(([r]) => this.has(r));
    const stops = layers.length
      ? layers.map(([r, o]) => `<stop offset="${o}" stop-color="${tempColor(this.num(r))}"/>`).join("")
      : `<stop offset="0" stop-color="${IDLE}"/>`;
    const pill = ([role, o]) => {
      const y = tank.y + tank.h * o;
      return `<g class="click" data-more="${role}">
        <rect x="${tank.x + (C ? 5 : 9)}" y="${y - 12}" width="${tank.w - (C ? 10 : 18)}" height="24" rx="12" fill="rgba(0,0,0,.28)"/>
        <text x="${tank.x + tank.w / 2}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="600" style="fill:#fff">${esc(this.fmt(role, 0))}</text>
      </g>`;
    };
    const top = [];
    if (this.has("aussen")) top.push(`<tspan class="click" data-more="aussen">${tr(h, "outdoor")} ${esc(this.fmt("aussen"))}</tspan>`);
    const boilerLabel =
      t != null
        ? `<tspan class="click" data-more="brennraum" font-weight="600" style="fill:${burning ? GEN : "var(--primary-text-color)"}">${esc(this.fmt("brennraum", 0))}</tspan>`
        : `<tspan class="sub">${this.fuel === "log" ? (de ? "Scheitholz" : "Log wood") : "Pellets"}</tspan>`;
    const fuelName = this.fuel === "log" ? (de ? "Scheitholzkessel" : "Log boiler") : de ? "Pelletkessel" : "Pellet boiler";

    // Kacheln unter dem Bild
    const tiles = [];
    if (ch)
      tiles.push(this.tileX({ l: de ? "Puffer geladen" : "Buffer charge", x: `${ch.pct.toFixed(0)} %`, sub: this.bufferSub(ch),
        icon: ch.pct < 25 ? "mdi:battery-low" : ch.pct < 60 ? "mdi:battery-medium" : "mdi:battery-high", color: tempColor(ch.avg),
        viz: this.vizArc(ch.pct, 0, 100, tempColor(ch.avg)) }));
    if (t != null)
      tiles.push(this.tileX({ l: de ? "Brennraum" : "Combustion", x: esc(this.fmt("brennraum", 0)), role: "brennraum", xcolor: burning ? GEN : "",
        sub: burning ? (de ? "in Betrieb" : "running") : de ? "aus" : "off", icon: burning ? "mdi:fire" : "mdi:fire-off",
        color: burning ? GEN : "var(--secondary-text-color)", viz: this.vizBar(t, 800, [[0, "#9e9e9e"], [80, GEN], [600, "#e53935"]], "°C") }));
    if (this.has("pellets_heute"))
      tiles.push(this.tileX({ l: de ? "Pellets heute" : "Pellets today", x: esc(this.fmt("pellets_heute")), role: "pellets_heute", icon: "mdi:grain", color: "#8d6e63",
        sub: this.has("pellets_gestern") ? `${de ? "gestern" : "yesterday"} ${esc(this.fmt("pellets_gestern"))}` : "",
        viz: this.kg("pellets_gestern") ? this.vizBar(this.kg("pellets_heute"), Math.max(this.kg("pellets_gestern") * 1.5, 1), [[0, "#8d6e63"]]) : "" }));
    const silo = this.fuel === "pellet" ? this.silo() : null;
    if (silo && silo.level != null) {
      const low = silo.pct != null && silo.pct <= silo.warn;
      tiles.push(this.tileX({ l: de ? "Pellets im Lager" : "Pellets in storage", x: esc(this.fmtKg(silo.level)), role: "silo", xcolor: low ? "var(--br-red)" : "",
        sub: silo.days != null ? `${de ? "reicht ca." : "lasts approx."} ${Math.floor(silo.days)} ${de ? "Tage" : "days"}` : silo.pct != null ? `${silo.pct.toFixed(0)} %` : "",
        icon: "mdi:silo", color: low ? "#e53935" : "#8d6e63",
        viz: silo.pct != null ? this.vizBar(silo.pct, 100, [[0, "#e53935"], [silo.warn || 20, "#fb8c00"], [Math.min(95, (silo.warn || 20) * 2), "#43a047"]], "%") : "" }));
    }
    if (this.fuel === "log" && ch)
      tiles.push(this.tileX({ l: de ? "Nachlegen" : "Refuel", x: ch.pct < 25 ? (de ? "jetzt" : "now") : ch.pct < 50 ? (de ? "bald" : "soon") : de ? "nicht nötig" : "not needed",
        sub: de ? "nach Pufferladung" : "by buffer charge", icon: ch.pct < 25 ? "mdi:fire-alert" : "mdi:fire",
        color: ch.pct < 25 ? "#e53935" : ch.pct < 50 ? "#fb8c00" : "#43a047" }));

    // Bedienung der Heizkreise
    const ctl = [1, 2].map((n) => this.hkCtls(n)).filter(Boolean);
    const readOnly = ["hk1_ein", "hk1_shift", "hk2_ein", "hk2_shift"].some((r) => this.has(r) && !this.writable(r));

    // Zwei Karten nebeneinander: Anlage | Status & Bedienung (schmal untereinander)
    return `<div class="split">
      <ha-card class="pic-card">
      ${this.withGear(this.header(this._dev?.name || fuelName, this.fuel === "log" ? "mdi:fire" : "mdi:grain"))}
      <div class="pic${brunner ? " sch" : ""}">
      ${this.svgBox(W, H, `
        <defs>
          <linearGradient id="g${uid}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
          <linearGradient id="s${uid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".3" stop-color="#fff" stop-opacity=".28"/>
            <stop offset=".55" stop-color="#fff" stop-opacity=".0"/></linearGradient>
        </defs>
        <text x="${W / 2}" y="14" text-anchor="middle" class="sub" font-size="12">${top.join("")}</text>
        ${brunner
          ? `<path class="pipe ${burning ? "" : "off"}" d="M${boiler.x + boiler.w},${by - 5} H${tank.x + tank.w / 2}" stroke="${BRUNNER.vl}"/>
             <path class="pipe ${burning ? "" : "off"}" d="M${boiler.x + boiler.w},${by + 5} H${tank.x + tank.w / 2}" stroke="${BRUNNER.rl}"/>
             ${burning ? `<path class="dots" d="M${boiler.x + boiler.w},${by - 5} H${tank.x + tank.w / 2}"/><path class="dots rev" d="M${boiler.x + boiler.w},${by + 5} H${tank.x + tank.w / 2}"/>` : ""}`
          : `<path d="${genPath}" fill="none" stroke="var(--secondary-background-color)" stroke-width="8"/>
        <path d="${genPath}" fill="none" stroke="${genCol}" stroke-width="3" class="${burning ? "flow" : ""}"/>`}
        <g class="click" data-more="${t != null ? "brennraum" : layers[0]?.[0] || "puffer_oben"}">
          ${this._boiler(boiler.x, boiler.y, boiler.w, boiler.h, hot, uid)}
        </g>
        <text x="${boiler.x + boiler.w / 2}" y="${boiler.y + boiler.h + 16}" text-anchor="middle" font-size="12">${boilerLabel}</text>
        ${this._tankGhosts(tank, tank.w * 0.44, ch, uid)}
        ${right.map(box).join("")}
        <g class="click" data-more="${layers[0]?.[0] || "puffer_oben"}">
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w * 0.44}" fill="url(#g${uid})" stroke="var(--divider-color)" stroke-width="2"/>
          <rect x="${tank.x}" y="${tank.y}" width="${tank.w}" height="${tank.h}" rx="${tank.w * 0.44}" fill="url(#s${uid})"/>
        </g>
        ${layers.map(pill).join("")}
        <text x="${tank.x + tank.w / 2}" y="${tank.y + tank.h + 18}" text-anchor="middle" class="sub" font-size="12">${tr(h, "buffer")}${ch?.cfg ? ` ${this.bufferSize(ch)}` : ""}</text>
      `, C ? "" : `max-width:${((W / 460) * 100).toFixed(1)}%`)}</div>
      </ha-card>
      ${tiles.length || ctl.length ? `<ha-card class="side-card">
        ${this.header(de ? "Status & Bedienung" : "Status & controls", "mdi:tune-vertical")}
        <div class="fill">
        ${tiles.length ? `<div class="tiles" style="--n:${tiles.length === 4 ? 2 : Math.min(tiles.length, 3)}">${tiles.join("")}</div>` : ""}
        ${ctl.length ? `<div class="ctlgrid">${ctl.join("")}</div>` : ""}
        </div>
        ${readOnly ? `<div class="warn">${tr(h, "writeHint")}</div>` : ""}
      </ha-card>` : ""}
      </div>`;
  }
}

/* ------------------------------------------------------------------ Hausenergie (BSH) */
class BrunnerEnergieCard extends BrunnerBaseCard {
  static cardKey = "energie";

  getCardSize() {
    return 6;
  }

  _sum(...roles) {
    let any = false;
    let s = 0;
    for (const r of roles) {
      const v = this.num(r);
      if (v != null) {
        any = true;
        s += v;
      }
    }
    return any ? s : null;
  }

  body() {
    const h = this._hass;
    const fmtKw = (v) => (v == null ? "–" : `${v.toLocaleString(h.locale?.language, { maximumFractionDigits: 2, minimumFractionDigits: 1 })} kW`);
    const fmtKwh = (v) => (v == null ? "" : `${v.toLocaleString(h.locale?.language, { maximumFractionDigits: 1 })} kWh ${tr(h, "today")}`);
    const nodes = {
      pv: { x: 210, y: 45, icon: "mdi:solar-power-variant", label: tr(h, "pv"), kw: this.num("pv") ?? this.num("wr"), kwh: this.num("pv_heute") ?? this.num("wr_heute"), role: this.has("pv") ? "pv" : "wr", color: "#ff9800" },
      grid: { x: 55, y: 150, icon: "mdi:transmission-tower", label: tr(h, "grid"), kw: this.num("netz"), kwh: this.num("netz_heute"), role: "netz", color: "#488fc2" },
      house: { x: 210, y: 150, icon: "mdi:home", label: tr(h, "house"), kw: this.num("haus"), kwh: this.num("haus_heute"), role: "haus", color: "var(--primary-color)" },
      wp: { x: 365, y: 150, icon: "mdi:heat-pump", label: tr(h, "heatpump"), kw: this._sum("wp_netz", "wp_pv"), kwh: this._sum("wp_netz_heute", "wp_pv_heute"), role: this.has("wp_netz") ? "wp_netz" : "wp_pv", color: "#8353d1" },
      rod: { x: 130, y: 260, icon: "mdi:heating-coil", label: tr(h, "rod"), kw: this._sum("estab_netz", "estab_pv"), kwh: this._sum("estab_netz_heute", "estab_pv_heute"), role: this.has("estab_netz") ? "estab_netz" : "estab_pv", color: "#e53935" },
      car: { x: 290, y: 260, icon: "mdi:car-electric", label: tr(h, "car"), kw: this._sum("auto_netz", "auto_pv"), kwh: this._sum("auto_netz_heute", "auto_pv_heute"), role: this.has("auto_netz") ? "auto_netz" : "auto_pv", color: "#4caf50" },
    };
    const present = (k) => {
      const n = nodes[k];
      return n.kw != null || n.kwh != null;
    };
    if (!Object.keys(nodes).some(present))
      return `${this.header(this._dev?.name || tr(h, "house"), "mdi:home-lightning-bolt")}<div class="hint">${tr(h, "noRoles")}</div>`;
    const line = (a, b) => {
      if (!present(a) || !present(b)) return "";
      const A = nodes[a];
      const B = nodes[b];
      const src = a === "house" ? B : A;
      const active = (src.kw ?? 0) > 0.02;
      const dx = B.x - A.x;
      const dy = B.y - A.y;
      const len = Math.hypot(dx, dy) || 1;
      const ox = (dx / len) * 36;
      const oy = (dy / len) * 36;
      return `<line x1="${A.x + ox}" y1="${A.y + oy}" x2="${B.x - ox}" y2="${B.y - oy}" stroke="${active ? src.color : "var(--disabled-color,#bdbdbd)"}"
              stroke-width="3" class="${active ? "flow" : ""}"/>`;
    };
    const node = (k) => {
      if (!present(k)) return "";
      const n = nodes[k];
      const F = this._compact ? 15 : 12; // Schrift
      const f = this._compact ? 13 : 11;
      return `<g class="click" data-more="${esc(n.role)}">
        <circle cx="${n.x}" cy="${n.y}" r="34" fill="var(--card-background-color,#fff)" stroke="${n.color}" stroke-width="3"/>
        ${this.ico(n.x - 11, n.y - 26, 22, n.icon, n.color)}
        <text x="${n.x}" y="${n.y + 12}" text-anchor="middle" font-size="${F}" font-weight="600">${esc(fmtKw(n.kw))}</text>
        ${k === "pv"
          ? `<text x="${n.x + 44}" y="${n.y - 2}" font-size="${F}">${esc(n.label)}</text>
             <text x="${n.x + 44}" y="${n.y + 15}" class="sub" font-size="${f}">${esc(fmtKwh(n.kwh))}</text>`
          : `<text x="${n.x}" y="${n.y + (this._compact ? 52 : 50)}" text-anchor="middle" font-size="${F}">${esc(n.label)}</text>
             <text x="${n.x}" y="${n.y + (this._compact ? 67 : 64)}" text-anchor="middle" class="sub" font-size="${f}">${esc(fmtKwh(n.kwh))}</text>`}
      </g>`;
    };
    const de = isDe(h);
    const kwh = (v) => (v == null ? "–" : `${v.toLocaleString(h.locale?.language, { maximumFractionDigits: 1 })} kWh`);
    const pvK = nodes.pv.kwh;
    const houseK = nodes.house.kwh;
    const gridK = nodes.grid.kwh;
    const own = pvK != null && houseK ? Math.max(0, Math.min(100, ((houseK - (gridK ?? 0)) / houseK) * 100)) : null;
    const side = [
      present("pv") ? this.tileX({ l: de ? "PV heute" : "PV today", x: kwh(pvK), role: this.has("pv_heute") ? "pv_heute" : "", icon: "mdi:solar-power-variant", color: "#f9a825",
        sub: this.has("pv") ? `${de ? "jetzt" : "now"} ${esc(this.fmt("pv"))}` : "", viz: this.has("pv") ? this.vizBar(Math.max(0, this.num("pv") ?? 0), 10, [[0, "#f9a825"]], "kW") : "" }) : "",
      present("house") ? this.tileX({ l: de ? "Haus heute" : "House today", x: kwh(houseK), role: "haus_heute", icon: "mdi:home-lightning-bolt-outline", color: "#1e88e5",
        sub: this.has("haus") ? `${de ? "jetzt" : "now"} ${esc(this.fmt("haus"))}` : "",
        viz: this.has("haus") ? this.vizBar(Math.max(0, this.num("haus") ?? 0), 10, [[0, "#1e88e5"], [3, "#fb8c00"], [6, "#e53935"]], "kW") : "" }) : "",
      present("grid") ? this.tileX({ l: de ? "Netzbezug heute" : "Grid today", x: kwh(gridK), role: "netz_heute", icon: "mdi:transmission-tower", color: "#757575",
        sub: this.has("netz") ? ((this.num("netz") ?? 0) < 0 ? `${de ? "Einspeisung" : "feed-in"} ${esc(this.fmt("netz").replace("-", ""))}` : `${de ? "Bezug" : "import"} ${esc(this.fmt("netz"))}`) : "" }) : "",
      own != null ? this.tileX({ l: de ? "Autarkie heute" : "Self-sufficiency", x: `${own.toFixed(0)} %`, icon: "mdi:shield-sun-outline",
        color: own >= 70 ? "#43a047" : own >= 40 ? "#fb8c00" : "#e53935", viz: this.vizArc(own, 0, 100, own >= 70 ? "#43a047" : own >= 40 ? "#fb8c00" : "#e53935") }) : "",
      present("wp") ? this.tileX({ l: tr(h, "heatpump"), x: kwh(nodes.wp.kwh), sub: de ? "heute" : "today", icon: "mdi:heat-pump-outline", color: "#00897b" }) : "",
      present("car") ? this.tileX({ l: tr(h, "car"), x: kwh(nodes.car.kwh), sub: de ? "heute" : "today", icon: "mdi:car-electric-outline", color: "#5e35b1" }) : "",
    ].filter(Boolean);
    return `
      ${this.header(this._dev?.name || tr(h, "house"), "mdi:home-lightning-bolt")}
      <div class="wide"><div class="pic">
      ${this.svgBox(420, 340, `
        ${line("pv", "house")}${line("grid", "house")}${line("house", "wp")}${line("house", "rod")}${line("house", "car")}
        ${Object.keys(nodes).map(node).join("")}
      `)}</div>
      ${side.length ? `<div class="side"><div class="grid2">${side.join("")}</div></div>` : ""}
      </div>`;
  }
}

/* ------------------------------------------------------------------ Ertraege */
class BrunnerErtraegeCard extends BrunnerBaseCard {
  static cardKey = "ertraege";

  body() {
    const h = this._hass;
    const de = isDe(h);
    const periods = this._data.energy.periods;
    const period = this._ui.period || this._config.period || "heute";
    const chips = `<div class="chips" style="margin-bottom:10px">${periods
      .map((p) => `<span class="chip ${p.key === period ? "sel" : ""}" data-act="ui" data-value="period=${p.key}">${esc(de ? p.de : p.en)}</span>`)
      .join("")}</div>`;
    let rows;
    let title;
    if (this.dtype === "kessel") {
      title = tr(h, "pellets");
      rows = periods
        .filter((p) => this.has(`pellets_${p.key}`))
        .map((p) => ({ role: `pellets_${p.key}`, name: de ? p.de : p.en, v: this.kg(`pellets_${p.key}`), color: "#8d6e63", txt: this.fmtKg(this.kg(`pellets_${p.key}`)) }));
      const max = Math.max(1, ...rows.map((r) => r.v ?? 0));
      if (!rows.length) return `${this.header(title, "mdi:grain")}<div class="hint">${tr(h, "noRoles")}</div>`;
      return `${this.header(title, "mdi:grain")}${this._bars(rows, max)}`;
    }
    title = de ? "Erträge & Verbräuche" : "Yields & consumption";
    // Quellen ohne Waermemengenzaehler (in keinem Zeitraum je > 0) weglassen
    const measured = (s) => periods.some((p) => (this.num(`${s.key}_${p.key}`) ?? 0) > 0);
    rows = this._data.energy.sources
      .filter((s) => this.has(`${s.key}_${period}`) && measured(s))
      .map((s) => ({
        role: `${s.key}_${period}`,
        name: de ? s.de : s.en,
        v: this.num(`${s.key}_${period}`),
        color: s.generation ? "#ff7043" : "#42a5f5",
        gen: s.generation,
      }));
    const anyPeriod = this._data.energy.sources.some((s) => periods.some((p) => this.has(`${s.key}_${p.key}`)));
    if (!anyPeriod) return `${this.header(title, "mdi:chart-bar")}<div class="hint">${tr(h, "noRoles")}</div>`;
    const max = Math.max(0.1, ...rows.map((r) => r.v ?? 0));
    const sum = (g) => rows.filter((r) => r.gen === g).reduce((a, r) => a + (r.v ?? 0), 0);
    const gen = rows.filter((r) => r.gen);
    const use = rows.filter((r) => !r.gen);
    return `
      ${this.header(title, "mdi:chart-bar")}
      ${chips}
      ${gen.length ? `<div class="muted" style="margin:4px 0">${tr(h, "gen")} · ${esc(this.fmtKwh(sum(true)))}</div>${this._bars(gen, max)}` : ""}
      ${use.length ? `<div class="muted" style="margin:10px 0 4px">${tr(h, "use")} · ${esc(this.fmtKwh(sum(false)))}</div>${this._bars(use, max)}` : ""}`;
  }

  _bars(rows, max) {
    return rows
      .map(
        (r) => `<div class="click" data-more="${esc(r.role)}" style="display:grid;grid-template-columns:120px 1fr 90px;gap:8px;align-items:center;margin:4px 0">
          <span style="font-size:.9em">${esc(r.name)}</span>
          <span style="height:14px;border-radius:7px;background:var(--secondary-background-color);overflow:hidden">
            <span style="display:block;height:100%;width:${(((r.v ?? 0) / max) * 100).toFixed(1)}%;background:${r.color};border-radius:7px"></span></span>
          <span style="text-align:right;font-weight:500">${esc(r.txt ?? this.fmt(r.role))}</span></div>`
      )
      .join("");
  }
}

/* ------------------------------------------------------------------ Pelletlager */
const SACK_KG = 15;
const MOLE_KG_MIN = 6; // Foerdermenge Pellet-Maulwurf laut Datenblatt

class BrunnerSiloCard extends BrunnerBaseCard {
  static cardKey = "silo";

  getCardSize() {
    return 6;
  }

  /* Schuettung beim Pellet-Maulwurf: Er saugt von oben ab und arbeitet sich nach unten, in der
     Mitte entsteht ein Krater, an den Waenden bleiben Boeschungen (Schuettwinkel ~32°).
     cols: Saeulen [{x, b}] mit Bodenhoehe b (Schraegen), H = max. Fuellhoehe. Liefert die Hoehe
     jeder Saeule fuer den Fuellgrad frac (flaechenrichtig, per Bisektion). */
  _crater(cols, H, cx, frac) {
    const S = Math.tan((32 * Math.PI) / 180);
    const height = (hc) => cols.map((c) => Math.max(c.b, Math.min(H, hc + S * Math.abs(c.x - cx))));
    const vol = (hs) => hs.reduce((a, h, i) => a + (h - cols[i].b), 0);
    const cap = cols.reduce((a, c) => a + (H - c.b), 0);
    const want = Math.max(0, Math.min(1, frac)) * cap;
    let lo = -S * 400;
    let hi = H;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (vol(height(mid)) < want) lo = mid;
      else hi = mid;
    }
    return { hs: height(hi), hc: hi };
  }

  _siloSvg(si) {
    const de = isDe(this._hass);
    const uid = Math.random().toString(36).slice(2, 8);
    const tank = si.type !== "keller";
    const k = si.keller || {};
    // Kellerlager: Grundriss links neben dem Schnitt, auf schmalen Karten darunter
    const hasPlan = !tank && k.laenge_cm && k.breite_cm;
    const stack = hasPlan && !!this._compact;
    const OX = hasPlan && !stack ? 150 : 0;
    const SW = stack ? 270 : 240; // Breite fuer den Schnitt
    const W = SW + 100 + OX;
    const sides = new Set(k.schraegen_seiten || []);
    // Innenraum in echten Proportionen: Maulwurftank laut Datenblatt, Keller aus Laenge x Raumhoehe
    let X0, X1, TOP, IH, FREE, a = 0, ah = 0;
    if (tank) {
      X0 = 40;
      X1 = 260;
      TOP = 40;
      IH = Math.round(((X1 - X0) * (si.height || 205)) / (si.edge || 217));
      FREE = 6;
    } else {
      const L = Number(k.laenge_cm) || 300;
      const RH = Number(k.hoehe_cm) || 230;
      const sc = Math.min(SW / L, 240 / RH);
      const iw = L * sc;
      X0 = OX + 30 + (SW - iw) / 2;
      X1 = X0 + iw;
      TOP = 30;
      IH = RH * sc;
      FREE = Math.max(4, (RH - (Number(k.fuellhoehe_eff_cm) || RH - 30)) * sc);
      a = (Number(k.schraege_breite_cm) || 0) * sc; // waagrecht
      ah = (Number(k.schraege_hoehe_cm) || 0) * sc; // senkrecht
    }
    const FLOOR = TOP + IH;
    const HMAX = IH - FREE;
    let H = FLOOR + 34;
    // Schraegboeden links/rechts im Schnitt; vorne/hinten zeigt der Grundriss
    const slopeL = !tank && sides.has("links") && a > 0;
    const slopeR = !tank && sides.has("rechts") && a > 0;
    const N = 110;
    const dx = (X1 - X0) / N;
    const cols = Array.from({ length: N }, (_, i) => {
      const x = X0 + (i + 0.5) * dx;
      let bb = 0;
      if (slopeL) bb = Math.max(bb, ah * (1 - (x - X0) / a));
      if (slopeR) bb = Math.max(bb, ah * (1 - (X1 - x) / a));
      return { x, b: Math.max(0, bb) };
    });
    const cx = (X0 + (slopeL ? a : 0) + X1 - (slopeR ? a : 0)) / 2;
    const frac = si.pct != null ? si.pct / 100 : 0;
    const { hs } = this._crater(cols, HMAX, cx, frac);
    const top = cols.map((c, i) => `${c.x.toFixed(1)},${(FLOOR - hs[i]).toFixed(1)}`);
    const bottom = cols.map((c) => `${c.x.toFixed(1)},${(FLOOR - c.b).toFixed(1)}`).reverse();
    const pile = `M${X0},${FLOOR - hs[0]} L${top.join(" L")} L${X1},${FLOOR - hs[N - 1]} L${X1},${FLOOR - cols[N - 1].b} L${bottom.join(" L")} L${X0},${FLOOR - cols[0].b} Z`;
    const ridge = `M${X0},${FLOOR - hs[0]} L${top.join(" L")} L${X1},${FLOOR - hs[N - 1]}`;
    // Maulwurf am Kratergrund
    const ci = Math.min(N - 1, Math.max(0, Math.round((cx - X0) / dx - 0.5)));
    const my = FLOOR - Math.max(hs[ci], cols[ci].b);
    const mx = cx;
    const mole = `
      <ellipse cx="${mx}" cy="${my - 2}" rx="17" ry="3.5" fill="none" stroke="#c62828" stroke-width="2.5"/>
      <path d="M${mx - 7},${my - 1} L${mx + 7},${my - 1} L${mx + 5},${my - 19} L${mx - 6},${my - 19} Z" fill="#d32f2f" stroke="#8e0000" stroke-width="1"/>
      <rect x="${mx - 20}" y="${my - 16}" width="13" height="6" rx="3" fill="#9e9e9e"/>`;
    // Saugschlauch nach oben und hinaus zum Kessel
    const hx = tank ? X1 - 34 : X1 - 14;
    const hy = tank ? TOP - 10 : TOP + 6;
    const hose = `M${mx},${my - 19} C${mx},${(my + hy) / 2} ${hx},${(my + hy) / 2 + 20} ${hx},${hy + 14} L${hx},${hy} ${tank ? `L${W - 2},${hy}` : `L${X1 + 18},${hy} L${W - 2},${hy}`}`;
    // Grundriss klein oben links: Laenge x Breite mit Schraegen an den gewaehlten Seiten
    let plan = "";
    if (hasPlan) {
      // nebeneinander: Flaeche 130 breit, mittig zur Raumhoehe; gestapelt: unter dem Schnitt
      const ps = stack
        ? Math.min(150 / k.laenge_cm, 84 / k.breite_cm)
        : Math.min(130 / k.laenge_cm, Math.min(120, IH * 0.62) / k.breite_cm);
      const pw = k.laenge_cm * ps;
      const pd = k.breite_cm * ps;
      const pa = Math.min((Number(k.schraege_breite_cm) || 0) * ps, pw / 2, pd / 2);
      const px = stack ? X1 - pw : 10 + (130 - pw) / 2;
      const py = stack ? FLOOR + 34 + 14 : Math.max(TOP + 34, TOP + (IH - pd) / 2 + 14);
      if (stack) H = py + pd + 18;
      const pcx = px + pw / 2;
      // gestapelt: Ueberschrift links neben dem Grundriss statt darueber
      const lx = stack ? X0 - 10 : pcx;
      const ly = stack ? py + pd / 2 + 26 : py;
      const la = stack ? "start" : "middle";
      const band = (sd) => ({
        links: `M${px},${py} L${px + pa},${py + pa} L${px + pa},${py + pd - pa} L${px},${py + pd} Z`,
        rechts: `M${px + pw},${py} L${px + pw - pa},${py + pa} L${px + pw - pa},${py + pd - pa} L${px + pw},${py + pd} Z`,
        hinten: `M${px},${py} L${px + pa},${py + pa} L${px + pw - pa},${py + pa} L${px + pw},${py} Z`,
        vorne: `M${px},${py + pd} L${px + pa},${py + pd - pa} L${px + pw - pa},${py + pd - pa} L${px + pw},${py + pd} Z`,
      })[sd];
      const fmtM = (cm) => (cm / 100).toLocaleString(this._hass.locale?.language, { maximumFractionDigits: 2 });
      plan = `<g>
        <text x="${lx}" y="${ly - 30}" text-anchor="${la}" font-size="11" font-weight="600" class="sub">${de ? "Grundriss" : "Floor plan"}</text>
        <text x="${lx}" y="${ly - 17}" text-anchor="${la}" font-size="10" class="sub">${fmtM(k.laenge_cm)} × ${fmtM(k.breite_cm)} m</text>
        <text x="${px + pw / 2}" y="${py - 4}" text-anchor="middle" font-size="8" class="sub">${de ? "hinten" : "back"}</text>
        <text x="${px + pw / 2}" y="${py + pd + 10}" text-anchor="middle" font-size="8" class="sub">${de ? "vorne" : "front"}</text>
        <rect x="${px}" y="${py}" width="${pw}" height="${pd}" fill="#e8dccb" stroke="#8d7b68"/>
        ${[...sides].map((sd) => `<path d="${band(sd)}" fill="#a1887f" stroke="#6d4c41" stroke-width=".8"/>`).join("")}
        <circle cx="${px + pw / 2}" cy="${py + pd / 2}" r="2.5" fill="#d32f2f"/>
      </g>`;
    }
    // Tankgestell bzw. Kellerraum
    const shell = tank
      ? `<rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}" rx="4" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.5"/>`
      : `<rect x="${X0 - 18}" y="${TOP - 18}" width="${X1 - X0 + 36}" height="${IH + 34}" fill="url(#wall${uid})"/>
         <rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}" fill="var(--secondary-background-color)"/>`;
    const fabricFront = tank
      ? `<rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}" rx="4" fill="#fff" opacity=".55" mask="url(#hatch${uid})"/>
         <rect x="${X0}" y="${FLOOR - 26}" width="${X1 - X0}" height="26" fill="#cfd8dc" opacity=".85"/>
         <path d="M${cx - 34},${FLOOR - 26} L${cx - 34},${TOP + 46} Q${cx},${TOP + 14} ${cx + 34},${TOP + 46} L${cx + 34},${FLOOR - 26}" fill="none" stroke="#9e9e9e" stroke-width="1.5" stroke-dasharray="3 3"/>
         <rect x="${cx - 12}" y="${FLOOR - 21}" width="24" height="15" rx="2" fill="rgba(255,255,255,.6)" stroke="#9e9e9e"/>
         <rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}" rx="4" fill="none" stroke="#bdbdbd" stroke-width="1.5"/>
         <rect x="${X0 - 12}" y="${TOP - 16}" width="8" height="${IH + 26}" fill="#455a64"/>
         <rect x="${X1 + 4}" y="${TOP - 16}" width="8" height="${IH + 26}" fill="#455a64"/>
         <rect x="${X0 - 12}" y="${TOP - 16}" width="${X1 - X0 + 24}" height="7" fill="#455a64"/>
         <path d="M${X0 - 4},${TOP - 9} l18,0 l-18,18 Z M${X1 + 4},${TOP - 9} l-18,0 l18,18 Z" fill="#455a64"/>
         <rect x="${X0 - 12}" y="${TOP + IH * 0.52}" width="${X1 - X0 + 24}" height="5" fill="#546e7a" opacity=".9"/>
         <rect x="${X0 - 16}" y="${FLOOR + 10}" width="16" height="5" rx="2" fill="#37474f"/><rect x="${X1}" y="${FLOOR + 10}" width="16" height="5" rx="2" fill="#37474f"/>
         <rect x="${X1 - 8}" y="${TOP + 10}" width="30" height="10" rx="3" fill="#b0bec5"/><circle cx="${X1 + 24}" cy="${TOP + 15}" r="7" fill="#e53935"/>
         <text x="${X1 + 24}" y="${TOP + 36}" text-anchor="middle" font-size="9" class="sub">Storz</text>`
      : `<rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}" fill="none" stroke="rgba(0,0,0,.2)"/>
         <line x1="${X0}" y1="${TOP + FREE}" x2="${X1}" y2="${TOP + FREE}" stroke="var(--secondary-text-color)" stroke-dasharray="4 4" opacity=".6"/>
         <text x="${X0 + 6}" y="${TOP + Math.max(FREE, 12) - 4}" font-size="9" class="sub">${de ? "max. Füllhöhe" : "max. fill"}${k.fuellhoehe_eff_cm ? ` ${(k.fuellhoehe_eff_cm / 100).toLocaleString(this._hass.locale?.language, { maximumFractionDigits: 2 })} m` : ""}</text>
         <rect x="${Math.max(0, X0 - 40)}" y="${TOP + 38}" width="${X0 + 22 - Math.max(0, X0 - 40)}" height="9" rx="2" fill="#90a4ae"/><rect x="${Math.max(0, X0 - 40)}" y="${TOP + 52}" width="${X0 + 22 - Math.max(0, X0 - 40)}" height="9" rx="2" fill="#b0bec5"/>
         ${X1 - X0 < 200
           ? `<text x="${X0 - 2}" y="${TOP + 33}" text-anchor="end" font-size="9" class="sub">${de ? "Befüllung" : "Filling"}</text>`
           : `<text x="${X0 + 26}" y="${TOP + 50}" font-size="9" class="sub">${de ? "Befüllung" : "Filling"}</text>`}
         <rect x="${X1 - 26}" y="${TOP + 8}" width="6" height="${IH * 0.36}" fill="#757575" opacity=".8"/>
         ${slopeL ? `<path d="M${X0},${FLOOR - ah} L${X0 + a},${FLOOR} L${X0},${FLOOR} Z" fill="#a1887f" stroke="#6d4c41" stroke-width="2"/>` : ""}
         ${slopeR ? `<path d="M${X1},${FLOOR - ah} L${X1 - a},${FLOOR} L${X1},${FLOOR} Z" fill="#a1887f" stroke="#6d4c41" stroke-width="2"/>` : ""}
         ${plan}`;
    // Fuellstandsanzeige rechts: Anteil vom Fassungsvermoegen, Warnmarke
    const GX = W - 36;
    const gTop = TOP + FREE;
    const gH = FLOOR - gTop;
    const low = si.pct != null && si.pct <= si.warn;
    const gauge = `
      <rect x="${GX}" y="${gTop}" width="10" height="${gH}" rx="5" fill="var(--secondary-background-color)" stroke="var(--divider-color)"/>
      <rect x="${GX}" y="${gTop + gH * (1 - frac)}" width="10" height="${gH * frac}" rx="5" fill="${low ? "var(--br-red)" : "#9c7350"}"/>
      ${[0, 0.5, 1].map((f) => `<text x="${GX + 14}" y="${gTop + gH * (1 - f) + 4}" font-size="9" class="sub">${f * 100}%</text>`).join("")}
      <line x1="${GX - 4}" y1="${gTop + gH * (1 - si.warn / 100)}" x2="${GX + 14}" y2="${gTop + gH * (1 - si.warn / 100)}" stroke="var(--br-red)" stroke-width="2"/>`;
    // Beschriftung: im freien Raum ueber dem Krater, sonst in den Pellets
    const craterTop = FLOOR - hs[ci];
    const above = craterTop - (TOP + FREE) > 58;
    const ty = above ? (TOP + FREE + craterTop) / 2 + 4 : Math.max(TOP + 40, FLOOR - Math.max(hs[ci], 0) + (FLOOR - craterTop > 70 ? 40 : -20));
    const inPile = !above && FLOOR - craterTop > 70;
    const col = inPile ? "#fff" : low ? "var(--br-red)" : "var(--primary-text-color)";
    const halo = inPile ? "paint-order:stroke;stroke:rgba(0,0,0,.4);stroke-width:3" : "paint-order:stroke;stroke:var(--card-background-color,#fff);stroke-width:4";
    const lvlTxt = si.level != null ? this.fmtKg(si.level) : "?";
    const pctTxt = si.pct != null ? `${si.pct.toFixed(0)} %` : de ? "Füllstand eintragen" : "Enter level";
    return this.svgBox(W, H, `
      <defs>
        <pattern id="pel${uid}" width="12" height="9" patternUnits="userSpaceOnUse">
          <rect width="12" height="9" fill="#b58b5e"/>
          <ellipse cx="3" cy="2.5" rx="2.6" ry="1.6" fill="#d7b58a"/>
          <ellipse cx="9" cy="6.5" rx="2.6" ry="1.6" fill="#c49a6c" transform="rotate(25 9 6.5)"/>
          <ellipse cx="9.5" cy="1.5" rx="1.6" ry="1" fill="#8d6240"/>
          <ellipse cx="2.5" cy="7" rx="1.6" ry="1" fill="#7a5236"/>
        </pattern>
        <pattern id="wall${uid}" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#d7cbb7"/><circle cx="3" cy="4" r="1.2" fill="#bfae94"/><circle cx="10" cy="10" r="1.5" fill="#c9b99f"/><circle cx="11" cy="3" r=".8" fill="#a8977c"/>
        </pattern>
        <linearGradient id="shade${uid}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
        <mask id="hatch${uid}"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>
          <path d="M${cx - 34},${FLOOR - 26} L${cx - 34},${TOP + 46} Q${cx},${TOP + 14} ${cx + 34},${TOP + 46} L${cx + 34},${FLOOR - 26} Z" fill="#000"/></mask>
        <clipPath id="in${uid}"><rect x="${X0}" y="${TOP}" width="${X1 - X0}" height="${IH}"/></clipPath>
      </defs>
      ${shell}
      <g clip-path="url(#in${uid})">
        ${si.pct != null ? `<path d="${pile}" fill="url(#pel${uid})"/><path d="${pile}" fill="url(#shade${uid})"/>
          <path d="${ridge}" fill="none" stroke="#6d4c41" stroke-width="1.5" opacity=".55"/>` : ""}
      </g>
      ${fabricFront}
      <path d="${hose}" fill="none" stroke="#e0c9a6" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" opacity=".95"/>
      <path d="${hose}" fill="none" stroke="#bfa37c" stroke-width="7" stroke-dasharray="1.5 2.5" stroke-linejoin="round" opacity=".9"/>
      ${si.pct != null ? mole : ""}
      <text x="${W - 4}" y="${hy - 8}" text-anchor="end" font-size="10" class="sub">${de ? "zum Kessel" : "to boiler"}</text>
      ${gauge}
      <g class="click" data-more="silo">
        <text x="${cx}" y="${ty}" text-anchor="middle" font-size="26" font-weight="700" style="fill:${col};${halo}">${esc(lvlTxt)}</text>
        <text x="${cx}" y="${ty + 19}" text-anchor="middle" font-size="13" font-weight="500" style="fill:${inPile ? "#fff" : "var(--secondary-text-color)"};${halo}">${esc(pctTxt)}</text>
      </g>`);
  }

  _sacks(kg) {
    const n = Math.round(kg / SACK_KG);
    if (n <= 0) return "";
    if (n > 20) return "";
    return `<span class="sacks" title="${n} × ${SACK_KG} kg">${'<ha-icon icon="mdi:sack"></ha-icon>'.repeat(n)}</span>`;
  }

  /* Nach dem Speichern im Dialog: warten, bis der Eintrag neu geladen ist, dann neu zeichnen */
  async _reloadAfterSave(type) {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        const data = await loadConfig(this._hass, true);
        const dev = data.devices.find((d) => d.id === this._dev?.id);
        const got = dev?.silo?.silo_typ || (dev ? "keins" : null);
        if (got === type) {
          this._data = data;
          this._sig = null;
          this._update();
          return;
        }
      } catch (e) {
        /* waehrend des Neuladens */
      }
    }
  }

  _gear() {
    if (!this._dev?.pellet) return "";
    const de = isDe(this._hass);
    return `<button class="gear" data-act="silo-setup" title="${de ? "Lager einrichten" : "Set up storage"}"><ha-icon icon="mdi:cog"></ha-icon></button>`;
  }

  _hdr(title) {
    const h = this.header(title, "mdi:silo");
    const g = this._gear();
    return h && g ? h.replace(/<\/div>$/, `${g}</div>`) : h || g;
  }

  css() {
    return `
      .sacks { display:inline-flex; flex-wrap:wrap; gap:1px; color:#9c7350; vertical-align:middle; }
      .sacks ha-icon { --mdc-icon-size:15px; }
      .cons { display:grid; grid-template-columns:auto minmax(60px,1fr) auto; gap:6px 10px; align-items:center; margin-top:4px; }
      .cons .n { font-size:.9em; white-space:nowrap; }
      .cons .bar { height:12px; border-radius:6px; background:var(--secondary-background-color); overflow:hidden; }
      .cons .bar span { display:block; height:100%; border-radius:6px; background:linear-gradient(90deg,#b08559,#8d6e63); }
      .cons .v { text-align:right; font-weight:500; white-space:nowrap; }
      .cons .s { grid-column:2 / 4; margin-top:-4px; font-size:.78em; color:var(--secondary-text-color); }
      .acts { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
      .acts .bbtn { display:inline-flex; align-items:center; gap:6px; }
      .acts .bbtn ha-icon { --mdc-icon-size:18px; }
      .form { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:12px; padding:10px 12px; border-radius:14px; background:var(--secondary-background-color); }
      .form label { flex:1 1 100%; font-size:.9em; }
      .form input { width:120px; padding:7px 10px; border-radius:10px; border:1px solid var(--divider-color); background:var(--card-background-color); color:var(--primary-text-color); font-size:1em; }
      .form .chip { cursor:pointer; }
      .side .tiles { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
      .pic .svgbox { width:100%; }
      .muted2 { font-size:.85em; color:var(--secondary-text-color); margin:14px 0 2px; }
      .hdr .gear { margin-left:auto; background:none; border:none; cursor:pointer; color:var(--secondary-text-color); padding:6px; border-radius:50%; display:inline-flex; }
      .hdr .gear:hover { background:var(--br-red-soft); color:var(--br-red); }
      .pic .svgbox { max-width:820px; margin:0 auto; }
      @container (min-width: 820px) { .wide { grid-template-columns:minmax(0,1.45fr) minmax(0,1fr); } }`;
  }

  /* Eingabe beim Neuzeichnen (Live-Werte) nicht verlieren */
  _render() {
    const inp = this.shadowRoot.querySelector("input.silo-in");
    const val = inp?.value;
    const focus = inp && this.shadowRoot.activeElement === inp;
    super._render();
    const next = this.shadowRoot.querySelector("input.silo-in");
    if (next && val != null) {
      next.value = val;
      if (focus) next.focus();
    }
  }

  _act(act, role, value) {
    if (act === "silo-setup") {
      const dlg = document.createElement("brunner-silo-dialog");
      document.body.appendChild(dlg);
      dlg.open(this);
      return;
    }
    if (act === "silo-open" && value === "refill") {
      const dlg = document.createElement("brunner-refill-dialog");
      document.body.appendChild(dlg);
      dlg.open(this);
      return;
    }
    if (act === "silo-open") {
      this._ui = { ...this._ui, form: value, err: "" };
    } else if (act === "silo-cancel") {
      this._ui = { ...this._ui, form: "", err: "" };
    } else if (act === "silo-preset") {
      const inp = this.shadowRoot.querySelector("input.silo-in");
      if (inp) inp.value = value;
      return;
    } else if (act === "silo-save") {
      const inp = this.shadowRoot.querySelector("input.silo-in");
      const v = parseFloat(String(inp?.value || "").replace(",", "."));
      const si = this.silo();
      const de = isDe(this._hass);
      const refillForm = this._ui.form === "refill";
      const total = refillForm ? (si?.level || 0) + v : v;
      if (!si?.entity || Number.isNaN(v) || v < 0) {
        this._ui = { ...this._ui, err: de ? "Bitte eine Menge in kg eingeben." : "Please enter an amount in kg." };
      } else if (si.cap && total > si.cap + 0.5) {
        // Ueberfuellung verhindern
        this._ui = {
          ...this._ui,
          err: refillForm
            ? de
              ? `Passt nicht: frei sind nur noch ${this.fmtKg(Math.max(0, si.cap - (si.level || 0)))}.`
              : `Does not fit: only ${this.fmtKg(Math.max(0, si.cap - (si.level || 0)))} free.`
            : de
              ? `Mehr als das Fassungsvermögen von ${this.fmtKg(si.cap)}. Stimmt das Fassungsvermögen nicht, unter „Lager einrichten“ anpassen.`
              : `More than the capacity of ${this.fmtKg(si.cap)}. If the capacity is wrong, change it under “Set up storage”.`,
        };
      } else {
        const refill = this._ui.form === "refill";
        this._hass
          .callService("brunner_dashboard", refill ? "pellets_nachgefuellt" : "pellets_bestand", refill ? { menge: v } : { bestand: v }, { entity_id: si.entity })
          .catch((e) => {
            this._ui = { ...this._ui, err: String(e.message || e) };
            this._sig = null;
            this._update();
          });
        this._ui = { ...this._ui, form: "", err: "" };
      }
    } else {
      super._act(act, role, value);
      return;
    }
    this._sig = null;
    this._update();
  }

  body() {
    const h = this._hass;
    const de = isDe(h);
    const si = this.silo();
    if (!si) {
      const canSet = this._dev?.pellet;
      return `${this._hdr(de ? "Pelletlager" : "Pellet storage")}<div class="hint">${de ? "Für dieses Gerät ist kein Pelletlager eingestellt." : "No pellet storage set for this device."}</div>
        ${canSet ? `<div class="acts"><button class="bbtn" data-act="silo-setup"><ha-icon icon="mdi:cog"></ha-icon>${de ? "Lager einrichten" : "Set up storage"}</button></div>` : ""}`;
    }
    const lang = h.locale?.language;
    const low = si.pct != null && si.pct <= si.warn;
    const emptyDate = si.days != null ? new Date(Date.now() + si.days * 86400000).toLocaleDateString(lang, { day: "2-digit", month: "2-digit", year: "2-digit" }) : null;
    // Symbol je Kachel (Reihenfolge wie unten)
    const ICONS = [["mdi:silo", low ? "#e53935" : "#8d6e63"], ["mdi:calendar-clock", low ? "#e53935" : "#1e88e5"], ["mdi:chart-line", "#7e57c2"], ["mdi:truck-delivery-outline", "#00897b"]];
    let ti = 0;
    const tile = (l, x, sub = "", style = "", more = "") => {
      const [icon, color] = ICONS[ti++] || ["mdi:information-outline", undefined];
      const viz = ti === 1 && si.pct != null ? this.vizBar(si.pct, 100, [[0, "#e53935"], [si.warn || 20, "#fb8c00"], [Math.min(95, (si.warn || 20) * 2), "#43a047"]], "%") : "";
      return this.tileX({ l, x, sub, role: more, icon, color, viz, xcolor: /color:/.test(style) ? style.replace(/^.*color:\s*/, "") : "" });
    };
    const tiles = [
      tile(de ? "Im Lager" : "In storage", esc(si.level != null ? this.fmtKg(si.level) : "–"),
        `${de ? "von" : "of"} ${this.fmtKg(si.cap)}${si.pct != null ? ` · ${si.pct.toFixed(0)} %` : ""}${si.level != null && si.cap > si.level ? ` · ${de ? "Platz für" : "room for"} ${this.fmtKg(si.cap - si.level)}` : ""}`, low ? "color:var(--br-red)" : "", "silo"),
      tile(de ? "Reicht noch" : "Lasts", si.days != null ? `${de ? "ca." : "approx."} ${Math.floor(si.days)} ${de ? "Tage" : "days"}` : "–",
        low ? `<b style="color:var(--br-red)">${de ? "jetzt bestellen" : "reorder now"}</b>` : emptyDate ? `${de ? "leer etwa am" : "empty around"} ${emptyDate}` : "", low ? "color:var(--br-red)" : ""),
      tile(de ? "Verbrauch" : "Consumption", si.rate != null ? `${this.fmtKg(si.rate)}/${de ? "Tag" : "day"}` : "–",
        si.rate != null ? `≈ ${(si.rate / SACK_KG).toLocaleString(lang, { maximumFractionDigits: 1 })} ${de ? "Säcke à" : "bags of"} ${SACK_KG} kg · ${de ? "Maulwurf" : "mole"} ≈ ${Math.round(si.rate / MOLE_KG_MIN)} min/${de ? "Tag" : "day"}` : ""),
      tile(de ? "Zuletzt befüllt" : "Last refill", si.filledAt ? new Date(si.filledAt).toLocaleDateString(lang, { day: "2-digit", month: "2-digit", year: "numeric" }) : "–",
        si.lastAmount != null
          ? `+ ${this.fmtKg(Number(si.lastAmount))}${si.lastCost ? ` · ${Number(si.lastCost).toLocaleString(lang, { style: "currency", currency: "EUR" })} (${(si.lastCost / (si.lastAmount / 1000)).toLocaleString(lang, { style: "currency", currency: "EUR", maximumFractionDigits: 0 })}/t)` : ""}`
          : de ? "noch nicht eingetragen" : "not recorded yet"),
    ];
    const periods = (this._data.energy?.periods || []).filter((p) => this.has(`pellets_${p.key}`));
    const rows = periods.map((p) => ({ role: `pellets_${p.key}`, name: de ? p.de : p.en, v: this.kg(`pellets_${p.key}`) }));
    const max = Math.max(1, ...rows.map((r) => r.v ?? 0));
    const cons = rows.length
      ? `<div class="muted2">${de ? "Verbrauch" : "Consumption"}</div><div class="cons">${rows
          .map((r) => {
            const sacks = r.v != null ? this._sacks(r.v) : "";
            const n = r.v != null ? Math.round(r.v / SACK_KG) : 0;
            const pctSilo = r.v != null && si.cap ? (r.v / si.cap) * 100 : null;
            const sub = r.v == null ? "" : sacks || `≈ ${n.toLocaleString(lang)} ${de ? "Säcke" : "bags"}${pctSilo != null && pctSilo >= 5 ? ` · ${pctSilo.toFixed(0)} % ${de ? "einer Lagerfüllung" : "of a full store"}` : ""}`;
            return `<span class="n click" data-more="${r.role}">${esc(r.name)}</span>
              <span class="bar click" data-more="${r.role}"><span style="width:${(((r.v ?? 0) / max) * 100).toFixed(1)}%"></span></span>
              <span class="v">${esc(this.fmtKg(r.v))}</span>
              <span class="s">${sub}</span>`;
          })
          .join("")}</div>`
      : "";
    const form = this._ui.form
      ? `<div class="form">
          <label>${this._ui.form === "refill" ? (de ? "Gelieferte Menge – kommt zum aktuellen Bestand dazu" : "Delivered amount – added to the current stock") : de ? "Aktueller Bestand im Lager" : "Current stock in storage"}</label>
          <input class="silo-in" type="number" inputmode="decimal" min="0" step="10"${this._ui.form !== "refill" && this.silo()?.cap ? ` max="${this.silo().cap}"` : ""} placeholder="${this._ui.form === "refill" ? "3000" : "4200"}"> kg
          ${this._ui.form === "refill" ? [1000, 2000, 3000, 5000].map((v) => `<span class="chip" data-act="silo-preset" data-value="${v}">${this.fmtKg(v)}</span>`).join("") : ""}
          <span style="flex:1"></span>
          <button class="bbtn on" data-act="silo-cancel">${de ? "Abbrechen" : "Cancel"}</button>
          <button class="bbtn" data-act="silo-save">${de ? "Speichern" : "Save"}</button>
          ${this._ui.err ? `<div class="warn" style="flex:1 1 100%">${esc(this._ui.err)}</div>` : ""}
        </div>`
      : `<div class="acts">
          <button class="bbtn" data-act="silo-open" data-value="refill"><ha-icon icon="mdi:truck-delivery"></ha-icon>${de ? "Nachgefüllt" : "Refilled"}</button>
          <button class="bbtn on" data-act="silo-open" data-value="stock"><ha-icon icon="mdi:pencil"></ha-icon>${de ? "Bestand korrigieren" : "Correct stock"}</button>
          ${this._dev?.pellet ? `<button class="bbtn on" data-act="silo-setup"><ha-icon icon="mdi:cog"></ha-icon>${de ? "Lager einrichten" : "Set up storage"}</button>` : ""}
        </div>`;
    const typeName =
      si.type === "keller"
        ? `${de ? "Kellerlager mit Maulwurf" : "Cellar store with mole"}${si.keller?.volumen_m3 ? ` · ${Number(si.keller.volumen_m3).toLocaleString(h.locale?.language, { maximumFractionDigits: 1 })} m³` : ""} · ${this.fmtKg(si.cap)}`
        : `${de ? "Maulwurftank" : "Mole tank"}${si.size ? ` ${si.size}` : ""} · ${this.fmtKg(si.cap)}`;
    return `
      ${this._hdr(`${de ? "Pelletlager" : "Pellet storage"} · ${typeName}`)}
      <div class="wide">
        <div class="pic">${this._siloSvg(si)}</div>
        <div class="side">
          <div class="tiles">${tiles.join("")}</div>
          ${cons}
          ${form}
        </div>
      </div>`;
  }
}

/* ------------------------------------------------------------------ Lager-Dialog
   Eigener Dialog mit echten Knoepfen (Abbrechen, Zurueck, Weiter/Speichern). Er haengt an
   document.body, damit Live-Werte der Karte ihn beim Neuzeichnen nicht zerstoeren. Gespeichert
   wird ueber brunner_dashboard/silo_set in derselben Unterkonfiguration wie im Einrichtungsdialog. */
function kellerCalc(k, freeCm = 30) {
  const sides = new Set(k.schraegen_seiten || []);
  const L = (Number(k.laenge_cm) || 0) / 100;
  const B = (Number(k.breite_cm) || 0) / 100;
  const RH = Number(k.hoehe_cm) || 0;
  const fillCm = Math.min(Number(k.fuellhoehe_cm) || Math.max(10, RH - freeCm), RH);
  const fill = fillCm / 100;
  const tan = Math.tan((Math.max(5, Math.min(80, Number(k.neigung) || 45)) * Math.PI) / 180);
  let w = sides.size ? (Number(k.schraege_cm) || 0) / 100 : 0;
  if (sides.has("links") && sides.has("rechts")) w = Math.min(w, L / 2);
  if (sides.has("vorne") && sides.has("hinten")) w = Math.min(w, B / 2);
  w = Math.min(w, L, B);
  let h = w * tan;
  if (h > fill && tan) {
    h = fill;
    w = h / tan;
  }
  const room = L * B * fill;
  let slopes = 0;
  for (const s of sides) slopes += 0.5 * w * h * (s === "links" || s === "rechts" ? B : L);
  let corners = 0;
  for (const a of ["links", "rechts"]) for (const b of ["vorne", "hinten"]) if (sides.has(a) && sides.has(b)) corners++;
  slopes -= (corners * w * w * h) / 3;
  const volume = Math.max(0, room - slopes);
  const kg = Math.round((volume * (Number(k.schuettdichte) || 650)) / 50) * 50;
  return { room, slopes, volume, kg, slopeH: Math.round(h * 100), slopeW: Math.round(w * 100), fillCm: Math.round(fillCm) };
}

class BrunnerSiloDialog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  open(card) {
    this._card = card;
    this._hass = card._hass;
    this._dev = card._dev;
    this._opt = card._data.silo_options || { tanks: [], sides: [], keller_defaults: {}, free_cm: 30 };
    const cur = this._dev.silo || {};
    const kd = { ...this._opt.keller_defaults, ...(cur.keller || {}) };
    const kgCalc = cur.keller ? kellerCalc(kd, this._opt.free_cm).kg : null;
    this._d = {
      silo_typ: cur.silo_typ || "keins",
      silo_warn: cur.silo_warn ?? 20,
      silo_modell: cur.silo_modell || "medium_205",
      keller: {
        laenge_cm: kd.laenge_cm, breite_cm: kd.breite_cm, hoehe_cm: kd.hoehe_cm,
        fuellhoehe_cm: kd.fuellhoehe_cm ?? null, schraegen_seiten: [...(kd.schraegen_seiten || [])],
        schraege_cm: kd.schraege_cm, neigung: kd.neigung, schuettdichte: kd.schuettdichte,
      },
      // von Hand eingetragenes Fassungsvermoegen behalten
      kg: cur.silo_typ === "keller" && cur.silo_kg && kgCalc != null && Math.abs(cur.silo_kg - kgCalc) > 1 ? cur.silo_kg : null,
    };
    this._step = "typ";
    this._err = "";
    this._busy = false;
    this._render();
    const dlg = this.shadowRoot.querySelector("dialog");
    dlg.showModal();
  }

  get de() {
    return isDe(this._hass);
  }

  _close() {
    this.shadowRoot.querySelector("dialog")?.close();
    this.remove();
  }

  _calc() {
    return kellerCalc(this._d.keller, this._opt.free_cm);
  }

  _cap() {
    const d = this._d;
    if (d.silo_typ === "maulwurftank") return this._opt.tanks.find((t) => t.key === d.silo_modell)?.kg || 0;
    if (d.silo_typ === "keller") return d.kg ?? this._calc().kg;
    return 0;
  }

  _num(v, digits = 2) {
    return Number(v).toLocaleString(this._hass.locale?.language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  /* Vorschau mit der Zeichnung der Karte */
  _preview() {
    const d = this._d;
    const card = this._card;
    const cap = this._cap();
    const level = card.silo()?.level ?? null;
    const base = { warn: d.silo_warn, cap, level, pct: level != null && cap ? Math.max(0, Math.min(100, (level / cap) * 100)) : null };
    if (d.silo_typ === "maulwurftank") {
      const t = this._opt.tanks.find((x) => x.key === d.silo_modell) || {};
      return card._siloSvg({ ...base, type: "maulwurftank", size: t.size, height: t.height, edge: t.edge });
    }
    if (d.silo_typ === "keller") {
      const c = this._calc();
      return card._siloSvg({
        ...base,
        type: "keller",
        keller: { ...d.keller, fuellhoehe_eff_cm: c.fillCm, schraege_breite_cm: c.slopeW, schraege_hoehe_cm: c.slopeH, volumen_m3: c.volume },
      });
    }
    return `<div class="none"><ha-icon icon="mdi:silo-outline"></ha-icon><div>${this.de ? "Kein Pelletlager – die Karte zeigt nur einen Hinweis." : "No pellet storage – the card only shows a hint."}</div></div>`;
  }

  _calcBox() {
    const de = this.de;
    const c = this._calc();
    const d = this._d;
    const sideNames = d.keller.schraegen_seiten.map((s) => {
      const o = this._opt.sides.find((x) => x.key === s);
      return o ? (de ? o.de : o.en) : s;
    });
    const manual = d.kg != null;
    return `
      <div class="calc">
        <div><span>${de ? "Raum" : "Room"}</span><span>${this._num(d.keller.laenge_cm / 100)} × ${this._num(d.keller.breite_cm / 100)} × ${this._num(c.fillCm / 100)} m</span><b>${this._num(c.room)} m³</b></div>
        <div><span>${de ? "Schrägen" : "Slopes"}</span><span>${sideNames.length ? `${esc(sideNames.join(", "))} · ${c.slopeH} cm ${de ? "hoch" : "high"}` : de ? "keine" : "none"}</span><b>− ${this._num(c.slopes)} m³</b></div>
        <div class="sum"><span>${de ? "Nutzbar" : "Usable"}</span><span>× ${this._num(d.keller.schuettdichte, 0)} kg/m³</span><b>${this._num(c.volume)} m³ = ${this._card.fmtKg(c.kg)}</b></div>
      </div>
      <label class="fld kgf">
        <span>${de ? "Fassungsvermögen" : "Capacity"} ${manual ? `<em>${de ? "von Hand" : "by hand"}</em>` : `<em class="auto">${de ? "berechnet" : "calculated"}</em>`}</span>
        <span class="inp"><input type="number" data-k="kg" min="100" max="100000" step="10" value="${manual ? d.kg : c.kg}"><i>kg</i></span>
      </label>
      ${manual ? `<button class="link" data-a="kg-auto">${de ? "Berechneten Wert übernehmen" : "Use calculated value"} (${this._card.fmtKg(c.kg)})</button>` : ""}`;
  }

  _field(key, label, unit, min, max, step, hint = "", placeholder = "") {
    const v = this._d.keller[key];
    return `<label class="fld"><span>${label}</span>
      <span class="inp"><input type="number" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${v ?? ""}" placeholder="${placeholder}"><i>${unit}</i></span>
      ${hint ? `<small>${hint}</small>` : ""}</label>`;
  }

  _body() {
    const de = this.de;
    const d = this._d;
    if (this._step === "typ") {
      const opt = (key, icon, title, sub) => `
        <button class="opt ${d.silo_typ === key ? "sel" : ""}" data-a="typ" data-v="${key}">
          <ha-icon icon="${icon}"></ha-icon><span><b>${title}</b><small>${sub}</small></span>
          <ha-icon class="chk" icon="${d.silo_typ === key ? "mdi:radiobox-marked" : "mdi:radiobox-blank"}"></ha-icon>
        </button>`;
      return `
        <div class="cols">
          <div>
            <div class="lbl">${de ? "Bauform" : "Type"}</div>
            ${opt("maulwurftank", "mdi:storage-tank-outline", de ? "Maulwurftank" : "Mole tank", de ? "Gewebetank im Stahlgestell, Größe laut Datenblatt" : "Fabric tank in steel frame, size from data sheet")}
            ${opt("keller", "mdi:home-floor-negative-1", de ? "Kellerlager mit Pellet-Maulwurf" : "Cellar store with pellet mole", de ? "Raum mit Maßen und Schrägböden" : "Room with dimensions and sloped floors")}
            ${opt("keins", "mdi:close-circle-outline", de ? "Kein Lager anzeigen" : "Don't show storage", de ? "Karte zeigt nur einen Hinweis" : "Card only shows a hint")}
            <label class="fld warnf"><span>${de ? "Warnen ab" : "Warn below"} <b data-o="warn">${d.silo_warn} %</b></span>
              <input type="range" data-k="silo_warn" min="0" max="90" step="5" value="${d.silo_warn}">
              <small>${de ? "Unter diesem Füllstand wird das Lager rot markiert." : "Below this level the storage is marked red."}</small></label>
          </div>
          <div class="pv" data-o="preview">${this._preview()}</div>
        </div>`;
    }
    if (this._step === "tank") {
      const groups = ["Small", "Medium", "Large"];
      return `
        <div class="cols">
          <div>
            <div class="lbl">${de ? "Größe laut Typenschild bzw. Datenblatt" : "Size from type plate or data sheet"}</div>
            ${groups
              .map((g) => {
                const ts = this._opt.tanks.filter((t) => t.size === g);
                if (!ts.length) return "";
                return `<div class="tg"><div class="tgh">${g} · ${ts[0].edge} × ${ts[0].edge} cm</div><div class="tgr">${ts
                  .map((t) => `<button class="tile ${t.key === d.silo_modell ? "sel" : ""}" data-a="tank" data-v="${t.key}"><b>${t.height} cm</b><small>${this._card.fmtKg(t.kg)}</small></button>`)
                  .join("")}</div></div>`;
              })
              .join("")}
          </div>
          <div class="pv" data-o="preview">${this._preview()}</div>
        </div>`;
    }
    // Kellerlager
    const free = this._opt.free_cm || 30;
    const sides = this._opt.sides
      .map((s) => `<button class="side ${d.keller.schraegen_seiten.includes(s.key) ? "sel" : ""}" data-a="side" data-v="${s.key}">
          <ha-icon icon="${d.keller.schraegen_seiten.includes(s.key) ? "mdi:checkbox-marked" : "mdi:checkbox-blank-outline"}"></ha-icon>${de ? s.de : s.en}</button>`)
      .join("");
    return `
      <div class="cols">
        <div>
          <div class="lbl">${de ? "Innenmaße des Lagerraums" : "Inner dimensions of the storage room"}</div>
          <div class="grid3">
            ${this._field("laenge_cm", de ? "Länge (links ↔ rechts)" : "Length (left ↔ right)", "cm", 50, 3000, 1)}
            ${this._field("breite_cm", de ? "Breite (vorne ↔ hinten)" : "Width (front ↔ back)", "cm", 50, 3000, 1)}
            ${this._field("hoehe_cm", de ? "Raumhöhe" : "Room height", "cm", 50, 600, 1)}
          </div>
          ${this._field("fuellhoehe_cm", de ? "Max. Füllhöhe" : "Max. fill height", "cm", 10, 600, 1, de ? `Leer = Raumhöhe − ${free} cm (Freiraum für den Maulwurf).` : `Empty = room height − ${free} cm (space for the mole).`, String(Math.max(10, (Number(d.keller.hoehe_cm) || 0) - free)))}
          <div class="lbl">${de ? "Schrägböden an" : "Sloped floors at"}</div>
          <div class="sides">${sides}</div>
          <div class="grid3">
            ${this._field("schraege_cm", de ? "Schräge: Breite am Boden" : "Slope: width at floor", "cm", 0, 500, 1)}
            ${this._field("neigung", de ? "Neigung" : "Angle", "°", 20, 70, 1)}
            ${this._field("schuettdichte", de ? "Schüttdichte" : "Bulk density", "kg/m³", 500, 800, 5)}
          </div>
        </div>
        <div>
          <div class="pv" data-o="preview">${this._preview()}</div>
          <div data-o="calc">${this._calcBox()}</div>
        </div>
      </div>`;
  }

  _render(keepScroll = false) {
    const de = this.de;
    const titles = {
      typ: de ? "Pelletlager einrichten" : "Set up pellet storage",
      tank: de ? "Maulwurftank – Größe" : "Mole tank – size",
      keller: de ? "Kellerlager – Maße" : "Cellar store – dimensions",
    };
    const steps = this._d.silo_typ === "keins" ? 1 : 2;
    const n = this._step === "typ" ? 1 : 2;
    const last = this._step !== "typ" || this._d.silo_typ === "keins";
    const inner = `
        <header><ha-icon icon="mdi:silo"></ha-icon><div><div class="t">${titles[this._step]}</div><div class="s">${esc(this._dev.name)} · ${de ? "Schritt" : "Step"} ${n} ${de ? "von" : "of"} ${steps}</div></div>
          <button class="x" data-a="cancel" title="${de ? "Abbrechen" : "Cancel"}"><ha-icon icon="mdi:close"></ha-icon></button></header>
        <main>${this._body()}</main>
        ${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}
        <footer>
          <button class="b text" data-a="cancel">${de ? "Abbrechen" : "Cancel"}</button>
          <span class="sp"></span>
          ${this._step !== "typ" ? `<button class="b outline" data-a="back"><ha-icon icon="mdi:chevron-left"></ha-icon>${de ? "Zurück" : "Back"}</button>` : ""}
          <button class="b fill" data-a="${last ? "save" : "next"}" ${this._busy ? "disabled" : ""}>${last ? (this._busy ? (de ? "Speichere …" : "Saving …") : de ? "Speichern" : "Save") : de ? "Weiter" : "Next"}${last ? "" : '<ha-icon icon="mdi:chevron-right"></ha-icon>'}</button>
        </footer>`;
    let dlg = this.shadowRoot.querySelector("dialog");
    if (!dlg) {
      this.shadowRoot.innerHTML = `<style>${BASE_CSS}${this._card.css()}${SILO_DIALOG_CSS}</style><dialog></dialog>`;
      dlg = this.shadowRoot.querySelector("dialog");
      dlg.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        this._close();
      });
      dlg.addEventListener("click", (ev) => this._click(ev));
      dlg.addEventListener("input", (ev) => this._input(ev));
      // Fassungsvermoegen von Hand: nach dem Verlassen des Feldes Kennzeichnung aktualisieren
      dlg.addEventListener("change", (ev) => {
        if (ev.target?.dataset?.k === "kg") {
          ev.target.blur();
          this._refresh();
        }
      });
    }
    const st = dlg.querySelector("main")?.scrollTop || 0;
    dlg.innerHTML = inner;
    if (keepScroll) dlg.querySelector("main").scrollTop = st;
  }

  /* nur Vorschau und Rechnung neu zeichnen, damit Eingabefelder den Fokus behalten */
  _refresh() {
    const pv = this.shadowRoot.querySelector('[data-o="preview"]');
    if (pv) pv.innerHTML = this._preview();
    const calc = this.shadowRoot.querySelector('[data-o="calc"]');
    if (calc) {
      const focus = this.shadowRoot.activeElement?.dataset?.k === "kg";
      if (!focus) calc.innerHTML = this._calcBox();
    }
    const w = this.shadowRoot.querySelector('[data-o="warn"]');
    if (w) w.textContent = `${this._d.silo_warn} %`;
  }

  _input(ev) {
    const k = ev.target?.dataset?.k;
    if (!k) return;
    const raw = ev.target.value;
    if (k === "silo_warn") this._d.silo_warn = Number(raw);
    else if (k === "kg") this._d.kg = raw === "" ? null : Number(raw);
    else this._d.keller[k] = raw === "" ? (k === "fuellhoehe_cm" ? null : this._d.keller[k]) : Number(raw);
    this._err = "";
    this._refresh();
  }

  _validate() {
    const de = this.de;
    const k = this._d.keller;
    if (this._d.silo_typ !== "keller") return "";
    const bad = (v, lo, hi) => !(Number(v) >= lo && Number(v) <= hi);
    if (bad(k.laenge_cm, 50, 3000) || bad(k.breite_cm, 50, 3000)) return de ? "Länge und Breite: 50 bis 3000 cm." : "Length and width: 50 to 3000 cm.";
    if (bad(k.hoehe_cm, 50, 600)) return de ? "Raumhöhe: 50 bis 600 cm." : "Room height: 50 to 600 cm.";
    if (k.fuellhoehe_cm != null && (k.fuellhoehe_cm < 10 || k.fuellhoehe_cm > k.hoehe_cm)) return de ? "Die Füllhöhe muss zwischen 10 cm und der Raumhöhe liegen." : "Fill height must be between 10 cm and the room height.";
    if (bad(k.schraege_cm, 0, 500) || bad(k.neigung, 20, 70)) return de ? "Schräge: Breite 0–500 cm, Neigung 20–70°." : "Slope: width 0–500 cm, angle 20–70°.";
    if (bad(k.schuettdichte, 500, 800)) return de ? "Schüttdichte: 500 bis 800 kg/m³." : "Bulk density: 500 to 800 kg/m³.";
    if (this._d.kg != null && bad(this._d.kg, 100, 100000)) return de ? "Fassungsvermögen: 100 bis 100.000 kg." : "Capacity: 100 to 100,000 kg.";
    return "";
  }

  async _save() {
    const err = this._validate();
    if (err) {
      this._err = err;
      this._render(true);
      return;
    }
    const d = this._d;
    this._busy = true;
    this._render(true);
    try {
      await this._hass.callWS({
        type: "brunner_dashboard/silo_set",
        subentry_id: this._dev.id,
        silo: { silo_typ: d.silo_typ, silo_warn: d.silo_warn, silo_modell: d.silo_modell, silo_kg: d.silo_typ === "keller" ? d.kg ?? this._calc().kg : null, keller: d.keller },
      });
    } catch (e) {
      this._busy = false;
      this._err = `${this.de ? "Speichern fehlgeschlagen" : "Saving failed"}: ${e.message || e.code || e}`;
      this._render(true);
      return;
    }
    this._close();
    this._card._reloadAfterSave(d.silo_typ);
  }

  _click(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.a);
    if (!el) return;
    const a = el.dataset.a;
    const v = el.dataset.v;
    const d = this._d;
    const rerender = (keep = true) => this._render(keep);
    if (a === "cancel") return this._close();
    if (a === "typ") {
      d.silo_typ = v;
      return rerender();
    }
    if (a === "tank") {
      d.silo_modell = v;
      return rerender();
    }
    if (a === "side") {
      const set = new Set(d.keller.schraegen_seiten);
      set.has(v) ? set.delete(v) : set.add(v);
      d.keller.schraegen_seiten = this._opt.sides.map((s) => s.key).filter((k) => set.has(k));
      return rerender();
    }
    if (a === "kg-auto") {
      d.kg = null;
      return this._refresh();
    }
    if (a === "next") {
      this._step = d.silo_typ === "maulwurftank" ? "tank" : "keller";
      this._err = "";
      return rerender(false);
    }
    if (a === "back") {
      this._step = "typ";
      this._err = "";
      return rerender(false);
    }
    if (a === "save") return this._save();
  }
}

const SILO_DIALOG_CSS = `
  dialog { border:none; border-radius:24px; padding:0; width:min(980px, 96vw); max-height:92vh; display:flex; flex-direction:column;
           background:var(--card-background-color, #fff); color:var(--primary-text-color); box-shadow:0 12px 48px rgba(0,0,0,.35); }
  dialog:not([open]) { display:none; }
  dialog::backdrop { background:rgba(0,0,0,.45); }
  header { display:flex; align-items:center; gap:12px; padding:18px 20px 12px; border-bottom:1px solid var(--divider-color); }
  header > ha-icon { color:var(--br-red); --mdc-icon-size:28px; }
  header .t { font-size:1.25em; font-weight:600; }
  header .s { font-size:.85em; color:var(--secondary-text-color); }
  header .x { margin-left:auto; background:none; border:none; cursor:pointer; color:var(--secondary-text-color); padding:6px; border-radius:50%; }
  header .x:hover { background:var(--secondary-background-color); }
  main { overflow:auto; padding:16px 20px; }
  footer { display:flex; align-items:center; gap:10px; padding:12px 20px 18px; border-top:1px solid var(--divider-color); }
  footer .sp { flex:1; }
  .err { padding:10px 20px 0; color:var(--br-red); font-weight:500; border-top:1px solid var(--divider-color); }
  @media (max-width:480px) { footer { gap:6px; padding:10px 12px 14px; } .b { padding:8px 12px; } .b.text { padding:8px 6px; } main { padding:12px; } header { padding:14px 12px 10px; } }
  .b { display:inline-flex; align-items:center; gap:4px; border-radius:20px; padding:9px 20px; font:inherit; font-weight:600; cursor:pointer; }
  .b ha-icon { --mdc-icon-size:20px; }
  .b.fill { background:var(--br-red); color:#fff; border:none; }
  .b.fill:disabled { opacity:.6; cursor:wait; }
  .b.outline { background:none; color:var(--br-red); border:1.5px solid var(--br-red); }
  .b.text { background:none; color:var(--secondary-text-color); border:none; }
  .b.text:hover, .b.outline:hover { background:var(--br-red-soft); }
  .cols { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(0,1fr); gap:20px; align-items:start; }
  @media (max-width:760px) { .cols { grid-template-columns:minmax(0,1fr); } dialog { max-height:96vh; border-radius:18px; } }
  .lbl { font-weight:600; margin:4px 0 8px; }
  .lbl:not(:first-child) { margin-top:14px; }
  .opt { display:flex; align-items:center; gap:12px; width:100%; text-align:left; padding:12px 14px; margin-bottom:8px; border-radius:14px; cursor:pointer;
         background:var(--secondary-background-color); border:2px solid transparent; color:inherit; font:inherit; }
  .opt > ha-icon { color:#8d6e63; --mdc-icon-size:28px; }
  .opt span { flex:1; display:flex; flex-direction:column; }
  .opt small { color:var(--secondary-text-color); }
  .opt .chk { color:var(--secondary-text-color); }
  .opt.sel { border-color:var(--br-red); background:var(--br-red-soft); }
  .opt.sel .chk { color:var(--br-red); }
  .fld { display:flex; flex-direction:column; gap:4px; margin-bottom:10px; font-size:.9em; }
  .fld small { color:var(--secondary-text-color); font-size:.85em; }
  .fld em { font-style:normal; font-size:.8em; padding:1px 8px; border-radius:10px; background:var(--br-red-soft); color:var(--br-red); margin-left:6px; }
  .fld em.auto { background:var(--secondary-background-color); color:var(--secondary-text-color); }
  .inp { display:flex; align-items:center; border:1px solid var(--divider-color); border-radius:10px; background:var(--card-background-color); overflow:hidden; }
  .inp:focus-within { border-color:var(--br-red); box-shadow:0 0 0 2px var(--br-red-soft); }
  .inp input { flex:1; min-width:0; border:none; outline:none; background:none; padding:9px 10px; font:inherit; font-size:1.05em; color:inherit; }
  .inp i { font-style:normal; padding:0 10px; color:var(--secondary-text-color); }
  .warnf { margin-top:14px; }
  .warnf input[type=range] { accent-color:var(--br-red); }
  .grid3 { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px; }
  @media (max-width:480px) { .grid3 { grid-template-columns:1fr 1fr; } }
  .sides { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
  .side { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; border-radius:18px; cursor:pointer; font:inherit;
          background:var(--secondary-background-color); border:1.5px solid transparent; color:inherit; }
  .side ha-icon { --mdc-icon-size:18px; color:var(--secondary-text-color); }
  .side.sel { border-color:var(--br-red); background:var(--br-red-soft); }
  .side.sel ha-icon { color:var(--br-red); }
  .tg { margin-bottom:12px; }
  .tgh { font-size:.85em; color:var(--secondary-text-color); margin-bottom:6px; }
  .tgr { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; }
  .tile { display:flex; flex-direction:column; align-items:center; padding:10px 4px; border-radius:12px; cursor:pointer; font:inherit;
          background:var(--secondary-background-color); border:2px solid transparent; color:inherit; }
  .tile small { color:var(--secondary-text-color); }
  .tile.sel { border-color:var(--br-red); background:var(--br-red-soft); }
  .pv { container-type:inline-size; }
  .pv .svgbox { width:100%; max-width:440px; margin:0 auto; }
  .none { display:flex; flex-direction:column; align-items:center; gap:10px; padding:40px 10px; color:var(--secondary-text-color); text-align:center; }
  .none ha-icon { --mdc-icon-size:64px; }
  .calc { margin:10px 0 12px; padding:10px 12px; border-radius:14px; background:var(--secondary-background-color); font-size:.9em; }
  .calc div { display:grid; grid-template-columns:auto 1fr auto; gap:8px; padding:3px 0; }
  .calc div span:nth-child(2) { color:var(--secondary-text-color); }
  .calc .sum { border-top:1px solid var(--divider-color); margin-top:4px; padding-top:6px; }
  .kgf .inp input { font-weight:600; }
  .link { background:none; border:none; padding:0; color:var(--br-red); cursor:pointer; font:inherit; font-size:.85em; text-decoration:underline; }
`;

/* ------------------------------------------------------------------ Nachgefuellt-Dialog
   Lieferung eintragen: Menge, Datum, Pelletpreis und Nebenkosten (Einblaspauschale, weitere,
   Mehrwertsteuer). Die Summe rechnet beim Tippen mit; gespeichert wird ueber den Dienst
   brunner_dashboard.pellets_nachgefuellt. Die letzten Preise werden vorgeschlagen. */
const PELLET_KWH_KG = 4.8; // Heizwert Holzpellets ENplus, ca. 4,8 kWh/kg

function refillCalc(d) {
  const t = (Number(d.menge) || 0) / 1000;
  const pellets = t * (Number(d.preis_pro_t) || 0);
  const extras = (Number(d.einblaspauschale) || 0) + (Number(d.nebenkosten) || 0);
  const rate = (Number(d.mwst_satz) || 0) / 100;
  let net;
  let tax;
  let total;
  if (d.preise_brutto) {
    total = pellets + extras;
    net = total / (1 + rate);
    tax = total - net;
  } else {
    net = pellets + extras;
    tax = net * rate;
    total = net + tax;
  }
  return { pellets, extras, net, tax, total, perT: t ? total / t : 0, ctKwh: d.menge ? (total / (Number(d.menge) * PELLET_KWH_KG)) * 100 : 0 };
}

class BrunnerRefillDialog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  get de() {
    return isDe(this._hass);
  }

  open(card) {
    this._card = card;
    this._hass = card._hass;
    const si = card.silo();
    this._si = si;
    const last = (card.st("silo")?.attributes?.lieferungen || []).slice(-1)[0] || {};
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const room = si?.cap ? Math.max(0, Math.floor((si.cap - (si.level || 0)) / 10) * 10) : null;
    const want = last.menge ?? (room ? Math.round(room / 500) * 500 || 1000 : 3000);
    this._d = {
      menge: room != null ? Math.min(want, room) : want,
      datum: iso,
      preis_pro_t: last.preis_pro_t ?? "",
      einblaspauschale: last.einblaspauschale ?? "",
      nebenkosten: last.nebenkosten ?? "",
      mwst_satz: last.mwst_satz ?? 19,
      preise_brutto: last.preise_brutto ?? true,
    };
    this._room = room;
    this._err = "";
    this._busy = false;
    this._render();
    this.shadowRoot.querySelector("dialog").showModal();
    this.shadowRoot.querySelector('input[data-k="menge"]')?.focus();
  }

  _close() {
    this.shadowRoot.querySelector("dialog")?.close();
    this.remove();
  }

  _eur(v) {
    return Number(v || 0).toLocaleString(this._hass.locale?.language, { style: "currency", currency: "EUR" });
  }

  _sum() {
    const de = this.de;
    const c = refillCalc(this._d);
    const d = this._d;
    const kg = this._card.fmtKg(Number(d.menge) || 0);
    const after = this._si?.level != null ? this._card.fmtKg(this._si.level + (Number(d.menge) || 0)) : null;
    const over = this._over();
    const rate = Number(d.mwst_satz) || 0;
    return `
      <div class="calc">
        <div><span>${de ? "Pellets" : "Pellets"}</span><span>${kg} × ${this._eur(d.preis_pro_t)}/t</span><b>${this._eur(c.pellets)}</b></div>
        <div><span>${de ? "Nebenkosten" : "Extra charges"}</span><span>${de ? "Einblasen, Zuschläge" : "Blow-in, surcharges"}</span><b>${this._eur(c.extras)}</b></div>
        <div><span>${de ? "MwSt." : "VAT"} ${rate.toLocaleString(this._hass.locale?.language)} %</span><span>${d.preise_brutto ? (de ? "enthalten" : "included") : de ? "zuzüglich" : "added"}</span><b>${this._eur(c.tax)}</b></div>
        <div class="sum"><span>${de ? "Gesamt" : "Total"}</span><span></span><b>${this._eur(c.total)}</b></div>
        <div class="kpi"><span>${this._eur(c.perT)}/t ${de ? "inkl. allem" : "all-in"}</span><span>≈ ${c.ctKwh.toLocaleString(this._hass.locale?.language, { maximumFractionDigits: 1 })} ct/kWh</span></div>
      </div>
      ${after ? `<div class="after ${over ? "over" : ""}"><ha-icon icon="${over ? "mdi:alert" : "mdi:silo"}"></ha-icon>${de ? "Danach im Lager" : "Stock afterwards"}: <b>${after}</b>${this._si.cap ? ` ${de ? "von" : "of"} ${this._card.fmtKg(this._si.cap)}` : ""}</div>` : ""}
      ${over ? `<div class="overmsg"><ha-icon icon="mdi:alert-octagon"></ha-icon><div>
          <b>${de ? "Das Lager würde überfüllt." : "The storage would overflow."}</b>
          ${this._room > 0
            ? `${de ? "Frei sind nur noch" : "Only"} <b>${this._card.fmtKg(this._room)}</b>${de ? "." : " are free."}
               <button class="lnk" data-a="clamp">${de ? `Menge auf ${this._card.fmtKg(this._room)} begrenzen` : `Limit amount to ${this._card.fmtKg(this._room)}`}</button>`
            : de ? "Das Lager ist laut Bestand schon voll." : "According to the stock the storage is already full."}
          <small>${de ? "Stimmt das nicht, zuerst „Bestand korrigieren“ oder das Fassungsvermögen unter „Lager einrichten“ anpassen." : "If that is wrong, first correct the stock or change the capacity under “Set up storage”."}</small>
        </div></div>` : ""}`;
  }

  /* Ueberfuellung: Menge passt nicht mehr in den freien Platz */
  _over() {
    const m = Number(this._d.menge) || 0;
    return this._room != null && m > this._room + 0.5;
  }

  _field(key, label, unit, step, hint = "", type = "number") {
    const v = this._d[key];
    return `<label class="fld"><span>${label}</span>
      <span class="inp"><input type="${type}" data-k="${key}" ${type === "number" ? `min="0" step="${step}"` : ""}${key === "menge" && this._room != null ? ` max="${this._room}"` : ""} value="${v ?? ""}"><i>${unit}</i></span>
      ${hint ? `<small>${hint}</small>` : ""}</label>`;
  }

  _render(keepScroll = false) {
    const de = this.de;
    const d = this._d;
    // Schnellwahl nur mit Mengen, die noch hineinpassen; "Voll" = genau der freie Platz
    const presets = [1000, 2000, 3000, 4000, 5000, 6000].filter((v) => this._room == null || v < this._room);
    if (this._room && this._room >= 100) presets.unshift(this._room);
    const inner = `
      <header><ha-icon icon="mdi:truck-delivery"></ha-icon><div><div class="t">${de ? "Pellets nachgefüllt" : "Pellets refilled"}</div>
        <div class="s">${esc(this._card._dev?.name || "")}${this._si?.level != null ? ` · ${de ? "jetzt im Lager" : "in storage now"} ${this._card.fmtKg(this._si.level)}` : ""}</div></div>
        <button class="x" data-a="cancel" title="${de ? "Abbrechen" : "Cancel"}"><ha-icon icon="mdi:close"></ha-icon></button></header>
      <main>
        <div class="cols">
          <div>
            <div class="lbl">${de ? "Lieferung" : "Delivery"}</div>
            <div class="grid2">
              ${this._field("menge", de ? "Menge" : "Amount", "kg", 10)}
              ${this._field("datum", de ? "Lieferdatum" : "Delivery date", "", 1, "", "date")}
            </div>
            <div class="chips">${[...new Set(presets)]
              .map((v, i) => `<button class="side ${Number(d.menge) === v ? "sel" : ""}" data-a="preset" data-v="${v}">${i === 0 && this._room && v === this._room ? (de ? "Voll: " : "Full: ") : ""}${this._card.fmtKg(v)}</button>`)
              .join("")}</div>
            <div class="lbl">${de ? "Kosten" : "Costs"}</div>
            <div class="grid2">
              ${this._field("preis_pro_t", de ? "Pelletpreis" : "Pellet price", "€/t", 0.01)}
              ${this._field("einblaspauschale", de ? "Einblaspauschale" : "Blow-in fee", "€", 0.01)}
              ${this._field("nebenkosten", de ? "Weitere Nebenkosten" : "Other charges", "€", 0.01, de ? "z. B. Kleinmengen-, Schlauch- oder Anfahrtszuschlag" : "e.g. small-quantity, hose or travel surcharge")}
              ${this._field("mwst_satz", de ? "Mehrwertsteuer" : "VAT", "%", 0.1)}
            </div>
            <div class="seg">
              <button class="${d.preise_brutto ? "sel" : ""}" data-a="brutto" data-v="1">${de ? "Preise inkl. MwSt. (brutto)" : "Prices incl. VAT (gross)"}</button>
              <button class="${d.preise_brutto ? "" : "sel"}" data-a="brutto" data-v="0">${de ? "Preise zzgl. MwSt. (netto)" : "Prices excl. VAT (net)"}</button>
            </div>
          </div>
          <div>
            <div class="lbl">${de ? "Rechnung" : "Invoice"}</div>
            <div data-o="sum">${this._sum()}</div>
            <small class="note">${de ? "Die Menge kommt zum aktuellen Bestand dazu. Kosten sind freiwillig; die letzten Preise werden beim nächsten Mal vorgeschlagen." : "The amount is added to the current stock. Costs are optional; the last prices are suggested next time."}</small>
          </div>
        </div>
      </main>
      ${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}
      <footer>
        <button class="b text" data-a="cancel">${de ? "Abbrechen" : "Cancel"}</button>
        <span class="sp"></span>
        <button class="b fill" data-a="save" ${this._busy || this._over() ? "disabled" : ""}><ha-icon icon="mdi:check"></ha-icon>${this._busy ? (de ? "Speichere …" : "Saving …") : de ? "Lieferung speichern" : "Save delivery"}</button>
      </footer>`;
    let dlg = this.shadowRoot.querySelector("dialog");
    if (!dlg) {
      this.shadowRoot.innerHTML = `<style>${BASE_CSS}${SILO_DIALOG_CSS}${REFILL_CSS}</style><dialog></dialog>`;
      dlg = this.shadowRoot.querySelector("dialog");
      dlg.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        this._close();
      });
      dlg.addEventListener("click", (ev) => this._click(ev));
      dlg.addEventListener("input", (ev) => this._input(ev));
    }
    const st = dlg.querySelector("main")?.scrollTop || 0;
    dlg.innerHTML = inner;
    if (keepScroll) dlg.querySelector("main").scrollTop = st;
  }

  _input(ev) {
    const k = ev.target?.dataset?.k;
    if (!k) return;
    this._d[k] = k === "datum" ? ev.target.value : ev.target.value === "" ? "" : Number(ev.target.value);
    this._err = "";
    const sum = this.shadowRoot.querySelector('[data-o="sum"]');
    if (sum) sum.innerHTML = this._sum();
    if (k === "menge") this.shadowRoot.querySelectorAll('[data-a="preset"]').forEach((b) => b.classList.toggle("sel", Number(b.dataset.v) === this._d.menge));
    const save = this.shadowRoot.querySelector('[data-a="save"]');
    if (save) save.disabled = this._busy || this._over();
  }

  async _save() {
    const de = this.de;
    const d = this._d;
    const menge = Number(d.menge);
    if (!(menge > 0 && menge <= 100000)) {
      this._err = de ? "Bitte eine Menge zwischen 1 und 100.000 kg eingeben." : "Please enter an amount between 1 and 100,000 kg.";
      return this._render(true);
    }
    if (this._over()) {
      this._err = de ? "Die Menge passt nicht mehr ins Lager." : "The amount no longer fits into the storage.";
      return this._render(true);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.datum || "")) {
      this._err = de ? "Bitte ein Lieferdatum wählen." : "Please choose a delivery date.";
      return this._render(true);
    }
    const data = { menge, datum: d.datum, mwst_satz: Number(d.mwst_satz) || 0, preise_brutto: !!d.preise_brutto };
    for (const k of ["preis_pro_t", "einblaspauschale", "nebenkosten"]) if (d[k] !== "" && d[k] != null) data[k] = Number(d[k]);
    const c = refillCalc(d);
    if (c.total > 0) data.kosten = Math.round(c.total * 100) / 100;
    this._busy = true;
    this._render(true);
    try {
      await this._hass.callService("brunner_dashboard", "pellets_nachgefuellt", data, { entity_id: this._si.entity });
    } catch (e) {
      this._busy = false;
      this._err = `${de ? "Speichern fehlgeschlagen" : "Saving failed"}: ${e.message || e}`;
      return this._render(true);
    }
    this._close();
  }

  _click(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.a);
    if (!el) return;
    const a = el.dataset.a;
    if (a === "cancel") return this._close();
    if (a === "preset") {
      this._d.menge = Number(el.dataset.v);
      return this._render(true);
    }
    if (a === "clamp") {
      this._d.menge = this._room;
      this._err = "";
      return this._render(true);
    }
    if (a === "brutto") {
      this._d.preise_brutto = el.dataset.v === "1";
      return this._render(true);
    }
    if (a === "save") return this._save();
  }
}

const REFILL_CSS = `
  dialog { width:min(880px, 96vw); }
  .grid2 { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; }
  .grid2 > *, .grid2 .inp { min-width:0; }
  .grid2 .inp input { width:100%; min-width:0; flex:1 1 0; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; margin:-2px 0 12px; }
  .chips .side { padding:5px 12px; font-size:.9em; }
  .seg { display:flex; border-radius:12px; overflow:hidden; border:1.5px solid var(--divider-color); margin-top:4px; }
  .seg button { flex:1; padding:9px 8px; border:none; background:none; cursor:pointer; font:inherit; font-size:.88em; color:var(--secondary-text-color); }
  .seg button.sel { background:var(--br-red-soft); color:var(--br-red); font-weight:600; }
  .calc .kpi { display:flex; justify-content:space-between; color:var(--secondary-text-color); font-size:.92em; padding-top:6px; }
  .calc .sum b { font-size:1.25em; color:var(--br-red); }
  .after { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin:10px 0; padding:10px 12px; border-radius:14px; background:var(--secondary-background-color); font-size:.92em; }
  .after ha-icon { --mdc-icon-size:20px; color:#8d6e63; }
  .after.over { background:rgba(255,152,0,.15); }
  .after.over ha-icon { color:#ef6c00; }
  .overmsg { display:flex; gap:10px; align-items:flex-start; padding:10px 12px; border-radius:14px; background:var(--br-red-soft); color:var(--primary-text-color); font-size:.9em; line-height:1.45; }
  .overmsg ha-icon { color:var(--br-red); --mdc-icon-size:22px; flex:none; }
  .overmsg small { display:block; color:var(--secondary-text-color); margin-top:4px; }
  .overmsg .lnk { display:block; margin-top:4px; padding:0; border:none; background:none; color:var(--br-red); font:inherit; font-weight:600; cursor:pointer; text-decoration:underline; }
  .note { display:block; color:var(--secondary-text-color); font-size:.82em; margin-top:8px; }
  input[type=date] { font:inherit; min-width:0; width:100%; }
  .seg button { min-width:0; }
  @media (max-width:480px) { .grid2 { grid-template-columns:1fr 1fr; } }
`;

/* ------------------------------------------------------------------ Werte */
class BrunnerWerteCard extends BrunnerBaseCard {
  static cardKey = "werte";

  _section() {
    const t = this._data?.types?.[this.dtype];
    return (t?.sections || []).find((s) => s.key === this._config.section);
  }

  _sig2() {
    return this._config.section === "weitere" ? (this._dev?.extra || []) : [];
  }

  body() {
    const h = this._hass;
    const de = isDe(h);
    if (this._config.section === "weitere") {
      const list = this._dev?.extra || [];
      const rows = list
        .filter((e) => h.states[e])
        .map((e) => {
          const s = h.states[e];
          return `<div class="row click" data-more="${esc(e)}"><span class="n">${esc(s.attributes.friendly_name || e)}</span>
                  <span class="v">${esc(h.formatEntityState ? h.formatEntityState(s) : s.state)}</span></div>`;
        });
      return `${this.header(tr(h, "extra"), "mdi:format-list-bulleted")}<div class="rows2">${rows.join("")}</div>${rows.length ? "" : `<div class="hint">${tr(h, "noRoles")}</div>`}`;
    }
    const sec = this._section();
    const roles = sec ? sec.roles.map((r) => r.key) : Object.keys(this._roleMap());
    // nicht angeschlossene Fuehler ("nicht verfuegbar") weglassen; Bedienelemente bleiben
    const shown = roles.filter((r) => this.has(r) && (this._isWriteRole(r) || !BAD.has(this.st(r)?.state)));
    if (sec && !shown.length && roles.some((r) => this.has(r)) && !this._config.show_empty) return null;
    const title = sec ? (de ? sec.de : sec.en) : this._dev?.name || "Brunner";
    const rows = shown.map((r) => `<div class="row"><span class="n click" data-more="${esc(r)}">${esc(this.roleName(r))}</span>${this.control(r)}</div>`);
    const readOnly = shown.some((r) => this._isWriteRole(r) && !this.writable(r));
    return `${this.header(title, this._data.types?.[this.dtype]?.icon)}<div class="rows2">${rows.join("")}</div>${rows.length ? "" : `<div class="hint">${tr(h, "noRoles")}</div>`}
      ${readOnly ? `<div class="warn">${tr(h, "writeHint")}</div>` : ""}`;
  }

  _isWriteRole(r) {
    return /(_ein|_shift|_sommer|ww_taster|pv_sperre)$/.test(r);
  }

  async _update() {
    // "weitere": Signatur zusaetzlich ueber die freien Entitaeten bilden
    if (this._config?.section === "weitere" && this._hass && this._data) {
      const sig = JSON.stringify((this._dev?.extra || []).map((e) => this._hass.states[e]?.state));
      if (sig !== this._xsig) {
        this._xsig = sig;
        this._sig = null;
      }
    }
    return super._update();
  }
}

/* ------------------------------------------------------------------ Bedienung */
/* Bekannte Rollen als Bedienelement (Beschriftung, Symbol, Art) */
const ROLE_CTL = {
  hk1_ein: ["Heizkreis 1", "Heating circuit 1", "mdi:radiator", "switch"],
  hk2_ein: ["Heizkreis 2", "Heating circuit 2", "mdi:radiator", "switch"],
  pv_sperre: ["PV-Sperrkontakt", "PV lock contact", "mdi:solar-power-variant", "switch", ["gesperrt", "locked"], ["freigegeben", "released"]],
  ww_taster: ["Zirkulation", "Circulation", "mdi:water-sync", "button"],
  hk1_shift: ["Heizkreis 1 wärmer/kälter", "Circuit 1 warmer/cooler", "mdi:thermometer-plus", "shift"],
  hk2_shift: ["Heizkreis 2 wärmer/kälter", "Circuit 2 warmer/cooler", "mdi:thermometer-plus", "shift"],
  hk1_sommer: ["Heizkreis 1 Sommer ab", "Circuit 1 summer from", "mdi:weather-sunny", "num"],
  hk2_sommer: ["Heizkreis 2 Sommer ab", "Circuit 2 summer from", "mdi:weather-sunny", "num"],
};

class BrunnerBedienungCard extends BrunnerBaseCard {
  static cardKey = "bedienung";

  /* Bedienelemente ohne Rolle unter "x:<entity_id>" ansprechbar machen */
  _roleMap() {
    const base = super._roleMap();
    const x = {};
    for (const e of this._dev?.controls || []) x[`x:${e}`] = e;
    return { ...x, ...base };
  }

  /* Rolle -> Entitaet umgekehrt, fuer Schalter mit bekannter Rolle */
  _roleOf(eid) {
    const ents = this._dev?.entities || {};
    return Object.keys(ents).find((r) => ents[r] === eid && ROLE_CTL[r]) || null;
  }

  /* Beschriftung aus dem Entitaetsnamen ohne gemeinsamen Geraete-Vorspann */
  _ctlLabel(eid) {
    const names = (this._dev?.controls || []).map((e) => this._hass.states[e]?.attributes?.friendly_name || "").filter(Boolean);
    const name = this._hass.states[eid]?.attributes?.friendly_name || eid.split(".")[1];
    let pre = "";
    if (names.length > 1) {
      const words = names.map((n) => n.split(" "));
      const k = words[0].findIndex((w, i) => words.some((ws) => ws[i] !== w));
      pre = words[0].slice(0, k < 0 ? words[0].length - 1 : k).join(" ");
    } else if (this._dev?.name && name.startsWith(this._dev.name)) pre = this._dev.name;
    const out = pre && name.startsWith(pre + " ") ? name.slice(pre.length + 1) : name;
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  _ctlIcon(label, dom) {
    const l = label.toLowerCase();
    if (/heizkreis/.test(l) && /ein|aus/.test(l)) return "mdi:radiator";
    if (/wärmer|kälter|warmer|cooler/.test(l)) return "mdi:thermometer-plus";
    if (/sommer|summer/.test(l)) return "mdi:weather-sunny";
    if (/zirkulation|circulation/.test(l)) return "mdi:water-sync";
    if (/pv|sperr/.test(l)) return "mdi:solar-power-variant";
    if (/pumpe|pump/.test(l)) return "mdi:pump";
    return dom === "switch" ? "mdi:toggle-switch-outline" : "mdi:tune";
  }

  /* ein Bedienelement fuer eine Entitaet: mit bekannter Rolle deren Darstellung, sonst allgemein */
  _ctlFor(eid) {
    const de = isDe(this._hass);
    const dom = eid.split(".")[0];
    const role = this._roleOf(eid);
    if (role) {
      const [lde, len, icon, kind, onT, offT] = ROLE_CTL[role];
      return this.bCtl({ role, label: de ? lde : len, icon, kind, onTxt: onT?.[de ? 0 : 1], offTxt: offT?.[de ? 0 : 1],
        sub: kind === "button" ? (de ? "Warmwasser-Zirkulation einmalig starten" : "Start hot water circulation once") : "" });
    }
    const label = this._ctlLabel(eid);
    const kind = dom === "switch" ? "switch" : /wärmer|kälter/i.test(label) ? "shift" : "num";
    return this.bCtl({ role: `x:${eid}`, label, icon: this._ctlIcon(label, dom), kind });
  }

  body() {
    const h = this._hass;
    const de = isDe(h);
    const controls = (this._dev?.controls || []).filter((e) => this._hass.states[e]);
    // Uebersicht: alle Schalter des Geraets, mit dem Zustand aus Brunner Modbus
    if (this._config.switches === "all") {
      const sw = controls.filter((e) => e.startsWith("switch."));
      const head = this.header(this._config.title || `${de ? "Schalter" : "Switches"} · ${this._dev?.name || ""}`, "mdi:toggle-switch-outline");
      if (!sw.length) return `${head}<div class="hint">${de ? "Keine Schalter." : "No switches."}</div>`;
      return `${head}<div class="ctlgrid">${sw.map((e) => this._ctlFor(e)).join("")}</div>${sw.some((e) => !this.writable(`x:${e}`)) ? `<div class="warn">${tr(h, "writeHint")}</div>` : ""}`;
    }
    const only = Array.isArray(this._config.roles) ? this._config.roles : null;
    const want = (r) => !only || only.includes(r);
    const groups = [];
    for (const n of [1, 2]) {
      if (!want(`hk${n}_ein`) && !want(`hk${n}_shift`) && !want(`hk${n}_sommer`)) continue;
      const html = this.hkCtls(n);
      if (html) groups.push(`<div><div class="muted" style="margin:8px 0 2px">${tr(h, "hk")} ${n}</div>${html}</div>`);
    }
    const misc = [
      want("ww_taster") ? this.bCtl({ role: "ww_taster", label: de ? "Zirkulation" : "Circulation", sub: de ? "Warmwasser-Zirkulation einmalig starten" : "Start hot water circulation once", icon: "mdi:water-sync", kind: "button" }) : "",
      want("pv_sperre") ? this.bCtl({ role: "pv_sperre", label: de ? "PV-Sperrkontakt" : "PV lock contact", icon: "mdi:solar-power-variant", kind: "switch", onTxt: de ? "gesperrt" : "locked", offTxt: de ? "freigegeben" : "released" }) : "",
    ].filter(Boolean);
    if (misc.length) groups.push(`<div><div class="muted" style="margin:8px 0 2px">${de ? "Warmwasser & PV" : "Hot water & PV"}</div>${misc.join("")}</div>`);
    // alles, wofuer es keine Rolle gibt: dynamisch aus der Integration
    if (this._config.extra !== false) {
      const roleEnts = new Set(Object.values(this._dev?.entities || {}));
      const extra = controls.filter((e) => !roleEnts.has(e));
      if (extra.length) groups.push(`<div><div class="muted" style="margin:8px 0 2px">${de ? "Weitere Bedienelemente" : "More controls"}</div>${extra.map((e) => this._ctlFor(e)).join("")}</div>`);
    }
    const head = this.header(de ? "Bedienung" : "Controls", "mdi:tune-variant");
    if (!groups.length) return `${head}<div class="hint">${tr(h, "noRoles")}</div>`;
    const roles = ["hk1_ein", "hk1_shift", "hk1_sommer", "hk2_ein", "hk2_shift", "hk2_sommer", "ww_taster", "pv_sperre"];
    const readOnly = roles.some((r) => want(r) && this.has(r) && !this.writable(r));
    return `${head}<div class="ctlgrid">${groups.join("")}</div>${readOnly ? `<div class="warn">${tr(h, "writeHint")}</div>` : ""}`;
  }
}

/* ------------------------------------------------------------------ Editor */
class BrunnerCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  async _render() {
    if (!this._hass || !this._config) return;
    if (!this._data) {
      try {
        this._data = await loadConfig(this._hass);
      } catch (e) {
        this._data = { devices: [], types: {}, energy: { periods: [] } };
      }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = { ...this._config, ...ev.detail.value };
        for (const k of Object.keys(cfg)) if (cfg[k] === "" || cfg[k] === undefined || cfg[k] === null) delete cfg[k];
        this._config = cfg;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
      const hint = document.createElement("div");
      hint.style.cssText = "color:var(--secondary-text-color);font-size:.85em;margin-top:8px";
      hint.textContent = isDe(this._hass)
        ? "Entitäten ordnest du unter Einstellungen › Geräte & Dienste › Brunner Dashboard zu. Im Code-Editor kannst du sie mit „entities: { rolle: entity_id }“ für diese Karte überschreiben."
        : "Assign entities under Settings › Devices & services › Brunner Dashboard. In the code editor you can override them for this card with “entities: { role: entity_id }”.";
      this.appendChild(hint);
    }
    const h = this._hass;
    const de = isDe(h);
    const key = this.cardKey;
    const types = CARD_TYPES[key] || [];
    const devs = this._data.devices.filter((d) => types.includes(d.type));
    const schema = [
      {
        name: "device",
        selector: { select: { mode: "dropdown", options: devs.map((d) => ({ value: d.id, label: d.name })) } },
      },
      { name: "title", selector: { text: {} } },
    ];
    if (key === "heizkreis")
      schema.push({ name: "circuit", selector: { select: { mode: "list", options: [{ value: "1", label: "1" }, { value: "2", label: "2" }] } } });
    if (key === "ertraege")
      schema.push({
        name: "period",
        selector: { select: { mode: "dropdown", options: (this._data.energy?.periods || []).map((p) => ({ value: p.key, label: de ? p.de : p.en })) } },
      });
    if (key === "werte") {
      const dev = this._data.devices.find((d) => d.id === this._config.device) || this._data.devices[0];
      const t = this._data.types?.[dev?.type];
      const opts = (t?.sections || []).map((s) => ({ value: s.key, label: de ? s.de : s.en }));
      opts.push({ value: "weitere", label: tr(h, "extra") });
      schema.push({ name: "section", selector: { select: { mode: "dropdown", options: opts } } });
      schema[0].selector.select.options = this._data.devices.map((d) => ({ value: d.id, label: d.name }));
    }
    const data = { ...this._config };
    if (data.circuit != null) data.circuit = String(data.circuit);
    this._form.hass = h;
    this._form.schema = schema;
    this._form.data = data;
    this._form.computeLabel = (s) => tr(h, s.name === "circuit" ? "circuit" : s.name);
  }
}

/* ------------------------------------------------------------------ Strategie */
function deviceCards(cfg, dev, hours) {
  // Rolle zaehlt nur, wenn ihre Entitaet einen Wert liefert (cfg.show_empty: auch ohne Wert)
  const ok = (r) => !!dev.entities[r] && (cfg.show_empty || stateOk(cfg._hass, dev.entities[r]));
  const has = (...roles) => roles.some(ok);
  const sec = (key) => {
    const t = cfg.types[dev.type];
    const s = t.sections.find((x) => x.key === key);
    return s && s.roles.some((r) => ok(r.key)) ? { type: "custom:brunner-werte-card", device: dev.id, section: key } : null;
  };
  const hist = (roles, titleDe, titleEn) => {
    const ents = roles.filter(ok).map((r) => dev.entities[r]);
    if (!hours || !ents.length) return null;
    return { type: "history-graph", title: isDe(cfg._hass) ? titleDe : titleEn, hours_to_show: hours, entities: ents };
  };
  const cards = [];
  const push = (c) => c && cards.push(c);
  if (dev.type === "bhz") {
    push({ type: "custom:brunner-anlage-card", device: dev.id });
    if (has("hk1_vl", "hk1_pumpe", "hk1_ein")) push({ type: "custom:brunner-heizkreis-card", device: dev.id, circuit: 1 });
    if (has("hk2_vl", "hk2_pumpe", "hk2_ein")) push({ type: "custom:brunner-heizkreis-card", device: dev.id, circuit: 2 });
    if (has("puffer_oben", "puffer_mitte", "puffer_unten")) push({ type: "custom:brunner-puffer-card", device: dev.id });
    push(hist(["puffer_oben", "puffer_mitte", "puffer_unten", "aussen"], "Puffer & Außen", "Buffer & outdoor"));
    push(hist(["hk1_vl", "hk1_soll", "hk2_vl", "hk2_soll"], "Heizkreise", "Heating circuits"));
    if (cfg.energy.sources.some((s) => cfg.periods.some((p) => ok(`${s.key}_${p}`))))
      push({ type: "custom:brunner-ertraege-card", device: dev.id });
    if (has("ww_taster", "pv_sperre")) push({ type: "custom:brunner-bedienung-card", device: dev.id, roles: ["ww_taster", "pv_sperre"] });
    for (const k of ["warmwasser", "erzeuger", "pv_wp", "allgemein"]) push(sec(k));
  } else if (dev.type === "kessel") {
    push({ type: "custom:brunner-kessel-card", device: dev.id });
    if (dev.silo) push({ type: "custom:brunner-silo-card", device: dev.id });
    push(hist(["brennraum", "puffer_oben", "puffer_mitte", "puffer_unten"], "Kessel & Puffer", "Boiler & buffer"));
    push(hist(["hk1_vl", "hk2_vl", "ww", "aussen"], "Heizkreise & Warmwasser", "Circuits & hot water"));
    if (!dev.silo && cfg.periods.some((p) => ok(`pellets_${p}`))) push({ type: "custom:brunner-ertraege-card", device: dev.id });
  } else if (dev.type === "eos") {
    push({ type: "custom:brunner-ofen-card", device: dev.id });
    push(hist(["brennraum", "schornstein", "kessel"], "Kaminofen", "Stove"));
    push(sec("sensoren"));
  } else if (dev.type === "bsh") {
    push({ type: "custom:brunner-energie-card", device: dev.id });
    push(hist(["pv", "netz", "haus"], "Leistung", "Power"));
    for (const k of ["haus", "netz_pv", "verbraucher"]) push(sec(k));
  }
  // Bedienelemente der Integration, fuer die keine Karte eine Rolle hat
  const roleEnts = new Set(Object.values(dev.entities || {}));
  const extraCtl = (dev.controls || []).filter((e) => !roleEnts.has(e) && (cfg.show_empty || stateOk(cfg._hass, e)));
  if (extraCtl.length && !cards.some((c) => c.type === "custom:brunner-bedienung-card"))
    push({ type: "custom:brunner-bedienung-card", device: dev.id, roles: [] });
  if ((dev.extra || []).length) push({ type: "custom:brunner-werte-card", device: dev.id, section: "weitere" });
  return cards;
}

function overviewCards(cfg) {
  const out = [];
  // jede Karte mit Link zur Sicht des Geraets (Pfad = Geraete-ID wie in buildViews)
  for (const dev of cfg.devices) {
    const link = dev.id.toLowerCase();
    if (dev.type === "bhz") {
      out.push({ type: "custom:brunner-anlage-card", device: dev.id, link });
      // Anlagenbild hat keine Bedienung: alle Schalter der Heizzentrale daneben
      if ((dev.controls || []).some((e) => e.startsWith("switch.") && (cfg.show_empty || stateOk(cfg._hass, e))))
        out.push({ type: "custom:brunner-bedienung-card", device: dev.id, switches: "all" });
    }
    else if (dev.type === "kessel") out.push({ type: "custom:brunner-kessel-card", device: dev.id, link });
    else if (dev.type === "eos") out.push({ type: "custom:brunner-ofen-card", device: dev.id, link });
    else if (dev.type === "bsh") out.push({ type: "custom:brunner-energie-card", device: dev.id, link });
  }
  return out;
}

async function buildViews(hass, options = {}) {
  const cfg = { ...(await loadConfig(hass, true)), _hass: hass };
  const de = isDe(hass);
  const hours = options.history_hours ?? cfg.history_hours ?? 24;
  let devices = cfg.devices;
  cfg.all_devices = devices; // auch ausgeblendete, damit die Seite merkt, wenn sie Werte bekommen
  if (Array.isArray(options.devices) && options.devices.length)
    devices = devices.filter((d) => options.devices.includes(d.id) || options.devices.includes(d.name));
  // Geraete ohne einen einzigen Wert ausblenden (z. B. Gruppe im Brunner Modbus nicht abgefragt)
  cfg.show_empty = !!(options.show_empty ?? cfg.layout?.show_empty);
  const before = devices.length;
  if (!cfg.show_empty) devices = devices.filter((d) => devHasData(hass, d));
  cfg.devices = devices;
  if (!devices.length) {
    const empty = [
      {
        title: "Brunner",
        path: "brunner",
        icon: "mdi:fireplace",
        cards: [
          {
            type: "markdown",
            content: before
              ? de
                ? "## Brunner Dashboard\nZurzeit liefert keines der Geräte Werte. Läuft *Brunner Modbus* und erreicht es den Energiemanager? Geräte ohne Werte lassen sich im Expertenmodus trotzdem einblenden."
                : "## Brunner Dashboard\nNone of the devices delivers values right now. Is *Brunner Modbus* running and reaching the energy manager?"
              : de
              ? "## Brunner Dashboard\nNoch keine Geräte. Unter **Einstellungen › Geräte & Dienste › Brunner Dashboard › Gerät hinzufügen** Heizzentrale, Hausenergie, Kaminofen oder Kessel anlegen – die Entitäten werden aus *Brunner Modbus* vorgeschlagen."
              : "## Brunner Dashboard\nNo devices yet. Add them under **Settings › Devices & services › Brunner Dashboard › Add device**.",
          },
        ],
      },
    ];
    Object.defineProperty(empty, "_cfg", { value: cfg });
    return empty;
  }
  const views = [];
  Object.defineProperty(views, "_cfg", { value: cfg });
  if (options.overview !== false && devices.length > 1)
    views.push({ title: tr(hass, "overview"), path: "uebersicht", icon: "mdi:view-dashboard", cards: overviewCards(cfg) });
  for (const dev of devices) {
    views.push({
      title: dev.name,
      path: dev.id.toLowerCase(),
      icon: cfg.types[dev.type]?.icon,
      cards: deviceCards(cfg, dev, hours),
    });
  }
  return views;
}

/* Lovelace: jede Sicht als Panel mit einem vertikalen Stapel -> Karten ueber die volle Breite */
function fullWidth(views) {
  return views.map((v) => ({
    title: v.title,
    path: v.path,
    icon: v.icon,
    type: "panel",
    cards: [{ type: "vertical-stack", cards: v.cards }],
  }));
}

class BrunnerDashboardStrategy extends HTMLElement {
  static async generate(config, hass) {
    const views = await buildViews(hass, config || {});
    return { title: "Brunner", views: config?.full_width === false ? views : fullWidth(views) };
  }
}

/* ------------------------------------------------------------------ Seitenleiste */
/* ------------------------------------------------------------------ Gestaltung (Expertenmodus) */
const SHADOWS = { none: "none", soft: "0 2px 10px rgba(0,0,0,.12)", strong: "0 8px 28px rgba(0,0,0,.28)" };
const DEFAULT_TEMP = TEMP_STOPS.map(([t, c]) => [t, [...c]]);
const WIDTHS = [12, 9, 8, 6, 4, 3];

/* Fertige Farbwelten; jede Karte kann danach noch einzeln abweichen */
const PRESETS = [
  { key: "brunner", de: "Brunner (Standard)", en: "Brunner (default)", st: {} },
  {
    key: "dunkel", de: "Dunkel", en: "Dark",
    st: { page_bg: "#121417", bg: "#1c1f24", tile: "#262a31", text: "#e8eaed", text2: "#9aa0a6", divider: "#33373e",
          accent: "#e53935", icon: "#e57373", radius: 16, shadow: "strong", border_width: 0 },
  },
  {
    key: "hell", de: "Hell & ruhig", en: "Light & calm",
    st: { page_bg: "#f4f5f7", bg: "#ffffff", tile: "#f1f3f5", text: "#1f2328", text2: "#6b7280", divider: "#e5e7eb",
          accent: "#c8102e", radius: 18, shadow: "soft", border_width: 0 },
  },
  {
    key: "holz", de: "Holz & Feuer", en: "Wood & fire",
    st: { page_bg: "#efe6da", bg: "#fbf7f1", tile: "#f1e7da", text: "#3b2a1f", text2: "#7a6656", divider: "#e2d3c1",
          accent: "#b5541c", accent2: "#b5541c", icon: "#b5541c", radius: 14, shadow: "soft", border_width: 0 },
  },
  {
    key: "ozean", de: "Ozean", en: "Ocean",
    st: { page_bg: "#0b1e2d", bg: "linear-gradient(160deg, #11324a 0%, #0d2536 100%)", tile: "rgba(255,255,255,.07)",
          text: "#e6f1f8", text2: "#8fb3c9", divider: "rgba(255,255,255,.12)", accent: "#29b6f6", accent2: "#0288d1",
          icon: "#4fc3f7", radius: 20, shadow: "strong", border_width: 0,
          temp_cold: "#4fc3f7", temp_mid: "#9575cd", temp_warm: "#ffb74d", temp_hot: "#ef5350" },
  },
];

const COLOR_FIELDS = [
  ["accent", "Akzent (Schalter, Bedienung)", "Accent (switches, controls)"],
  ["accent2", "Auswahl (Reiter, Knöpfe)", "Selection (tabs, buttons)"],
  ["bg", "Kartenhintergrund (auch Verlauf)", "Card background (gradient allowed)"],
  ["tile", "Kacheln und Felder", "Tiles and fields"],
  ["text", "Text", "Text"],
  ["text2", "Text, zweitrangig", "Secondary text"],
  ["divider", "Trennlinien", "Dividers"],
  ["icon", "Symbole", "Icons"],
  ["border_color", "Rahmenfarbe", "Border colour"],
];
const THEME_COLOR_FIELDS = [
  ["page_bg", "Seitenhintergrund", "Page background"],
  ["temp_cold", "Temperatur kalt (20 °C)", "Temperature cold (20 °C)"],
  ["temp_mid", "Temperatur lau (35 °C)", "Temperature mild (35 °C)"],
  ["temp_warm", "Temperatur warm (50 °C)", "Temperature warm (50 °C)"],
  ["temp_hot", "Temperatur heiß (70 °C)", "Temperature hot (70 °C)"],
];
const NUM_FIELDS = [
  ["radius", "Eckenradius", "Corner radius", 0, 40, 1, "px"],
  ["border_width", "Rahmenstärke", "Border width", 0, 8, 1, "px"],
  ["padding", "Innenabstand", "Padding", 0, 48, 1, "px"],
  ["font", "Schriftgröße", "Font size", 60, 200, 5, "%"],
  ["tiles", "Kachelgröße", "Tile size", 70, 200, 5, "%"],
];
const TILE_SIZES = [75, 90, 100, 110, 125, 150, 175, 200];

function styleVars(st = {}) {
  const v = {};
  if (st.accent) {
    v["--br-red"] = st.accent;
    v["--br-red-soft"] = `color-mix(in srgb, ${st.accent} 14%, transparent)`;
  }
  if (st.accent2) v["--primary-color"] = st.accent2;
  if (st.bg) {
    v["--ha-card-background"] = st.bg;
    // bei einem Verlauf die erste Farbe als Flaechenfarbe (Plus/Minus-Feld, Eingaben)
    const solid = /gradient/.test(st.bg) ? (/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i.exec(st.bg) || [])[0] : st.bg;
    if (solid) v["--card-background-color"] = solid;
  }
  if (st.text) v["--primary-text-color"] = st.text;
  if (st.text2) v["--secondary-text-color"] = st.text2;
  if (st.tile) v["--secondary-background-color"] = st.tile;
  if (st.divider) v["--divider-color"] = st.divider;
  if (st.icon) {
    v["--state-icon-color"] = st.icon;
    v["--paper-item-icon-color"] = st.icon;
  }
  if (st.radius != null) v["--ha-card-border-radius"] = `${st.radius}px`;
  if (st.border_width != null) v["--ha-card-border-width"] = `${st.border_width}px`;
  if (st.border_color) v["--ha-card-border-color"] = st.border_color;
  if (st.shadow && st.shadow !== "default") v["--ha-card-box-shadow"] = SHADOWS[st.shadow];
  if (st.padding != null) v["--br-pad"] = `${st.padding}px`;
  if (st.font != null) v["font-size"] = `${st.font}%`;
  if (st.tiles != null) v["--br-ts"] = String(st.tiles / 100);
  for (const [k, pct] of Object.entries(st.tile_sizes || {})) if (/^[a-z0-9-]{1,40}$/.test(k)) v[`--br-tsi-${k}`] = String(pct / 100);
  return v;
}

const hexRgb = (h) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || "").trim());
  if (!m) return null;
  const x = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
};

/* Temperaturfarben der Grafiken (Puffer, Leitungen) aus dem Gesamt-Design */
function setTempColors(theme = {}) {
  ["temp_cold", "temp_mid", "temp_warm", "temp_hot"].forEach((k, i) => {
    TEMP_STOPS[i][1] = hexRgb(theme[k]) || [...DEFAULT_TEMP[i][1]];
  });
}

/* Stabile Kennung einer erzeugten Karte (fuer Reihenfolge und Gestaltung) */
function cardId(c) {
  const t = String(c.type).replace(/^custom:/, "");
  const extra = c.circuit ?? c.section ?? (Array.isArray(c.roles) ? c.roles.join("+") : "");
  const e0 = Array.isArray(c.entities) ? c.entities[0] : null;
  const ent = e0 ? String(e0.entity ?? e0) : "";
  return `${t}|${c.device || ""}|${extra}${ent ? `|${ent}` : ""}`;
}

const PANEL_CSS = `
  :host { display:block; min-height:100%; background: var(--primary-background-color); color: var(--primary-text-color); }
  .top { display:flex; align-items:center; height:56px; padding:0 12px; gap:8px;
         background: var(--app-header-background-color, var(--primary-color)); color: var(--app-header-text-color, #fff);
         position:sticky; top:0; z-index:3; border-bottom: var(--app-header-border-bottom, none); }
  .top .t { font-size:20px; margin-right:16px; white-space:nowrap; }
  .tabs { display:flex; gap:4px; overflow-x:auto; flex:1; scrollbar-width:none; }
  .tab { padding:8px 14px; border-radius:18px; cursor:pointer; white-space:nowrap; display:flex; align-items:center; gap:6px; opacity:.8; }
  .tab ha-icon { --mdc-icon-size:18px; }
  .tab.sel { background: rgba(255,255,255,.2); opacity:1; font-weight:500; }
  .tbtn { cursor:pointer; opacity:.8; padding:6px; border-radius:50%; display:flex; }
  .tbtn:hover, .tbtn.on { opacity:1; background: rgba(255,255,255,.18); }
  .grid { display:grid; grid-template-columns: repeat(12, minmax(0,1fr)); gap:12px; padding:12px 16px; box-sizing:border-box; align-items:stretch; }
  .cell { grid-column: span 12; position:relative; min-width:0; color: var(--primary-text-color); }
  .cell > :not(.tool) { display:block; height:100%; }
  @media (max-width: 700px) { .cell { grid-column: span 12 !important; } }
  @media (max-width: 600px) { .grid { padding:8px; gap:8px; } .top .t { display:none; } .tab { padding:8px 10px; } }
  /* Passen nicht alle Reiter in die Leiste (_fitTabs), zeigen nicht gewaehlte nur ihr Symbol */
  .tabs.compact .tab.hasic:not(.sel) .tl { display:none; }
  .tabs.compact .tab.hasic:not(.sel) { padding:8px; min-width:36px; justify-content:center; }
  .tabs.compact .tab.hasic ha-icon { --mdc-icon-size:22px; }
  .tabs.compact .tab.sel .tl { max-width:42vw; overflow:hidden; text-overflow:ellipsis; }
  /* Expertenmodus */
  .xbar { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:10px 16px; position:sticky; top:56px; z-index:2;
          background: var(--card-background-color, #fff); border-bottom:1px solid var(--divider-color); color: var(--primary-text-color); }
  .xbar .lbl { font-weight:600; margin-right:6px; display:flex; align-items:center; gap:6px; }
  .xbar .sp { flex:1; }
  .xb { border:1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color);
        border-radius:18px; padding:6px 12px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; font: inherit; font-size:.92em; }
  .xb ha-icon { --mdc-icon-size:18px; }
  .xb.pri { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: transparent; }
  .xb.warn { color: var(--error-color, #db4437); }
  .xb:hover { filter: brightness(.96); }
  .saved { font-size:.85em; color: var(--secondary-text-color); }
  .edit .cell { outline:2px dashed color-mix(in srgb, var(--primary-color) 55%, transparent); outline-offset:3px; border-radius:14px; }
  .cell.hid > :not(.tool) { opacity:.3; filter: grayscale(1); }
  .tool { position:absolute; top:6px; right:6px; z-index:2; display:flex; gap:2px; align-items:center; padding:3px;
          border-radius:20px; background: rgba(20,20,20,.78); color:#fff; box-shadow:0 2px 8px rgba(0,0,0,.3); }
  .tool button { border:none; background:none; color:#fff; width:30px; height:30px; border-radius:50%; cursor:pointer; padding:0;
                 display:flex; align-items:center; justify-content:center; }
  .tool button:hover { background: rgba(255,255,255,.2); }
  .tool button:disabled { opacity:.35; cursor:default; background:none; }
  .tool ha-icon { --mdc-icon-size:18px; }
  .tool select { background:transparent; color:#fff; border:1px solid rgba(255,255,255,.35); border-radius:14px; padding:3px 4px; font:inherit; font-size:.85em; }
  .tool select option { color:#000; }
  .tool .nm { font-size:.78em; opacity:.8; padding:0 6px; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  /* Dialog */
  .dlg { position:fixed; inset:0; z-index:10; background: rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; }
  .box { background: var(--card-background-color, #fff); color: var(--primary-text-color); width:min(640px, 96vw); max-height:92vh;
         border-radius:16px; display:flex; flex-direction:column; box-shadow:0 12px 40px rgba(0,0,0,.4); }
  .box header { padding:16px 20px 8px; font-size:1.2em; font-weight:500; display:flex; align-items:center; gap:8px; }
  .box main { overflow:auto; padding:4px 20px 12px; }
  .box footer { display:flex; gap:8px; padding:12px 20px 16px; border-top:1px solid var(--divider-color); flex-wrap:wrap; }
  .box footer .sp { flex:1; }
  .box h4 { margin:16px 0 6px; font-weight:600; font-size:.95em; color: var(--secondary-text-color); text-transform:uppercase; letter-spacing:.04em; }
  .f { display:grid; grid-template-columns: minmax(0,1fr) auto; gap:4px 10px; align-items:center; padding:5px 0; border-bottom:1px solid var(--divider-color); }
  .f:last-child { border-bottom:none; }
  .f label { font-size:.95em; }
  .f .in { display:flex; gap:6px; align-items:center; }
  .f input[type=text], .f select, textarea { font:inherit; color: var(--primary-text-color); background: var(--secondary-background-color);
           border:1px solid var(--divider-color); border-radius:8px; padding:6px 8px; box-sizing:border-box; }
  .f input[type=text] { width:170px; }
  .f input[type=color] { width:36px; height:30px; padding:0; border:1px solid var(--divider-color); border-radius:8px; background:none; cursor:pointer; }
  .f input[type=range] { width:150px; }
  .f .num { min-width:48px; text-align:right; font-variant-numeric: tabular-nums; }
  .f .rs { border:none; background:none; cursor:pointer; color: var(--secondary-text-color); padding:2px; display:flex; }
  .f .rs[hidden] { visibility:hidden; display:flex; }
  textarea { width:100%; min-height:180px; font-family: ui-monospace, Menlo, Consolas, monospace; font-size:.85em; }
  .presets { display:flex; flex-wrap:wrap; gap:8px; }
  .preset { border:2px solid var(--divider-color); border-radius:12px; padding:8px 10px; cursor:pointer; min-width:110px; font-size:.9em;
            display:flex; flex-direction:column; gap:6px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; }
  .preset .sw { display:flex; gap:3px; }
  .preset .sw span { width:16px; height:16px; border-radius:50%; border:1px solid rgba(127,127,127,.4); }
  .hint { color: var(--secondary-text-color); font-size:.88em; margin:6px 0; }
  .err { color: var(--error-color, #db4437); font-size:.9em; margin-top:6px; }
  .tpl { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; }
`;

class BrunnerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._views = null;
    this._cards = [];
    this._edit = false;
    this._layout = {};
    this._sel = decodeURIComponent((location.hash || "").slice(1)) || null;
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("input", (ev) => this._input(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._input(ev, true));
    // "Details" in einer Karte der Uebersicht: Reiter des Geraets oeffnen
    this.addEventListener("brunner-open", (ev) => {
      const path = String(ev.detail?.path || "").toLowerCase();
      const view = (this._views || []).find((v) => String(v.path).toLowerCase() === path);
      if (!view) return;
      ev.preventDefault();
      ev.stopPropagation();
      this._sel = view.path;
      history.replaceState(null, "", `#${encodeURIComponent(this._sel)}`);
      this.shadowRoot.querySelectorAll(".tab").forEach((t) => t.classList.toggle("sel", t.dataset.path === this._sel));
      this._tabFit?.();
      this._renderView();
      window.scrollTo({ top: 0 });
      this.scrollTop = 0;
    });
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._load();
    for (const c of this._cards) c.hass = hass;
    if (this._menu) this._menu.hass = hass;
    this._watchData();
  }

  set narrow(n) {
    this._narrow = n;
    if (this._menu) this._menu.narrow = n;
  }

  set panel(p) {
    this._panel = p;
  }

  get _de() {
    return isDe(this._hass);
  }

  get _admin() {
    return !!this._hass?.user?.is_admin;
  }

  connectedCallback() {
    // Direktlink /brunner#<geraet>: auch spaeter gesetzte oder geaenderte Anker beachten
    this._onHash = () => {
      const h = this._hashView();
      if (h && this._views && h !== this._sel) {
        this._sel = h;
        this._renderShell();
        this._renderView();
      }
    };
    window.addEventListener("hashchange", this._onHash);
    if (this._hass && this._views) this._load();
  }

  disconnectedCallback() {
    window.removeEventListener("hashchange", this._onHash);
    this._tabRO?.disconnect();
  }

  _hashView() {
    const h = decodeURIComponent((location.hash || "").slice(1)).toLowerCase();
    return (this._views || []).find((v) => String(v.path).toLowerCase() === h)?.path || null;
  }

  /* Liefern Geraete/Karten neue Werte oder keine mehr: Seite neu aufbauen (hoechstens alle 10 s) */
  _dataSig() {
    const devs = this._cfg?.all_devices || this._cfg?.devices || [];
    return devs.map((d) => Object.values(d.entities || {}).map((e) => (stateOk(this._hass, e) ? 1 : 0)).join("")).join("|");
  }

  _watchData() {
    if (!this._cfg || this._edit || this._loading) return;
    const now = Date.now();
    if (now - (this._sigAt || 0) < 10000) return;
    this._sigAt = now;
    const sig = this._dataSig();
    if (this._sig != null && sig !== this._sig) this._load();
  }

  async _load() {
    this._loading = true;
    try {
      this._views = await buildViews(this._hass, {});
      this._cfg = this._views._cfg;
      this._layout = JSON.parse(JSON.stringify(this._cfg?.layout || {}));
    } catch (err) {
      this._views = [{ title: "Brunner", path: "x", cards: [{ type: "markdown", content: String(err.message || err) }] }];
    } finally {
      this._loading = false;
    }
    this._sig = this._dataSig();
    this._sel = this._hashView() || this._sel;
    if (!this._views.some((v) => v.path === this._sel)) this._sel = this._views[0].path;
    setTempColors(this._layout.theme);
    this._renderShell();
    this._renderView();
  }

  _renderShell() {
    const title = this._panel?.title || "Brunner";
    const de = this._de;
    const x = this._edit;
    this.shadowRoot.innerHTML = `
      <style>${PANEL_CSS}</style>
      <div class="top">
        <ha-menu-button></ha-menu-button>
        <span class="t">${esc(title)}</span>
        <div class="tabs">${this._views
          .map((v) => `<div class="tab ${v.path === this._sel ? "sel" : ""} ${v.icon ? "hasic" : ""}" data-path="${esc(v.path)}" title="${esc(v.title)}" aria-label="${esc(v.title)}" role="tab">${v.icon ? `<ha-icon icon="${esc(v.icon)}"></ha-icon>` : ""}<span class="tl">${esc(v.title)}</span></div>`)
          .join("")}</div>
        ${this._admin ? `<span class="tbtn ${x ? "on" : ""}" data-x="mode" title="${de ? "Expertenmodus: Karten gestalten" : "Expert mode: design cards"}"><ha-icon icon="mdi:palette-swatch-variant"></ha-icon></span>` : ""}
        <span class="tbtn" data-x="reload" title="${de ? "Neu laden" : "Reload"}"><ha-icon icon="mdi:refresh"></ha-icon></span>
      </div>
      ${x ? this._xbar() : ""}
      <div class="grid ${x ? "edit" : ""}"></div>
      <div class="dlgs"></div>`;
    this._menu = this.shadowRoot.querySelector("ha-menu-button");
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    this._fitTabs();
    this._applyPage();
  }

  /* Reiter-Leiste: passen die Beschriftungen nicht, zeigen nicht gewaehlte Reiter nur ihr Symbol.
     Der gewaehlte Reiter wird in den sichtbaren Bereich geschoben. */
  _fitTabs() {
    const bar = this.shadowRoot.querySelector(".tabs");
    if (!bar) return;
    const fit = () => {
      bar.classList.remove("compact");
      if (bar.scrollWidth > bar.clientWidth + 1) bar.classList.add("compact");
      bar.querySelector(".tab.sel")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    this._tabFit = fit;
    this._tabRO?.disconnect();
    if (window.ResizeObserver) {
      this._tabRO = new ResizeObserver(() => requestAnimationFrame(fit));
      this._tabRO.observe(bar);
    }
    requestAnimationFrame(fit);
  }

  _xbar() {
    const de = this._de;
    return `<div class="xbar">
      <span class="lbl"><ha-icon icon="mdi:palette-swatch-variant"></ha-icon>${de ? "Expertenmodus" : "Expert mode"}</span>
      <button class="xb" data-x="theme"><ha-icon icon="mdi:palette"></ha-icon>${de ? "Design für alle Karten" : "Design for all cards"}</button>
      <button class="xb" data-x="add"><ha-icon icon="mdi:card-plus-outline"></ha-icon>${de ? "Karte hinzufügen" : "Add card"}</button>
      <label class="xb"><input type="checkbox" data-x="empty" ${this._layout.show_empty ? "checked" : ""}>${de ? "Geräte ohne Werte zeigen" : "Show devices without values"}</label>
      <button class="xb" data-x="json"><ha-icon icon="mdi:code-json"></ha-icon>${de ? "Export / Import" : "Export / import"}</button>
      <span class="sp"></span>
      <span class="saved"></span>
      <button class="xb pri" data-x="done"><ha-icon icon="mdi:check"></ha-icon>${de ? "Fertig" : "Done"}</button>
    </div>`;
  }

  _applyPage() {
    const bg = this._layout.theme?.page_bg;
    if (bg) this.style.setProperty("background", bg);
    else this.style.removeProperty("background");
  }

  /* Karten der Sicht: erzeugte + eigene, nach gespeicherter Reihenfolge */
  _items(view) {
    const vp = view.path;
    const seen = {};
    const uniq = (id) => {
      seen[id] = (seen[id] || 0) + 1;
      return seen[id] > 1 ? `${id}#${seen[id]}` : id;
    };
    const items = view.cards.map((c, i) => ({ id: uniq(cardId(c)), config: c, custom: false, i }));
    (this._layout.custom?.[vp] || []).forEach((c, i) => items.push({ id: c.id, config: c.config, custom: true, i: 500 + i }));
    const order = this._layout.order?.[vp] || [];
    const rank = (it) => {
      const k = order.indexOf(it.id);
      return k >= 0 ? k : 1000 + it.i;
    };
    return items.sort((a, b) => rank(a) - rank(b));
  }

  _cl(id) {
    return this._layout.cards?.[`${this._sel}/${id}`] || {};
  }

  _cellStyle(cell, cl, override) {
    cell.removeAttribute("style");
    const w = cl.width || 12;
    cell.style.gridColumn = `span ${w}`;
    const { page_bg, temp_cold, temp_mid, temp_warm, temp_hot, ...theme } = this._layout.theme || {};
    const st = { ...theme, ...(override ?? cl.style ?? {}) };
    const vars = styleVars(st);
    // auch direkt auf die Karte: deren eigene Vorgaben (:host { --br-red }) schlagen sonst die geerbten
    const card = cell.querySelector(":scope > :not(.tool)");
    if (card) {
      const lk = st.look === "brunner" ? "brunner" : "";
      if ((card._brLook || "") !== lk) {
        card._brLook = lk;
        card._sig = null;
        card._update?.();
      }
      if (card._brVars) for (const k of card._brVars) card.style.removeProperty(k);
      card._brVars = Object.keys(vars);
    }
    for (const [k, v] of Object.entries(vars)) {
      // Schriftgroesse nur einmal (Prozent wuerde sich sonst ueber Zelle und Karte multiplizieren)
      if (k !== "font-size" || !card) cell.style.setProperty(k, v);
      if (card) card.style.setProperty(k, v);
    }
  }

  async _renderView() {
    const view = this._views.find((v) => v.path === this._sel) || this._views[0];
    const grid = this.shadowRoot.querySelector(".grid");
    grid.innerHTML = "";
    this._cards = [];
    this._items_ = this._items(view);
    const helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null;
    const de = this._de;
    this._items_.forEach((it, idx) => {
      const cl = this._cl(it.id);
      if (cl.hidden && !this._edit) return;
      const cfg = { ...it.config, ...(cl.config || {}) };
      if (cl.title) cfg.title = cl.title;
      if (cl.hide_title) cfg.title = "";
      if (cl.icon) cfg.icon = cl.icon;
      let el;
      try {
        if (String(cfg.type).startsWith("custom:brunner-")) {
          el = document.createElement(cfg.type.slice(7));
          el.setConfig(cfg);
        } else if (helpers) {
          el = helpers.createCardElement(cfg);
        } else return;
      } catch (err) {
        console.error("Brunner Dashboard:", err);
        el = document.createElement("div");
        el.innerHTML = `<ha-card style="padding:16px">${esc(String(err.message || err))}</ha-card>`;
      }
      el.hass = this._hass;
      this._cards.push(el);
      const cell = document.createElement("div");
      cell.className = `cell${cl.hidden ? " hid" : ""}`;
      cell.dataset.id = it.id;
      cell.appendChild(el);
      this._cellStyle(cell, cl);
      if (this._edit) {
        const w = cl.width || 12;
        const name = cl.title || cfg.title || this._typeName(cfg);
        const tool = document.createElement("div");
        tool.className = "tool";
        tool.innerHTML = `<span class="nm" title="${esc(name)}">${esc(name)}</span>
          <button data-c="up" ${idx === 0 ? "disabled" : ""} title="${de ? "nach vorn" : "move up"}"><ha-icon icon="mdi:arrow-up"></ha-icon></button>
          <button data-c="down" ${idx === this._items_.length - 1 ? "disabled" : ""} title="${de ? "nach hinten" : "move down"}"><ha-icon icon="mdi:arrow-down"></ha-icon></button>
          <select data-c="width" title="${de ? "Breite" : "Width"}">${WIDTHS.map((n) => `<option value="${n}" ${n === w ? "selected" : ""}>${this._wName(n)}</option>`).join("")}</select>
          <button data-c="hide" title="${cl.hidden ? (de ? "einblenden" : "show") : de ? "ausblenden" : "hide"}"><ha-icon icon="${cl.hidden ? "mdi:eye-off" : "mdi:eye"}"></ha-icon></button>
          <button data-c="design" title="${de ? "gestalten" : "design"}"><ha-icon icon="mdi:palette"></ha-icon></button>
          ${it.custom ? `<button data-c="del" title="${de ? "löschen" : "delete"}"><ha-icon icon="mdi:delete-outline"></ha-icon></button>` : ""}`;
        cell.appendChild(tool);
      }
      grid.appendChild(cell);
    });
  }

  _wName(n) {
    return { 12: "1/1", 9: "3/4", 8: "2/3", 6: "1/2", 4: "1/3", 3: "1/4" }[n] || String(n);
  }

  _typeName(cfg) {
    const t = String(cfg.type || "").replace(/^custom:/, "");
    const names = {
      "brunner-anlage-card": ["Anlagenbild", "System diagram"], "brunner-schema-card": ["Anlagenbild (Brunner-Farben)", "System diagram (Brunner colours)"], "brunner-puffer-card": ["Pufferspeicher", "Buffer"],
      "brunner-heizkreis-card": ["Heizkreis", "Heating circuit"], "brunner-kessel-card": ["Kessel", "Boiler"],
      "brunner-ofen-card": ["Kaminofen", "Stove"], "brunner-energie-card": ["Hausenergie", "Home energy"],
      "brunner-ertraege-card": ["Erträge", "Yields"], "brunner-silo-card": ["Pelletlager", "Pellet storage"],
      "brunner-werte-card": ["Werte", "Values"], "brunner-bedienung-card": ["Bedienung", "Controls"],
      "history-graph": ["Verlauf", "History"],
    }[t];
    const n = names ? names[this._de ? 0 : 1] : t;
    return cfg.circuit ? `${n} ${cfg.circuit}` : n;
  }

  /* ---------------------------------------------------------------- Speichern */
  _setCard(id, patch) {
    const key = `${this._sel}/${id}`;
    const cards = { ...(this._layout.cards || {}) };
    const cur = { ...(cards[key] || {}), ...patch };
    for (const k of Object.keys(cur)) if (cur[k] === undefined || cur[k] === null || cur[k] === false || cur[k] === "") delete cur[k];
    if (cur.style && !Object.keys(cur.style).length) delete cur.style;
    if (cur.config && !Object.keys(cur.config).length) delete cur.config;
    if (Object.keys(cur).length) cards[key] = cur;
    else delete cards[key];
    this._layout.cards = cards;
  }

  _save() {
    clearTimeout(this._saveT);
    const out = this.shadowRoot.querySelector(".saved");
    if (out) out.textContent = this._de ? "speichert …" : "saving …";
    this._saveT = setTimeout(async () => {
      try {
        const res = await this._hass.callWS({ type: "brunner_dashboard/layout_set", layout: this._layout });
        this._layout = res;
        if (_cfg) _cfg = Promise.resolve({ ...(await _cfg), layout: res });
        const o = this.shadowRoot.querySelector(".saved");
        if (o) o.textContent = this._de ? "gespeichert" : "saved";
      } catch (err) {
        const o = this.shadowRoot.querySelector(".saved");
        if (o) o.textContent = `${this._de ? "Fehler" : "Error"}: ${err.message || err}`;
      }
    }, 400);
  }

  _move(id, dir) {
    const ids = this._items_.map((x) => x.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    this._layout.order = { ...(this._layout.order || {}), [this._sel]: ids };
    this._save();
    this._renderView();
  }

  /* ---------------------------------------------------------------- Ereignisse */
  _click(ev) {
    const path = ev.composedPath();
    const hit = (sel) => path.find((el) => el instanceof HTMLElement && el.matches?.(sel));
    const tab = hit(".tab");
    if (tab) {
      this._sel = tab.dataset.path;
      history.replaceState(null, "", `#${encodeURIComponent(this._sel)}`);
      this.shadowRoot.querySelectorAll(".tab").forEach((t) => t.classList.toggle("sel", t === tab));
      this._tabFit?.();
      this._renderView();
      return;
    }
    const x = hit("[data-x]");
    if (x && x.tagName !== "INPUT") {
      const a = x.dataset.x;
      if (a === "reload") this._load();
      else if (a === "mode" || a === "done") {
        this._edit = !this._edit && a === "mode";
        this._renderShell();
        this._renderView();
        if (!this._edit) this._sig = this._dataSig();
      } else if (a === "theme") this._designDialog(null);
      else if (a === "add") this._addDialog();
      else if (a === "json") this._jsonDialog();
      return;
    }
    const c = hit("[data-c]");
    if (c && c.tagName === "BUTTON") {
      const id = hit(".cell")?.dataset.id;
      const a = c.dataset.c;
      if (a === "up") this._move(id, -1);
      else if (a === "down") this._move(id, 1);
      else if (a === "hide") {
        this._setCard(id, { hidden: !this._cl(id).hidden });
        this._save();
        this._renderView();
      } else if (a === "design") this._designDialog(id);
      else if (a === "del") {
        if (!confirm(this._de ? "Diese eigene Karte löschen?" : "Delete this custom card?")) return;
        const list = (this._layout.custom?.[this._sel] || []).filter((x) => x.id !== id);
        this._layout.custom = { ...(this._layout.custom || {}), [this._sel]: list };
        this._setCard(id, { hidden: undefined, width: undefined, style: undefined, config: undefined, title: undefined, icon: undefined, hide_title: undefined });
        this._save();
        this._renderView();
      }
      return;
    }
    const d = hit("[data-d]");
    if (d) this._dlgAct(d.dataset.d, d);
    else if (path[0]?.classList?.contains("dlg")) this._closeDlg(true);
  }

  _input(ev, changed = false) {
    const t = ev.composedPath()[0];
    if (!(t instanceof HTMLElement)) return;
    if (t.dataset.x === "empty" && changed) {
      this._layout.show_empty = t.checked;
      this._save();
      clearTimeout(this._emptyT);
      this._emptyT = setTimeout(async () => {
        if (_cfg) _cfg = Promise.resolve({ ...(await _cfg), layout: this._layout });
        this._views = await buildViews(this._hass, { show_empty: this._layout.show_empty });
        this._cfg = this._views._cfg;
        if (!this._views.some((v) => v.path === this._sel)) this._sel = this._views[0].path;
        this._renderShell();
        this._renderView();
      }, 50);
      return;
    }
    if (t.dataset.c === "width" && changed) {
      const id = t.closest(".cell")?.dataset.id;
      this._setCard(id, { width: Number(t.value) === 12 ? undefined : Number(t.value) });
      this._save();
      this._renderView();
      return;
    }
    if (t.dataset.f) this._fieldInput(t);
    if (t.dataset.tpl != null) this._tplPick(t);
  }

  /* ---------------------------------------------------------------- Dialoge */
  _openDlg(title, icon, body, foot) {
    const host = this.shadowRoot.querySelector(".dlgs");
    host.innerHTML = `<div class="dlg"><div class="box">
      <header><ha-icon icon="${esc(icon)}"></ha-icon>${esc(title)}</header>
      <main>${body}</main><footer>${foot}</footer></div></div>`;
    return host.querySelector(".box");
  }

  _closeDlg(cancel = false) {
    const host = this.shadowRoot.querySelector(".dlgs");
    if (host) host.innerHTML = "";
    if (cancel && this._dlg?.preview) this._dlg.preview(null);
    this._dlg = null;
  }

  _colorRow(key, de, en, val) {
    const hex = /^#([0-9a-f]{6})$/i.test(val || "") ? val : /^#([0-9a-f]{3})$/i.test(val || "") ? `#${val.slice(1).replace(/./g, "$&$&")}` : "#888888";
    return `<div class="f"><label>${esc(this._de ? de : en)}</label><div class="in">
      <input type="color" data-f="${key}" data-k="color" value="${hex}">
      <input type="text" data-f="${key}" data-k="text" value="${esc(val || "")}" placeholder="${this._de ? "Standard" : "default"}">
      <button class="rs" data-d="reset" data-key="${key}" ${val ? "" : "hidden"} title="${this._de ? "Standard" : "default"}"><ha-icon icon="mdi:close-circle-outline"></ha-icon></button></div></div>`;
  }

  _numRow([key, de, en, lo, hi, step, unit], val) {
    const v = val ?? (key === "font" ? 100 : key === "radius" ? 12 : key === "padding" ? 16 : 1);
    return `<div class="f"><label>${esc(this._de ? de : en)}</label><div class="in">
      <input type="range" data-f="${key}" data-k="num" min="${lo}" max="${hi}" step="${step}" value="${v}">
      <span class="num" data-n="${key}">${val == null ? (this._de ? "Std." : "def.") : `${v} ${unit}`}</span>
      <button class="rs" data-d="reset" data-key="${key}" ${val == null ? "hidden" : ""}><ha-icon icon="mdi:close-circle-outline"></ha-icon></button></div></div>`;
  }

  _styleForm(st, theme) {
    const de = this._de;
    const presets = PRESETS.map(
      (p) => `<button class="preset" data-d="preset" data-key="${p.key}"><span>${esc(de ? p.de : p.en)}</span>
        <span class="sw">${["page_bg", "bg", "tile", "accent", "text"].map((k) => `<span style="background:${esc(p.st[k] || "var(--card-background-color)")}"></span>`).join("")}</span></button>`
    ).join("");
    return `<h4>${de ? "Darstellung" : "Look"}</h4>
      <div class="f"><label>${de ? "Darstellung" : "Look"}</label><div class="in"><select data-f="look" data-k="sel">
        ${theme
          ? `<option value="default" ${st.look !== "brunner" ? "selected" : ""}>${de ? "Standard (Home Assistant)" : "Default (Home Assistant)"}</option>`
          : `<option value="default" ${!st.look ? "selected" : ""}>${de ? "wie „Design für alle Karten“" : "as “Design for all cards”"}</option>
             <option value="ha" ${st.look === "ha" ? "selected" : ""}>${de ? "Standard (Home Assistant)" : "Default (Home Assistant)"}</option>`}
        <option value="brunner" ${st.look === "brunner" ? "selected" : ""}>${de ? "Brunner-Farben" : "Brunner colours"}</option>
      </select></div></div>
      <div class="hint">${de ? "Brunner-Farben: Anlagenbild wie im Brunner-Hydraulikschema (Vorlauf rot, Rücklauf blau), Puffer und Temperaturen im Brunner-Verlauf." : "Brunner colours: system diagram like the Brunner hydraulic scheme, buffer and temperatures in the Brunner gradient."}</div>
      <h4>${de ? "Vorlagen" : "Presets"}</h4><div class="presets">${presets}</div>
      <h4>${de ? "Farben" : "Colours"}</h4>
      ${COLOR_FIELDS.map(([k, d, e]) => this._colorRow(k, d, e, st[k])).join("")}
      ${theme ? THEME_COLOR_FIELDS.map(([k, d, e]) => this._colorRow(k, d, e, st[k])).join("") : ""}
      <h4>${de ? "Form" : "Shape"}</h4>
      ${NUM_FIELDS.map((f) => this._numRow(f, st[f[0]])).join("")}
      <div class="f"><label>${de ? "Schatten" : "Shadow"}</label><div class="in"><select data-f="shadow" data-k="sel">
        ${[["default", "Standard", "default"], ["none", "keiner", "none"], ["soft", "weich", "soft"], ["strong", "kräftig", "strong"]]
          .map(([v, d, e]) => `<option value="${v}" ${(st.shadow || "default") === v ? "selected" : ""}>${de ? d : e}</option>`).join("")}
      </select></div></div>
      <div class="hint">${de
        ? "Farben als #rrggbb, rgba(…), var(--…) oder beim Hintergrund auch linear-gradient(…). Leeres Feld = Standard aus deinem HA-Design."
        : "Colours as #rrggbb, rgba(…), var(--…) or, for the background, linear-gradient(…). Empty = default from your HA theme."}</div>`;
  }

  /* Design einer Karte (id) oder fuer alle Karten (id = null) */
  _designDialog(id) {
    const de = this._de;
    const theme = id == null;
    const cl = theme ? {} : this._cl(id);
    const it = theme ? null : this._items_.find((x) => x.id === id);
    const w = {
      style: { ...(theme ? this._layout.theme || {} : cl.style || {}) },
      title: cl.title || "",
      icon: cl.icon || "",
      hide_title: !!cl.hide_title,
      config: it?.custom ? it.config : cl.config || null,
    };
    let body = this._styleForm(w.style, theme);
    if (!theme) {
      const conf = it.custom ? it.config : { ...it.config, ...(cl.config || {}) };
      body = `<h4>${de ? "Karte" : "Card"}</h4>
        <div class="f"><label>${de ? "Titel" : "Title"}</label><div class="in"><input type="text" data-f="title" data-k="meta" value="${esc(w.title)}" placeholder="${esc(it.config.title || this._typeName(it.config))}"></div></div>
        <div class="f"><label>${de ? "Titel ausblenden" : "Hide title"}</label><div class="in"><input type="checkbox" data-f="hide_title" data-k="meta" ${w.hide_title ? "checked" : ""}></div></div>
        <div class="f"><label>${de ? "Symbol (mdi:…)" : "Icon (mdi:…)"}</label><div class="in"><input type="text" data-f="icon" data-k="meta" value="${esc(w.icon)}" placeholder="mdi:fire"></div></div>
        ${body}
        ${this._tileSizeForm(id, w.style)}
        <h4>${de ? "Erweitert: Kartenkonfiguration (JSON)" : "Advanced: card configuration (JSON)"}</h4>
        <div class="hint">${it.custom
          ? de ? "Komplette Konfiguration dieser eigenen Karte." : "Full configuration of this custom card."
          : de ? "Erzeugte Konfiguration; geänderte Felder werden gespeichert und überschreiben die Vorgabe (z. B. „entities“, „section“, „hours_to_show“)." : "Generated configuration; changed fields are stored as overrides."}</div>
        <textarea data-f="config" data-k="json">${esc(JSON.stringify(conf, null, 2))}</textarea><div class="err" data-err></div>`;
    }
    const title = theme ? (de ? "Design für alle Karten" : "Design for all cards") : `${de ? "Karte gestalten" : "Design card"}: ${cl.title || it.config.title || this._typeName(it.config)}`;
    this._openDlg(title, "mdi:palette", body, `
      <button class="xb warn" data-d="clear">${de ? "Alles zurücksetzen" : "Reset all"}</button><span class="sp"></span>
      <button class="xb" data-d="cancel">${de ? "Abbrechen" : "Cancel"}</button>
      <button class="xb pri" data-d="apply">${de ? "Übernehmen" : "Apply"}</button>`);
    this._dlg = {
      kind: "design", id, theme, w, it,
      preview: (st) => {
        if (theme) {
          const keep = this._layout.theme;
          if (st) this._layout.theme = st;
          setTempColors(this._layout.theme);
          this._applyPage();
          this.shadowRoot.querySelectorAll(".cell").forEach((cell) => this._cellStyle(cell, this._cl(cell.dataset.id)));
          this._layout.theme = keep;
          if (!st) setTempColors(keep);
        } else {
          const cell = this.shadowRoot.querySelector(`.cell[data-id="${CSS.escape(id)}"]`);
          if (cell) this._cellStyle(cell, this._cl(id), st);
        }
      },
    };
  }

  /* Groesse je Kachel: Kacheln der gerenderten Karte einsammeln (auch in verschachtelten Shadow-Roots) */
  _tileSizeForm(id, st) {
    const de = this._de;
    const card = this.shadowRoot.querySelector(`.cell[data-id="${CSS.escape(id)}"] > :not(.tool)`);
    const found = new Map();
    const walk = (root) => {
      if (!root) return;
      for (const t of root.querySelectorAll(".tile.ti[data-k]")) if (!found.has(t.dataset.k)) found.set(t.dataset.k, t.dataset.label || t.dataset.k);
      for (const el of root.querySelectorAll("*")) if (el.shadowRoot) walk(el.shadowRoot);
    };
    walk(card?.shadowRoot);
    if (!found.size) return "";
    const cur = st.tile_sizes || {};
    const rows = [...found].map(([k, label]) => `<div class="f"><label>${esc(label)}</label><div class="in"><select data-f="${esc(k)}" data-k="tsize">
        <option value="">${de ? "wie Karte" : "as card"}</option>
        ${TILE_SIZES.map((p) => `<option value="${p}" ${Number(cur[k]) === p ? "selected" : ""}>${p} %</option>`).join("")}
      </select></div></div>`).join("");
    return `<h4>${de ? "Einzelne Kacheln" : "Single tiles"}</h4>
      <div class="hint">${de ? "Größe je Kachel, zusätzlich zur „Kachelgröße“ oben. Die Kacheln wachsen außerdem mit ihrer Breite." : "Size per tile, on top of “Tile size” above. Tiles also grow with their width."}</div>${rows}`;
  }

  _fieldInput(t) {
    const dl = this._dlg;
    if (!dl) return;
    const key = t.dataset.f;
    const k = t.dataset.k;
    if (dl.kind === "add" || dl.kind === "json") return;
    const st = dl.w.style;
    if (k === "color") {
      st[key] = t.value;
      const txt = t.parentElement.querySelector('input[type="text"]');
      if (txt) txt.value = t.value;
    } else if (k === "text") {
      if (t.value.trim()) st[key] = t.value.trim();
      else delete st[key];
      const col = t.parentElement.querySelector('input[type="color"]');
      if (col && /^#[0-9a-f]{6}$/i.test(t.value.trim())) col.value = t.value.trim();
    } else if (k === "num") {
      st[key] = Number(t.value);
      const f = NUM_FIELDS.find((x) => x[0] === key);
      const n = this.shadowRoot.querySelector(`[data-n="${key}"]`);
      if (n) n.textContent = `${t.value} ${f[6]}`;
    } else if (k === "sel") {
      if (t.value === "default") delete st[key];
      else st[key] = t.value;
    } else if (k === "tsize") {
      const ts = { ...(st.tile_sizes || {}) };
      if (t.value) ts[key] = Number(t.value);
      else delete ts[key];
      if (Object.keys(ts).length) st.tile_sizes = ts;
      else delete st.tile_sizes;
    } else if (k === "meta") {
      dl.w[key] = t.type === "checkbox" ? t.checked : t.value.trim();
      return;
    } else if (k === "json") {
      return;
    }
    const rs = t.closest(".in")?.querySelector(".rs");
    if (rs) rs.hidden = st[key] == null;
    dl.preview(dl.theme ? st : { ...st });
  }

  _dlgAct(a, el) {
    const dl = this._dlg;
    const de = this._de;
    if (a === "cancel") return this._closeDlg(true);
    if (!dl) return;
    if (dl.kind === "design") {
      const st = dl.w.style;
      if (a === "reset") {
        delete st[el.dataset.key];
        const row = el.closest(".f");
        row.querySelectorAll('input[type="text"]').forEach((i) => (i.value = ""));
        const n = row.querySelector(".num");
        if (n) n.textContent = de ? "Std." : "def.";
        el.hidden = true;
        dl.preview(dl.theme ? st : { ...st });
        return;
      }
      if (a === "preset") {
        const p = PRESETS.find((x) => x.key === el.dataset.key);
        // Vorlage aendert Farben und Formen, nicht die Kachelgroessen
        const { tiles, tile_sizes, look } = dl.w.style;
        dl.w.style = { ...p.st, ...(tiles != null ? { tiles } : {}), ...(tile_sizes ? { tile_sizes } : {}), ...(look ? { look } : {}) };
        if (!dl.theme) for (const k of ["page_bg", "temp_cold", "temp_mid", "temp_warm", "temp_hot"]) delete dl.w.style[k];
        const main = this.shadowRoot.querySelector(".box main");
        const scroll = main.scrollTop;
        // Formular neu zeichnen, Kartenfelder (Titel, JSON) bleiben stehen
        const ta = main.querySelector("textarea");
        const keep = ta ? ta.value : null;
        this._redrawStyleForm(dl);
        if (ta && keep != null) main.querySelector("textarea").value = keep;
        main.scrollTop = scroll;
        dl.preview(dl.theme ? dl.w.style : { ...dl.w.style });
        return;
      }
      if (a === "clear") {
        if (dl.theme) this._layout.theme = {};
        else {
          this._setCard(dl.id, { style: undefined, title: undefined, icon: undefined, hide_title: undefined, config: undefined });
        }
        this._save();
        this._closeDlg();
        setTempColors(this._layout.theme);
        this._applyPage();
        this._renderView();
        return;
      }
      if (a === "apply") {
        if (dl.theme) {
          this._layout.theme = { ...st };
          setTempColors(this._layout.theme);
        } else {
          let patch = { style: { ...st }, title: dl.w.title || undefined, icon: dl.w.icon || undefined, hide_title: dl.w.hide_title || undefined };
          const ta = this.shadowRoot.querySelector('textarea[data-f="config"]');
          if (ta) {
            let conf;
            try {
              conf = JSON.parse(ta.value);
              if (!conf || typeof conf !== "object" || Array.isArray(conf) || typeof conf.type !== "string") throw new Error(de ? "„type“ fehlt" : "“type” missing");
            } catch (err) {
              this.shadowRoot.querySelector("[data-err]").textContent = `JSON: ${err.message || err}`;
              return;
            }
            if (dl.it.custom) {
              const list = (this._layout.custom?.[this._sel] || []).map((x) => (x.id === dl.id ? { ...x, config: conf } : x));
              this._layout.custom = { ...(this._layout.custom || {}), [this._sel]: list };
            } else {
              // nur Abweichungen von der erzeugten Konfiguration speichern
              const base = dl.it.config;
              const diff = {};
              for (const [k, v] of Object.entries(conf)) if (JSON.stringify(base[k]) !== JSON.stringify(v)) diff[k] = v;
              patch.config = Object.keys(diff).length ? diff : undefined;
            }
          }
          this._setCard(dl.id, patch);
        }
        this._save();
        this._closeDlg();
        this._applyPage();
        this._renderView();
        return;
      }
    }
    if (dl.kind === "add" && a === "apply") {
      const ta = this.shadowRoot.querySelector("textarea");
      let conf;
      try {
        conf = JSON.parse(ta.value);
        if (!conf || typeof conf !== "object" || Array.isArray(conf) || typeof conf.type !== "string") throw new Error(de ? "„type“ fehlt" : "“type” missing");
      } catch (err) {
        this.shadowRoot.querySelector("[data-err]").textContent = `JSON: ${err.message || err}`;
        return;
      }
      const id = `eigen-${Date.now().toString(36)}`;
      const list = [...(this._layout.custom?.[this._sel] || []), { id, config: conf }];
      this._layout.custom = { ...(this._layout.custom || {}), [this._sel]: list };
      this._save();
      this._closeDlg();
      this._renderView();
      return;
    }
    if (dl.kind === "json") {
      if (a === "copy") {
        navigator.clipboard?.writeText(this.shadowRoot.querySelector("textarea").value);
        el.textContent = de ? "kopiert" : "copied";
        return;
      }
      if (a === "apply") {
        try {
          const lay = JSON.parse(this.shadowRoot.querySelector("textarea").value);
          if (!lay || typeof lay !== "object" || Array.isArray(lay)) throw new Error("{…}");
          this._layout = lay;
        } catch (err) {
          this.shadowRoot.querySelector("[data-err]").textContent = `JSON: ${err.message || err}`;
          return;
        }
        this._save();
        this._closeDlg();
        setTempColors(this._layout.theme);
        this._renderShell();
        this._renderView();
        return;
      }
      if (a === "wipe") {
        if (!confirm(de ? "Gesamte Gestaltung (alle Sichten) auf den Auslieferungszustand zurücksetzen?" : "Reset the whole design to defaults?")) return;
        this._layout = { show_empty: false };
        this._save();
        this._closeDlg();
        setTempColors({});
        this._load();
      }
    }
  }

  _redrawStyleForm(dl) {
    const main = this.shadowRoot.querySelector(".box main");
    const tmp = document.createElement("div");
    tmp.innerHTML = this._styleForm(dl.w.style, dl.theme);
    // Stilteil ersetzen: alles zwischen "Vorlagen" und dem Hinweis
    const nodes = [...main.children];
    const start = nodes.findIndex((n) => n.tagName === "H4" && n.nextElementSibling?.classList.contains("presets"));
    const end = nodes.findIndex((n, i) => i > start && n.classList?.contains("hint"));
    nodes.slice(start, end + 1).forEach((n, i) => (i === 0 ? n.replaceWith(...tmp.childNodes) : n.remove()));
  }

  _templates() {
    const de = this._de;
    const dev = (this._cfg?.devices || []).find((d) => d.id.toLowerCase() === String(this._sel).toLowerCase());
    const ents = dev ? Object.values(dev.entities).filter((e) => stateOk(this._hass, e)) : [];
    const temps = ents.filter((e) => this._hass.states[e]?.attributes?.unit_of_measurement === "°C");
    const id = dev?.id;
    const out = [
      [de ? "Notiz (Markdown)" : "Note (markdown)", { type: "markdown", content: de ? "## Notiz\nText mit **Markdown**." : "## Note\nText with **markdown**." }],
      [de ? "Verlauf" : "History", { type: "history-graph", title: de ? "Verlauf" : "History", hours_to_show: 24, entities: temps.slice(0, 3) }],
      [de ? "Entitäten" : "Entities", { type: "entities", title: de ? "Werte" : "Values", entities: ents.slice(0, 5) }],
      [de ? "Anzeige (Tacho)" : "Gauge", { type: "gauge", entity: temps[0] || ents[0] || "", min: 0, max: 90, needle: true }],
    ];
    for (const d of DESIGNS.list || []) out.push([`${de ? "Eigene Karte" : "Custom card"}: ${d.title || d.id}`, { type: "custom:brunner-design-card", design: d.id }]);
    if (id) {
      out.push(
        [de ? "Brunner Werte" : "Brunner values", { type: "custom:brunner-werte-card", device: id, section: "weitere", title: de ? "Meine Werte" : "My values", entities: {} }],
        [de ? "Brunner Bedienung" : "Brunner controls", { type: "custom:brunner-bedienung-card", device: id }],
        [de ? "Brunner Anlagenbild (Brunner-Farben)" : "Brunner system diagram (Brunner colours)", { type: "custom:brunner-schema-card", device: id }],
        [de ? "Brunner Puffer" : "Brunner buffer", { type: "custom:brunner-puffer-card", device: id }],
        [de ? "Brunner Erträge" : "Brunner yields", { type: "custom:brunner-ertraege-card", device: id }]
      );
    }
    return out;
  }

  async _addDialog() {
    if (!DESIGNS.list) await designsLoad(this._hass);
    const de = this._de;
    const tpls = this._templates();
    this._openDlg(de ? "Karte hinzufügen" : "Add card", "mdi:card-plus-outline", `
      <div class="hint">${de
        ? "Vorlage wählen und anpassen, oder eine beliebige Home-Assistant-Karte als JSON eintragen (auch Karten aus HACS). Die Karte erscheint in dieser Sicht und lässt sich danach verschieben und gestalten."
        : "Pick a template and adjust it, or enter any Home Assistant card as JSON. The card appears in this view."}</div>
      <div class="tpl">${tpls.map(([n], i) => `<button class="xb" data-d="tpl" data-i="${i}">${esc(n)}</button>`).join("")}</div>
      <textarea>${esc(JSON.stringify(tpls[0][1], null, 2))}</textarea><div class="err" data-err></div>`,
      `<span class="sp"></span><button class="xb" data-d="cancel">${de ? "Abbrechen" : "Cancel"}</button>
       <button class="xb pri" data-d="apply">${de ? "Hinzufügen" : "Add"}</button>`);
    this._dlg = { kind: "add", tpls };
    this.shadowRoot.querySelectorAll('[data-d="tpl"]').forEach((b) =>
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.shadowRoot.querySelector("textarea").value = JSON.stringify(tpls[Number(b.dataset.i)][1], null, 2);
      })
    );
  }

  _jsonDialog() {
    const de = this._de;
    this._openDlg(de ? "Gestaltung exportieren / importieren" : "Export / import design", "mdi:code-json", `
      <div class="hint">${de
        ? "Die komplette Gestaltung aller Sichten. Zum Sichern kopieren, zum Übertragen hier einfügen und übernehmen."
        : "The complete design of all views. Copy to back up, paste and apply to restore."}</div>
      <textarea style="min-height:320px">${esc(JSON.stringify(this._layout, null, 2))}</textarea><div class="err" data-err></div>`,
      `<button class="xb warn" data-d="wipe">${de ? "Alles zurücksetzen" : "Reset everything"}</button><span class="sp"></span>
       <button class="xb" data-d="copy">${de ? "Kopieren" : "Copy"}</button>
       <button class="xb" data-d="cancel">${de ? "Schließen" : "Close"}</button>
       <button class="xb pri" data-d="apply">${de ? "Übernehmen" : "Apply"}</button>`);
    this._dlg = { kind: "json" };
  }

  _tplPick() {}
}

/* ------------------------------------------------------------------ Alarmgrenze einer Kachel
   Legt einen Schwellwert-Helfer von HA an oder aendert/loescht ihn. Nur fuer Administratoren. */
class BrunnerAlarmDialog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  open(card, role, label) {
    this._card = card;
    this._hass = card._hass;
    this._eid = card.eid(role);
    const st = this._hass.states[this._eid];
    this._unit = st?.attributes?.unit_of_measurement || "";
    this._label = label || card.roleName?.(role) || this._eid;
    const list = alarmsFor(this._eid);
    this._others = list.slice(1);
    const a = list[0];
    const de = isDe(this._hass);
    // Vorschlag fuer den Anlagendruck (uebliche Heizungsanlage)
    const sug = role === "druck" ? { lower: 1.0, upper: 2.5 } : {};
    this._a = a || null;
    this._d = {
      name: a?.title || `${card._dev?.name ? card._dev.name + " " : ""}${this._label} ${de ? "Alarm" : "alarm"}`,
      lower: a ? a.lower ?? "" : sug.lower ?? "",
      upper: a ? a.upper ?? "" : sug.upper ?? "",
      hysteresis: a ? a.hysteresis ?? 0 : alarmHyst(this._unit),
    };
    this._err = "";
    this._busy = false;
    this._render();
    this.shadowRoot.querySelector("dialog").showModal();
    this.shadowRoot.querySelector('input[data-k="lower"]')?.focus();
  }

  _close() {
    this.shadowRoot.querySelector("dialog")?.close();
    this.remove();
  }

  _read() {
    for (const inp of this.shadowRoot.querySelectorAll("input[data-k]")) this._d[inp.dataset.k] = inp.value.trim();
  }

  async _save() {
    this._read();
    const de = isDe(this._hass);
    const n = (v) => (v === "" || v == null ? null : Number(String(v).replace(",", ".")));
    const lower = n(this._d.lower), upper = n(this._d.upper), hyst = n(this._d.hysteresis) ?? 0;
    if ([lower, upper, hyst].some((v) => v != null && Number.isNaN(v))) return this._fail(de ? "Bitte Zahlen eingeben." : "Please enter numbers.");
    if (lower == null && upper == null) return this._fail(de ? "Mindestens eine Grenze angeben." : "Enter at least one limit.");
    if (lower != null && upper != null && lower >= upper) return this._fail(de ? "Unten muss kleiner als oben sein." : "Lower must be below upper.");
    const msg = { type: "brunner_dashboard/alarm_set", entity_id: this._eid, name: this._d.name, lower, upper, hysteresis: hyst };
    if (this._a) msg.entry_id = this._a.entry_id;
    await this._call(msg);
  }

  async _delete() {
    const de = isDe(this._hass);
    if (!this._a) return;
    if (!confirm(de ? `Helfer „${this._a.title}“ löschen? Automationen, die ihn nutzen, lösen dann nicht mehr aus.` : `Delete helper "${this._a.title}"? Automations using it will stop triggering.`)) return;
    await this._call({ type: "brunner_dashboard/alarm_delete", entry_id: this._a.entry_id });
  }

  async _call(msg) {
    this._busy = true;
    this._err = "";
    this._render();
    try {
      await this._hass.callWS(msg);
      await alarmLoad(this._hass, true);
      this._close();
    } catch (err) {
      this._busy = false;
      this._fail(err?.message || String(err));
    }
  }

  _fail(text) {
    this._err = text;
    this._render();
    return false;
  }

  _render() {
    const de = isDe(this._hass);
    const st = this._hass.states[this._eid];
    const u = esc(this._unit);
    const v = st ? parseFloat(st.state) : NaN;
    const cur = !st ? "–" : Number.isNaN(v) ? esc(st.state) : `${v.toLocaleString(this._hass.locale?.language)} ${u}`;
    const on = this._a && alarmOn(this._hass, this._a);
    const f = (k, l, ph = "") => `<label><span>${l}</span><div class="in"><input data-k="${k}" inputmode="decimal" value="${esc(String(this._d[k] ?? ""))}" placeholder="${esc(ph)}"${this._busy ? " disabled" : ""}><em>${u}</em></div></label>`;
    this.shadowRoot.innerHTML = `
      <style>
        dialog { border:none; border-radius:16px; padding:0; width:min(440px, calc(100vw - 32px)); background: var(--card-background-color, #fff);
                 color: var(--primary-text-color); box-shadow: 0 12px 40px rgba(0,0,0,.35); font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif); }
        dialog::backdrop { background: rgba(0,0,0,.45); }
        .hd { display:flex; align-items:center; gap:10px; padding:18px 20px 6px; }
        .hd ha-icon { color: ${on ? "#e53935" : "var(--br-red, #c62828)"}; }
        .hd b { font-size:1.15em; font-weight:500; flex:1; }
        .bd { padding: 6px 20px 8px; }
        .now { color: var(--secondary-text-color); margin-bottom:12px; }
        .now b { color: ${on ? "#e53935" : "var(--primary-text-color)"}; }
        label { display:block; margin:10px 0; }
        label > span { display:block; font-size:.85em; color: var(--secondary-text-color); margin-bottom:4px; }
        .in { display:flex; align-items:center; gap:6px; background: var(--secondary-background-color); border-radius:10px; padding:0 10px; }
        .in input { flex:1; min-width:0; border:none; background:transparent; color:inherit; font:inherit; padding:10px 0; outline:none; }
        .in em { font-style:normal; color: var(--secondary-text-color); }
        .row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:12px; }
        * { box-sizing:border-box; }
        .hint { font-size:.85em; color: var(--secondary-text-color); line-height:1.4; margin-top:8px; }
        .hint code { background: var(--secondary-background-color); padding:1px 5px; border-radius:5px; }
        .err { color:#e53935; margin-top:8px; min-height:1em; }
        .ft { display:flex; gap:8px; padding: 10px 20px 18px; }
        .sp { flex:1; }
        button { font:inherit; border:none; border-radius:10px; padding:9px 16px; cursor:pointer; background: var(--secondary-background-color); color: var(--primary-text-color); }
        button.pri { background: var(--br-red, #c62828); color:#fff; }
        button.warn { background:transparent; color:#e53935; padding-left:6px; padding-right:6px; }
        button:disabled { opacity:.5; cursor:default; }
      </style>
      <dialog>
        <div class="hd"><ha-icon icon="${on ? "mdi:bell-ring" : "mdi:bell-cog-outline"}"></ha-icon><b>${de ? "Alarmgrenze" : "Alarm limit"} · ${esc(this._label)}</b></div>
        <div class="bd">
          <div class="now">${de ? "Aktuell" : "Current"} <b>${cur}</b>${this._a ? ` · ${de ? "Alarm" : "alarm"} ${on ? (de ? "<b>ausgelöst</b>" : "<b>active</b>") : de ? "nicht ausgelöst" : "not active"}` : ""}</div>
          <div class="row">${f("lower", de ? "Alarm unter" : "Alarm below", de ? "leer = keine" : "empty = none")}${f("upper", de ? "Alarm über" : "Alarm above", de ? "leer = keine" : "empty = none")}</div>
          <div class="row">${f("hysteresis", de ? "Hysterese" : "Hysteresis")}<label><span>${de ? "Name des Helfers" : "Helper name"}</span><div class="in"><input data-k="name" value="${esc(this._d.name)}"${this._busy ? " disabled" : ""}></div></label></div>
          <div class="hint">${
            de
              ? `Wird als <b>Schwellwert-Helfer</b> in Home Assistant gespeichert (Einstellungen › Geräte &amp; Dienste › Helfer).
                 Sein Binärsensor${this._a?.alarm_entity ? ` <code>${esc(this._a.alarm_entity)}</code>` : ""} ist <b>an</b>, solange der Wert außerhalb der Grenzen liegt.
                 Darauf kann jede Automation reagieren, z. B. mit einer Push-Nachricht.`
              : `Stored as a <b>threshold helper</b> in Home Assistant (Settings › Devices &amp; services › Helpers).
                 Its binary sensor${this._a?.alarm_entity ? ` <code>${esc(this._a.alarm_entity)}</code>` : ""} is <b>on</b> while the value is outside the limits.
                 Any automation can trigger on it, e.g. to send a push notification.`
          }${this._others.length ? `<br>${de ? "Weitere Helfer für diesen Wert" : "More helpers for this value"}: ${this._others.map((o) => esc(o.title)).join(", ")}` : ""}</div>
          <div class="err">${esc(this._err)}</div>
        </div>
        <div class="ft">
          ${this._a ? `<button class="warn" data-b="del"${this._busy ? " disabled" : ""}>${de ? "Löschen" : "Delete"}</button>` : ""}
          <span class="sp"></span>
          <button data-b="cancel">${de ? "Abbrechen" : "Cancel"}</button>
          <button class="pri" data-b="save"${this._busy ? " disabled" : ""}>${this._busy ? "…" : de ? "Speichern" : "Save"}</button>
        </div>
      </dialog>`;
    const dlg = this.shadowRoot.querySelector("dialog");
    if (this._shown) dlg.showModal();
    this._shown = true;
    dlg.addEventListener("cancel", (ev) => { ev.preventDefault(); this._close(); });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest?.("button[data-b]");
      if (ev.target === dlg) return this._close();
      if (!b) return;
      if (b.dataset.b === "cancel") this._close();
      else if (b.dataset.b === "save") this._save();
      else if (b.dataset.b === "del") this._delete();
    });
    dlg.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.tagName === "INPUT") this._save(); });
  }
}

/* ------------------------------------------------------------------ Registrierung */
/* ------------------------------------------------------------------ Brunner Studio: eigene Karten */
const DESIGNS = { list: null, at: 0, ver: 0, busy: null, subs: new Set() };
function designsLoad(hass, force = false) {
  if (!force && DESIGNS.list && Date.now() - DESIGNS.at < 60000) return Promise.resolve(DESIGNS.list);
  if (DESIGNS.busy) return DESIGNS.busy;
  DESIGNS.busy = hass.callWS({ type: "brunner_dashboard/designs" })
    .then((list) => {
      const changed = JSON.stringify(list) !== JSON.stringify(DESIGNS.list);
      DESIGNS.list = list;
      DESIGNS.at = Date.now();
      if (changed) designsChanged();
      return list;
    })
    .catch(() => DESIGNS.list || [])
    .finally(() => { DESIGNS.busy = null; });
  return DESIGNS.busy;
}
function designsChanged() {
  DESIGNS.ver++;
  for (const c of DESIGNS.subs) { c._sig = null; c._update?.(); }
}
function designPut(d) {
  DESIGNS.list = [...(DESIGNS.list || []).filter((x) => x.id !== d.id), d].sort((a, b) => String(a.title).localeCompare(String(b.title)));
  designsChanged();
}
function designDrop(id) {
  DESIGNS.list = (DESIGNS.list || []).filter((x) => x.id !== id);
  designsChanged();
}
const designById = (id) => (DESIGNS.list || []).find((d) => d.id === id) || null;

const DESIGN_KINDS = {
  tile: ["Kachel", "Tile", "mdi:card-text-outline"],
  gauge: ["Tacho", "Gauge", "mdi:gauge"],
  bar: ["Balken", "Bar", "mdi:poll"],
  thermo: ["Thermometer", "Thermometer", "mdi:thermometer"],
  switch: ["Schalter", "Switch", "mdi:toggle-switch-outline"],
  step: ["Stellwert", "Set value", "mdi:plus-minus-variant"],
  pump: ["Pumpe", "Pump", "mdi:pump"],
  flame: ["Flamme", "Flame", "mdi:fire"],
  text: ["Überschrift", "Heading", "mdi:format-title"],
};
const VALUE_KINDS = ["tile", "gauge", "bar", "thermo"];
const DC_ICON = { temperature: "mdi:thermometer", pressure: "mdi:gauge", power: "mdi:flash", energy: "mdi:lightning-bolt",
  battery: "mdi:battery", humidity: "mdi:water-percent", weight: "mdi:weight-kilogram", voltage: "mdi:sine-wave" };

/* sinnvoller Anzeigebereich, wenn in der Karte keiner festgelegt ist */
function designRange(b, s, v) {
  const a = s?.attributes || {};
  const unit = a.unit_of_measurement || "";
  let [lo, hi] = a.min != null && a.max != null ? [Number(a.min), Number(a.max)]
    : unit === "°C" ? [0, 100] : unit === "bar" ? [0, 3] : unit === "%" ? [0, 100] : unit === "kW" ? [0, 10] : [0, Math.max(100, Math.ceil((v || 0) * 1.5))];
  if (b.min != null) lo = b.min;
  if (b.max != null) hi = b.max;
  if (hi <= lo) hi = lo + 1;
  return [lo, hi];
}

class BrunnerDesignCard extends BrunnerBaseCard {
  static cardKey = "design";

  static getConfigElement() {
    return document.createElement("brunner-design-card-editor");
  }

  static getStubConfig() {
    return { design: (DESIGNS.list || [])[0]?.id || "" };
  }

  setConfig(config) {
    if (!config || (!("design" in config) && !config.design_data)) throw new Error("design: <ID einer Karte aus Brunner Studio> fehlt");
    super.setConfig(config);
  }

  getCardSize() {
    const d = this._design();
    return Math.max(2, Math.ceil((d?.blocks?.length || 4) / Math.max(1, d?.columns || 4)) * 2 + 1);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 3 };
  }

  connectedCallback() {
    super.connectedCallback();
    DESIGNS.subs.add(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    DESIGNS.subs.delete(this);
  }

  _design() {
    return this._config?.design_data || designById(this._config?.design);
  }

  async _update() {
    if (!this._hass || !this._config) return;
    if (!this._config.design_data) {
      if (!DESIGNS.list) await designsLoad(this._hass);
      else designsLoad(this._hass);
    }
    const d = this._design();
    const map = {};
    for (const b of d?.blocks || []) if (b.entity) map[`b:${b.id}`] = b.entity;
    // Rollen "b:<baustein>" -> Entitaet: Kacheln, Anzeigen, Schalter und Alarmglocken arbeiten damit wie in den anderen Karten
    this._config = { ...this._config, entities: map };
    this._ui = { dv: DESIGNS.ver, sel: this._config._sel || "", raw: this._config.design_data ? JSON.stringify(d) : "" };
    return super._update();
  }

  _resolveDevice() {
    return null;
  }

  roleName(role) {
    const b = this._block(role);
    return b?.label || this.st(role)?.attributes?.friendly_name || role;
  }

  _block(role) {
    const id = String(role || "").replace(/^b:/, "");
    return this._design()?.blocks?.find((b) => b.id === id);
  }

  _onClick(ev) {
    if (this._config?._edit) {
      const el = ev.composedPath().find((n) => n.dataset?.bid);
      ev.stopPropagation();
      ev.preventDefault();
      if (el) this.dispatchEvent(new CustomEvent("brunner-design-pick", { detail: { id: el.dataset.bid }, bubbles: true, composed: true }));
      return;
    }
    super._onClick(ev);
  }

  css() {
    return `
      .dgrid { display:grid; grid-template-columns:repeat(var(--cols), minmax(0,1fr)); gap:10px; }
      .dblk { min-width:0; display:flex; flex-direction:column; }
      .dblk > * { flex:1; }
      .dblk .bctl { margin:0; height:100%; box-sizing:border-box; }
      .dtext { font-weight:500; line-height:1.25; padding:4px 2px; }
      .dtext.s { font-size:1em; } .dtext.m { font-size:1.2em; } .dtext.l { font-size:1.5em; }
      .dempty { border:1.5px dashed var(--divider-color, rgba(127,127,127,.4)); border-radius:12px; padding:14px; color: var(--secondary-text-color); font-size:.9em; display:flex; align-items:center; gap:8px; }
      .edit .dblk { cursor:pointer; border-radius:14px; outline-offset:2px; }
      .edit .dblk * { pointer-events:none; }
      .edit .dblk.sel { outline:2.5px solid var(--primary-color, #03a9f4); }
      .edit .dblk:hover:not(.sel) { outline:1.5px dashed var(--primary-color, #03a9f4); }`;
  }

  _blockHtml(b) {
    const de = isDe(this._hass);
    const role = `b:${b.id}`;
    const kindName = DESIGN_KINDS[b.type]?.[de ? 0 : 1] || b.type;
    if (b.type === "text") return `<div class="dtext ${esc(b.size || "m")}">${esc(b.text || "")}</div>`;
    const s = this.st(role);
    if (!b.entity || !s) {
      if (!this._config._edit) return "";
      return `<div class="dempty"><ha-icon icon="${esc(DESIGN_KINDS[b.type]?.[2] || "mdi:help")}"></ha-icon>${esc(b.label || kindName)} · ${b.entity ? (de ? "Entität nicht gefunden" : "entity not found") : de ? "Entität wählen" : "pick an entity"}</div>`;
    }
    const a = s.attributes || {};
    const label = b.label || a.friendly_name || b.entity;
    const icon = b.icon || a.icon || DC_ICON[a.device_class] || (b.type === "switch" ? "mdi:toggle-switch-outline" : b.type === "step" ? "mdi:tune" : "mdi:information-outline");
    if (b.type === "switch") return this.bCtl({ role, label, icon, kind: "switch" });
    if (b.type === "step") return this.bCtl({ role, label, icon, kind: "temp" });
    if (b.type === "pump" || b.type === "flame") {
      // Brunner-Symbol: Pumpe dreht sich, Flamme flackert, solange die Entitaet "an" ist bzw. ueber der Schwelle liegt
      const pump = b.type === "pump";
      const nv = this.num(role);
      const on = pump ? this.isOn(role) : nv != null ? nv > (b.min ?? 0) : this.isOn(role);
      const col = b.color || (pump ? BRUNNER.rl : BRUNNER.vl);
      const de2 = isDe(this._hass);
      const numeric = nv != null && /^-?[\d.]+$/.test(s.state);
      const x = numeric ? esc(this.fmt(role, b.decimals)) : pump ? (on ? (de2 ? "läuft" : "running") : de2 ? "aus" : "off") : esc(this.fmt(role));
      return this.tileX({ l: esc(label), x, role, icon: b.icon || (pump ? "mdi:pump" : "mdi:fire"), color: on ? col : "var(--disabled-color, #9e9e9e)",
        icls: on ? (pump ? "spin" : "flick") : "", sub: numeric && pump ? (on ? (de2 ? "läuft" : "running") : de2 ? "aus" : "off") : "", key: `d-${b.id}` });
    }
    const v = this.num(role);
    const [lo, hi] = designRange(b, s, v);
    const color = b.color || (b.type === "thermo" && v != null ? tempColor(v) : "var(--br-red)");
    let viz = "";
    if (v != null) {
      if (b.type === "gauge") viz = this.vizArc(v, lo, hi, color);
      else if (b.type === "bar") viz = this.vizBar(v - lo, hi - lo, [[0, color]]);
      else if (b.type === "thermo") viz = this.vizThermo(v, lo, hi);
    }
    // Balken zeichnet ab 0: fuer die Grenzstriche den echten Bereich eintragen
    if (b.type === "bar" && viz) viz = viz.replace('data-a="0"', `data-a="${lo}"`).replace(/data-b="[-\d.e]+"/, `data-b="${hi}"`);
    return this.tileX({ l: esc(label), x: esc(this.fmt(role, b.decimals)), role, icon, color, viz, key: `d-${b.id}` });
  }

  body() {
    const d = this._design();
    const de = isDe(this._hass);
    if (!d) return `<div class="hint">${de ? "Karte nicht gefunden. In Brunner Studio anlegen oder die ID prüfen." : "Card not found. Create it in Brunner Studio or check the ID."}</div>`;
    const cols = this._compact ? Math.min(d.columns || 4, 2) : d.columns || 4;
    const items = (d.blocks || []).map((b) => {
      const html = this._blockHtml(b);
      if (!html) return "";
      return `<div class="dblk ${this._config._sel === b.id ? "sel" : ""}" data-bid="${esc(b.id)}" style="grid-column:span ${Math.min(b.span || 1, cols)}">${html}</div>`;
    }).join("");
    const head = d.title ? this.header(d.title, d.icon || "") : "";
    return `${head}<div class="dgrid ${this._config._edit ? "edit" : ""}" style="--cols:${cols}">${items || `<div class="hint">${de ? "Noch keine Bausteine." : "No blocks yet."}</div>`}</div>`;
  }
}

/* Auswahl der Karte im Karten-Editor normaler HA-Dashboards */
class BrunnerDesignCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (first) designsLoad(h).then(() => this._render());
  }

  _render() {
    if (!this._config) return;
    const de = isDe(this._hass);
    const list = DESIGNS.list || [];
    this.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;padding:4px 0">
      <label style="display:flex;flex-direction:column;gap:4px">${de ? "Eigene Karte aus Brunner Studio" : "Custom card from Brunner Studio"}
        <select style="font:inherit;padding:10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:inherit">
          ${list.length ? "" : `<option value="">${de ? "– noch keine Karten –" : "– no cards yet –"}</option>`}
          ${list.map((d) => `<option value="${esc(d.id)}" ${d.id === this._config.design ? "selected" : ""}>${esc(d.title || d.id)}</option>`).join("")}
        </select></label>
      <a href="/brunner-studio" style="color:var(--primary-color)">${de ? "Karten in Brunner Studio gestalten" : "Design cards in Brunner Studio"}</a></div>`;
    this.querySelector("select").addEventListener("change", (ev) => {
      this._config = { ...this._config, design: ev.target.value };
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
    });
  }
}

const STUDIO_CSS = `
  :host { display:block; min-height:100vh; background: var(--primary-background-color); color: var(--primary-text-color);
          font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif); font-size:14px; }
  * { box-sizing:border-box; }
  .top { display:flex; align-items:center; gap:8px; min-height:56px; padding:0 12px; background: var(--app-header-background-color, var(--card-background-color));
         color: var(--app-header-text-color, var(--primary-text-color)); border-bottom:1px solid var(--divider-color); position:sticky; top:0; z-index:2; flex-wrap:wrap; }
  .top .t { font-size:20px; font-weight:400; margin-right:auto; }
  .st { font-size:13px; opacity:.8; }
  button { font:inherit; color:inherit; cursor:pointer; }
  .tb { min-height:36px; padding:0 14px; border:none; border-radius:8px; background:transparent; color: var(--primary-color); font-weight:500; }
  .top .tb { color:inherit; }
  .tb:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
  .tb.pri { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .top .tb.pri { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .tb:disabled { opacity:.45; cursor:default; }
  .body { display:flex; flex-wrap:wrap; align-items:stretch; min-height:calc(100vh - 57px); }
  .nav { flex:1 1 200px; max-width:100%; background: var(--card-background-color); border-right:1px solid var(--divider-color); padding:4px 0; }
  .nav button { display:flex; align-items:center; gap:12px; width:100%; min-height:48px; padding:0 16px; border:none; background:none; text-align:left; font-weight:500; }
  .nav button.sel { background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); color: var(--primary-color); box-shadow: inset 3px 0 0 var(--primary-color); }
  .nav button.new { color: var(--primary-color); }
  .nav .dot { width:8px; height:8px; border-radius:50%; background: var(--warning-color, #f59e0b); margin-left:auto; }
  .main { flex:999 1 640px; min-width:0; padding:16px; display:flex; flex-direction:column; gap:14px; }
  .row { display:flex; flex-wrap:wrap; gap:12px; align-items:flex-end; }
  .card { background: var(--card-background-color); border:1px solid var(--divider-color); border-radius:12px; }
  .fill { display:flex; flex-direction:column; gap:2px; background: var(--secondary-background-color); border-bottom:1px solid var(--secondary-text-color);
          border-radius:4px 4px 0 0; padding:6px 12px 4px; font-size:12px; color: var(--secondary-text-color); min-width:0; }
  .fill input, .fill select { border:0; background:transparent; font:inherit; font-size:15px; color: var(--primary-text-color); padding:2px 0 4px; outline:none; width:100%; min-width:0; }
  .fill input[type=color] { height:28px; padding:0; }
  .chips { display:flex; flex-wrap:wrap; gap:6px; }
  .chip { min-height:36px; padding:0 14px; border:none; border-radius:18px; background: var(--secondary-background-color); font-weight:500; display:inline-flex; align-items:center; gap:6px; }
  .chip.on { background: color-mix(in srgb, var(--primary-color) 18%, transparent); color: var(--primary-color); }
  .chip ha-icon { --mdc-icon-size:18px; }
  .cols3 { display:flex; flex-wrap:wrap; gap:16px; align-items:flex-start; }
  .prev { flex:999 1 420px; min-width:0; display:flex; flex-direction:column; align-items:center; gap:8px; }
  .frame { width:100%; max-width:100%; transition:width .2s; }
  .props { flex:1 1 280px; max-width:100%; padding:14px; display:flex; flex-direction:column; gap:12px; }
  .props h3, .use h3 { margin:0; font-size:16px; font-weight:500; }
  .sub { font-size:13px; color: var(--secondary-text-color); }
  .acts { display:flex; flex-wrap:wrap; gap:2px; border-top:1px solid var(--divider-color); padding-top:8px; }
  .acts .warn { color: var(--error-color, #db4437); }
  .use { padding:12px 14px; display:flex; flex-direction:column; gap:8px; width:100%; }
  pre { margin:0; background: var(--secondary-background-color); padding:10px; border-radius:8px; font-size:12px; overflow:auto; }
  .err { color: var(--error-color, #db4437); background: var(--card-background-color); padding:2px 8px; border-radius:6px; }
  .pcur { display:flex; flex-direction:column; gap:2px; padding:8px 10px; border-radius:8px; background: color-mix(in srgb, var(--primary-color) 10%, transparent); }
  .pick small, .plist small { display:block; font-size:12px; color: var(--secondary-text-color); overflow-wrap:anywhere; font-weight:400; }
  .pick { display:flex; flex-direction:column; gap:6px; }
  .plist { max-height:320px; overflow:auto; border:1px solid var(--divider-color); border-radius:8px; }
  .plist button { display:block; width:100%; text-align:left; border:none; border-bottom:1px solid var(--divider-color); background:none; padding:8px 10px; min-height:44px; }
  .plist button b { font-weight:500; }
  .plist button:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .plist button.on { background: color-mix(in srgb, var(--primary-color) 14%, transparent); }
  .pinfo { font-size:12px; color: var(--secondary-text-color); padding:6px 10px; }
  .two { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:8px; }
`;

class BrunnerStudio extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._cur = null;
    this._saved = "";
    this._sel = null;
    this._hist = [];
    this._width = "desktop";
    this._msg = "";
    this._err = "";
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("input", (ev) => this._input(ev, false));
    this.shadowRoot.addEventListener("change", (ev) => this._input(ev, true));
    this.shadowRoot.addEventListener("brunner-design-pick", (ev) => {
      if (this._sel !== ev.detail.id) this._q = "";
      this._sel = ev.detail.id;
      this._render();
    });
  }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (this._menu) this._menu.hass = h;
    if (this._pv) this._pv.hass = h;
    if (first) this._init();
  }

  set narrow(n) {
    this._narrow = n;
    if (this._menu) this._menu.narrow = n;
  }

  set panel(p) {
    this._panel = p;
  }

  async _init() {
    try {
      this._cfg = await loadConfig(this._hass);
    } catch (err) {
      this._cfg = { devices: [], types: {} };
    }
    await designsLoad(this._hass, true);
    const first = (DESIGNS.list || [])[0];
    this._open(first ? JSON.parse(JSON.stringify(first)) : this._blank());
  }

  get _de() {
    return isDe(this._hass);
  }

  _blank() {
    const de = this._de;
    return { id: "", title: de ? "Neue Karte" : "New card", columns: 4, blocks: [{ id: "b1", type: "text", text: de ? "Neue Karte" : "New card", size: "l", span: 4 }] };
  }

  _open(d) {
    this._cur = d;
    this._saved = d.id ? JSON.stringify(d) : "";
    this._hist = [];
    this._sel = d.blocks[1]?.id || d.blocks[0]?.id || null;
    this._msg = "";
    this._err = "";
    this._render();
  }

  get _dirty() {
    return JSON.stringify(this._cur) !== this._saved;
  }

  _commit(fn) {
    this._hist.push(JSON.stringify({ cur: this._cur, sel: this._sel }));
    if (this._hist.length > 50) this._hist.shift();
    fn(this._cur);
    this._msg = "";
    this._render();
  }

  get _block() {
    return this._cur?.blocks.find((b) => b.id === this._sel) || null;
  }

  /* Entitaeten fuer die Auswahl: Brunner-Werte zuerst (Geraet › Wert), dann alle anderen */
  _entityOptions() {
    const n = Object.keys(this._hass.states).length;
    if (this._optsCache && this._optsCache.n === n) return this._optsCache.list;
    const list = this._entityOptionsBuild();
    this._optsCache = { n, list };
    return list;
  }

  _entityOptionsBuild() {
    const de = this._de;
    const seen = new Set();
    const out = [];
    for (const dev of this._cfg?.devices || []) {
      const t = this._cfg.types?.[dev.type];
      const names = {};
      for (const sec of t?.sections || []) for (const r of sec.roles) names[r.key] = de ? r.de : r.en;
      for (const [role, eid] of Object.entries(dev.entities || {})) {
        if (seen.has(eid) || !stateOk(this._hass, eid)) continue;
        seen.add(eid);
        out.push([eid, `${dev.name} › ${names[role] || this._hass.states[eid]?.attributes?.friendly_name || role}`, names[role] || ""]);
      }
      for (const eid of dev.controls || []) {
        if (seen.has(eid) || !this._hass.states[eid]) continue;
        seen.add(eid);
        out.push([eid, `${dev.name} › ${this._hass.states[eid].attributes.friendly_name || eid}`]);
      }
    }
    for (const [eid, s] of Object.entries(this._hass.states)) {
      if (seen.has(eid) || !/^(sensor|binary_sensor|switch|number|input_number|input_boolean|climate|water_heater)\./.test(eid)) continue;
      out.push([eid, s.attributes.friendly_name || eid]);
    }
    return out;
  }

  /* Vorschlag fuer einen neuen Baustein: passende Brunner-Entitaet, die in der Karte noch nicht vorkommt */
  _suggest(type) {
    const used = new Set(this._cur.blocks.map((b) => b.entity).filter(Boolean));
    const want = type === "switch" ? /^(switch|input_boolean)\./ : type === "step" ? /^(number|input_number)\./ : type === "pump" ? /^(binary_sensor|switch|sensor)\./ : /^sensor\./;
    const unit = (e) => this._hass.states[e]?.attributes?.unit_of_measurement;
    const ok = (e) => !Number.isNaN(parseFloat(this._hass.states[e]?.state));
    let list = this._entityOptions().filter(([e, l]) => want.test(e) && l.includes(" › "));
    if (VALUE_KINDS.includes(type)) list = list.filter(([e]) => ok(e));
    if (type === "pump") list = list.filter(([e, l]) => /pumpe|pump/i.test(`${l} ${e}`));
    if (type === "flame") list = list.filter(([e, l]) => /brennraum|leistung|flamme|kachelofen|kessel/i.test(`${l} ${e}`) && ok(e));
    const free = list.filter(([e]) => !used.has(e));
    const pref = type === "thermo" ? (e) => unit(e) === "°C" : type === "gauge" ? (e) => ["bar", "%", "kW"].includes(unit(e)) : type === "bar" ? (e) => ["kW", "W", "%", "kg"].includes(unit(e)) : () => true;
    return (free.find(([e]) => pref(e)) || free[0] || list[0] || [""])[0];
  }

  /* kurze Bezeichnung: bei Brunner-Werten der Name des Werts ohne Geraet */
  _autoLabel(eid) {
    return this._entityOptions().find(([e]) => e === eid)?.[2] || "";
  }

  _newId() {
    let id;
    do id = "b" + Math.random().toString(36).slice(2, 7); while (this._cur.blocks.some((b) => b.id === id));
    return id;
  }

  async _save() {
    this._err = "";
    try {
      const d = await this._hass.callWS({ type: "brunner_dashboard/design_set", design: this._cur });
      designPut(d);
      this._cur = JSON.parse(JSON.stringify(d));
      this._saved = JSON.stringify(this._cur);
      this._msg = this._de ? "Gespeichert" : "Saved";
    } catch (err) {
      this._err = err?.message || String(err);
    }
    this._render();
  }

  async _delete() {
    const de = this._de;
    if (!this._cur.id) {
      const first = (DESIGNS.list || [])[0];
      return this._open(first ? JSON.parse(JSON.stringify(first)) : this._blank());
    }
    if (!confirm(de ? `Karte „${this._cur.title}“ löschen? Dashboards, die sie verwenden, zeigen dann einen Hinweis.` : `Delete card "${this._cur.title}"? Dashboards using it will show a notice.`)) return;
    try {
      await this._hass.callWS({ type: "brunner_dashboard/design_delete", design_id: this._cur.id });
      designDrop(this._cur.id);
      const next = (DESIGNS.list || [])[0];
      this._open(next ? JSON.parse(JSON.stringify(next)) : this._blank());
    } catch (err) {
      this._err = err?.message || String(err);
      this._render();
    }
  }

  _leaveOk() {
    return !this._dirty || confirm(this._de ? "Ungespeicherte Änderungen verwerfen?" : "Discard unsaved changes?");
  }

  _click(ev) {
    const el = ev.composedPath().find((n) => n.dataset?.s);
    if (!el || el.disabled) return;
    const a = el.dataset.s;
    const v = el.dataset.v;
    const de = this._de;
    if (a === "open") {
      if (!this._leaveOk()) return;
      const d = designById(v);
      if (d) this._open(JSON.parse(JSON.stringify(d)));
    } else if (a === "new") {
      if (!this._leaveOk()) return;
      this._open(this._blank());
    } else if (a === "save") this._save();
    else if (a === "undo") {
      const last = this._hist.pop();
      if (!last) return;
      const { cur, sel } = JSON.parse(last);
      this._cur = cur;
      this._sel = sel;
      this._render();
    } else if (a === "width") {
      this._width = v;
      this._render();
    } else if (a === "add") {
      this._q = "";
      const id = this._newId();
      this._commit((d) => {
        d.blocks.push(v === "text"
          ? { id, type: "text", text: de ? "Überschrift" : "Heading", size: "m", span: d.columns }
          : { id, type: v, entity: this._suggest(v), span: v === "switch" || v === "step" ? Math.min(2, d.columns) : 1 });
        const nb = d.blocks[d.blocks.length - 1];
        const lab = nb.entity && this._autoLabel(nb.entity);
        if (lab) nb.label = lab;
        this._sel = id;
      });
    } else if (a === "pick") {
      this._commit(() => {
        const b = this._block;
        if (!b.label || b.label === this._autoLabel(b.entity)) {
          const lab = this._autoLabel(v);
          if (lab) b.label = lab;
          else delete b.label;
        }
        b.entity = v;
      });
    } else if (a === "kind") this._commit(() => { this._block.type = v; });
    else if (a === "span") this._commit(() => { this._block.span = Number(v); });
    else if (a === "size") this._commit(() => { this._block.size = v; });
    else if (a === "move") {
      this._commit((d) => {
        const i = d.blocks.findIndex((b) => b.id === this._sel), j = i + Number(v);
        if (i >= 0 && j >= 0 && j < d.blocks.length) [d.blocks[i], d.blocks[j]] = [d.blocks[j], d.blocks[i]];
      });
    } else if (a === "dup") {
      const id = this._newId();
      this._commit((d) => {
        const i = d.blocks.findIndex((b) => b.id === this._sel);
        d.blocks.splice(i + 1, 0, { ...d.blocks[i], id });
        this._sel = id;
      });
    } else if (a === "del") {
      this._commit((d) => {
        const i = d.blocks.findIndex((b) => b.id === this._sel);
        d.blocks.splice(i, 1);
        this._sel = (d.blocks[i] || d.blocks[i - 1])?.id || null;
      });
    } else if (a === "delcard") this._delete();
    else if (a === "copy") {
      navigator.clipboard?.writeText(this._yaml());
      this._msg = de ? "Kopiert" : "Copied";
      this._render();
    }
  }

  /* Eingaben: waehrend des Tippens nur die Vorschau aktualisieren, beim Verlassen des Felds neu aufbauen */
  _input(ev, done) {
    const el = ev.composedPath()[0];
    // Suche in der Entitaetsliste: nur die Trefferliste neu aufbauen
    if (el?.dataset && "q" in el.dataset) {
      if (done) return;
      this._q = el.value;
      const box = this.shadowRoot.querySelector(".plist");
      if (box && this._block) box.innerHTML = this._pickList(this._block);
      return;
    }
    const k = el?.dataset?.f;
    if (!k) return;
    const card = el.dataset.scope === "card";
    const target = card ? this._cur : this._block;
    if (!target) return;
    if (done) {
      this._hist.push(this._before || JSON.stringify({ cur: this._cur, sel: this._sel }));
      this._before = null;
    } else if (!this._before) this._before = JSON.stringify({ cur: this._cur, sel: this._sel });
    let val = el.value;
    if (["min", "max", "decimals"].includes(k)) {
      val = val.trim() === "" ? undefined : Number(val.replace(",", "."));
      if (val !== undefined && Number.isNaN(val)) return;
    }
    if (k === "columns") val = Number(val);
    // neue Entitaet: Bezeichnung mitziehen, solange sie nicht von Hand geaendert wurde
    if (k === "entity" && done && !card && (!target.label || target.label === this._autoLabel(target.entity))) {
      const lab = this._autoLabel(val);
      if (lab) target.label = lab;
      else delete target.label;
    }
    if (val === undefined || val === "") delete target[k];
    else target[k] = val;
    if (k === "columns") for (const b of this._cur.blocks) b.span = Math.min(b.span || 1, val);
    this._msg = "";
    if (done) this._render();
    else this._updatePreview();
  }

  _yaml() {
    return `type: custom:brunner-design-card\ndesign: ${this._cur.id || (this._de ? "<erst speichern>" : "<save first>")}`;
  }

  _updatePreview() {
    if (!this._pv) return;
    this._pv.setConfig({ type: "custom:brunner-design-card", design_data: JSON.parse(JSON.stringify(this._cur)), _edit: true, _sel: this._sel });
    this._pv.hass = this._hass;
    const st = this.shadowRoot.querySelector("[data-state]");
    if (st) st.textContent = this._stateText();
  }

  _stateText() {
    const de = this._de;
    return this._err ? "" : this._msg && !this._dirty ? this._msg : this._dirty ? (de ? "Ungespeicherte Änderungen" : "Unsaved changes") : "";
  }

  /* Trefferliste fuer die Entitaet eines Bausteins: passende Arten, alle Suchwoerter muessen vorkommen */
  _pickList(b) {
    const de = this._de;
    const dom = b.type === "switch" ? /^(switch|input_boolean)\./ : b.type === "step" ? /^(number|input_number)\./
      : b.type === "pump" || b.type === "flame" ? /^(binary_sensor|switch|input_boolean|sensor)\./ : null;
    const numeric = ["gauge", "bar", "thermo"].includes(b.type);
    const words = String(this._q || "").toLowerCase().split(/\s+/).filter(Boolean);
    const all = this._entityOptions().filter(([e]) => {
      if (dom && !dom.test(e)) return false;
      if (numeric && Number.isNaN(parseFloat(this._hass.states[e]?.state))) return false;
      return true;
    });
    const hits = all.filter(([e, l]) => { const t = `${l} ${e}`.toLowerCase(); return words.every((w) => t.includes(w)); });
    const MAX = 80;
    const fmt = (e) => { const st = this._hass.states[e]; return st ? (this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state) : ""; };
    const rows = hits.slice(0, MAX).map(([e, l]) => `<button data-s="pick" data-v="${esc(e)}" class="${e === b.entity ? "on" : ""}"><b>${esc(l)}</b><small>${esc(e)} · ${esc(fmt(e))}</small></button>`).join("");
    const info = hits.length > MAX
      ? (de ? `${MAX} von ${hits.length} Treffern – weiter tippen zum Eingrenzen` : `${MAX} of ${hits.length} matches – keep typing`)
      : (de ? `${hits.length} Treffer` : `${hits.length} matches`);
    return `<div class="pinfo">${info}</div>${rows || `<div class="pinfo">${de ? "Nichts gefunden." : "Nothing found."}</div>`}`;
  }

  _propsHtml() {
    const de = this._de;
    const b = this._block;
    if (!b) return `<h3>${de ? "Eigenschaften" : "Properties"}</h3><div class="sub">${de ? "Baustein in der Vorschau anklicken." : "Click a block in the preview."}</div>`;
    const kind = DESIGN_KINDS[b.type];
    const f = (key, label, val, extra = "") => `<label class="fill">${label}<input data-f="${key}" value="${esc(val ?? "")}" ${extra}></label>`;
    const s = b.entity ? this._hass.states[b.entity] : null;
    let html = `<h3>${esc(kind?.[de ? 0 : 1] || b.type)}</h3>`;
    if (b.type === "text") {
      html += f("text", "Text", b.text);
      html += `<div><div class="sub">${de ? "Größe" : "Size"}</div><div class="chips">${["s", "m", "l"].map((z) => `<button class="chip ${b.size === z ? "on" : ""}" data-s="size" data-v="${z}">${z.toUpperCase()}</button>`).join("")}</div></div>`;
    } else {
      const cur = this._entityOptions().find(([e]) => e === b.entity);
      html += `<div class="pick"><div class="sub">${de ? "Entität" : "Entity"}</div>
        <div class="pcur">${b.entity ? `<b>${esc(cur?.[1] || s?.attributes?.friendly_name || b.entity)}</b><small>${esc(b.entity)}${s ? ` · ${esc(this._hass.formatEntityState ? this._hass.formatEntityState(s) : s.state)}` : ` · ${de ? "nicht gefunden" : "not found"}`}</small>` : `<small>${de ? "Noch keine gewählt" : "None selected"}</small>`}</div>
        <label class="fill">${de ? "Suchen: Name, Gerät oder Entitäts-ID" : "Search: name, device or entity ID"}<input data-q value="${esc(this._q || "")}" placeholder="${de ? "z. B. Puffer, Außen, Heizkreis 2" : "e.g. buffer, outdoor"}"></label>
        <div class="plist">${this._pickList(b)}</div></div>`;
      html += f("label", de ? "Bezeichnung (leer = Name der Entität)" : "Label (empty = entity name)", b.label);
      html += f("icon", de ? "Symbol (z. B. mdi:fire)" : "Icon (e.g. mdi:fire)", b.icon, 'list="br-icons"');
      if (VALUE_KINDS.includes(b.type)) {
        html += `<div><div class="sub">${de ? "Darstellung" : "Display"}</div><div class="chips">${VALUE_KINDS.map((t) => `<button class="chip ${b.type === t ? "on" : ""}" data-s="kind" data-v="${t}"><ha-icon icon="${DESIGN_KINDS[t][2]}"></ha-icon>${DESIGN_KINDS[t][de ? 0 : 1]}</button>`).join("")}</div></div>`;
        html += `<div class="two">${f("min", "Min", b.min, 'inputmode="decimal"')}${f("max", "Max", b.max, 'inputmode="decimal"')}</div>`;
        html += `<div class="two">${f("decimals", de ? "Nachkommastellen" : "Decimals", b.decimals, 'inputmode="numeric"')}<label class="fill">${de ? "Farbe" : "Color"}<input type="color" data-f="color" value="${esc(/^#[0-9a-f]{6}$/i.test(b.color || "") ? b.color : "#c8102e")}"></label></div>`;
        html += `<div class="sub">${de ? "Alarmgrenzen setzt du über die Glocke an der Kachel (Schwellwert-Helfer)." : "Set alarm limits with the bell on the tile (threshold helper)."}</div>`;
      }
      if (b.type === "pump" || b.type === "flame") {
        const dflt = b.type === "pump" ? BRUNNER.rl : BRUNNER.vl;
        html += `<div class="two">${b.type === "flame" ? f("min", de ? "Flackert ab (Wert)" : "Flickers above (value)", b.min, 'inputmode="decimal"') : f("decimals", de ? "Nachkommastellen" : "Decimals", b.decimals, 'inputmode="numeric"')}<label class="fill">${de ? "Farbe" : "Color"}<input type="color" data-f="color" value="${esc(/^#[0-9a-f]{6}$/i.test(b.color || "") ? b.color : dflt)}"></label></div>`;
        html += `<div class="sub">${b.type === "pump" ? (de ? "Dreht sich, solange die Entität an ist oder einen Wert über 0 meldet." : "Spins while the entity is on or above 0.") : de ? "Flackert, solange der Wert über der Schwelle liegt (leer = über 0) oder die Entität an ist." : "Flickers while the value is above the threshold (empty = above 0) or the entity is on."}</div>`;
      }
    }
    html += `<div><div class="sub">${de ? "Breite (Spalten)" : "Width (columns)"}</div><div class="chips">${Array.from({ length: this._cur.columns }, (_, i) => i + 1).map((n) => `<button class="chip ${b.span === n ? "on" : ""}" data-s="span" data-v="${n}">${n}</button>`).join("")}</div></div>`;
    html += `<div class="acts"><button class="tb" data-s="move" data-v="-1">${de ? "Nach vorne" : "Earlier"}</button><button class="tb" data-s="move" data-v="1">${de ? "Nach hinten" : "Later"}</button>
      <button class="tb" data-s="dup">${de ? "Duplizieren" : "Duplicate"}</button><button class="tb warn" data-s="del">${de ? "Entfernen" : "Remove"}</button></div>`;
    return html;
  }

  _render() {
    if (!this._cur || !this._hass) return;
    const de = this._de;
    const list = [...(DESIGNS.list || [])];
    const W = { phone: ["Handy", "Phone", "390px"], tablet: ["Tablet", "Tablet", "768px"], desktop: ["Desktop", "Desktop", "100%"] };
    const icons = ["mdi:fire", "mdi:thermometer", "mdi:gauge", "mdi:radiator", "mdi:water-boiler", "mdi:solar-power-variant", "mdi:flash", "mdi:grain", "mdi:weather-sunny", "mdi:water-sync", "mdi:home-thermometer", "mdi:fireplace"];
    const focus = this.shadowRoot.activeElement?.dataset?.f;
    this.shadowRoot.innerHTML = `<style>${STUDIO_CSS}</style>
      <div class="top"><ha-menu-button></ha-menu-button><span class="t">Brunner Studio</span>
        <span class="st" data-state>${esc(this._stateText())}</span>${this._err ? `<span class="err">${esc(this._err)}</span>` : ""}
        <button class="tb" data-s="undo" ${this._hist.length ? "" : "disabled"}>${de ? "Rückgängig" : "Undo"}</button>
        <button class="tb pri" data-s="save">${de ? "Speichern" : "Save"}</button></div>
      <div class="body">
        <div class="nav">
          ${list.map((d) => `<button data-s="open" data-v="${esc(d.id)}" class="${d.id === this._cur.id ? "sel" : ""}"><ha-icon icon="${esc(d.icon || "mdi:view-grid-outline")}"></ha-icon>${esc(d.title || d.id)}${d.id === this._cur.id && this._dirty ? '<span class="dot"></span>' : ""}</button>`).join("")}
          ${!this._cur.id ? `<button class="sel"><ha-icon icon="mdi:view-grid-plus-outline"></ha-icon>${esc(this._cur.title || "")}<span class="dot"></span></button>` : ""}
          <button class="new" data-s="new"><ha-icon icon="mdi:plus"></ha-icon>${de ? "Neue Karte" : "New card"}</button>
        </div>
        <div class="main">
          <div class="row">
            <label class="fill" style="flex:2 1 220px">${de ? "Titel der Karte" : "Card title"}<input data-scope="card" data-f="title" value="${esc(this._cur.title || "")}"></label>
            <label class="fill" style="flex:1 1 150px">${de ? "Symbol" : "Icon"}<input data-scope="card" data-f="icon" list="br-icons" value="${esc(this._cur.icon || "")}" placeholder="mdi:…"></label>
            <label class="fill" style="flex:0 1 110px">${de ? "Spalten" : "Columns"}<select data-scope="card" data-f="columns">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === this._cur.columns ? "selected" : ""}>${n}</option>`).join("")}</select></label>
            <div class="chips">${Object.entries(W).map(([k, w]) => `<button class="chip ${this._width === k ? "on" : ""}" data-s="width" data-v="${k}">${w[de ? 0 : 1]}</button>`).join("")}</div>
          </div>
          <div class="chips">${Object.entries(DESIGN_KINDS).map(([k, n]) => `<button class="chip" data-s="add" data-v="${k}"><ha-icon icon="mdi:plus"></ha-icon>${n[de ? 0 : 1]}</button>`).join("")}</div>
          <div class="cols3">
            <div class="prev"><div class="sub" style="align-self:stretch">${de ? "Vorschau mit Live-Werten · Baustein anklicken zum Bearbeiten" : "Live preview · click a block to edit"}</div>
              <div class="frame" style="width:${W[this._width][2]}"></div>
              <div class="card use"><h3>${de ? "In Dashboards verwenden" : "Use in dashboards"}</h3>
                <div class="sub">${de ? "Brunner-Seitenleiste: Expertenmodus › Karte hinzufügen › „Eigene Karte“. Andere Dashboards: Karte hinzufügen › „Brunner eigene Karte“ oder als YAML:" : "Brunner sidebar: expert mode › add card › “Custom card”. Other dashboards: add card › “Brunner custom card” or YAML:"}</div>
                <pre>${esc(this._yaml())}</pre>
                <div class="acts"><button class="tb" data-s="copy" ${this._cur.id ? "" : "disabled"}>${de ? "YAML kopieren" : "Copy YAML"}</button><button class="tb warn" data-s="delcard">${this._cur.id ? (de ? "Karte löschen" : "Delete card") : de ? "Verwerfen" : "Discard"}</button></div>
              </div>
            </div>
            <div class="card props">${this._propsHtml()}</div>
          </div>
        </div>
      </div>
      <datalist id="br-icons">${icons.map((i) => `<option value="${i}"></option>`).join("")}</datalist>`;
    this._menu = this.shadowRoot.querySelector("ha-menu-button");
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    if (!this._pv) this._pv = document.createElement("brunner-design-card");
    this.shadowRoot.querySelector(".frame").appendChild(this._pv);
    this._updatePreview();
    if (focus) this.shadowRoot.querySelector(`[data-f="${focus}"]`)?.focus();
  }
}

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};
define("brunner-anlage-card", BrunnerAnlageCard);
define("brunner-schema-card", BrunnerSchemaCard);
define("brunner-alarm-dialog", BrunnerAlarmDialog);
define("brunner-puffer-card", BrunnerPufferCard);
define("brunner-heizkreis-card", BrunnerHeizkreisCard);
define("brunner-kessel-card", BrunnerKesselCard);
define("brunner-ofen-card", BrunnerOfenCard);
define("brunner-energie-card", BrunnerEnergieCard);
define("brunner-ertraege-card", BrunnerErtraegeCard);
define("brunner-silo-card", BrunnerSiloCard);
define("brunner-silo-dialog", BrunnerSiloDialog);
define("brunner-puffer-dialog", BrunnerPufferDialog);
define("brunner-refill-dialog", BrunnerRefillDialog);
define("brunner-werte-card", BrunnerWerteCard);
define("brunner-bedienung-card", BrunnerBedienungCard);
define("brunner-card-editor", BrunnerCardEditor);
define("ll-strategy-dashboard-brunner", BrunnerDashboardStrategy);
define("brunner-panel", BrunnerPanel);
define("brunner-design-card", BrunnerDesignCard);
define("brunner-design-card-editor", BrunnerDesignCardEditor);
define("brunner-studio", BrunnerStudio);

window.customCards = window.customCards || [];
const _de = String(navigator.language || "de").startsWith("de");
for (const [type, de, en] of [
  ["brunner-anlage-card", "Brunner Anlagenbild", "Brunner system diagram"],
  ["brunner-schema-card", "Brunner Anlagenbild (Brunner-Farben)", "Brunner system diagram (Brunner colours)"],
  ["brunner-puffer-card", "Brunner Pufferspeicher", "Brunner buffer tank"],
  ["brunner-heizkreis-card", "Brunner Heizkreis", "Brunner heating circuit"],
  ["brunner-kessel-card", "Brunner Kessel (Pellet/Scheitholz)", "Brunner boiler (pellet/log)"],
  ["brunner-ofen-card", "Brunner Kaminofen (EOS)", "Brunner stove (EOS)"],
  ["brunner-energie-card", "Brunner Hausenergie (BSH)", "Brunner home energy (BSH)"],
  ["brunner-ertraege-card", "Brunner Erträge", "Brunner yields"],
  ["brunner-silo-card", "Brunner Pelletlager", "Brunner pellet storage"],
  ["brunner-werte-card", "Brunner Werte", "Brunner values"],
  ["brunner-bedienung-card", "Brunner Bedienung", "Brunner controls"],
  ["brunner-design-card", "Brunner eigene Karte (Studio)", "Brunner custom card (Studio)"],
]) {
  if (!window.customCards.some((c) => c.type === type))
    window.customCards.push({ type, name: _de ? de : en, preview: true, description: "Brunner Dashboard"});
}
window.customStrategies = window.customStrategies || [];
if (!window.customStrategies.some((s) => s.type === "brunner"))
  window.customStrategies.push({
    type: "brunner",
    strategyType: "dashboard",
    name: "Brunner Energiemanager",
    description: _de ? "Eine Sicht je Brunner-Gerät, erzeugt aus den Dialogen des Brunner Dashboards" : "One view per Brunner device",
  });

console.info(`%c BRUNNER-DASHBOARD %c ${VERSION} `, "background:#c62828;color:#fff;font-weight:bold", "background:#424242;color:#fff");
