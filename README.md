# Shea’s ATC
An independent, fictional Newark Liberty tower simulator for desktop and iPad. Not operational aviation or certified training. No paid services or external ATC connections are configured.

## Play online
https://sheahammer-dotcom.github.io/sheas-atc/

The game starts with a 2.8-second splash, an original soft piano cue, an animated fictional ATC lounge and a difficulty selection. Easy starts 3 aircraft at 0.65× pace; Medium starts 6 at normal pace; Hard starts 10 at 1.3×. Automatic traffic intervals are 90, 50 and 24 seconds, respectively. Eight camera/radar views, weather settings and radio commands are available. Tower view includes Shea’s approved controller portrait in a collapsible panel, separate from the simulation canvas. Hold Right Ctrl (configurable) or the touch microphone button to transmit. In-game browser speech and recognition depend on device and permissions. The lounge uses genuine archived Boeing Field (Seattle, KBFI) tower radio traffic, not synthetic dialogue. Safari/iPad may require tapping Enable sound. It is a historical recording from a different airport, not a live Newark broadcast.

### Lounge audio credit
“BFI ATIS and comms.wav” by [FlyingMarmot](https://freesound.org/people/FlyingMarmot/sounds/266358/), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Edited for the lounge by trimming the recording and encoding as mono MP3 for fast loading; original speech and radio audio retained.

## Develop and publish
The editable source is in `professional/`. The static site in `docs/` is generated and cache-versioned; do not manually edit its output. GitHub Pages publishes from main /docs. For each update, run:
```sh
node scripts/test.cjs
python3 scripts/build.py
```
Commit the source and regenerated docs together. A new published build is detected by Check for update. To test locally, serve `docs/` with `python3 -m http.server 8766 --directory docs`.

The classic EWR Tower Simulator is separately hosted at https://sheahammer-dotcom.github.io/ewr-tower-simulator/. It is not modified by this repository. Existing approved map and aircraft artwork are reused; the approved generated lounge and startup cue are optimized for web. Real-time WebGL perspective: Three.js (MIT, included license), original aircraft meshes, image-registered runway and terminal scenery. Runway dimensions from FAA AL-285 airport diagram; taxi paths, terminal volumes, aircraft liveries and geometry remain approximate and are not operational. Live radio and actual AI pilot agents are future work.
