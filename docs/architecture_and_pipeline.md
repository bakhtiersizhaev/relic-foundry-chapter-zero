# Technical Pipeline Architecture — Relic Foundry: Chapter Zero

1. **Asset Manifest (`assets/manifest.json`)**:
   Defines hero props, modular floating ruin and bridge tiles, 5 Void Raider enemy classes, the Chapter Zero Colossus boss, and shard/guardian fusion recipes with target triangle budgets (`<8k tris` for guardians, `<15k tris` for boss) and Rapier3D collider primitives.

2. **Tripo OpenAPI v3 Automation CLI (`scripts/generate_assets.ts`)**:
   Tripo OpenAPI v2 (`api.tripo3d.ai/v2/openapi`) shut down on October 31, 2026. This CLI targets the live **Tripo OpenAPI v3** surface (`https://openapi.tripo3d.ai/v3`):
   - Reads `TRIPO_API_KEY` from the environment or local `.env.local` (gitignored).
   - Verifies live account credit balance via `GET /v3/account/balance` (`--check-balance`).
   - Supports dry-run budget and payload validation via `--dry-run`.
   - Submits generation tasks to `POST /v3/generation/text-to-model` and `POST /v3/generation/image-to-model`.
   - Chains optional post-processing via `POST /v3/mesh/decimate` (low-poly triangle budget) and `POST /v3/animations/rig` (auto-rigging for enemies and bosses).
   - Polls `GET /v3/tasks/{task_id}` until completion, downloads the resulting `.glb` binary into `models/`, and updates `models/models_provenance.json` with task IDs, prompts, timestamps, and model provenance.

3. **Zero-Build Browser Runtime (`index.html`, `src/`)**:
   - Loads `three@0.170.0` (plus `GLTFLoader` and `OrbitControls`) and `@dimforge/rapier3d-compat@0.14.0` directly via standard ES-module import maps.
   - Normalizes loaded Tripo `.glb` assets by bounding box (centered on X/Z, grounded at `y = 0`, shadow-enabled) and tracks live triangle/mesh counts in the in-game `Tripo 3D Assets` inspector drawer.
   - Uses clean procedural fallback meshes only if a `.glb` file is missing or fails to fetch.
   - Runs rigid-body knockback physics in Rapier3D on a narrow floating stone bridge with open side edges for tactical ring-out kills.
   - Caps `devicePixelRatio` at `1.5` and pauses rendering automatically when `document.hidden` is true.

4. **Blueprint Forge Sandbox**:
   - After defeating the Chapter Zero Colossus, players inspect the winning shard combination JSON payload and can invoke `node scripts/generate_assets.ts --trophy "<recipe>"` to generate a custom 3D victory trophy through the Tripo API.

5. **Deployment & Bundle Targets**:
   - Current playable vertical slice runs statically on GitHub Pages with zero build step.
   - Final jam submission targets a sub-50 MB HTML5 WebGL2 ZIP running at 60 FPS for direct play in the Global Arcade.
