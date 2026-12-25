import fs from "node:fs";
import path from "node:path";

type TaskType = "text_to_model" | "image_to_model";

interface ManifestAsset {
  id: string;
  group: string;
  task_type: TaskType;
  model?: string;
  image_path?: string;
  prompt: string;
  max_tris: number;
  collider: string;
  decimate?: boolean;
  rig?: boolean;
  estimated_credits: number;
  output_file: string;
}

interface Manifest {
  project: string;
  api_base_url: string;
  output_dir: string;
  provenance_file: string;
  assets: ManifestAsset[];
}

interface CliOptions {
  checkBalance: boolean;
  dryRun: boolean;
  assetId: string | null;
  group: string | null;
  trophy: string | null;
  skipDecimate: boolean;
  withRig: boolean;
  timeoutSec: number;
  baseUrlOverride: string | null;
}

interface TripoEnvelope<T> {
  code?: number;
  status?: string;
  message?: string;
  data?: T;
}

interface TaskStatusData {
  task_id?: string;
  status?: string;
  progress?: number;
  error_code?: string | number;
  error_message?: string;
  output?: {
    model_url?: string;
    pbr_model?: string;
    model?: string;
    rendered_image?: string;
    [key: string]: unknown;
  };
}

interface ProvenanceEntry {
  id: string;
  task_id: string;
  post_process_task_ids?: string[];
  source: string;
  prompt: string;
  file: string;
  bytes?: number;
  created_at: string;
  public_url?: string;
}

const DEFAULT_BASE_URL = "https://openapi.tripo3d.ai/v3";
const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "assets", "manifest.json");
const BUDGET_PATH = path.join(ROOT, "docs", "tripo_api_credit_budget.json");

function maskKey(key: string): string {
  if (key.length <= 8) return "****";
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

function loadEnvFileIfPresent(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function resolveApiKey(): string {
  loadEnvFileIfPresent(path.join(ROOT, ".env.local"));
  loadEnvFileIfPresent(path.join(ROOT, ".env"));
  const key = process.env.TRIPO_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "TRIPO_API_KEY is missing. Set it in your environment or D:\\projects\\relic-foundry-chapter-zero\\.env.local."
    );
  }
  return key;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    checkBalance: false,
    dryRun: false,
    assetId: null,
    group: null,
    trophy: null,
    skipDecimate: false,
    withRig: false,
    timeoutSec: 300,
    baseUrlOverride: null
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check-balance") {
      opts.checkBalance = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--skip-decimate") {
      opts.skipDecimate = true;
    } else if (arg === "--with-rig") {
      opts.withRig = true;
    } else if (arg === "--asset" && argv[i + 1]) {
      opts.assetId = argv[++i];
    } else if (arg === "--group" && argv[i + 1]) {
      opts.group = argv[++i];
    } else if (arg === "--trophy" && argv[i + 1]) {
      opts.trophy = argv[++i];
    } else if (arg === "--timeout" && argv[i + 1]) {
      opts.timeoutSec = Number.parseInt(argv[++i], 10) || 300;
    } else if (arg === "--base-url" && argv[i + 1]) {
      opts.baseUrlOverride = argv[++i];
    }
  }
  return opts;
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function buildBaseUrl(manifest: Manifest, override: string | null): string {
  return (override ?? manifest.api_base_url ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function apiRequest<T>(
  url: string,
  apiKey: string,
  init: RequestInit = {}
): Promise<{ status: number; json: TripoEnvelope<T> }> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(url, { ...init, headers });
  const text = await response.text();
  let json: TripoEnvelope<T> = {};
  try {
    json = JSON.parse(text) as TripoEnvelope<T>;
  } catch {
    throw new Error(`HTTP ${response.status} from ${url}: non-JSON body (${text.slice(0, 200)})`);
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}: ${json.message ?? text.slice(0, 240)}`);
  }
  return { status: response.status, json };
}

async function checkBalance(baseUrl: string, apiKey: string): Promise<void> {
  const endpoint = `${baseUrl}/account/balance`;
  const { status, json } = await apiRequest<Record<string, unknown>>(endpoint, apiKey, {
    method: "GET"
  });
  console.log(
    JSON.stringify(
      {
        http_status: status,
        endpoint,
        key_masked: maskKey(apiKey),
        response: json
      },
      null,
      2
    )
  );
}

async function pollTask(
  baseUrl: string,
  apiKey: string,
  taskId: string,
  timeoutSec: number
): Promise<TaskStatusData> {
  const deadline = Date.now() + timeoutSec * 1000;
  let delayMs = 2000;
  while (Date.now() < deadline) {
    const { json } = await apiRequest<TaskStatusData>(`${baseUrl}/tasks/${taskId}`, apiKey, {
      method: "GET"
    });
    const data = json.data ?? {};
    const state = String(data.status ?? "unknown").toLowerCase();
    const progress = typeof data.progress === "number" ? data.progress : 0;
    console.log(`  [${taskId}] status=${state} progress=${progress}%`);
    if (state === "success") {
      return data;
    }
    if (state === "failed" || state === "cancelled" || state === "banned" || state === "expired") {
      throw new Error(
        `Task ${taskId} ended with status=${state}: ${data.error_message ?? data.error_code ?? "unknown error"}`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    delayMs = Math.min(8000, Math.round(delayMs * 1.25));
  }
  throw new Error(`Task ${taskId} timed out after ${timeoutSec}s`);
}

function extractGlbUrl(taskData: TaskStatusData): string {
  const out = taskData.output ?? {};
  const url = out.model_url ?? out.pbr_model ?? out.model;
  if (typeof url === "string" && url.startsWith("http")) {
    return url;
  }
  throw new Error(`Task ${taskData.task_id ?? "?"} succeeded without a downloadable GLB URL.`);
}

async function downloadFile(url: string, outputPath: string): Promise<number> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed downloading GLB (${res.status}): ${url}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);
  return buffer.byteLength;
}

function updateProvenance(provenancePath: string, entry: ProvenanceEntry): void {
  let payload: { updated_at: string; models: ProvenanceEntry[] } = {
    updated_at: new Date().toISOString(),
    models: []
  };
  if (fs.existsSync(provenancePath)) {
    const existing = readJson<Record<string, unknown>>(provenancePath);
    if (Array.isArray(existing.models)) {
      payload = {
        updated_at: new Date().toISOString(),
        models: existing.models as ProvenanceEntry[]
      };
    }
  }
  const idx = payload.models.findIndex((m) => m.id === entry.id);
  if (idx >= 0) {
    payload.models[idx] = entry;
  } else {
    payload.models.push(entry);
  }
  fs.mkdirSync(path.dirname(provenancePath), { recursive: true });
  fs.writeFileSync(provenancePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function uploadFileForToken(baseUrl: string, apiKey: string, filePath: string): Promise<string> {
  const bytes = fs.readFileSync(filePath);
  const ext = path.extname(filePath).replace(".", "").toLowerCase() || "png";
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mime }), path.basename(filePath));
  const res = await fetch(`${baseUrl}/files`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form
  });
  const json = (await res.json()) as TripoEnvelope<{ file_token?: string; image_token?: string }>;
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} uploading ${filePath}: ${json.message ?? "upload failed"}`);
  }
  const token = json.data?.file_token ?? json.data?.image_token;
  if (!token) {
    throw new Error(`Upload succeeded for ${filePath} without returning file_token.`);
  }
  return token;
}

