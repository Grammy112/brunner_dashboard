# Brunner Dashboard

Seitenleiste, Karten und Dashboard-Strategie für die Brunner-Modbus-Integration: Anlagenbild, Heizkreise, Puffer, Kessel, Ofen, Energie, Alarmgrenzen und alle Schalter.

## Installation über HACS

1. Home Assistant › **HACS** (Marketplace) › ⋮ › **Benutzerdefinierte Repositorys**.
2. Repository `https://github.com/Grammy112/brunner_dashboard`, Typ **Integration**, hinzufügen.
3. **Brunner Dashboard** suchen › **Installieren** › Home Assistant neu starten.

Updates erscheinen danach unter Einstellungen › Updates und werden dort mit einem Klick installiert.
Ältere Version: HACS › Brunner Dashboard › ⋮ › „Andere Version installieren“.

## Einrichtung

Zuerst [Brunner Modbus](https://github.com/Grammy112/brunner_modbus) über HACS installieren und einrichten. Dann Einstellungen › Geräte & Dienste › Integration hinzufügen › **Brunner Dashboard**. Die Seitenleiste „Brunner“ erscheint.

## Neue Version veröffentlichen

1. `version` in `custom_components/brunner_dashboard/manifest.json` erhöhen.
2. Commit, Tag `vX.Y.Z` setzen und pushen (`git tag v1.2.3 && git push --tags`).
3. Die GitHub-Action erstellt das Release, HACS meldet das Update.

# Änderungen

Zweite Integration zu *Brunner Modbus*: Sie baut aus den Brunner-Entitäten (oder beliebigen anderen)
Dashboards je Gerät. Alles wird in Home-Assistant-Dialogen eingerichtet, YAML ist optional.

## Einrichtung (nur Dialoge)

1. Ordner `custom_components/brunner_dashboard` nach `/config/custom_components/` kopieren, HA neu starten.
2. **Einstellungen › Geräte & Dienste › Integration hinzufügen › Brunner Dashboard**:
   Seitenleiste ja/nein, Titel, Symbol, Verlaufszeitraum.
3. In der Integration **Gerät hinzufügen** (beliebig oft):
   * Gerätetyp: Heizzentrale BHZ 3.0 · Hausenergie (BSH) · Kaminofen (EOS) · Kessel (BPH/BSV/Pelletikum/Scheitikum)
   * Vorbelegung: welches Gerät aus *Brunner Modbus* (bei EOS z. B. EOS 7/8 #1/#2/#3)
   * Zuordnung: ein Feld je Platz im Dashboard (Puffer oben, Vorlauf IST, Pumpe, Brennraum …),
     in Abschnitte gegliedert und aus *Brunner Modbus* vorbelegt. Jedes Feld lässt sich auf eine
     andere Entität ändern oder leeren (leer = im Dashboard ausgeblendet). Unter
     **Weitere Entitäten** kommen beliebige Zusatzwerte dazu.
4. Ändern: am Gerät **⋮ › Zuordnung ändern**. Neue Register aus *Brunner Modbus* werden dabei
   vorgeschlagen, bewusst geleerte Felder bleiben leer.

## Was angezeigt wird

* **Seitenleiste „Brunner“**: Übersicht plus eine Seite je Gerät.
* **Karten** (im Karten-Auswahldialog unter „Brunner …“, jeweils mit visuellem Editor):

| Karte | Inhalt |
|---|---|
| `custom:brunner-anlage-card` | Anlagenbild: Erzeuger → Puffer (Farbverlauf nach Temperatur) → Heizkreise/Warmwasser, aktive Wege rot animiert |
| `custom:brunner-puffer-card` | Pufferspeicher mit Schichtung, Ø, Kessel/WW |
| `custom:brunner-heizkreis-card` | Vorlauf IST/SOLL, Rücklauf, Spreizung, Pumpe, Leistung; **Heizkreis ein/aus, wärmer/kälter, Sommer ab** bedienbar |
| `custom:brunner-kessel-card` | Kessel (BPH, Pelletikum: Pelletbehälter + Flamme; BSV, Scheitikum: Scheite) mit Puffer, Heizkreisen, WW, Pufferladung in %, Pellets, Nachlege-Hinweis |
| `custom:brunner-bedienung-card` | Schreibende Register im Brunner-Stil: Heizkreis ein/aus (Kippschalter), wärmer/kälter (−5…+5 K mit Skala), Sommer ab, Zirkulation (Taster), PV-Sperre. Optional `roles: [...]` zum Eingrenzen. Ohne Schreibfreigabe gesperrt dargestellt |
| `custom:brunner-ofen-card` | Kaminofen mit Flamme nach Brennraumtemperatur, Stufenleiste 1–5, Tür, Batterie, Abbrände |
| `custom:brunner-energie-card` | Energiefluss PV/Netz → Haus → Wärmepumpe, E-Stab, E-Auto (kW und kWh heute) |
| `custom:brunner-ertraege-card` | Erträge/Verbräuche je Zeitraum (heute … Jahr) bzw. Pelletverbrauch |
| `custom:brunner-werte-card` | alle Werte eines Abschnitts, mit Bedienung für Schalter/Zahlen |

* **Dashboard-Strategie** für ein normales Dashboard, das sich selbst aufbaut:

```yaml
strategy:
  type: custom:brunner
  devices: []          # optional: nur diese Geräte (ID oder Name)
  overview: true
  history_hours: 24
```

## YAML für Fortgeschrittene

Jede Karte versteht zusätzlich `entities:` und überschreibt damit die Zuordnung aus dem Dialog:

```yaml
type: custom:brunner-heizkreis-card
device: Heizzentrale BHZ 3.0
circuit: 2
title: Fußbodenheizung
entities:
  hk2_vl: sensor.mein_eigener_vorlauffuehler
```

Rollennamen stehen in `roles.py` (z. B. `puffer_oben`, `hk1_shift`, `brennraum`, `pv_heute`).

## Bedienen (schreibende Register)

Schalter und Zahlen erscheinen nur, wenn *Brunner Modbus* schreiben darf: Server-Passwort in der
Integration hinterlegt **und** `BR_WRITE=1` im Brunner Modbus Server. Sonst zeigen die Karten die
Werte nur an und weisen darauf hin.

## Layout

Seitenleiste und Strategie zeigen die Karten über die volle Breite (Strategie: Panel-Ansicht mit vertikalem Stapel,
`full_width: false` für das alte Raster). Ab etwa 820 px Kartenbreite stehen Grafik und Kennzahlen/Bedienung nebeneinander.
Schaltet der Brunner Modbus Server das Schreiben frei (BR_WRITE=1), werden aus den Sensoren Schalter und Zahlen –
das Dashboard nimmt automatisch die aktive Entität (gleiche eindeutige ID), ohne neue Zuordnung.

## Nur Geräte mit Werten (ab 1.9.0)

Seitenleiste und Strategie zeigen nur Geräte, für die mindestens eine eigene Entität einen Wert liefert
(Werte, die ein Gerät von einem anderen leiht, z. B. die Heizkreis-Pumpen der BHZ am Kessel, zählen nicht), und
in einem Gerät nur Karten mit Werten. Kommen Werte später dazu (oder fallen weg), baut sich die
Seite von selbst um. Im Expertenmodus lassen sich Geräte ohne Werte trotzdem einblenden
(Strategie: `show_empty: true`).

## Brunner Studio 1.15.2

- Neue Entitätsauswahl: Suchfeld mit Trefferliste statt Eingabefeld mit Vorschlägen. Vorher zeigte der Browser nur
  Einträge passend zum bereits eingetragenen Wert, also meist nur einen.
- Die Liste zeigt nur passende Entitäten: Schalter beim Schalter, Stellwerte beim Stellwert, Zahlenwerte bei Tacho,
  Balken und Thermometer. Mehrere Suchwörter möglich (z. B. „heizkreis 2 vorlauf“).

## Brunner Studio 1.15.1

- Knopf „Speichern“ im hellen Design wieder sichtbar.
- Neue Bausteine schlagen jeweils einen noch nicht verwendeten, passenden Brunner-Wert vor.
- Bezeichnung automatisch kurz („Außen“ statt „Heizzentrale BHZ 3.0 Wetter (außen)“), solange nicht von Hand geändert.

## Brunner Studio: eigene Karten gestalten (ab 1.15.0)

- Neuer Menüpunkt **Brunner Studio** in der Seitenleiste (nur Administratoren).
- Karten aus Bausteinen bauen: **Kachel, Tacho, Balken, Thermometer, Schalter, Stellwert, Überschrift**.
  Je Baustein Entität, Bezeichnung, Symbol, Bereich (Min/Max), Nachkommastellen, Farbe und Breite in Spalten.
- Beliebige Home-Assistant-Entitäten möglich, nicht nur Brunner-Werte (Auswahl: Brunner-Werte als „Gerät › Wert“ zuerst).
- Vorschau mit Live-Werten in Handy-, Tablet- und Desktop-Breite; Baustein anklicken zum Bearbeiten; Rückgängig.
- Gespeichert in `.storage/brunner_dashboard.designs`, für alle Browser und Handys gleich.
- Verwenden: Brunner-Seitenleiste › Expertenmodus › Karte hinzufügen › „Eigene Karte: …“, oder in jedem Dashboard
  die Karte „Brunner eigene Karte (Studio)“ bzw. YAML `type: custom:brunner-design-card` mit `design: <ID>`.
- Alarmglocken, Schalter und Stellwerte funktionieren wie in den fertigen Brunner-Karten.

## Pufferspeicher einrichten: Anzahl, Größe, Anschluss (ab 1.17.0)

Über das Zahnrad im Kopf der Puffer-, Anlagen-, Anlagenbild- und Kessel-Karte (nur für Administratoren) lässt sich die Pufferausstattung auswählen:

- **Anzahl:** 1, 2 oder 3 Pufferspeicher
- **Größe je Speicher:** Brunner-Systemspeicher 750, 1000, 1500 oder 2000 l, oder eine eigene Größe. Weitere Speicher übernehmen die Größe des Systemspeichers (Brunner: Standardspeicher gleicher Größe), lassen sich aber ändern.
- **Anschluss:** kommunizierend (Brunner: bis 2 Speicher), Sternschaltung oder Tichelmann (ab 3 Speichern)
- **Fühler weiterer Speicher (optional):** eigene Temperatursensoren für oben/mitte/unten. Ohne eigene Fühler gelten die Werte des Systemspeichers; der Speicher wird dann gestrichelt gezeichnet.
- **Ladezustand:** Temperatur für „leer“ und „voll“ (Standard 30 °C und 85 °C)

Die Karten zeigen danach den Wärmeinhalt in kWh (z. B. „61 von 128 kWh“), berechnet aus Volumen und Mitteltemperatur (1,163 Wh je Liter und Kelvin). Die Puffer-Karte zeichnet alle Speicher nebeneinander mit ihren Verbindungen, die übrigen Bilder deuten weitere Speicher hinter dem Hauptspeicher an. Die Einstellung gilt für alle Geräte mit denselben Pufferfühlern und lässt sich im Dialog zurücksetzen.

## 1.16.2

- Die Darstellung „Brunner-Farben“ wirkt jetzt auch auf die Kessel-Karte (BPH Pelletheizung, Scheitholzkessel). Kessel und Heizkreise sind dort mit Vorlauf- und Rücklaufleitung verbunden, Warmwasser orange/blau, mit laufenden Flusspunkten; Puffer und Kacheln nutzen den Brunner-Verlauf.

## Darstellung je Karte: Standard oder Brunner-Farben (ab 1.16.1)

Jede Brunner-Karte kann jetzt zwischen zwei Darstellungen wechseln:

- **Standard (Home Assistant):** wie bisher.
- **Brunner-Farben:** Farben des Brunner-Hydraulikschemas. Das Anlagenbild zeichnet Vorlauf weinrot und Rücklauf dunkelblau mit laufenden Flusspunkten, die Kacheln daneben bleiben. Puffer und alle Temperaturen nutzen den Brunner-Verlauf von Blau über Violett nach Rot, Schalter und Akzente das Brunner-Rot.

So stellst du es ein (Expertenmodus im Brunner-Panel):

- **Eine Karte:** Pinsel-Symbol an der Karte („Karte gestalten“) → „Darstellung“. Zur Wahl stehen „wie Design für alle Karten“, „Standard (Home Assistant)“ und „Brunner-Farben“.
- **Alle Karten:** „Design für alle Karten“ → „Darstellung“.

Die Vorschau wechselt sofort, gespeichert wird mit „Übernehmen“. In normalen Dashboards geht es per YAML mit `look: brunner` an jeder Brunner-Karte.

Außerdem: Im Anlagenbild in Brunner-Farben laufen die Leitungen jetzt bis unter den Puffer und schließen auch an dessen Rundung sauber an.

## Anlagenbild in Brunner-Farben und neue Studio-Bausteine (ab 1.16.0)

**Neue Karte `custom:brunner-schema-card` – „Brunner Anlagenbild (Brunner-Farben)“**

Die Karte zeigt dieselben Werte wie das bisherige Anlagenbild, aufgebaut wie Home Assistant und gezeichnet in den Farben des Brunner-Hydraulikschemas:

- Vorlauf weinrot `#a50021`, Rücklauf dunkelblau `#1f477d`, Warmwasser orange `#ea700d`, Kaltwasser blau `#0070c0`, Solar gelb `#ffc000`.
- Der Puffer zeigt den Brunner-Verlauf von Rot über Violett nach Blau, eingefärbt nach den echten Schichttemperaturen.
- Weiße Punkte laufen auf den Leitungen, solange Wärme fließt. Pumpen drehen sich, solange sie laufen. Flammen von Kachelofen und Kessel flackern im Betrieb.
- Abgeschaltete Kreise werden blass dargestellt. Ein Druck unter 1,0 bar oder über 2,5 bar erscheint rot.
- Unten steht klein „Selfmade für Home Assistant · Farben nach dem Brunner-Hydraulikschema“. Mit `hide_note: true` blendest du den Hinweis aus.
- Wer die Animationen im Betriebssystem reduziert hat, sieht die Karte ohne Bewegung.

```yaml
type: custom:brunner-schema-card
device: <ID der Heizzentrale>   # optional, sonst die erste Heizzentrale
title: Anlage                   # optional
hide_note: false                # optional
```

Im Brunner-Panel findest du die Karte unter „Karte hinzufügen“ als „Brunner Anlagenbild (Brunner-Farben)“.

**Neue Bausteine in Brunner Studio**

- **Pumpe:** dreht sich, solange die Entität an ist oder einen Wert über 0 meldet. Standardfarbe Rücklauf-Blau.
- **Flamme:** flackert, solange der Wert über der Schwelle liegt (Feld „Flackert ab“, leer = über 0) oder die Entität an ist. Standardfarbe Vorlauf-Rot.

Beide Bausteine schlagen beim Hinzufügen passende Brunner-Werte vor (Pumpen bzw. Brennraum, Leistung, Kessel). Die Farbe ist frei wählbar.

Die Brunner-Farben dienen nur der Wiedererkennung. Dies ist kein offizielles Produkt der Firma Brunner.

## Installation und Updates über HACS (ab 1.14.0)

- Installation und Updates laufen über HACS (Marketplace › Benutzerdefinierte Repositorys), siehe README des Repositorys.
- Der eigene Update-Weg aus 1.13 (ZIP-Upload, Update-Quelle) ist wieder entfernt; Rückweg über HACS „Andere Version installieren“.

## Alle Schalter dynamisch (ab 1.12.0)

- Das Dashboard holt je Gerät **alle** Schalter und Stellwerte aus Brunner Modbus (über die Entitätsregistrierung,
  Gruppe aus der eindeutigen ID), nicht nur die mit fester Rolle. Deaktivierte Entitäten bleiben außen vor.
- Zustand und Schalterstellung kommen immer aus der Entität der Integration. Diese rechnet den Rohwert je Register
  richtig um (Heizkreis ein/aus: 0 = Ein; PV-Sperre, Zirkulation: 1 = Ein).
- Übersicht: neben dem Anlagenbild eine Karte „Schalter · <Heizzentrale>“ mit allen Schaltern des Geräts.
- Geräteansicht: Bedienelemente ohne Rolle erscheinen in der Bedienungskarte unter „Weitere Bedienelemente“
  (Beschriftung aus dem Entitätsnamen ohne Gerätenamen). Gibt es keine Bedienungskarte, wird eine angelegt.
- Kartenoptionen: `switches: "all"` (alle Schalter eines Geräts), `extra: false` (keine weiteren Bedienelemente).

## Kachelgröße (ab 1.11.0)

- Die Kacheln wachsen mit ihrer Breite: Symbol, Wert, Bezeichnung und Anzeige werden in breiten bzw. hohen Kacheln
  deutlich größer (z. B. Wert bei 225 px Kachelbreite rund 30 statt 19 px).
- Expertenmodus › „Design für alle Karten“ oder „Karte gestalten“: neuer Regler **Kachelgröße** (70–200 %).
- Expertenmodus › „Karte gestalten“ › **Einzelne Kacheln**: Größe je Kachel (75–200 %), zusätzlich zur Kachelgröße.
  Gespeichert in der Gestaltung als `style.tile_sizes`, z. B. `{"druck": 150}`.
- Farbvorlagen (Brunner, Dunkel, …) lassen Kachelgrößen unverändert.

## Responsive geprüft (ab 1.10.2)

Geprüft in 375, 768, 1280 und 1920 px Breite (Seitenüberlauf, Inhalte außerhalb der Karten, abgeschnittene Werte,
überlappende Kacheln, zu kleine Schrift, zu kleine Trefferflächen auf Touchgeräten). Geändert:

- Reiterleiste: Passen nicht alle Beschriftungen hinein, zeigen nicht gewählte Reiter nur ihr Symbol (Name als Tooltip).
  Der gewählte Reiter behält seinen Namen und wird in den sichtbaren Bereich geschoben.
- Touchgeräte: Glocke und Chips (Zeiträume, Pumpen, Ofenwerte) haben mindestens 34–36 px Trefferfläche.
- Kessel-Karte: Bei zu wenig Platz 2 statt 3 Kacheln nebeneinander, eine übrige Kachel über die volle Breite.
- Kacheln: Anzeige neben dem Text schon ab 260 px Kachelbreite (vorher 300 px).

## Lesbarere Kacheln (ab 1.10.1)

Die Kacheln richten sich nach ihrer eigenen Breite statt nach der Karte: Ab etwa 300 px stehen Symbol, Text und
Anzeige nebeneinander, darunter rutscht die Anzeige unter den Text, sehr schmal steht alles untereinander.
Werte brechen nicht mehr um, Kacheln der Kessel-Karte sind linksbündig, und zu eng stehende Beschriftungen
an Balken entfallen (z. B. „2040“ am Pelletlager).

## Alarmgrenzen an den Kacheln (ab 1.10.0)

Kacheln mit einem Messwert (Außen, Druck, Kessel, Rücklauf, Pellets im Lager …) haben neben der Bezeichnung
eine Glocke. Administratoren legen darüber eine untere und/oder obere Grenze mit Hysterese fest.

- Gespeichert wird jede Grenze als **Schwellwert-Helfer** von Home Assistant
  (Einstellungen › Geräte & Dienste › Helfer). Das Dashboard selbst speichert nichts dazu.
- Der Binärsensor des Helfers ist **an**, solange der Wert außerhalb der Grenzen liegt.
  Darauf reagieren Automationen (Auslöser „Zustand“ → an), z. B. mit einer Push-Nachricht.
- Im Dashboard: graue Glocke = keine Grenze, rote Glocke = Grenze gesetzt, wackelnde Glocke und
  rot umrandete Kachel = Alarm ausgelöst. Die Grenzen erscheinen als rote Striche in Tacho, Balken und Thermometer.
- Auch Schwellwert-Helfer, die von Hand in HA für denselben Sensor angelegt wurden, werden angezeigt.
- Benutzer ohne Administratorrechte sehen nur gesetzte Grenzen und den Alarmzustand.
- Abschalten für eine Karte: `alarms: false` in der Kartenkonfiguration.
- Neue WebSocket-Befehle: `brunner_dashboard/alarms`, `alarm_set`, `alarm_delete` (die letzten beiden nur für Administratoren;
  gelöscht werden können nur Schwellwert-Helfer).

## Rahmen entlang der Rundung (ab 1.9.4)

Der farbige Streifen aktiver Erzeuger und Verbraucher im Anlagenbild folgt jetzt der Rundung der Box
als Klammer an der Außenkante, statt als gerader Balken.

## Kacheln mit Symbolen, Wärmeerzeuger mit Namen (ab 1.9.3)

Die Kennzahl-Kacheln haben ein Symbol und eine kleine Anzeige: Halbkreis für Pufferladung und Autarkie,
Tacho mit Zonen für den Anlagendruck (unter 1,0 und über 2,5 bar rot, 1,0–1,3 und 2,2–2,5 bar gelb),
Balken mit Schwellen für Verbrauch (3 und 6 kW), Thermometer für Temperaturen.
Im Anlagenbild heißt „Wärmeerzeuger 1“ wie der Kessel, der per Modbus antwortet (z. B. „BPH Pelletheizung“,
darunter „Erzeuger 1 · Pellets“). Die Heizzentrale selbst meldet keinen Typ. Antworten mehrere Kessel,
bleibt es bei „Wärmeerzeuger 1“; festlegen lässt es sich mit `generator: <Name>` in der Kartenkonfiguration
(Expertenmodus › Karte gestalten › JSON).

## Übersicht mit Links (ab 1.9.2)

Jede Karte der Übersicht hat oben rechts „Details“ und öffnet damit den Reiter des Geräts. Die Links
folgen den gerade angezeigten Geräten. Im Lovelace-Dashboard mit der Strategie öffnet der Link die Sicht
des Geräts. In eigenen Karten geht das mit `link: <Pfad der Sicht>`.

## Expertenmodus (ab 1.9.0, nur Administratoren)

Das Paletten-Symbol oben rechts in der Seitenleiste schaltet den Expertenmodus ein. Dann hat jede Karte
eine Leiste zum Verschieben, für die Breite (1/1 bis 1/4), zum Aus- und Einblenden und zum Gestalten:

- **Design für alle Karten:** Vorlagen (Brunner, Dunkel, Hell & ruhig, Holz & Feuer, Ozean), Farben für
  Akzent, Auswahl, Kartenhintergrund (auch Verlauf), Kacheln, Text, Linien, Symbole, Rahmen,
  Seitenhintergrund und die Temperaturfarben der Grafiken; Eckenradius, Rahmen, Innenabstand,
  Schriftgröße, Schatten.
- **Karte gestalten:** dieselben Einstellungen nur für diese Karte, dazu Titel, Symbol und die
  Kartenkonfiguration als JSON (geänderte Felder überschreiben die Vorgabe).
- **Karte hinzufügen:** beliebige Home-Assistant-Karte als JSON, mit Vorlagen (Notiz, Verlauf,
  Entitäten, Tacho, Brunner-Karten).
- **Export / Import:** gesamte Gestaltung als JSON sichern und zurückspielen.

Gespeichert wird in Home Assistant (`.storage/brunner_dashboard.layout`), also für alle Browser und
Handys gleich. Gilt für die Seitenleiste, nicht für selbst gebaute Lovelace-Dashboards.

## Pelletlager (ab 1.4.0)

Der Energiemanager meldet nur verbrauchte Pellets, keinen Füllstand. Für jeden Pelletkessel (BPH,
Pelletikum) legt das Dashboard deshalb den Sensor **„… Pelletlager“** (kg) an. Er zählt ab der
letzten Befüllung den Verbrauch aus dem Jahreszähler (sonst „Pellets heute“) mit und übersteht
Neustarts.

- Karte **Pelletlager** (`custom:brunner-silo-card`), ab 1.5.0 nach den Brunner-Bauformen mit
  Pellet-Maulwurf (saugt von oben, es bildet sich ein Krater in der Mitte, rund 6 kg/min):
  - **Maulwurftank**: Gewebetank im Stahlgestell, Größe Small/Medium/Large × 170–220 cm. Das
    Fassungsvermögen (2,9–7,2 t) kommt aus dem Datenblatt.
  - **Kellerlager** (ab 1.6.0 mit eigenem Dialogschritt): Länge, Breite, Raumhöhe, max. Füllhöhe
    (leer = Raumhöhe − 30 cm), Schrägböden je Seite (links, rechts, vorne, hinten) mit Breite am
    Boden und Neigung, Schüttdichte (Vorgabe 650 kg/m³). Daraus berechnet der Dialog Volumen und
    Fassungsvermögen (Quader minus Schrägen, Eckenüberlappung berücksichtigt); im letzten Schritt
    lässt sich der Wert von Hand ändern. Die Karte zeichnet den Raum in echten Proportionen mit
    Grundriss.
  - Dazu Füllstandsanzeige mit Warnmarke, Reichweite in Tagen, Verbrauch in kg und 15-kg-Säcken
    sowie die Laufzeit des Maulwurfs pro Tag.
- **Nachgefüllt** trägt eine Lieferung ein (Menge kommt zum Bestand dazu), **Bestand korrigieren**
  setzt den Bestand. Beides gibt es auch als Dienste `brunner_dashboard.pellets_nachgefuellt`
  (`menge`) und `brunner_dashboard.pellets_bestand` (`bestand`), z. B. für Automationen.
- Einrichten (ab 1.7.0): **Zahnrad auf der Karte Pelletlager** öffnet den Dialog „Pelletlager
  einrichten“ mit den Knöpfen Abbrechen, Zurück und Weiter/Speichern. Beim Kellerlager rechnen
  Volumen und Fassungsvermögen beim Tippen mit, die Zeichnung zeigt das Ergebnis sofort; das
  Fassungsvermögen lässt sich daneben von Hand ändern. Ab 1.8.0 zusätzlich über den Knopf
  **Lager einrichten**; Speichern dürfen nur Administratoren. Dasselbe geht
  weiterhin unter **Gerät › Zuordnung ändern › Pelletlager** (Einrichtungsdialog von Home Assistant).
- Lieferung eintragen (ab 1.8.0): **Nachgefüllt** öffnet einen Dialog mit Menge (Schnellwahl bis
  „Voll“), Lieferdatum (Kalender), Pelletpreis €/t, Einblaspauschale, weiteren Nebenkosten und
  Mehrwertsteuer (Preise brutto oder netto). Rechts entsteht live die Rechnung: Gesamtbetrag,
  €/t inklusive allem, ct/kWh und der Lagerstand danach. Die letzten Preise werden beim nächsten Mal
  vorgeschlagen; die letzten 30 Lieferungen stehen im Attribut `lieferungen` des Lager-Sensors.
  Der Dienst `pellets_nachgefuellt` kennt dafür die Felder `datum`, `preis_pro_t`,
  `einblaspauschale`, `nebenkosten`, `mwst_satz`, `preise_brutto` und `kosten`.
- Überfüllung (ab 1.8.2): Mehr als das Fassungsvermögen wird nicht angenommen. Der Nachfüll-Dialog
  schlägt höchstens den freien Platz vor, sperrt „Lieferung speichern“ bei zu großer Menge und bietet
  „Menge begrenzen“ an; „Bestand korrigieren“ lehnt Werte über dem Fassungsvermögen ab. Auch die
  Dienste `pellets_nachgefuellt` und `pellets_bestand` melden dann einen Fehler (z. B. in
  Automationen). Stimmt das Fassungsvermögen nicht, unter „Lager einrichten“ anpassen.
- Die Zeichnung des Lagers füllt die linke Spalte der Karte (ab 1.8.1 deutlich größer). Beim
  Kellerlager steht der Grundriss links neben dem Schnitt; auf schmalen Karten (Handy) rutscht er
  unter den Schnitt, damit der Schnitt die volle Breite bekommt.

Am Kessel zeigt die Grafik die Pumpen von Heizkreis 1, 2 und Warmwasser. Der Kessel selbst meldet
keine Pumpen; sie werden aus der Heizzentrale vorbelegt und lassen sich im Dialog ändern.
