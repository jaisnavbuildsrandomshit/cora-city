# Cora City

A real-time 3D browser presentation about **Cora**, a startup making corn-based packaging (boxes, film and foam) for food businesses. The camera flies over a miniature toy city, and a frosted glass panel at each stop carries the slide.

Live link (once published): https://jaisnavbuildsrandomshit.github.io/cora-city/

To run it locally, serve this folder with any static web server (for example `py -m http.server 8941`), then open `city3d/?city=miniature`. Use the arrow keys to move between stops.

The miniature city, camera route, traffic and glass panels come from the earlier RAG City presentation; every slide, diagram board and the robot example were rewritten for Cora.

## Contents

1. **Why Cora** - vision, mission and the cost and performance problem.
2. **The materials** - corn to starch to boxes (TPS), film (PLA) and foam, with each material's limits.
3. **Food-safe fit** - which product suits which job; CPLA for hot food is a candidate pending tests; compost claims say "industrial composting only".
4. **Market and buyers** - cloud kitchens, restaurants, competitors and Zomato Hyperpure as the proposed sales channel.
5. **Pricing and pilot** - platform margin, a sample order and the 3-month Bengaluru pilot, then an illustrative robot example.
6. **Operations and next steps** - bulk shipping, customer service, pilot gates, decisions and sources.

## Honesty notes

- Rupee figures, the 10% platform fee, the pilot gates and the number of trial restaurants are planning assumptions.
- Cost parity is the vision, not an achieved result. No product performance is verified yet.
- The Hyperpure listing is an application; nothing is confirmed.
- The robot chapters (slides 24 and 28) are an illustrative example, not a live listing or order.

## Layout

- `city3d/` - the 3D scene, camera route, glass panel, traffic, robot and small diagrams.
- `content/` - `manifest.json` (slides), `city-stops.json` (camera stops), `miniature-stations.json` (the six screens).
- `media/` - screenshots (`01-intro.jpg`, `02-materials.jpg`, `03-robot-order.jpg`, `04-sources.jpg`).

## Credits

- City model: "Downtown Toronto (Yonge and Dundas)" by Daniel Boxer, CC BY-NC 4.0 (https://sketchfab.com/3d-models/downtown-toronto-yonge-and-dundas-a867077e68b8443297d682bf4a21a1af, https://creativecommons.org/licenses/by-nc/4.0/). Source repository: https://github.com/danielboxer/vr-downtown-driving (MIT). Textures resized and re-encoded as WebP; geometry unchanged.
- Sky: "Kloppenheim 05 Pure Sky" and "Kloofendal 48d Partly Cloudy (Pure Sky)" from Poly Haven (https://polyhaven.com), CC0, downscaled to 1024 x 512.
- Full text: `city3d/assets/CREDITS.md`.
