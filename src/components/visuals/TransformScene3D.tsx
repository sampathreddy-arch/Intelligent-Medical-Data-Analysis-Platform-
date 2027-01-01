import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TransformResult } from '../../types/mediatrix';

const CUBE_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const CUBE_FACES: Array<[number, number, number]> = [
  [0, 1, 2], [0, 2, 3],
  [4, 6, 5], [4, 7, 6],
  [0, 5, 1], [0, 4, 5],
  [2, 7, 3], [2, 6, 7],
  [0, 7, 4], [0, 3, 7],
  [1, 6, 2], [1, 5, 6],
];

function arrow3(vec: THREE.Vector3, color: number, radius = 0.04): THREE.Group {
  const g = new THREE.Group();
  const len = vec.length();
  if (len < 1e-4) return g;
  const head = Math.min(0.28, len * 0.25);
  const shaft = Math.max(0.02, len - head);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, shaft, 14), mat);
  cyl.position.y = shaft / 2;
  g.add(cyl);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.5, head, 18), mat);
  cone.position.y = shaft + head / 2;
  g.add(cone);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.clone().normalize());
  return g;
}

function disposeChildren(g: THREE.Group) {
  g.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
  g.clear();
}

export function TransformScene3D({ data }: { data: TransformResult }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<{
    dynGroup: THREE.Group;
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
    scene.fog = new THREE.Fog(0x080e18, 15, 34);

    const w = mount.clientWidth || 500;
    const h = mount.clientHeight || 400;
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(4.5, 3.8, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xbce3ff, 0x0f172a, 0.9));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.25);
    key.position.set(6, 10, 6);
    scene.add(key);

    scene.add(new THREE.GridHelper(10, 10, 0x253751, 0x131e30));
    const dynGroup = new THREE.Group();
    scene.add(dynGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0.5, 0.5, 0.5);

    let frameId = 0;
    let busy = false;
    let dirty = false;
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (busy) {
        dirty = true;
        return;
      }
      busy = true;
      frameId = requestAnimationFrame(() => {
        dirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          busy = false;
          if (dirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);
    const ro = new ResizeObserver(() => {
      const rw = mount.clientWidth || 500;
      const rh = mount.clientHeight || 400;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      requestRender();
    });
    ro.observe(mount);

    ctxRef.current = { dynGroup, requestRender, camera, controls };
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      disposeChildren(dynGroup);
      scene.environment?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      ctxRef.current = null;
    };
  }, []);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { dynGroup, requestRender } = ctx;
    disposeChildren(dynGroup);

    const orig = data.geometry.unit_cube_original ?? [];
    const trans = data.geometry.unit_cube_transformed ?? [];
    const mapPt = (p: number[]) => new THREE.Vector3(p[0] ?? 0, p[2] ?? 0, p[1] ?? 0);

    // Original wireframe cube
    if (orig.length === 8) {
      const edgePts: THREE.Vector3[] = [];
      CUBE_EDGES.forEach(([a, b]) => {
        edgePts.push(mapPt(orig[a]), mapPt(orig[b]));
      });
      const og = new THREE.BufferGeometry().setFromPoints(edgePts);
      dynGroup.add(new THREE.LineSegments(og, new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 })));
    }

    // Transformed parallelepiped
    const col = data.orientation_reversed ? 0xf59e0b : 0x22d3ee;
    if (trans.length === 8) {
      const edgePts: THREE.Vector3[] = [];
      CUBE_EDGES.forEach(([a, b]) => {
        edgePts.push(mapPt(trans[a]), mapPt(trans[b]));
      });
      dynGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edgePts), new THREE.LineBasicMaterial({ color: col })));

      const facePts: THREE.Vector3[] = [];
      CUBE_FACES.forEach(([a, b, c]) => {
        facePts.push(mapPt(trans[a]), mapPt(trans[b]), mapPt(trans[c]));
      });
      const fg = new THREE.BufferGeometry().setFromPoints(facePts);
      fg.computeVertexNormals();
      dynGroup.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({
        color: col,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        roughness: 0.5,
      })));
    }

    const bT = data.geometry.basis_transformed;
    if (bT && bT.length === 3) {
      dynGroup.add(arrow3(mapPt(bT[0]), 0x10b981, 0.036));
      dynGroup.add(arrow3(mapPt(bT[1]), 0xf59e0b, 0.036));
      dynGroup.add(arrow3(mapPt(bT[2]), 0x60a5fa, 0.036));
    }

    requestRender();
  }, [data]);

  const resetView = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.camera.position.set(4.5, 3.8, 5.2);
    ctx.controls.target.set(0.5, 0.5, 0.5);
    ctx.controls.update();
    ctx.requestRender();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[#1E2B40] bg-[#080E18]">
      <div ref={mountRef} className="h-[400px] w-full cursor-grab active:cursor-grabbing" />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A2538] bg-[#0A111D] px-3 py-2 text-[11px] font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-400">Wire: Original</span>
          <span className={data.orientation_reversed ? 'text-amber-300' : 'text-cyan-300'}>Solid: Transformed</span>
          <span className="text-emerald-400">T(î)</span>
          <span className="text-amber-300">T(ĵ)</span>
          <span className="text-blue-400">T(k̂)</span>
        </div>
        <button type="button" onClick={resetView} className="cursor-pointer text-slate-300 hover:text-cyan-300">
          Reset View
        </button>
      </div>
    </div>
  );
}
