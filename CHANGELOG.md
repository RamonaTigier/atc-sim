# Changelog

Versions follow Major.Minor.Patch. Since 0.3.0 every new version raises only the patch number. The current number is in `atc-sim/package.json`.

## 0.3.13

- Changed: The game is now called **Runway Vacated: Air Traffic Control Strategy**, previously Final Vector. Several other air traffic control games already use the old name. Pilots report "runway vacated" once they have left the runway.
- Changed: New title picture `runway-vacated.svg` with the new lettering.
- Changed: Running shifts, best results and options stay. Saved game files are now called `runway-vacated-….fvsave`, older ones still load.
- Changed: The ZIP for itch.io is called `runway-vacated-<version>.zip`.
- Changed: This changelog is now in English.

## 0.3.12

- New: The monitors use the full height on the left, which gives Traffic far more room. The window for the selected flight starts to the right of them. With all monitors off it takes the full width again.
- New: You choose which bay a strip on final lies in once the runway is reserved for it: "In the air" until touchdown (default) or already "Runway". Switch it in the options under "Flight strips" or with the B key. Only the display changes.
- Changed: Ready for itch.io. Inside the frame of another page, arrow keys and the mouse wheel no longer move that page. If the browser denies the frame any storage, the game starts anyway but remembers nothing.
- Changed: The saved game file now also holds the filter of the Open sector and the bay on final.
- New: `npm run itch:test` checks the finished build from `build:itch` under the conditions of itch.io.
- Changed: The ZIP for itch.io always contains the public airports only. `build:itch` stops if any other one gets in.

## 0.3.11

