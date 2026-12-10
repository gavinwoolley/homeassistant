# Santa Tracker

Follow Santa's Christmas Eve flight around the world, live in Grafana.

## Features

- **Live map.** Choose a spinning 3D globe or a flat dot-matrix world map. Both show day and night, the land turns gold as midnight moves west, delivered cities glow, and a dashed line shows where Santa is heading next.
- **All of December.** Before takeoff there is a countdown and a North Pole Workshop readout. During the flight the cards show presents delivered, cookies eaten, speed and reindeer energy. Afterwards they show the mission totals.
- **Your locations.** Drop a pin, type coordinates or use your current location. See when Santa will arrive, how far away he is and how many stops are left, get alerts as he gets close, and celebrate with confetti when he arrives.
- **Your traditions.** Santa comes when your family expects him. Homes in Poland, Germany, Austria, Czechia, the Netherlands, Belgium and other St Nicholas countries also get a St Nicholas Night flight on 5–6 December, and homes where presents come on Christmas Eve get their visit that evening. The tradition is picked from the pin's location and can be changed for each home.
- **Watch Santa arrive.** Replay the last few minutes of Santa's flight to your home, ending with confetti and a certificate of delivery, on any day of the year.
- **Letters to Santa.** Write a wish list for each child and send the letter flying to the North Pole. Santa writes back with the time he'll arrive, news from the North Pole and a P.S. from Rudolph, and adds a certificate of delivery after his visit. Print the reply on A4.
- **Sleigh Reliability Engineering.** An observability spoof with reindeer fleet health, sleigh telemetry, alert rules such as `ChildAwakeDetected` and `NiceListCardinalityExceeded`, a presents-per-second chart, a live log stream and a trace of every delivery.
- **Sleigh Cam.** Ride along in Santa's sleigh over real NASA night-time satellite imagery, with the city lights of every country below, a 3D team of reindeer in red harness and jingle bells, Rudolph's nose glowing at the front, and the aurora over the North Pole. It opens in a floating window on the map that you can move, resize or make full screen, with live and replay controls and a button to watch Santa arrive at your home.
- **Day and night.** Fly at night over the city lights, switch to a real day and night view lit by the sun, or see the whole Earth in daylight, on the globe, the map and the Sleigh Cam.
- **Replay.** Watch the journey in real time, at ×5, or speed through it at ×60, ×600 or ×3600, or drag the timeline to any moment.
- **Christmas music.** Play classic Christmas hits from [Christmas FM](https://christmasfm.com/), with each song's title as it starts.
- **TV mode.** Full screen for the living room, with Follow Santa, zoom, snow, and distances in miles or kilometres.

## Links

- Open the dashboard with locations already added: `?var-locations=Home:51.5074,-0.1278`
- Set a home's tradition in the link by adding `~6e` (St Nicholas on 6 December and Christmas Eve), `~5m` (Sinterklaas and Christmas morning), `~0e` (Christmas Eve) or `~0m` (Christmas morning): `?var-locations=Babcia:52.2297,21.0122~6e`
- Jump to a moment in the journey: `?santa-time=2026-12-24T21:00:00Z`

## Requirements

- Grafana 11 or 12
- [Business Text](https://grafana.com/grafana/plugins/marcusolsson-dynamictext-panel/) panel plugin 6.x

No datasource is needed. The Sleigh Cam loads imagery from `gibs.earthdata.nasa.gov`, so if your Grafana has a content security policy, allow that host for images.

## Install

1. Install the Business Text plugin: `grafana cli plugins install marcusolsson-dynamictext-panel`, then restart Grafana.
2. In Grafana, go to **Dashboards → New → Import** and upload the JSON, or paste this dashboard's ID.
3. Choose a folder and click **Import**.

Map data: Natural Earth (public domain). Reindeer model: Quaternius (CC0). Sleigh model: [Santa Claus's Sleigh](https://sketchfab.com/3d-models/santa-clauss-sleigh-00dfee50afad4153880d3a04d9a040aa) by unleasharun, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
