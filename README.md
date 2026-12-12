# Ripple · Voxel Studio

A browser-based voxel editor with flowing water, wind-blown trees and a live koi pond. The Sakura Pond demo includes two waterfall tiers, a cherry tree, lily pads and a lantern-lit dock. Choose **Sakura Pond → New flat world** to build from scratch.

## Run locally

The built app is included. From the project root, run

```sh
python3 -m http.server 8080 --directory dist --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080). Any static web server can serve the contents of `dist/`.

## Build and test

Use Node.js and npm. The build bundles the JavaScript with esbuild. The HTML, CSS and font assets live in `dist/`.

```sh
npm ci
npm run build
node test.mjs
node test-frames.mjs
```

The tests cover water conservation, dams, waterfalls, gravity, file round trips, picking and frame scheduling. The scheduling tests use simulated display callbacks. Press **G** in the running editor to measure the actual frame rate and see which renderer is active.

## Controls

| Action | Input |
| --- | --- |
| Place, erase, paint or pick | B, E, P or I, then click |
| Erase directly | Right-click |
| Orbit | Drag |
| Pan | Shift-drag or two fingers |
| Zoom | Scroll or pinch |
| Materials | 1–9 or M |
| Pause simulation | Space |
| Reset view | F |
| Toggle controls | V |
| Show FPS | G |
| Help | ? |

Use the lighting menu to adjust wind, time of day and water clarity. **Export** saves an editable JSON scene or a PNG image. Open saved scenes from the scene menu.

## Rendering

WebGL 2 draws the world using cached terrain geometry, animated foliage and water shaders. The editor uses a Canvas 2D renderer if WebGL 2 is unavailable. The physics simulation runs independently of the display refresh rate.

Nunito is bundled under the [SIL Open Font License](dist/Nunito-license.txt).