- New: Mönchengladbach (EDLN) with runway 13/31 and Niederrhein (EDLV) with runway 09/27, the first real airports with a tower. You clear pushbacks, taxiing, takeoffs and landings. Mönchengladbach mixes turboprops with light aircraft, Niederrhein adds holiday flights. An outside unit handles the approach. Both have seed mode, custom scenarios, current weather and scenery from OpenStreetMap. Light aircraft fly straight in there, a traffic circuit is still missing. Stands, position and height of the towers and building heights are partly estimated.
- New: Every real airport now has ten fixed shifts, 60 in total. Seed mode and custom scenarios come on top as before.
- New: Filter in the Open sector: all shifts, no S yet, no A yet, no B yet, or unplayed only. The choice is remembered.
- New: Where a light aircraft is involved, a smaller minimum separation applies at airports with a tower.
- Fixed (GitHub #54): In the Open sector, the airport buttons of the last column had no right border.
- Fixed (GitHub #55): Flight strips are only two lines high: registration and what the flight is doing, with new symbols for nine flight phases. Route, transponder code and all radio calls are in the window below.
- Fixed (GitHub #56): The button below the monitors steps through them like the V key and names the next step.
- Fixed (GitHub #57): At Siegerland, aircraft taxied over the grass and held far before the marking. The taxiways at Siegerland and Essen-Mülheim now follow the map, and aircraft hold at the marking. Running shifts at these two airports cannot be continued, best results stay.
- Fixed (GitHub #58): The credit for OpenStreetMap and the weather is at the bottom right of the 3D view.
- Fixed (GitHub #59): Name tags no longer disappear halfway behind the weather bar, the radio or the PPR list. They move to the edge or are hidden.
- Fixed (GitHub #60): While following, a click beside an aircraft no longer ends the selection. The selected strip stays visible when it moves to another bay. Once a followed aircraft has left the sector, the camera follows the next one you select.
- Fixed (GitHub #61): At Essen-Mülheim, the taxiway at the eastern end only touched a corner of the runway. The surface now reaches the runway at all real airports.
- Fixed: A light aircraft that went around on final at an airport with a tower sometimes flew straight away instead of returning to the approach.
- Changed: Taxiing aircraft let each other pass more readily at narrow junctions, and during a pushback those that have not started rolling wait.
- Tests: towers in `airfield:test` with 60 random shifts each, taxiways in `ground:test` against the map instead of the game's own lines, plus filter, strips, tags and monitor button in the browser tests.

## 0.3.10

- Removed: The tools for creating new airports, with their profiles, airport rules and tests, are no longer part of this repository. The commands `airport:*`, `sources:test` and `profile:test`, `create-airport-JSONs.ps1` and `Flugplatz-Profile.ps1` are gone, and so are the airport items in the menu of `Start_ATC-Sim.ps1`. Kestrel, Kestrel Airpark, Schwarze Heide, Essen-Mülheim and Siegerland stay in the game.
- New: The game picks up further airports from `atc-sim-json/spiel/` next to the repository if that folder exists. Without it, it builds and tests as before. `npm run build:public` and `npm run dev:public` always leave them out, and CI builds that way.
- New: `npm run public:check` stops if an unreleased airport, a profile, raw data or a key is in the repository. The check runs in `accept`, in every build and as a pre-commit hook (`.githooks`).
- New: The credits name source and license for every airport with map data. Builds with further airports put their data and license into `airport-data/`.
- Changed: License notes made clearer. All airport files with map data are under the ODbL, future ones included.
- Fixed: On low screens the start button stays visible with more than four airports.

## 0.3.9

- New: Essen-Mülheim (EDLE) with runway 06/24, traffic circuit north of the runway, information service on 119.755 MHz and 259 buildings. Three shifts: morning, midday and evening.
- New: Siegerland (EDGS) with runway 13/31, traffic circuit southwest of the runway, information service on 120.380 MHz, ATIS on 128.705 MHz and 61 buildings. Three shifts, one of them on runway 13. Ultralights do not fly there because they need a permit.
- New: Both airports have seed mode, custom scenarios, current weather and scenery from OpenStreetMap like Schwarze Heide. Stands, tower and building heights, the time slots for announced landings and the circuit height at Siegerland are estimated or calculated.
- New: A note in the options under "Sound" if fewer than four voices are installed in the radio language. It explains the installation for Windows, macOS, Linux, Android and iPhone/iPad, with your own system preselected.
- New: Three boxes in the main menu: the next planned feature, what is new in this version, and known problems, with links to report on GitHub.
- Tests: both airports in `airfield:test` with 40 random shifts each, menu and voice guide in `layout:ui:test`. `i18n:test` requires the boxes to match the version.

## 0.3.8

- New: Monitor layout. Ground, Radar and the new "Traffic" monitor with arrivals, departures and messages are on the left. V steps through all, each one alone, and none. Three buttons combine them freely, and "All monitors (V)" below is always there. While Traffic is visible, the top of the 3D view stays free of messages. The choice is remembered.
- New: The radio is a window of its own at the bottom right above the 3D view. R or its button shows and hides it, and the key can be changed.
- New: Environment bar with wind and compass rose, crosswind, visibility, next weather change with a clock, temperature, QNH, clouds, position of the sun and time left. "Current weather" takes over the measured air pressure. The position of the sun is an estimate, the game knows no seasons.
- New: Flight strips in four bays: In the air, Runway, Stand, Taxiing. They move on by themselves. Each shows registration, type, transponder code, origin and destination, route, runway, altitude and the button for the next step. The airport information is at the top, a field for your own notes at the bottom. The area is half as wide again. The game picks origins and destinations, no flight follows a real flight plan.
- New: A bar below each strip shows the time left to answer: green down to half, yellow down to a quarter, then flashing red, at most once per second and not at all with "less motion". It only counts while the next step is possible. If it runs out at airports with controllers it costs 5 points, in tutorials nothing. The time limits were chosen for the game.
- Fixed (GitHub #43, #45): The PPR list is at the top right and looks handwritten. The Caveat font is under the SIL Open Font License 1.1 and ships with the game.
- Fixed (GitHub #44): Gliders slid the last bit to the start without a tow vehicle. It now pulls them all the way, is orange and moves more slowly at 9 km/h.
- Fixed (GitHub #46, #50): The status bar and the noise certificate have a fixed place in the new strip and no longer cover anything.
- Fixed (GitHub #47): The winch cable fell too fast. With an open parachute it now sinks at 13 m/s, so it takes about 30 seconds from 390 m. This is based on published drop tests with 12 to 16 m/s.
- Fixed (GitHub #48): The cable sagged too much during a winch launch. Under tension it is now almost straight, with 1 to 2 % sag.
- Fixed (GitHub #49): The windsock hangs down in calm air and is horizontal from 15 knots, with one stripe rising per 3 knots. At small airfields it is 3.6 m long. At Kestrel Airpark it has a new place.
- Fixed (GitHub #51): The lines of the name tags ran across other tags. They now all lie below them.
- Fixed (GitHub #52): The follow camera jerked in turns. It now turns with every frame instead of every simulation step.
- Fixed (GitHub #53): The helper at the wing glided over the grass. He now walks along, and his steps match the distance.
- Tests: Text must never overlap. `layout:ui:test` checks this in five window sizes, three text sizes and every choice of monitors.
- Update: Running shifts with gliders from 0.3.7 cannot be continued. Best results stay.

## 0.3.7

- New: Flight strips with color logic. A bar on the left shows the state: magenta emergency, red danger, blue waiting for radio, yellow late (more than 3 minutes), white instruction in progress, turquoise boarding or deboarding, green on schedule, gray handed over or done. Every color has its own symbol. If several apply, the bar calmly alternates, at most once per second, until you click the strip. With "less motion" the colors stand side by side. No flight declares an emergency yet, the display for it is prepared.
- New: Pictograms for 16 kinds of aircraft, from the ultralight to the four-engine wide-body and the balloon. The help explains colors and symbols.
- New: "PPR list" note at the top left above the 3D view at airports with opening hours. It names announced registrations, takeoff and landing times and restrictions. Landed flights are crossed out, wrongly refused ones marked pink, and landings allowed without permission are at the bottom in red. A click on the title folds it.
- New: Noise certificate as a symbol in the flight strip and in requests for circuits, green check mark or red X.
- New: Random registrations are built like real ones. In Germany the first letter depends on takeoff weight and engines (LuftVZO, Annex 1), so twins above 2 t carry D-I. In the USA all common forms from N100 to N99999 occur. Airline flights have a registration too, shown in the flight strip. No two in a shift end the same way. All are made up, as the credits also say.
- New: Airport selection with a search field for ICAO code and name and filters for country and state. Umlauts do not matter: "mönch", "moench" and "monch" find the same.
- Fixed (GitHub #39): Flight strips in the list and the large strip below always keep the same height and have room for everything they can show. They used to grow briefly when a message came in. The buttons stay in place.
- Fixed (GitHub #2): Taxiing aircraft blocked each other when they met on the same taxiway. An aircraft cleared to taxi now takes a free route if the detour is not too long. Otherwise one waits before the shared section. A pushback into oncoming traffic is refused with a reason. In trial runs at large airports, all flights now get through.
- Fixed (GitHub #37): The parachute on the winch cable hung beside the cable and stayed rigid while falling. Cable and parachute now follow the same line, and the open parachute leans away from the winch.
- Fixed (GitHub #38): Gliders climbed too fast and too steeply on a winch launch, at 58° four seconds after liftoff. They now lift off flat, ease into the climb in about seven seconds and climb at 40° at most. Speed stays steady at about 100 km/h, and they release after 30 seconds at a good 300 m. This follows the recommendations of the British gliding association.
- Fixed (GitHub #40): While following, the camera fell behind circling gliders and then swung back when time ran faster. It now turns in game time and stays equally close at any speed.
- Fixed (GitHub #41): The tow vehicle jumped sideways in turns. It now steers like a vehicle with a fixed turning circle, and the glider follows on the rope.
- Fixed (GitHub #42): The ring around the selected aircraft on the ground only appears when it helps to find it. It is hidden while following and at close range.
- Tests: new `strips:test` (part of `accept`) and `strips:ui:test`, plus one for oncoming traffic on the ground and one for cable and parachute.
- Update: Custom scenarios and seeds of the real airports have new rules (version 2). The same code gives other flights than before, best results start again there, and running shifts from them cannot be continued. The fixed shifts and Kestrel Classic stay as they were, only running shifts with gliders cannot be continued.

## 0.3.6

- New: While following, the camera turns smoothly with the aircraft. The "Turn along" checkbox at the top of the view or the G key switches it off, and the choice is remembered. Your distance and angle stay. If you have chosen less motion, you start without it. The tower view stays as it was.
- New: Ground crew at the glider start. About three minutes before takeoff the tow vehicle drives to the next glider, pulls it straight to the start from behind and returns around the outside. A helper in a safety vest walks at the wing, carries the cable end to the glider, hooks it in and holds the wing while the cable tightens.
- Changed: Waiting gliders stand in a row behind the start. Some used to stand outside the fence. When parked they rest one wing on the grass.
- Changed: The tow vehicle has a cabin, a beacon, turning wheels and steers into turns. It approaches landed gliders around the wing tip and never crosses the cable.
- Changed: When the followed aircraft leaves the airspace, the view switches to the tower, or to the overview at airports without one.
- Fixed: Light aircraft accelerated to cruise speed right after liftoff. The single-engine aircraft now lifts off at 55 KIAS, climbs at 62 KIAS up to 50 ft and at 74 KIAS after that, and only gets faster above 1000 ft. The other light aircraft have typical values of their own.
- Changed: For light aircraft the flight strip shows the indicated airspeed (KIAS) next to the ground speed. In a headwind the ground speed is lower, which used to look like lifting off too slowly.
- Fixed: During a touch-and-go the wind was ignored at liftoff.
- Fixed: PAX, freight, mail and PLD count up while boarding and down while deboarding. A light aircraft without guests shows "(pilot only)".
- Fixed: The position lights of the helicopter floated beside it. They now sit on the cabin and the tail.
- Changed: The button for volumes and voices next to "Sound on/off" shows notes instead of an arrow.
- Tests: new ones for tow vehicle, helper, turning along, climb speeds, boarding, helicopter lights and the switch to the tower.
- Update: Running shifts with light aircraft or gliders from 0.3.5 cannot be continued. Best results stay.

## 0.3.5

- New: Load and seats. Every flight gets passengers, fuel and, depending on the type, freight and mail. The flight strip shows PAX, FRT, MAIL, PLD, takeoff or landing weight and the distance needed. Nobody flies overloaded: passengers fit the seats, and the weight with fuel stays below the maximum. Mail only flies with airliners. Everything comes from the seed, so the same code gives the same load.
- New: Takeoff and landing distances depend on weight, temperature, wind and surface. 10 % more weight lengthens the takeoff by 20 % and the landing by 10 %, 10 °C more by 10 % and 5 %, dry grass by 20 % and 15 %, wet grass by 30 % and 35 %, wet asphalt only the landing by 15 %. The values follow the recommendations of the British aviation authority CAA. If the runway is too short, the crew waits and gives the reason.
- New: Boarding and deboarding, short, normal or long. There is no pushback and no radio call before that. Delay from long boarding costs no points. Keeping the original schedule within 3 minutes anyway earns 10 extra points. In the tutorials everyone boards at once.
- New: Every shift has a temperature. It is in the weather line and the ATIS. "Current weather" takes the measured one, and it is part of the scenario code. Older codes stay valid.
- Fixed: At airports without controllers the "Takeoff clearance" box is gone, because none is given there. It shows the next landing instead.
- Fixed: "Waiting for warning light" was shown at the holding point even when the aircraft waited for something else, such as a landing glider. Now the real reason is there.
- Fixed: The winch cable hung behind and below the wheel of the gliders. It now sits on the hook in front of the wheel, otherwise lies in the grass and stays on the hook even in a steep launch.
- New: Cable parachute with twelve panels, a vent at the top and lines. On tow it hangs folded on the cable, after release it opens and brings the cable down.
- Fixed: Landed gliders slid across the grass back to the start. A tow vehicle now collects them and pulls them back by the nose between the runways, never across the cable.
- Fixed: A glider stood at the start with the cable although no launch was due. Gliders now wait beside the runway and only come to the cable three minutes before their launch.
- Fixed: Forests were green blocks with walls and trees sticking out. There are now real trees around the camera, dense nearby and sparser in the distance, on a forest floor with treetops. Paths and houses stay clear.
- Fixed: No more collision course when two aircraft go around one after the other. Each gets its own altitude.
- Tests: new `load:test` (part of `accept`), plus tests for cable, parachute, tow vehicle, forests and waiting reasons.
- Update: Running shifts from 0.3.4 cannot be continued because load and distances change. Best results stay.

## 0.3.4

- Fixed: Takeoff and landing distances of light aircraft were too short. They are now about a third longer than in the handbook, as recommended for practice. A single-engine aircraft rolls about 370 m to liftoff in light wind instead of 250 m. Every 9 knots of headwind shorten the distance by a tenth, tailwind lengthens it. The airliners were checked and stay as they were.
- Changed: After liftoff the climb rate builds up over a few seconds. Light aircraft brake harder if that lets them reach the next exit, and otherwise roll out.
- Fixed: Light aircraft no longer cut corners while taxiing. They follow the taxiway in tight turns, cross the holding point up to the middle of the runway and only line up there. They also stay on the asphalt when leaving the runway.
- Fixed: At the holding point the aircraft stood with its nose over the marking and at an angle to the runway. The nose now stops before the first yellow line and the aircraft faces the runway almost squarely.
- New: No pilot steers perfectly. Every registration has its own style, taxis slightly beside the centerline, takes turns a little tighter or wider and stands a few degrees off at the holding point. The same flight always taxis the same way.
- Fixed: The scenery ended at a hard edge. The map now reaches 10 km instead of 5 km and fades out softly, and made-up fields and forests continue into the haze behind it, even without a loaded map. Real houses are still only loaded within 3 km, places beyond that get simple, made-up houses.
- Changed: The scenery is loaded anew once per airport.
- Changed: The line from an aircraft to its next waypoint is back on the radar. The 3D view has no lines anymore, not even on the ground. The planned taxi route is still on the small ground map.
- Changed: When landing, pilots keep as much distance as the aircraft ahead needs to leave the runway, so they go around less often in mixed operation. The winch waits four instead of three minutes for an answer.
- Fixed: The profile tool also names further paved runways if they are called L, R or C, for example 05L/23R.
- Fixed: The trial run of the profile tool sent light aircraft on a straight-in approach that was too tight, hence the two go-arounds at Schwarze Heide. They now fly the circuit as in the game.
- Fixed: The preview in the menu cut off the airport, especially in seed mode. It now always shows all of it and is larger.
- Changed: The note about saved games in the main menu and the results has a yellow warning sign and says when data is lost: when cache and browser data are cleared, and for running shifts after an update.
- Changed: The READMEs show a current picture of Schwarze Heide instead of Kestrel International.
- Tests: new ones for holding point, taxiways, distances, scenery and profile tool.
- Update: Running shifts from 0.3.3 cannot be continued because aircraft taxi, take off and land differently. Best results stay.

## 0.3.3

- New: "Current weather" in custom scenarios takes the latest observation near the airport with wind, gusts, visibility, rain and clouds and picks the matching runway. Time and station are shown next to it. Schwarze Heide uses the German weather service through Bright Sky, Kestrel Airpark the US National Weather Service. Kestrel Classic stays without real weather.
- New: The loaded weather belongs to the shift and is part of its code. Saves, replays and codes work without a network.
- New: If the service does not answer, a message appears after 10 seconds at most and your own setting stays. Wind that is too strong, visibility below 1500 m, incomplete observations and those older than three hours are refused with a reason.
- New: One request per airport in 10 minutes at most, and only when the player starts it. The source is in the menu and above the 3D view, the note about the IP address is in the menu.
- New: Clouds in all shifts: a ceiling with moving shadows from below, brief light haze when flying through, a translucent veil with gaps from above. They drift with the wind. They are only visual, the radar is not affected.
- New: "Credits" in the main menu name CAMASS and starlake4G and all services, data and libraries with their licenses and links.
- Fixed: The tag on the aircraft wobbled and jumped because it followed the ten simulation steps per second instead of the drawn aircraft. In dense traffic it no longer switches back and forth.
- Fixed: No line between aircraft and waypoint anymore, neither on the radar nor in "Top" and "Overview". The taxi route on the ground stays.
- Fixed: Position lights now shine in pure red on the left, pure green on the right and white at the tail, exactly at the wing tips. They used to look pink and turquoise and faded in daylight. Wing tips painted red or green are gone, they looked like wrong lights.
- Changed: The winch cable already lies visibly at the glider as soon as it is ready for launch, not only when the winch pulls. It also stays exactly at the aircraft during the launch.
- Fixed: Results, goal bar and save note now count all flights of the shift too, for example 15/15 instead of 15/12. The goal is next to it in the goal bar.
- Fixed: Registrations at Kestrel Airpark no longer start with a zero but look real, for example N426YT. They are random and may therefore belong to a real aircraft by chance.
- Tests: new `weather:test` (part of `accept`) and `weather:ui:test` in the browser, both with stored answers.
- Update: Running shifts at Kestrel Airpark from 0.3.2 cannot be continued because the registrations have changed. Traffic, codes and best results stay.

## 0.3.2

- Fixed: Light aircraft were pushed sideways across the taxiway when leaving their stand and turned on the spot. They now go straight back, make a quarter turn onto the taxiway and move off forwards, at Kestrel Airpark and Schwarze Heide.
- Fixed: Aircraft no longer turn on the spot while taxiing, lining up and leaving the runway but follow curves.
- Fixed: A fence stood between houses and taxiway at Kestrel Airpark. The line on the map is only the property boundary, so the fence is gone.
- Fixed: When fog cleared, circling light aircraft could collide if three or more flew to the airfield at once. Each now takes its own altitude.
- Fixed: Aircraft wobbled on base and final because the sink rate kept switching between zero and full. Movement now also glides between the ten simulation steps per second.
- Fixed: The number at the top shows completed out of all flights of the shift, for example 10/11. It used to show the goal, hence "10/9". The goal is in the tooltip and in the results.
- Changed: The radio at Kestrel Airpark is in American English even if the game is in German: distances in miles, "point" in frequencies, American voices first. The airport data have a new field `radio.language`.
- Changed: Touchdown squeals: a rough, falling tone per wheel instead of a click.
- Changed: The bright line of the planned flight path only appears in the air in "Top" and "Overview", on the ground as before.
- Changed: X-ray with German voices: new default "Ecks-Reh" and a choice of six spellings to listen to in the options.
- Fixed: At Schwarze Heide the pilot waits at the holding point while a glider is on final next to the runway.
- Tests: new `ground:test` (part of `accept`). `savefile:ui:test` no longer trips over the timestamp of an automatic save.
- Update: Running shifts from 0.3.1 cannot be continued because aircraft taxi and sink differently. Best results stay.

## 0.3.1

- Changed: Own content by CAMASS is no longer under the MIT License, all rights are reserved. This covers the title picture, the name and logo "Final Vector" and the shifts at Schwarze Heide, plus all future graphics and music.
- Changed: This content is now in `atc-sim/src/content/` with its own `LICENSE.md`. The code and everything by starlake4G stay under MIT, the map data under the ODbL.
- Changed: `LICENSE`, the READMEs and the footer in the menu name the separation.
- Tests: `radio:test` checks that every file in the new folder is on the list.

## 0.3.0

- New: Kestrel is now the real Kestrel Airpark in Texas (K1T7), with runway 13/31, taxiways, hangars and houses from OpenStreetMap. It works as an information airfield with UNICOM on 122.975 MHz.
- New: "STARLAKE4G" is written in the grass beside the runway, a tribute to the author of the original atc-sim. A click opens his repository. The READMEs honor him now, too.
- Changed: The previous Kestrel with tutorials, shifts, seed mode and custom scenario is in the main menu under "Kestrel Classic". Saves and best results stay.
- New: Seed mode for all real airports: eleven flights, with weather and traffic from the seed.
- New: Color system with the schemes Dark, Light (muted), High contrast and Same as system. Interface, operating states and radar have separate colors.
- New: Accessibility measured against WCAG 2.2 AA: text size up to 150 %, less motion, radio for screen readers, visible focus, dialogs for the keyboard, symbols in addition to colors. Adjustable in the options and with the "Display" button on every page. Status and limits: `docs/BARRIEREFREIHEIT.md`.
- Changed: German voices pronounce the spelling alphabet correctly, for example X-ray, Mike and Juliett. The text on screen stays the same. American registrations are spelled out.
- Changed: The ground map shows every airport completely. Diagonal runways lie horizontally on it, and an arrow points north.
- Fixed: "X-ray" was spoken twice in some registrations.
- Fixed: Light aircraft could fly away after a go-around on base instead of returning to the circuit.
- Fixed: Two taxiing light aircraft rarely waited for each other forever at a junction.
- Tests: new `access:test` (part of `accept`).

## 0.2.14

- Changed: New keys for the views: A Tower, S Follow, D Top, F Overview. F1 to F4 belong to the browser again.
- New: "Keyboard shortcuts" screen in the options, also during a shift: a drawn keyboard, a list of all actions and buttons for QWERTZ, QWERTY and AZERTY.
- New: Every key can be changed. If it is already taken, the two actions swap. The default can be restored at any time.
- New: F keys, Enter, Esc and combinations with Ctrl or Alt cannot be assigned.
- New: An assignment belongs to a place on the keyboard. Switching the type only changes the labels. On first start the game detects the keyboard in Edge and Chrome, otherwise it guesses from the language.
- Changed: Help, hints and buttons always name the key you have set.
- New: H opens the help. The shortcuts are also part of the saved game file.
- Fixed: The airport tools also accept codes with digits, for example K1T7 (Kestrel Airpark, Texas). For such small US airfields, UNICOM frequency and FAA data are now found as well.
- New: Section "About this fork" in the README, in German and English.
- New: `SECURITY.md` in English. It explains how to report vulnerabilities in confidence and what belongs in a report.
- Tests: new `keys:test` (part of `accept`) and `keys:ui:test` in the browser.

## 0.2.13

- Changed: Your own key file for saved games is now outside the repository in `atc-sim-json/save-keys.json`, next to the airport data, so it cannot reach GitHub. `save:key`, `build:itch`, the dev server and `Start_ATC-Sim.ps1` use the new place.
- Unchanged: The game and existing saved game files stay as they were.

## 0.2.12

- New: Saved game as a file. In the options you download running shifts, best results and options as one file and load it in another browser or on another PC. Scenery data are not included, the game loads them again.
- New: The game checks the file first, shows its content and asks before replacing anything. Foreign or damaged files, newer formats and unknown keys each get their own message and change nothing.
- New: Loading only works from the main menu. Downloading also works during a shift and in the results.
- New: Main menu, options and results point out that the saved game only exists in the browser.
- New: The file is made unreadable with a simple key. That does not prevent deliberate cheating.
- New: Your own keys: `npm run save:key` creates `atc-sim/save-keys.json` and keeps earlier keys. The file does not go to GitHub and needs its own backup. Without it a public test key applies, on GitHub Pages too.
- New: `npm run build:itch` builds the game and packs it as a ZIP for itch.io into `atc-sim/dist-itch/`. Without your own key file the command stops.
- New: Items 11 (ZIP for itch.io) and 12 (new key) in `Start_ATC-Sim.ps1`.
- Fixed: If OpenStreetMap splits a runway into several pieces and the ends carry no number, they now count. Runways could otherwise be imported hundreds of meters too short, and the download reported wrong lengths.
- Tests: new `savefile:test` (part of `accept`) and `savefile:ui:test` in the browser.

## 0.2.11

- Changed: Takeoff distances are longer and differ by aircraft type. All types used to accelerate equally. Without wind, ultralights now roll 150 m, single-engine aircraft 290 to 310 m, the light twin 430 m and jets 1500 to 2050 m.
- Changed: Takeoff windows and hints use the longer roll, so some gaps before an arrival are no longer enough.
- Changed: The short shift "Flying start" has slightly adjusted times so that it stays at about 14 minutes.
- Fixed: A light aircraft that goes around close behind a slower one now moves aside. In rare cases it could climb into the one ahead.
- New: Script `create-airport-JSONs.ps1` (previously `create-aiport-JSONs.ps1`): picks an airport similar to Essen-Mülheim for every country or state and downloads the raw data with `-Holen`. The selection is in `atc-sim/scripts/select-airports.ts`.
- New: Tools for airports: `airport:extra` gets data from FAA and openAIP, `airport:profile` calculates taxi directions and stands and does a trial run, `airport:edit` shows them in the browser for correction (also through `Flugplatz-Profile.ps1`). Calculated values are marked as such. The game itself does not change.
- New: Airport rules in the airport data: jets only as ambulance flights (`jets`), times without airfield staff (`unattended`), airspace above the airfield (`airspace`), takeoff distance available per direction (`toraM`), helicopter routes with priority for powered aircraft (`heliport.routes`, `yields`). Nothing changes for Schwarze Heide.
- New: The data for Essen-Mülheim are in `atc-sim/scripts/airports/edle.rules.json`. The import uses them, even after the profile is calculated again. The airport cannot be selected yet.
- Changed: If taxi lanes are closed in the profile tool, it also closes the runway exit that then leads nowhere.
- Update: Shifts started in 0.2.10 usually cannot be continued after a takeoff.

## 0.2.10

- New: Splash screen at the start for about three seconds, a key or click skips it. The callsigns in the picture come from the flight plans of the game.
- New: Main menu with Career (still locked), Open sector, Tutorials and Options. A saved shift is at the very top under "Continue".
- New: Open sector: choose an airport, then a ready-made shift or your own scenario with start time, traffic, wind and visibility. Only combinations the airport can handle are offered.
- New: Options for language, sound, voice, graphics, safety, scenery data and reset, from the main menu and with ⚙ in the game. The shift pauses meanwhile.
- New: Scenery of Schwarze Heide: forests, fields, water, roads, railways and houses from OpenStreetMap. The game loads them on the first visit and stores them in the browser. Without a network the airfield stays playable as before.
- New: After a failure the game asks the map server again on its own after an hour at the earliest, by hand after two minutes.
- Changed: Language, sound and your own voice moved from the start screen to the options.
- Changed: `FinalVector.svg` is now `atc-sim/src/assets/final-vector.svg`.
- Tests: new `surroundings:test` and `scenario:test` (part of `accept`) and `menu:ui:test` in the browser.

## 0.2.9

- New: Poor visibility now affects the game. Visibility, trend, current rules and forecast are shown above the view.
- New: Airports with controllers: below 5000 m the landing clearance must be given 1 km before the runway, below 1500 m already 2 km before it, otherwise the crew goes around. Takeoffs need 3 or 4 instead of 2 NM to the next arrival, and taxiing is slower in fog.
- New: Minimum visibility for landing: jets 600 m, turboprops 1000 m, light aircraft 1500 m.
- New: Schwarze Heide: no visual flight below 1500 m. Pilots ask whether waiting is worth it, and you recommend waiting or an alternate.
- Changed: Pilots see other traffic later in haze and need information more often.
- New: Two shifts: a fog bank at Kestrel and fog at Schwarze Heide.
- Changed: Waiting for the weather does not count as delay.
- Fixed: Light aircraft now really fly the full circles they announce. Two light aircraft no longer block each other at a junction.
- New: Tool `npm run airport:fetch -- --icao edld`: gets master data from OurAirports and the map from OpenStreetMap into the folder `atc-sim-json` next to the repository. `airport:import` can process the map directly. The game itself does not change.
- Changed: `Start_ATC-Sim.ps1` is now a menu: play, Wi-Fi, tests, build and airport data. Enter starts the game as before, `-Aktion Spiel` skips the menu.
- Changed: `airport:fetch` and `airport:import` only overwrite existing files after asking and back up the old state.
- Changed: Schwarze Heide uses newer map data, with 18 more houses at the edge of the airfield.
- Fixed: `airfield:test` failed on Windows because of the line endings of the license file.
- Tests: new group `npm run sources:test`, part of `npm run accept`.

## 0.2.8

- New: Opening hours and prior notice at Schwarze Heide: outside regular hours pilots ask for permission to land. You decide with J or K, and the rules and the list of announced flights are shown with the flight.
- New: Noise protection: practice circuits are forbidden at certain times or need a noise certificate, and from 2000 kg they are not allowed at all.
- New: Touch-and-go: training flights do several circuits before their final landing.
- New: Helicopters with their own landing spot, and parachutists with visible canopies. Nobody takes off while jumpers are in the air.
- New: Three shifts: early guests, midday quiet hours and a night flight.
- Changed: Night approaches are allowed at all airports. `rules.nightApproach` in the airport file forbids them per airport.
- Changed: Wrong decisions count in the grade and the results.

## 0.2.7

- New: Gliding at Schwarze Heide: winch launch with a visible cable, circling in the updraft north of the airfield, a circuit of their own and landing on the grass strip.
- New: Yellow warning light: the winch asks for it, you switch it on and off again after the launch. No powered aircraft takes off while it flashes.
- New: A gliding shift, plus two winch launches in the weekend shift.
- New: Winch, launch vehicle, waiting gliders and two warning lights in the 3D view.
- Changed: The overview also shows the grass strips in shifts with gliders.

## 0.2.6

- New: Traffic circuit at Schwarze Heide: ultralights and single-engine aircraft fly around the south of the airfield at 1200 ft above sea level, for runways 08 and 26. Aircraft from 2 t come straight in.
- New: Pilots report downwind. If the aircraft ahead is too close, they extend it and say whom they follow.
- New: The tower view turns to the selected aircraft and stays on it until you drag. "Tower" or F1 brings the view back.
- Changed: Flight list and traffic information name downwind, base and straight-in approach, and the radar shows the circuit.
- Changed: The weekend and east wind shifts have new approach paths, and the weekend has one more flight.
- Changed: At information airfields there is no radar warning for small distances, because pilots keep their own separation there.

## 0.2.5

- New: Schwarze Heide (EDLD) as the information airfield "Dinslaken Radio" on 122.705 MHz, operating on runways 08 and 26.
- New: Buildings, tower, runway and taxiways follow real outlines from OpenStreetMap, plus forest, fields and a sand pit.
- New: Three shifts: giving information (tutorial), a weekend on 26 and east wind on 08.
- New: Light aircraft: an ultralight, two single-engine types and a light twin, with German registrations on the radio.
- New: Whoever closes in too much flies a full circle, and after a go-around the way back leads through the circuit.
- New: Converter from OpenStreetMap exports to airport data: `npm run airport:import`.
- License: Map data are under the ODbL 1.0, © OpenStreetMap contributors. The note is in the start menu, in the 3D view and in `LICENSE`. The code stays under MIT.
- Not included: Names of companies and clubs, addresses and phone numbers.

## 0.2.4

- New: Radio frequencies are now part of the airport data. Tasks such as Tower and Ground can be spread over one or more frequencies.
- New: Airport data are JSON files (`atc-sim/src/data/airports/kestrel.json`). Missing frequencies get realistic defaults by airport size.
- New: Four kinds of radio operation to try in the start menu: airfield with information, small tower with Ground on one frequency, regional, international with Delivery.
- New: Information airfield: pilots ask, decide and act on their own. You inform about runway, wind and traffic, with a rating of its own.
- New: Delivery with route clearance and squawk, approach by an outside unit, Ground and Tower sectors.
- New: ATIS with an identification letter, available in the radio window.
- Update: Saved shifts from earlier versions are no longer loaded. Best results and settings stay.

## 0.2.3

- New: "Tower" shows the view from the tower to the runway. Dragging turns your head, the mouse wheel zooms like binoculars.
- Changed: The tower position in the airport data is optional. Without it, "Tower" shows the whole airport as before.
- Changed: The previous view is called "Overview" (F4).
- Changed: Aircraft are easier to spot: landing lights, strobes and position lights, bolder tags with arrow and color for arrivals and departures, slightly larger models from above. A click just beside one selects it, too.
- New: Weather with haze, fog and rain in several shifts and in seed mode, with the sound of rain. It only changes picture and sound, no rules.

## 0.2.2

- New: Engines by type, phase and distance: idle, taxi, takeoff thrust, approach, touchdown and reverse thrust, with direction and Doppler effect.
- New: Ambient sound by camera height: birds, grass and apron below, crickets at night, wind above. Riding along adds airflow. Wind and gusts follow the simulation.
- New: Volumes for aircraft and surroundings.
- New: Choose your own radio voice in the start menu, with a sample. The choice is stored per language.
- Changed: Every aircraft keeps its voice, even after loading. It never gets the controller's and only shares one if there are too few voices.
- New: Online voices can be switched off.
- Changed: Browser data are now called `final-vector.*`. Older ones are taken over on first start and then removed.

## 0.2.1

- Changed: The game is now called **Final Vector: Air Traffic Control Strategy**, previously Kestrel Approach.
- Changed: Further developed by CAMASS. The credit to the original author starlake4G and the MIT License remain.
- New: Radio voices for controller and crews in German and English, with clicks and static.
- New: Volumes for master, radio voices, radio noise and signals. All sound settings are remembered.
- New: Version and authors in the start menu.
- Changed: Published builds contain the license texts of the game and the libraries it uses.

## Before version numbers

- German and English interface, saved games, a short shift, protection in the tutorials, and a start script for Windows.
