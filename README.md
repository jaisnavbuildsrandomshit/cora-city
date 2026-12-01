# Cora City

A real-time 3D browser presentation about **Cora**, a startup making corn-based packaging (boxes, film and foam) for food businesses. The camera flies over a miniature toy city, and a frosted glass panel at each stop carries the slide.

Live link (once published): https://jaisnavbuildsrandomshit.github.io/cora-city/

To run it locally, serve this folder with any static web server (for example `py -m http.server 8941`), then open `city3d/?city=miniature`. Use the arrow keys to move between stops.

The miniature city, traffic and glass panels come from the earlier RAG City presentation; the slides, camera route, diagram boards and product models were written for Cora.

![Opening: Market Square](media/01-intro.jpg)
![Three materials from corn](media/02-materials.jpg)

## Contents

Ten slides, one stop each. The speaker for each slide is named at the start of its notes.

1. **Cora.** (CEO) - name, tagline "Sustainable packaging, grown from corn", logo. Market Square.
2. **Vision and mission** (CEO) - the two statements. Market Square.
3. **Our team** (CEO) - organisation chart: CEO, CTO, CMO, CFO, COO. Tram District.
4. **Products and services** (CTO) - TPS boxes, PLA film, starch foam; CPLA hot-food tub is a candidate pending tests due 10 Dec 2026; bulk supply, usage guide, 24-hour replies. Tram District.
5. **Who buys: customer personas** (CMO) - cloud-kitchen and restaurant buyers, as research-based hypotheses. Civic Quarter.
6. **Partnerships** (CMO) - Zomato Hyperpure as a proposed channel (nothing confirmed); Cora Green Kitchen badge (marketing, not certification); launch offer. Civic Quarter.
7. **Our plan** (COO) - three-month Bengaluru pilot and go gates (assumptions). East Village.
8. **2027 departmental goals** (COO) - one goal per role. School District.
9. **2027 growth projections** (CFO) - Rs 1,200 contribution on a Rs 6,000 order, break-even about 63 orders a month, Rs 26.64 lakh projected sales (assumptions). Parkside.
10. **The investment ask** (CFO) - Rs 12 lakh for the pilot, with the split and the go/no-go justification; the CEO closes. Parkside, finale.

The Sources button lists the plain-text sources (meeting minutes and agenda, materials dossier, handoff notes, pitch content).

## Product visuals

Slides 1, 4 and 6 show slowly turning 3D models of Cora's products in the city (a TPS takeaway box, a CPLA tub, a PLA film roll, starch-foam loose fill and a stack of boxes). Slides 1 and 4 also show images (the logo, and box, tub, film and foam) in the glass panel. They are procedural concept renders built in `city3d/cora-products.js`, not photos of tested products, and the panel labels them "Concept render".

## Honesty notes

- Rupee figures, the 10% platform fee, the pilot gates and the number of trial restaurants are planning assumptions.
- Cost parity is the vision, not an achieved result. No product performance is verified yet.
- The Hyperpure listing is an application; nothing is confirmed.
- CPLA for hot food is a candidate until the hot-food and leak tests pass.
- Product models and images are concept visuals only.

## Layout

- `city3d/` - the 3D scene, camera route (`miniature-route.js`), glass panel, traffic, product models and small diagrams.
- `city3d/assets/products/` - concept renders used in the glass panel.
- `content/` - `manifest.json` (slides), `city-stops.json` (one stop per slide), `miniature-stations.json` (the six screens).
- `media/` - screenshots: `01-intro.jpg`, `02-materials.jpg`, `03-limits.jpg`, `04-finale.jpg`.

## Credits

- City model: "Downtown Toronto (Yonge and Dundas)" by Daniel Boxer, CC BY-NC 4.0 (https://sketchfab.com/3d-models/downtown-toronto-yonge-and-dundas-a867077e68b8443297d682bf4a21a1af, https://creativecommons.org/licenses/by-nc/4.0/). Source repository: https://github.com/danielboxer/vr-downtown-driving (MIT). Textures resized and re-encoded as WebP; geometry unchanged.
- Sky: "Kloppenheim 05 Pure Sky" and "Kloofendal 48d Partly Cloudy (Pure Sky)" from Poly Haven (https://polyhaven.com), CC0, downscaled to 1024 x 512.
- Full text: `city3d/assets/CREDITS.md`.