async function buildGenerationRequest(
  baseUrl: string,
  apiKey: string,
  asset: ManifestAsset
): Promise<{ endpoint: string; body: Record<string, unknown> }> {
  if (asset.task_type === "image_to_model") {
    const absImage = asset.image_path ? path.join(ROOT, asset.image_path) : null;
    if (!absImage || !fs.existsSync(absImage)) {
      throw new Error(
        `Asset ${asset.id} requires image_to_model concept art at ${asset.image_path ?? "(unset)"}.`
      );
    }
    const fileToken = await uploadFileForToken(baseUrl, apiKey, absImage);
    return {
      endpoint: `${baseUrl}/generation/image-to-model`,
      body: {
        model: asset.model ?? "v3.5-20261108",
        input: { file_token: fileToken },
        prompt: asset.prompt
      }
    };
  }
  return {
    endpoint: `${baseUrl}/generation/text-to-model`,
    body: {
      model: asset.model ?? "v3.5-20261108",
      prompt: asset.prompt
    }
  };
}

async function runAssetTask(
  baseUrl: string,
  apiKey: string,
  asset: ManifestAsset,
  manifest: Manifest,
  opts: CliOptions
): Promise<void> {
  const { endpoint, body } = await buildGenerationRequest(baseUrl, apiKey, asset);
  console.log(`Submitting ${asset.id} (${asset.task_type}) -> ${endpoint}`);
  const genRes = await apiRequest<{ task_id?: string }>(endpoint, apiKey, {
    method: "POST",
    body: JSON.stringify(body)
  });
  const baseTaskId = genRes.json.data?.task_id;
  if (!baseTaskId) {
    throw new Error(`Missing task_id in generation response for ${asset.id}`);
  }
  let activeTaskId = baseTaskId;
  let finalData = await pollTask(baseUrl, apiKey, activeTaskId, opts.timeoutSec);
  const postProcessIds: string[] = [];

  if (asset.decimate && !opts.skipDecimate) {
    console.log(`Decimating ${asset.id} to target <= ${asset.max_tris} tris`);
    const decRes = await apiRequest<{ task_id?: string }>(`${baseUrl}/mesh/decimate`, apiKey, {
      method: "POST",
      body: JSON.stringify({
        original_model_task_id: activeTaskId,
        face_limit: asset.max_tris,
        quad: false,
        smart_uv: true
      })
    });
    if (decRes.json.data?.task_id) {
      activeTaskId = decRes.json.data.task_id;
      postProcessIds.push(activeTaskId);
      finalData = await pollTask(baseUrl, apiKey, activeTaskId, opts.timeoutSec);
    }
  }

  if (asset.rig || opts.withRig) {
    console.log(`Auto-rigging ${asset.id}`);
    const rigRes = await apiRequest<{ task_id?: string }>(`${baseUrl}/animations/rig`, apiKey, {
      method: "POST",
      body: JSON.stringify({
        original_model_task_id: activeTaskId,
        model_type: "biped"
      })
    });
    if (rigRes.json.data?.task_id) {
      activeTaskId = rigRes.json.data.task_id;
      postProcessIds.push(activeTaskId);
      finalData = await pollTask(baseUrl, apiKey, activeTaskId, opts.timeoutSec);
    }
  }

  const glbUrl = extractGlbUrl(finalData);
  const absOut = path.join(ROOT, asset.output_file);
  const bytes = await downloadFile(glbUrl, absOut);
  console.log(`Saved ${asset.output_file} (${bytes} bytes)`);

  updateProvenance(path.join(ROOT, manifest.provenance_file), {
    id: asset.id,
    task_id: activeTaskId,
    post_process_task_ids: postProcessIds,
    source: "tripo_openapi_v3",
    prompt: asset.prompt,
    file: asset.output_file,
    bytes,
    created_at: new Date().toISOString()
  });
}

