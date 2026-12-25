# Relic Foundry: Chapter Zero

![Relic Foundry: Chapter Zero live WebGL2 gameplay with Tripo GLB models](docs/gameplay-preview.png)

Tactical 3D browser roguelite built with **Three.js**, **WebGL2**, **Rapier3D physics**, and a **Tripo OpenAPI v3** TypeScript asset pipeline for **Tripothon S1.5 Game Jam: Chapter Zero**.

- **Play Live (GitHub Pages):** https://bakhtiersizhaev.github.io/relic-foundry-chapter-zero/
- **Tripo Studio Creator Profile:** https://studio.tripo3d.ai/profile/mi6vaszg0wg6mzeosbzd
- **Author:** Bakhtier Sizhaev (Rekted Studio) — Solo Entry (`Puzzle & Strategy` / `Action & Adventure`)

## Concept

Stranded atop a crumbling sky-forge, draft two elemental shards (`Kinetic Iron`, `Arc Magnet`, `Solar Prism`, `Frost Aegis`), fuse them on the central **Sky-Forge Anvil** into one of **10 distinct 3D automaton guardians**, and deploy them across narrow stone bridge tiles. Use Rapier3D knockback physics, magnetic slow tethers, and refracted prism beams to shove **Void Raiders** off the open bridge edges for bonus Ring-Out essence across 3 escalating waves and the **Chapter Zero Colossus** boss.

## Loaded Tripo 3D Models

Both hero assets in this vertical slice were generated in **Tripo Studio** and loaded directly at runtime via `GLTFLoader` with bounding-box normalization and live triangle/mesh inspection inside the **Tripo 3D Assets** drawer:

- `models/sky_forge_anvil.glb` — Sky-Forge Anvil hero centerpiece (567 KB, 12,000 tris web LOD decimated from 320,558 faces; [Tripo Task `7337e726`](https://studio.tripo3d.ai/workspace/generate/7337e726-204c-4dfb-80b9-9ee6dc89c57e), plus Smart Mesh P2.0 alt `e85cc3bb-af7c-49fe-84e9-811ff64f9841`)
- `models/kinetic_iron_guardian.glb` — Modular guardian base mesh (657 KB, 14,000 tris web LOD decimated from 502,418 faces; [Tripo Task `a94207a1`](https://studio.tripo3d.ai/workspace/generate/a94207a1-6f77-4598-a5eb-fc6f31aa5524), tinted & outfitted per fused shard recipe)
- `models/models_provenance.json` — Task IDs, prompts, poly counts, optimization notes, and public Tripo Studio links

## Zero-Build Browser Architecture

GitHub Pages serves the repository root directly using standard ES-module import maps (no bundler step required):

- `three@0.170.0` (`GLTFLoader`, `OrbitControls`) via jsDelivr CDN
- `@dimforge/rapier3d-compat@0.14.0` rigid-body knockback physics and open-edge fall simulation
- Procedural stone masonry, rune circle, and void vortex `CanvasTexture` generators
- Optional WebAudio SFX toggle, `pixelRatio <= 1.5`, and automatic render pause on `document.hidden`

### Local Play

```bash
python -m http.server 8080
# Open http://localhost:8080
```

## Tripo OpenAPI v3 Asset Pipeline

Tripo OpenAPI v2 (`api.tripo3d.ai/v2/openapi`) shut down on October 31, 2026. `scripts/generate_assets.ts` targets the live **Tripo OpenAPI v3** endpoints (`https://openapi.tripo3d.ai/v3`) and runs directly on Node 22.18+ / 24 with native TypeScript type stripping:

```bash
# Set TRIPO_API_KEY in .env.local (gitignored)
node scripts/generate_assets.ts --check-balance
node scripts/generate_assets.ts --dry-run
node scripts/generate_assets.ts --asset guardian_arc_coil
node scripts/generate_assets.ts --trophy "Titan Ram (Kinetic Iron + Kinetic Iron)"
```

### Credit Allocation Plan (25,000 Tripo API Credits / $250 eq.)

Full budget breakdown: [`docs/tripo_api_credit_budget.json`](docs/tripo_api_credit_budget.json) and [`docs/architecture_and_pipeline.md`](docs/architecture_and_pipeline.md).

| Asset Group | Tripo API Workflow | Est. Credits | Est. USD |
|---|---|---:|---:|
| Sky-Forge Anvil & Central Platform Hero Set | Image-to-3D, Smart UV, Retopology | 2,000 | $20 |
| 8 Modular Floating Ruin & Bridge Tiles | Image-to-3D / Text-to-3D, Decimate | 3,500 | $35 |
| 5 Void Raider Enemy Classes | Image-to-3D, Decimate, Texture, Auto-Rig | 5,000 | $50 |
| Chapter Zero Colossus Boss | Image-to-3D HD, Decimate, Texture, Auto-Rig | 3,000 | $30 |
| 50+ Combinable Relic Shard & Guardian Permutations | Batch Text-to-3D / Image-to-3D, Convert | 8,500 | $85 |
| Blueprint Forge Sandbox & QA Rerolls | Runtime Victory Trophy API & QA Rerolls | 3,000 | $30 |
| **Total** | **Tripo API Programmatic Pipeline** | **25,000** | **$250** |

## License

MIT
