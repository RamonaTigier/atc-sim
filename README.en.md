# Final Vector: Air Traffic Control Strategy

[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)

[Deutsch](README.md) · **English**

> Air traffic control in your browser: guide flights from approach to stand and back into the air.

**Further developed by CAMASS.** Final Vector is based on [atc-sim](https://github.com/starlake4G/atc-sim) by starlake4G, the original author. The [original](https://starlake4G.github.io/atc-sim/) can be played online in Chinese. Changes per version are listed in the [CHANGELOG](CHANGELOG.md) (German).

The 3D view, taxi route planner, airspace sequencing, handoffs and results all share one deterministic simulation state: picture, maps and replay are driven by the same 10 Hz simulation core.

![Final Vector gameplay](docs/screenshot.png)

## A Tribute to starlake4G

> “The King is dead, long live the King!”  
> „Der König ist tot, es lebe der König!“  
> « Le roi est mort, vive le roi ! »
>
> **Bye, bye, Kestrel International. Welcome to Kestrel Airpark, 1T7.**

Kestrel International was never on any map. starlake4G invented it: one runway, six stands and the idea that a browser is enough for a whole control tower. Without it there would be no Final Vector.

Since version 0.3.0 the name leads to a real place, Kestrel Airpark in Texas (FAA code 1T7). Beside its runway, "STARLAKE4G" is written in the grass, and a click takes you to the [original](https://github.com/starlake4G/atc-sim). The old airport stays playable as "Kestrel Classic" in the main menu. Thank you, starlake4G!

## About This Fork

This project is an independently maintained fork of [starlake4G/atc-sim](https://github.com/starlake4G/atc-sim). Its architecture, features and functionality have been modified substantially, and it is developed independently of the upstream project.

The original MIT License and copyright notices are retained.

## Features

- **Full flow**: vectors → ILS approach → landing clearance → vacate → contact Ground → stand; pushback → taxi clearance → hold short → takeoff → handoff to Departure.
- **Safety checks**: runway occupancy, reserved landings, wake separation and departure window margin. Invalid clearances are intercepted with a clear reason.
- **Runway plan with comparison**: drag arrivals and departures into order and compare expected occupancy and delay. Swaps of flights without a clearance can be previewed without side effects.
- **Operational events**: runway inspections and gusts are announced. Inspections can be moved into a traffic gap. Crosswind limits depend on runway direction and aircraft type.
- **Four real airfields**: Kestrel Airpark in Texas (K1T7), a residential airpark with hangars along the taxiway, and Schwarze Heide (EDLD) with its buildings, operations on 08 and 26, a traffic circuit, light aircraft, winch-launched gliders, helicopters and parachutists. Also Essen-Mülheim (EDLE) with runway 06/24 and Siegerland (EDGS) with runway 13/31. Opening hours, prior permission and noise abatement matter.
- **Your own scenario**: in the open sector you set airport, time, traffic, wind and visibility yourself. The same code gives the same schedule.
- **Loads and runway length**: passengers, freight, mail and fuel are drawn for every flight. Weight, temperature, wind and surface decide how much runway an aircraft needs. Boarding may be quick or slow.
- **Credits**: the main menu lists all people, services and licenses.
- **Current weather**: Your own scenario can use the latest measurement near the airfield. The game asks the weather service for it, which sees your IP address like any website.
- **Kestrel Classic**: the fictional airport of the original game has its own menu entry with its lessons and shifts.
- **18 shifts and seeded challenges on every airfield**: from a first landing and a dense 14-minute short shift to traffic waves and three arrival streams. The same seed gives the same schedule, best results are stored per seed and rules version.
- **Accessibility**: dark, light and high contrast colours, text up to 150 %, less motion, keyboard operation, radio for screen readers. [Status and limits](docs/BARRIEREFREIHEIT.md) (German).
- **Saved games**: running shifts are saved automatically and continue at exactly the same point. Download everything as a file to back it up or move it to another computer.
- **Results and replay**: rated by volume, safety and delay, with delay causes per flight. Every action can be stepped through and exported as JSON.
- **Two modes**: "Assisted" handles routine taxiing, "Standard" leaves everything to you.
- **Radio you can hear**: controller and crews speak German or English, with clicks and noise. Pick your own voice in the options; every aircraft keeps its own.
- **Radio by airport size**: info airfield without clearances, small tower on one frequency, regional or international with delivery, plus ATIS. Frequencies are part of the airport data.
- **Airport soundscape**: engines depend on type, thrust and distance, plus birds, apron, crickets and wind to match the camera height. Everything is synthesized in the browser, without audio files.
- **Tower view and weather**: the view follows the selected aircraft; look around and zoom as with binoculars, with haze, fog and rain. Poor visibility affects the game, too: it decides who may land and how early you have to issue clearances.
- **Two languages**: German is the default, English can be selected in the options.
- **Data-driven content**: airports and shifts are plain data files, see the [content guide](docs/CONTENT-GUIDE.md) (German).
- **Import real airfields**: one command fetches runways, taxiways, buildings, frequencies and beacons of an airport from open sources, see [Importing an airfield](#importing-an-airfield).

## Quick start

Requires Node.js 20.19+ or 22.12+.

```bash
git clone https://github.com/RamonaTigier/atc-sim.git
cd atc-sim/atc-sim
npm install
npm run dev        # http://localhost:5173
```

On Windows you can also run `Start_ATC-Sim.ps1` in the main folder. It opens a menu (German) for playing, testing, building and airfield data. Enter starts the game, missing packages are installed automatically. `.\Start_ATC-Sim.ps1 -Aktion Spiel` starts it without the menu.

The dev server is only reachable from your own computer. To test on a phone or another PC in your own Wi-Fi, run `npm run dev:lan` and open `http://<your-ip>:5173` there (on Windows, allow node.exe on private networks). Do not use it on networks you do not trust.

```bash
npm run build      # type check + output to atc-sim/dist/
npm run preview    # preview the build locally
```

## Tests

```bash
npm run accept     # type check + all logic suites, no browser needed
npm run ui:test    # browser tests, needs Chrome/Edge; start npm run dev in a second terminal first
```

The individual suites and browser tests are described in [atc-sim/README.md](atc-sim/README.md) (German).

## Importing an airfield

Items 9 and 10 in the menu of `Start_ATC-Sim.ps1`, or two commands in the `atc-sim/` folder, shown here for Schwarze Heide (EDLD):

```bash
npm run airport:fetch -- --icao edld
npm run airport:import -- ../../atc-sim-json/edld/osm.geojson scripts/airports/edld.profile.json src/data/airports/edld.json
```

1. `airport:fetch` loads basic data from [OurAirports](https://ourairports.com/data/) (public domain) and the map from [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL 1.0). The result goes to `atc-sim-json/` next to the repository, not into it.
2. `airport:import` combines the map with a profile and writes the airport file of the game.

The profile holds what no map knows: taxi directions, stands, arrival and departure points and radio. Every new airfield needs one. Names, addresses and phone numbers from the map are not stored. Both commands ask before replacing existing files and keep the old state in `atc-sim-json/_backup/`. The data is meant for the game only, not for real aviation. All options are listed in the [content guide](docs/CONTENT-GUIDE.md), section 1.8 (German).

## Controls

| Input | Effect |
|---|---|
| Click an aircraft / label / the list on the right | Select a flight |
| E / N | Issue the highlighted clearance / select the next open request |
| Space · 1 / 2 / 4 | Pause / time acceleration |
| A / S / D / F | Tower / follow / top view / overview |
| G | While following: camera turns along or not |
| H | Help |
| Options → Keyboard | Change every key, choose QWERTZ, QWERTY or AZERTY |
| V | Step through the monitors: all, ground, radar, traffic, none |
| R | Show or hide the radio |
| Wheel / drag | Zoom / orbit |

## Architecture

```
atc-sim/src/sim/     pure simulation: fixed 10 Hz step, deterministic, must not import three/react
atc-sim/src/data/    airport and shift data
atc-sim/src/content/ own content by CAMASS, not under MIT
atc-sim/src/i18n/    all text: de.ts (template) and en.ts
atc-sim/src/views/   three.js 3D scene
atc-sim/src/ui/      React interface
atc-sim/scripts/     tests, screenshot scripts and airfield import
docs/                design documents, roadmap and competitor research (German)
```

Simulation, rendering and interface are strictly separated. Live play, fast-forward and replay share one simulation path, so a replay reproduces every action of a shift exactly. Built with Vite, React 19, three.js and TypeScript (strict).

## Security

Please report vulnerabilities privately, see [SECURITY.md](SECURITY.md).

## License

The code is under the [MIT License](LICENSE). The title picture, the name and logo "Final Vector" and the shifts at the German airfields belong to CAMASS, [all rights reserved](atc-sim/src/content/LICENSE.md) (German, summary in LICENSE). Your own version of the game needs its own content and its own name.

- Original project [atc-sim](https://github.com/starlake4G/atc-sim): © 2026 starlake4G
- Further development as Final Vector: © 2026 CAMASS
- Map data of the airfields Schwarze Heide, Essen-Mülheim, Siegerland and Kestrel Airpark: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), see [airport data license](atc-sim/src/data/airports/LICENSE.md) (German)
- Current weather: source [Deutscher Wetterdienst](https://www.dwd.de/copyright), loaded through [Bright Sky](https://brightsky.dev/), values converted and rounded. For the USA the [National Weather Service](https://www.weather.gov/). Measurements are loaded while playing and are not part of the repository.

All notices and the license text must be kept in every copy. A build therefore includes them as `LICENSE.txt`, and the library licenses as `THIRD-PARTY-LICENSES.md`.
