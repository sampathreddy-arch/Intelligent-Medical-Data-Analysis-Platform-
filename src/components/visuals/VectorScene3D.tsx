import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { VectorResult } from '../../types/mediatrix';

function createArrowMesh(vec: THREE.Vector3, color: number, radius = 0.045): THREE.Group {
  const group = new THREE.Group();
  const len = vec.length();
  if (len < 1e-5) return group;

  const headLen = Math.min(0.42, len * 0.25);
  const shaftLen = Math.max(0.02, len - headLen);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.25,
  });

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, shaftLen, 16),
    mat
  );
  shaft.position.y = shaftLen / 2;
  group.add(shaft);

  const head = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 2.6, headLen, 20),
    mat
  );
  head.position.y = shaftLen + headLen / 2;
  group.add(head);

  const up = new THREE.Vector3(0, 1, 0);
  const dir = vec.clone().normalize();
  group.quaternion.setFromUnitVectors(up, dir);
  return group;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else mesh.material.dispose();
    }
  });
  group.clear();
}

export function VectorScene3D({
  data,
  showCross,
  showParallelogram,
  showProjection,
}: {
  data: VectorResult;
  showCross: boolean;
  showParallelogram: boolean;
  showProjection: boolean;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<{
    vectorsGroup: THREE.Group;
    requestRender: () => void;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080e18);
    scene.fog = new THREE.Fog(0x080e18, 16, 36);

    const width = mount.clientWidth || 500;
    const height = mount.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(6.5, 5.2, 7.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xa5d8ff, 0x0f172a, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e0, 1.3);
    key.position.set(8, 12, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rim.position.set(-8, 4, -8);
    scene.add(rim);

    const grid = new THREE.GridHelper(12, 12, 0x263854, 0x131d2e);
    scene.add(grid);

    const axesGroup = new THREE.Group();
    const axesLen = 5;
    axesGroup.add(createArrowMesh(new THREE.Vector3(axesLen, 0, 0), 0x475569, 0.018));
    axesGroup.add(createArrowMesh(new THREE.Vector3(0, axesLen, 0), 0x475569, 0.018));
    axesGroup.add(createArrowMesh(new THREE.Vector3(0, 0, axesLen), 0x475569, 0.018));
    scene.add(axesGroup);

    const originDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.5 })
    );
    scene.add(originDot);

    const vectorsGroup = new THREE.Group();
    scene.add(vectorsGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 24;
    controls.minDistance = 2;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth || 500;
      const h = mount.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(mount);

    stateRef.current = { vectorsGroup, requestRender, camera, controls };
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      disposeGroup(vectorsGroup);
      disposeGroup(axesGroup);
      scene.environment?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      stateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    const { vectorsGroup, requestRender } = state;
    disposeGroup(vectorsGroup);

    const u = new THREE.Vector3(data.u[0] ?? 0, data.u[2] ?? 0, data.u[1] ?? 0); // map math Z -> Three Y for intuitive right-hand view
    const v = new THREE.Vector3(data.v[0] ?? 0, data.v[2] ?? 0, data.v[1] ?? 0);

    vectorsGroup.add(createArrowMesh(u, 0x22d3ee, 0.06));
    vectorsGroup.add(createArrowMesh(v, 0x3b82f6, 0.06));

    if (showCross && data.cross_product) {
      const c = new THREE.Vector3(data.cross_product[0], data.cross_product[2], data.cross_product[1]);
      if (c.length() > 1e-4) {
        vectorsGroup.add(createArrowMesh(c, 0xf59e0b, 0.052));
      }
    }

    if (showParallelogram) {
      const p0 = new THREE.Vector3(0, 0, 0);
      const p1 = u.clone();
      const p2 = u.clone().add(v);
      const p3 = v.clone();
      const geom = new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p0, p2, p3]);
      geom.computeVertexNormals();
      const mesh = new THREE.Mesh(
        geom,
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          roughness: 0.6,
        })
      );
      vectorsGroup.add(mesh);
    }

    if (showProjection && data.projection.vector) {
      const pv = new THREE.Vector3(
        data.projection.vector[0] ?? 0,
        data.projection.vector[2] ?? 0,
        data.projection.vector[1] ?? 0
      );
      vectorsGroup.add(createArrowMesh(pv, 0xe879f9, 0.04));
      const dropGeom = new THREE.BufferGeometry().setFromPoints([u, pv]);
      const dropLine = new THREE.Line(
        dropGeom,
        new THREE.LineDashedMaterial({ color: 0xe879f9, dashSize: 0.18, gapSize: 0.12 })
      );
      dropLine.computeLineDistances();
      vectorsGroup.add(dropLine);
    }

    requestRender();
  }, [data, showCross, showParallelogram, showProjection]);

  const resetCamera = () => {
    const state = stateRef.current;
    if (!state) return;
    state.camera.position.set(6.5, 5.2, 7.5);
    state.controls.target.set(0, 0, 0);
    state.controls.update();
    state.requestRender();
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-[#1E2B40] bg-[#080E18]">
      <div ref={mountRef} className="h-[380px] w-full cursor-grab active:cursor-grabbing" />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A2538] bg-[#0A111D] px-3 py-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-cyan-300">— u</span>
          <span className="text-blue-400">— v</span>
          {showCross && <span className="text-amber-300">— u×v</span>}
          {showProjection && <span className="text-fuchsia-400">— projᵥ(u)</span>}
        </div>
        <button
          type="button"
          onClick={resetCamera}
          className="cursor-pointer text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
        >
          Reset View
        </button>
      </div>
    </div>
  );
}
