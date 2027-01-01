# Real IMAX or LieMAX

Live at https://imax.yilmazk.com/

If you make your own version, by hand or with an AI tool, put a visible link back to https://imax.yilmazk.com on your page.

A world map of IMAX theaters that says which ones show the full tall 1.43 picture. Plain HTML, CSS and JavaScript, no build step. Serve the folder with any static server, for example `python3 -m http.server`.

- `data/theaters.json`: first record is a summary, then one theater per line. `a: 1` means the marker is at the city center.
- `data/world.json`: land, state lines, lakes and city names.

## The rule

- **Real IMAX:** a 1.43 picture from a GT laser projector (or film alone).
- **Real on 70mm nights:** a 1.43 screen and a 15/70 film projector, with 1.90 digital.
- **LieMAX:** the picture never gets taller than 1.90.
- **Dome:** its own label.

## Credits

- Theater data: [r-imax/imaxguide](https://github.com/r-imax/imaxguide), MIT License, Copyright (c) 2024-2026 Anthony Lavado and imaxguide contributors. Changes: 16 theaters listed twice were merged and 30 screen widths with a missing digit were corrected. The MIT text is in `DATA-LICENSE.txt`.
- Theater locations: Overture Maps Foundation places, release 2026-12-16. CDLA Permissive 2.0 (Meta, Microsoft and others) and Apache 2.0 (Copyright 2024 Foursquare Labs, Inc. All rights reserved). Matched by name, some by the mall they are in, and a few landmarks placed by hand. Points in China from sources other than Meta were converted from GCJ-02 to WGS-84. About 480 points, most of them malls in China, come from OpenStreetMap, © OpenStreetMap contributors, ODbL.
- City centers: GeoNames, CC BY 4.0.
- Map shapes: Natural Earth, public domain.
- Leaflet 1.9.4, BSD 2-Clause. Archivo font, SIL Open Font License.
- Street tiles, where shown: © OpenStreetMap contributors.

## License

My code is [MIT](LICENSE), so keep the copyright notice in any copy. For the link back, see the top of this page.

The MIT license here doesn't cover the theater and map data, Leaflet or the Archivo font. Those keep their own licenses, listed under Credits.

Not affiliated with IMAX Corporation.
