# Map Arcade

A collection of sixteen playable, map-powered browser games. Start at the library, filter by genre, or bookmark a game on your device. Each game has a shareable URL such as `#game/snowline`.

## Run locally

Requires Node.js 22 or newer. The site has no npm dependencies and needs no API keys.

```sh
npm start
```

Open port 5173. Use `npm run dev -- --port 3000` to select a different port.

```sh
npm test
npm run build
```

Serve the resulting `dist/` directory with any static HTTP host. URLs and assets work under a repository subdirectory. JavaScript modules require HTTP for local play.

## Games

| Game               | What geography contributes                                                           |
| ------------------ | ------------------------------------------------------------------------------------ |
| Afterlight Atlas   | Rescue keepers across an extruded OpenStreetMap street network in Helsinki, Monaco, or a custom district. |
| Caldera Courier    | Fly three mail routes over a 10 m elevation survey of Auckland’s Maungawhau. |
| Eyewall Dispatch   | Place 24-hour forecasts and verify them against NOAA’s historical Atlantic hurricane tracks. |
| Blue Hour Relay    | Time transmissions between a modeled satellite and six geolocated cities on a Natural Earth globe. |
| Midnight Soundings | Pilot a sub across measured Pacific seafloor relief and record hydrophones at different listening depths. |
| Duck Signal        | Intersect three distance bands in a daily harbor search.                             |
| Last Train Home    | Choose timed connections across a Boston station graph.                              |
| Pizza Turf         | Two players compete for connected city blocks and river crossings.                   |
| Yesterday / Today  | Compare five pairs of Landsat observations of the changing Ucayali River.            |
| Contour Pinball    | Plan bumper placements on a table shaped by measured elevation.                      |
| Kaiju Cakewalk     | Alternate feet around building footprints while balancing a cake.                    |
| Side B             | Street lengths and signed turns become timing, notes, and branching phrases.         |
| Puddle Regatta     | Race paper boats along the fastest part of a sloped, cambered gutter.                |
| Golden Hour Bureau | Adjust pier position, solar time and focal length to frame three photographs.        |
| Understory         | Manage a fungal network through shifting rain and soil moisture.                     |
| Snowline           | Ski a seeded 3D mountain with grade-dependent speed, camber, trees and slalom gates. |

## Rendering and data

The library downloads the selected game module on demand. The game runner uses a fixed simulation step, capped render resolution and event-driven painting for stationary games. Switching games releases the canvas resources and input listeners. Pausing or hiding the tab suspends play.

Snowline uses native WebGL with nine reusable terrain sections, a shared spruce atlas and a small repeating snow texture. The camera, track marks, lighting, collisions and mini-map use the same world coordinates. A software perspective renderer handles browsers without WebGL. No map tiles, live geocoding or third-party runtime scripts are required.

Afterlight Atlas bundles two districts. A player can also enter coordinates to request buildings and streets from the public Overpass service, or import a local WGS84 GeoJSON FeatureCollection with street lines and building polygons. Third-party availability only affects coordinate lookup. The other four new games bundle their geographic data. Their renderers cache city geometry, the globe, the seafloor and stationary charts. Caldera Courier samples its elevation and color grid front to back and paints only newly visible spans of each screen column.

Image and terrain provenance, illustration credits and font licenses are in [Game credits](credits.html). The transit timetable is fictional.

## GitHub Pages

The repository serves the root of the `gh-pages` branch. A push to `main` runs the tests, builds the static site, fast-forwards the publication branch, requests a native Pages build and checks the public release revision. The workflow preserves the custom domain file if one is configured. You can also publish an already-tested build with `node scripts/publish.js` using a Git identity with write access.

Play at [jz0204.github.io/web-map-widgets](https://jz0204.github.io/web-map-widgets/).
