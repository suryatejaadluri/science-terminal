# Notes for coding agents

## Interface design

All interface work in this project must follow the design rulebook in `design/DESIGN.md`.

- Use the colors, sizes, spacing, corners, shadows, timings and screen widths from `design/tokens.css`. Do not write raw values in interface code; if a value is missing, add it to the design files first.
- Use `design/scene-look.js` for everything about the look of the 3D model: materials, lights, glow, particles, the beam and labels.
- `design/science-terminal-design-system.html` is the visual reference. Where the written rules and that page disagree, the page wins.
- The 3D stage is always dark, and a color on the model always means a physical thing.
