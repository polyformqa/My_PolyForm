import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const getExt = (fileName = "") => fileName.split(".").pop()?.toLowerCase();

// Known color mappings for common colors
const knownColors = {
  White: "#f8fafc",
  Black: "#020617",
  Red: "#ef4444",
  Blue: "#3b82f6",
  Orange: "#F5A623",
  Pink: "#ec4899",
  Green: "#22c55e",
  Yellow: "#eab308",
  Gray: "#6b7280",
  Grey: "#6b7280",
  Clear: "#e2e8f0",
  Purple: "#a855f7",
  Violet: "#8b5cf6",
  Brown: "#a16207",
  Beige: "#d4c4a8",
  Navy: "#1e3a5f",
  Teal: "#14b8a6",
  Cyan: "#06b6d4",
  Magenta: "#d946ef",
  Gold: "#ca8a04",
  Silver: "#94a3b8",
  Bronze: "#cd7f32",
  Copper: "#b87333",
  "Other/Not sure": "#0f172a",
};

// Generate a color from any string name
const getColorFromName = (colorName) => {
  if (!colorName) return "#0f172a";
  
  // Check if it's a known color
  const normalized = colorName.trim();
  if (knownColors[normalized]) return knownColors[normalized];
  
  // Check case-insensitive
  const lowerName = normalized.toLowerCase();
  for (const [key, value] of Object.entries(knownColors)) {
    if (key.toLowerCase() === lowerName) return value;
  }
  
  // Generate a consistent color from the string
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = normalized.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash % 360);
  return `hsl(${h}, 70%, 50%)`;
};

// Max file size for 3D preview (bytes) — desktop vs mobile
const isMobile = () => /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
const PREVIEW_LIMIT_MOBILE = 5 * 1024 * 1024;    // 5 MB
const PREVIEW_LIMIT_DESKTOP = 30 * 1024 * 1024;  // 30 MB

export const ModelViewer3D = ({ file, selectedColor = "Other/Not sure" }) => {
  const mountRef = useRef(null);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState(false);
  const [skipReason, setSkipReason] = useState("");

  useEffect(() => {
    setSkipped(false);
    setSkipReason("");
    if (!file || !mountRef.current) return undefined;

    const extension = getExt(file.name);

    // STEP files never get a preview
    if (extension === "step" || extension === "stp") {
      setSkipped(true);
      setSkipReason("STEP files can't be previewed in the browser. Your file has been accepted for quoting.");
      setError("");
      return undefined;
    }

    // Skip preview for files too large for the device
    const limit = isMobile() ? PREVIEW_LIMIT_MOBILE : PREVIEW_LIMIT_DESKTOP;
    if (file.size > limit) {
      setSkipped(true);
      setSkipReason("Your file is too large to render a 3D preview, but don't worry — the analysis and quoting will work just fine.");
      setError("");
      return undefined;
    }

    let frameId;
    let renderer;
    const mount = mountRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f8fafc");

    const width = mount.clientWidth;
    const height = mount.clientHeight;
    const camera = new THREE.PerspectiveCamera(50, width / Math.max(height, 1), 0.1, 5000);
    camera.position.set(180, 140, 220);

    renderer = new THREE.WebGLRenderer({ antialias: !isMobile() });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile() ? 1.5 : 2));
    renderer.setSize(width, height);
    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.enablePan = true;

    const hemi = new THREE.HemisphereLight(0xffffff, 0xb6c2d1, 1.3);
    const directional = new THREE.DirectionalLight(0xffffff, 1.0);
    directional.position.set(200, 180, 80);
    const backLight = new THREE.DirectionalLight(0xffffff, 0.4);
    backLight.position.set(-100, -80, -150);
    scene.add(hemi, directional, backLight);

    const grid = new THREE.GridHelper(280, 14, 0xdbe4f0, 0xe5eaf1);
    grid.position.y = -35;
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    scene.add(grid);

    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };

    const addObject = (object) => {
      const box = new THREE.Box3().setFromObject(object);
      const center = box.getCenter(new THREE.Vector3());
      object.position.sub(center);

      const size = box.getSize(new THREE.Vector3()).length();
      const fit = Math.max(size, 20);
      camera.near = fit / 200;
      camera.far = fit * 20;
      camera.position.set(fit * 1.2, fit * 0.9, fit * 1.4);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      scene.add(object);
      animate();
    };

    const buildPreview = async () => {
      try {
        setError("");
        const buffer = await file.arrayBuffer();
        const materialColor = getColorFromName(selectedColor);

        if (extension === "stl") {
          const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          geometry.computeVertexNormals();
          const mesh = new THREE.Mesh(
            geometry,
            new THREE.MeshStandardMaterial({ color: materialColor, metalness: 0.25, roughness: 0.5 }),
          );
          addObject(mesh);
          return;
        }

        if (extension === "3mf") {
          const { ThreeMFLoader } = await import("three/examples/jsm/loaders/3MFLoader.js");
          const loader = new ThreeMFLoader();
          const object = loader.parse(buffer);

          object.traverse((child) => {
            if (child.isMesh) {
              child.material = new THREE.MeshStandardMaterial({
                color: materialColor,
                metalness: 0.2,
                roughness: 0.6,
              });
            }
          });

          addObject(object);
          return;
        }

        if (extension === "obj") {
          const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");
          const loader = new OBJLoader();
          const text = new TextDecoder().decode(buffer);
          const object = loader.parse(text);
          object.traverse((child) => {
            if (child.isMesh) {
              child.material = new THREE.MeshStandardMaterial({
                color: materialColor,
                metalness: 0.25,
                roughness: 0.5,
              });
            }
          });
          addObject(object);
          return;
        }

        setError("Preview is available for STL, 3MF, and OBJ files.");
      } catch {
        setError("Could not render this model preview.");
      }
    };

    buildPreview();

    const onResize = () => {
      if (!mount || !renderer) return;
      const nextWidth = mount.clientWidth;
      const nextHeight = mount.clientHeight;
      camera.aspect = nextWidth / Math.max(nextHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(nextWidth, nextHeight);
    };

    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      if (frameId) cancelAnimationFrame(frameId);
      controls.dispose();
      renderer?.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [file, selectedColor]);

  return (
    <div className="space-y-2" data-testid="quote-model-viewer-wrapper">
      {skipped ? (
        <div className="flex h-[320px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50" data-testid="quote-model-viewer-skipped">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          <p className="text-sm font-semibold text-slate-700">File accepted — preview skipped</p>
          <p className="max-w-xs text-center text-xs text-slate-500">
            Your file is too large to render a 3D preview, but don't worry — the analysis and quoting will work just fine.
          </p>
        </div>
      ) : (
        <div className="h-[320px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50" ref={mountRef} data-testid="quote-model-viewer-canvas" />
      )}
      {error ? (
        <p className="text-sm font-medium text-red-600" data-testid="quote-model-viewer-error">
          {error}
        </p>
      ) : !skipped ? (
        <p className="text-xs text-slate-500" data-testid="quote-model-viewer-help">
          Drag to rotate • Scroll to zoom
        </p>
      ) : null}
    </div>
  );
};
