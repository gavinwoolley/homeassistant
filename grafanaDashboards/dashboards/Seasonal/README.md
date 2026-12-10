# Seasonal

Holiday dashboards. Provisioned into the **Seasonal** Grafana folder like every other subfolder of `dashboards/`.

| File | UID | What it is |
|---|---|---|
| `santa-tracker.json` | `santa-tracker` | Santa Tracker: Santa's Christmas Eve flight on an animated world map, with custom locations, replay, a Sleigh Reliability Engineering section and a Sleigh Cam. |

## Santa Tracker

Two Business Text panels (`marcusolsson-dynamictext-panel` 6.x). It has no datasource. The route, timing, land map and day/night shading are computed in the browser. The only network calls are the optional music stream and the Sleigh Cam's night imagery.

### Tracker panel

- **Route and timing.** About 230 cities, from Kiritimati (UTC+14) to Pago Pago (UTC-11). Santa reaches each one around local midnight on 25 December (or about 18:00 on 24 December where presents come on Christmas Eve, see *Traditions*), using each city's December UTC offset. He flies one UTC offset at a time, east to west. Within each offset, the cities are visited in the shortest order found by nearest-neighbour plus 2-opt, starting from where the previous offset ended, and the arrival times are spread over that offset's midnight hour by distance flown. Each city stands for its surrounding region: every land dot belongs to its nearest stop and turns gold when Santa arrives there, so the whole world fills in. Your own pins count as stops. Takeoff from the North Pole is shortly before 10:00 UTC on 24 December, and the journey ends around 13:00 UTC on 25 December.
- **Traditions.** Every city and pin has a tradition code: St Nicholas visit (`0` none, `5` evening of 5 December, `6` night of 5–6 December) plus Christmas visit (`m` night of 24–25 December, `e` evening of 24 December). Cities take theirs from `COUNTRY_TRAD`. Pins use the nearest country reference point within 400 km (`CITIES` plus the border points in `TRAD_REF`), falling back to `0m`, unless the pin has its own code. Evening visits are scheduled as if the place were six hours further east, so they land at about 18:00 local and slot into the normal east-to-west order.
  - **Two trips.** When any pin has a St Nicholas tradition (or, with no pins, the browser's region is a St Nicholas country), a second, shorter flight is built for 5–6 December with only the St Nicholas cities and pins. It is the active trip until 14:00 UTC on 6 December, then the Christmas trip takes over. Map, cards, replay, *Watch Santa arrive* and the SRE panel all follow the active trip. Land more than about 570 km from a St Nicholas stop doesn't turn gold. The other cities stay on the map as plain dots and labels, and their tooltip gives the Christmas visit time instead.
  - **Picker.** The ✎ button on each location opens the location popup with a *Tradition* select (Auto or one of six traditions), which is also offered when adding a pin. Links can set it with `~<code>`, for example `Babcia:52.2297,21.0122~6e`. Renaming a location keeps its letters.
  - Letters always use the Christmas visit time ("on Christmas Eve" or "on Christmas morning"), and mention St Nicholas until that visit has happened.
- **Map styles.** The *Globe* / *Matrix* switch on the map changes between an orthographic 3D globe (the default) and the flat dot-matrix map. The globe is drawn from the same land dots as the flat map. Both maps show Arctic sea ice as paler dots above about 80°N and a striped North Pole marker, which stands beside Santa before takeoff and after the journey. The globe has day/night shading, the gold delivery wave and the route. With *Follow Santa* on, it turns to keep Santa in view, and it spins slowly before takeoff and after the journey. Drag to rotate, scroll to zoom, and click to drop a pin. The choice is saved in browser local storage.
- **Phases.** The top cards change with the phase:
  - **Before takeoff:** wrapping, workshop readiness, wrapping rate and planned stops, plus a North Pole Workshop readout under the countdown.
  - **In flight:** presents, cookies, distance, speed, reindeer energy and cities to go.
  - **Afterwards:** totals, flight duration, reindeer recovery and countries visited.
- **Replay** runs the flight at ×1, ×5, ×60, ×600 or ×3600, and the timeline can be dragged to any point. The `santa-time` URL parameter (for example `?santa-time=2026-12-24T21:00:00Z`) opens replay at that moment.
- **Call-to-action bar** under the header. With no location saved, it offers *Use my location*, *Drop a pin*, *Coordinates* and *Try a demo*. With a location saved, it shows the arrival time and *Watch Santa arrive*, which replays the last 2 minutes before Santa reaches that location at ×5. It is hidden during the live flight.
- **Custom locations** are added from the panel (drop a pin, type coordinates, or use the browser's location). They are saved only in browser local storage. A link can also pre-load pins through the hidden `locations` dashboard variable, which then replaces the browser's saved pins:

  ```
  /d/santa-tracker?var-locations=Home:51.5074,-0.1278;Mona Simpson:40.7128,-74.0060@-5
  ```

  `@<offset>` is optional and sets the location's December UTC offset. Without it, the offset of the nearest listed city within 900 km is used, falling back to `round(lon / 15)`. Santa visits every pin on his route.
- **Arrival card.** The next location gets an arrival card:
  - Local ETA, countdown, distance, stops before you and status.
  - Proximity messages as Santa gets closer.
  - Confetti on arrival.
  - *Notify me*: an on-screen toast and chime (plus a browser notification when allowed) when Santa is within 1,000 km and when he arrives. These also fire during *Watch Santa arrive*.
- **Letters to Santa.** Each location can have up to 8 children, and each child has a name (optional) and their own wish list of up to 30 items.
  - Names and lists are saved only in browser local storage, never in dashboard variables, so they don't end up in URLs or shared links. All entered text is HTML-escaped.
  - *Send letter to Santa* moves the letter through *sent → received at the North Pole → reviewed → reply ready* over about 26 seconds. An envelope flies on the map from the location's pin to the North Pole, and the reply flies back to the pin when it's ready. If the pin isn't in view, the envelope starts from the button (skipped when the browser asks for reduced motion).
  - Children added before any location is saved are kept and moved to the first location when one is added. If the last location is removed, its children move back to the unassigned list.
  - The reply is addressed to the child ("Dear Christmas friend" when no name is given). It lists the wishes, says they've been passed to the elves rather than promising them, and includes the location's arrival time and a bedtime.
  - One paragraph changes with the date and the journey: toy-making, wrapping, reindeer training, Christmas Eve take-off, writing from the sleigh, thanks for the snacks after delivery, and resting afterwards. A P.S. is picked at random when the letter is sent.
  - After Santa has visited the location, the reply includes a certificate of delivery.
  - *Print* prints the letter alone on an A4 page.
- **Music** is an on/off toggle that streams [Christmas FM](https://christmasfm.com/), a charity station playing classic Christmas hits. The stream is read with `fetch` and `Icy-MetaData: 1`, the in-band song titles are shown as "Now playing" toasts and on the button tooltip, and the audio is played through Media Source Extensions. Browsers without MSE support for `audio/mpeg` play the stream directly, without titles. If the stream can't play (offline, or a Grafana content security policy without `media-src` for `christmasfm.cdnstream1.com`), it falls back to public-domain carols synthesized with the Web Audio API. Turning it off stops the stream.
- **TV mode** puts the tracker into browser full screen and asks the browser to keep the screen awake. Press Esc to leave.
- **Earth view** (🌙 button on the map, and in the full-screen Sleigh Cam) switches between Night (the default), Day & night, lit by the real position of the sun, and Day. It applies to the globe, the dot-matrix map and the Sleigh Cam, using NASA Blue Marble daytime imagery from the same GIBS service, and is saved in browser local storage.
- **Sleigh Cam** (🎥 button on the map) opens a floating view from Santa's sleigh over the map, see *Sleigh Cam*. Drag its title bar to move it and the corner to resize it; ⛶ makes it full screen, with Live, Replay, replay speed and Arrive home controls at the bottom. On a phone held upright the view widens to keep the whole reindeer team in shot. Whether it's open, and its position and size, are saved in browser local storage. It starts open when the map is at least 700 px wide, in the top-right corner of the map and as wide as one of the stat tiles.

### Sleigh Reliability Engineering panel

It reads the tracker panel's simulation through `window.__santaTrackerApi`, so it follows the same clock in live, replay and scrubbing. It shows:

- SLO-style tiles: delivery success, throughput, p99 chimney latency, error budget, sleigh payload or loading, and critical incidents.
- Reindeer fleet health, with *Feed Rudolph*.
- Sleigh telemetry.
- Alert rules that fire and resolve with journey events, for example `ChildAwakeDetected`, `ChimneyGatewayTimeout`, `NiceListCardinalityExceeded`, `CookieIngestionRateLimited` and `ChristmasSpiritLow`. `ChristmasSpiritLow` clears when the music is on.
- A presents-per-second chart against the flight plan.
- A Loki-style log stream. Clicking a line with a trace pins that delivery's trace.
- A trace waterfall for the current delivery.

All figures are simulated. Presents are spread across stops by metro population, adding up to 2 billion, one for every child under 15 in the world, with a cookie and a carrot at each of about a billion homes.

The land mask is Natural Earth 1:50m land (public domain), rasterised to a 0.5° grid and embedded in the panel code as a base64 bitmask.

### Sleigh Cam

The view from the sleigh, shown in the floating window on the tracker's map. It reads the simulation through `window.__santaTrackerApi`.

- **Ground:** [NASA Black Marble](https://earthobservatory.nasa.gov/features/NightLights) night lights (VIIRS, 2016), Web Mercator tiles from NASA GIBS (`gibs.earthdata.nasa.gov`, zoom 0–8, about 500 m per pixel), drawn on a WebGL globe with a quadtree of tiles chosen by screen size. A parent tile stands in until a tile loads, and up to 420 textures are cached. Above 85°N the sea ice is drawn procedurally. Grafana instances with a content security policy need `img-src` to allow `gibs.earthdata.nasa.gov`. If the tiles are blocked (policy or network), the cam still runs over a plain dark globe and shows a notice. If WebGL fails to start, the floating window shows a short message and the rest of the tracker carries on.
- **Camera:** first person from the sleigh, facing the heading. Each leg climbs to `10 km + 13% of the leg length` (up to 1,310 km) at its midpoint. While delivering, the sleigh hovers at 18 km and slowly turns. Before takeoff and after landing it is parked at the North Pole workshop under the aurora. Drag to look around; the view drifts back.
- **Overlay:** stars, atmosphere glow, aurora at high latitudes, speed streaks, labels for nearby and next stops (delivered stops glow gold), a glow around Rudolph's nose, and a HUD with altitude, speed, heading and local time.
- **Sleigh and reindeer:** 3D models (the sleigh in red lacquer with its gold trim reflecting the night sky) drawn over the globe in a second WebGL pass. Nine reindeer gallop in flight (more slowly while delivering) and stand idle at the Workshop, each with a red collar, gold bells and a girth strap, harnessed in pairs by traces back to the front of the sleigh. Rudolph leads, and his nose lights the team red.
- It pauses while off-screen or when the browser tab is hidden.

Models: Stag from the [Quaternius](https://quaternius.com) Animated Animal Pack (CC0). [Santa Claus's Sleigh](https://sketchfab.com/3d-models/santa-clauss-sleigh-00dfee50afad4153880d3a04d9a040aa) by unleasharun, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); cropped, rescaled and retextured at a lower resolution.

Grafana.com listing text: [`catalog-readmes/santa-tracker.md`](catalog-readmes/santa-tracker.md).

## Editing

The dashboard JSON is generated. Edit the files in [`src/`](src/) and rebuild:

```
python grafanaDashboards/dashboards/Seasonal/src/build.py
```

| File | What it is |
|---|---|
| `santa.js` | Tracker panel code (Business Text *After Content Ready*). `__LAND__` is replaced with `land.b64` at build time. |
| `ops.js` | Sleigh Reliability Engineering panel code. |
| `cam.js` | `createSleighCam(element, options)`, the Sleigh Cam renderer. Inserted at `/*__CAM__*/` in `santa.js`. |
| `rig.js` | `createRig(gl, models, fail)`, the 3D sleigh and reindeer: skinned animation and WebGL drawing. Inserted at `/*__RIG__*/` in `cam.js`. |
| `models.dat` | Baked models, inserted at `__MODELS__` in `cam.js`. Generated by `bake-models.mjs`. |
| `bake-models.mjs` | Bakes `models.dat` from the source models: `npm i @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer sharp`, then `node bake-models.mjs Stag.glb santa-clauss-sleigh.glb models.dat`. It keeps the reindeer's Gallop and Idle animations, adds the harness, collar bells and Rudolph's nose position, and crops the sleigh to its front half with a 512 px texture. |
| `build.py` | Writes `santa-tracker.json`, using `Games/grafana-snake-v2.json` as the Business Text panel template. Optional arguments: `<out.json> <uid> <title>`, for example to build a test copy with its own uid. |
| `land.b64` | Base64 land bitmask, 720×360 (0.5° grid). |
| `landmask.py` | Regenerates `land.b64` from a Natural Earth 1:50m land TopoJSON (`land-50m.json` from the `world-atlas` package): `python landmask.py land-50m.json land.b64`. It also writes `land.b64.png` as a preview. |
| `harness.py` | Builds a standalone HTML page that runs both panels outside Grafana, for testing in a browser: `python harness.py ../santa-tracker.json test.html [fake-epoch-ms]`. |