function runDryRun(manifest: Manifest, selected: ManifestAsset[], baseUrl: string): void {
  const budget = fs.existsSync(BUDGET_PATH)
    ? readJson<{ total_credits: number; usd_equivalent_at_1_cent_per_credit: number }>(BUDGET_PATH)
    : null;
  const estTotal = selected.reduce((sum, a) => sum + a.estimated_credits, 0);
  const summary = {
    mode: "dry-run",
    api_base_url: baseUrl,
    selected_assets: selected.length,
    estimated_credits_for_selection: estTotal,
    budget_total_credits: budget?.total_credits ?? 25000,
    budget_usd_equivalent: budget?.usd_equivalent_at_1_cent_per_credit ?? 250,
    tasks: selected.map((a) => ({
      id: a.id,
      group: a.group,
      endpoint:
        a.task_type === "image_to_model"
          ? `${baseUrl}/generation/image-to-model`
          : `${baseUrl}/generation/text-to-model`,
      post_process: [
        ...(a.decimate ? [`${baseUrl}/mesh/decimate (face_limit=${a.max_tris})`] : []),
        ...(a.rig ? [`${baseUrl}/animations/rig`] : [])
      ],
      output_file: a.output_file,
      estimated_credits: a.estimated_credits
    }))
  };
  console.log(JSON.stringify(summary, null, 2));
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const manifest = readJson<Manifest>(MANIFEST_PATH);
  const baseUrl = buildBaseUrl(manifest, opts.baseUrlOverride);

  if (opts.checkBalance) {
    const apiKey = resolveApiKey();
    await checkBalance(baseUrl, apiKey);
    return;
  }

  let selected = manifest.assets;
  if (opts.trophy) {
    const slug = opts.trophy
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    selected = [
      {
        id: `trophy_${slug || "champion"}`,
        group: "blueprint_forge_trophy",
        task_type: "text_to_model",
        model: "v3.5-20261108",
        prompt: `Ornate bronze and cyan crystal victory trophy statuette inspired by ${opts.trophy}, carved stone plinth, stylized fantasy PBR collectible, isolated object`,
        max_tris: 6000,
        collider: "box",
        decimate: true,
        rig: false,
        estimated_credits: 300,
        output_file: `models/trophy_${slug || "champion"}.glb`
      }
    ];
  } else if (opts.assetId) {
    selected = manifest.assets.filter((a) => a.id === opts.assetId);
  } else if (opts.group) {
    selected = manifest.assets.filter((a) => a.group === opts.group);
  }

  if (selected.length === 0) {
    throw new Error("No manifest assets matched the provided filters.");
  }

  if (opts.dryRun) {
    runDryRun(manifest, selected, baseUrl);
    return;
  }

  const apiKey = resolveApiKey();
  for (const asset of selected) {
    await runAssetTask(baseUrl, apiKey, asset, manifest, opts);
  }
}

main().catch((err) => {
  console.error("ERROR:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
