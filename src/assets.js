import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function countGeometryStats(root) {
  let triangles = 0;
  let meshes = 0;
  root.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    meshes += 1;
    const geom = child.geometry;
    if (geom.index) {
      triangles += Math.floor(geom.index.count / 3);
    } else if (geom.attributes?.position) {
      triangles += Math.floor(geom.attributes.position.count / 3);
    }
  });
  return { triangles, meshes };
}

function normalizeModelToHeight(sceneObj, targetHeight) {
  const wrapper = new THREE.Group();
  wrapper.add(sceneObj);

  sceneObj.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(sceneObj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  rawBox.getSize(size);
  rawBox.getCenter(center);

  const safeHeight = Math.max(size.y, 0.001);
  const scale = targetHeight / safeHeight;
  sceneObj.scale.multiplyScalar(scale);
  sceneObj.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(sceneObj);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  sceneObj.position.x -= scaledCenter.x;
  sceneObj.position.z -= scaledCenter.z;
  sceneObj.position.y -= scaledBox.min.y;

  sceneObj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material && "envMapIntensity" in child.material) {
        child.material.envMapIntensity = 1.05;
      }
    }
  });

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  const stats = countGeometryStats(wrapper);
  return { wrapper, stats, size: finalSize };
}

function createProceduralAnvilFallback() {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x454f63,
    roughness: 0.78,
    metalness: 0.16
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb0753f,
    roughness: 0.36,
    metalness: 0.72
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x3ce6d8,
    emissive: 0x26c7ba,
    emissiveIntensity: 1.5,
    roughness: 0.25
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.55, 8), stoneMat);
  base.position.y = 0.275;
  group.add(base);

  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), stoneMat);
  waist.position.y = 0.88;
  group.add(waist);

  const horn = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.92), bronzeMat);
  horn.position.y = 1.42;
  group.add(horn);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), bronzeMat);
  tip.rotation.z = -Math.PI / 2;
  tip.rotation.x = Math.PI / 4;
  tip.position.set(1.38, 1.42, 0);
  group.add(tip);

  for (const sx of [-0.54, 0.54]) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), runeMat);
    crystal.position.set(sx, 0.95, 0.38);
    crystal.scale.set(0.8, 1.6, 0.7);
    group.add(crystal);
  }

  return normalizeModelToHeight(group, 2.35);
}

function createProceduralGuardianFallback() {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x515c70,
    roughness: 0.46,
    metalness: 0.65
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xbd7c3e,
    roughness: 0.35,
    metalness: 0.78
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffa642,
    emissive: 0xff8018,
    emissiveIntensity: 1.5
  });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.48), ironMat);
  legs.position.y = 0.23;
  group.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.68), ironMat);
  torso.position.y = 0.88;
  group.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), coreMat);
  core.position.set(0, 0.92, 0.36);
  group.add(core);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.4), trimMat);
  head.position.y = 1.44;
  group.add(head);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.62), trimMat);
  shield.position.set(-0.62, 0.82, 0.22);
  group.add(shield);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.68, 0.28), ironMat);
  arm.position.set(0.64, 0.84, 0.05);
  group.add(arm);

  return normalizeModelToHeight(group, 1.55);
}

function normalizeProvenanceMap(raw) {
  const byId = {};
  if (!raw || typeof raw !== "object") return byId;
  const list = Array.isArray(raw.models)
    ? raw.models
    : Array.isArray(raw.assets)
      ? raw.assets
      : null;

  if (list) {
    for (const entry of list) {
      const id = entry.id || entry.asset_id || entry.name;
      if (id) byId[id] = entry;
    }
    return byId;
  }

  for (const [k, v] of Object.entries(raw)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      byId[k] = v;
    }
  }
  return byId;
}

export async function loadTripoAssets(onProgress) {
  const loader = new GLTFLoader();
  let provenance = {};
  let provenanceLoaded = false;

  try {
    const res = await fetch("./models/models_provenance.json", { cache: "no-store" });
    if (res.ok) {
      const raw = await res.json();
      provenance = normalizeProvenanceMap(raw);
      provenanceLoaded = true;
    }
  } catch {
    provenance = {};
  }

  const specs = [
    {
      id: "sky_forge_anvil",
      label: "Sky-Forge Anvil",
      url: "./models/sky_forge_anvil.glb",
      targetHeight: 2.35,
      fallback: createProceduralAnvilFallback
    },
    {
      id: "kinetic_iron_guardian",
      label: "Kinetic Iron Guardian",
      url: "./models/kinetic_iron_guardian.glb",
      targetHeight: 1.55,
      fallback: createProceduralGuardianFallback
    }
  ];

  const models = {};
  const records = [];

  for (const spec of specs) {
    if (onProgress) onProgress(`Loading ${spec.label}...`);
    const meta = provenance[spec.id] ?? {};
    try {
      const gltf = await loader.loadAsync(spec.url);
      const { wrapper, stats, size } = normalizeModelToHeight(gltf.scene, spec.targetHeight);
      models[spec.id] = wrapper;
      records.push({
        id: spec.id,
        label: spec.label,
        url: spec.url,
        loadedFromGlb: true,
        triangles: stats.triangles,
        meshes: stats.meshes,
        dimensions: `${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`,
        taskId: meta.task_id || meta.model_id || meta.tripo_task_id || "local GLB",
        prompt: meta.prompt || "Stylized Tripo 3D asset generated for Chapter Zero.",
        publicUrl: meta.tripo_studio_url || meta.public_url || meta.studio_url || meta.url || ""
      });
    } catch {
      const { wrapper, stats, size } = spec.fallback();
      models[spec.id] = wrapper;
      records.push({
        id: spec.id,
        label: spec.label,
        url: spec.url,
        loadedFromGlb: false,
        triangles: stats.triangles,
        meshes: stats.meshes,
        dimensions: `${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`,
        taskId: "procedural fallback",
        prompt: meta.prompt || "GLB unavailable; displaying procedural stand-in.",
        publicUrl: ""
      });
    }
  }

  return { models, records, provenanceLoaded };
}
