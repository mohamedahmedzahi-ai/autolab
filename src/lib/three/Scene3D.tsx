'use client';

/**
 * AutoLab — Canvas 3D commun (ÉTAPE 4).
 * Monte un renderer Three.js + OrbitControls (rotation / zoom / pan à la souris),
 * ajoute l'éclairage « dark lab », greffe le root de la scène du système et
 * appelle handle.update(state) à chaque frame : l'animation est pilotée par
 * l'état de la simulation (SimState), jamais par des valeurs préchargées.
 *
 * Importé via next/dynamic({ ssr: false }) — voir sim3d.tsx.
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SceneHandle, SimState } from './types';

export default function Scene3D({
  handle,
  stateRef,
  height = 420,
}: {
  handle: SceneHandle;
  stateRef: { current: SimState };
  height?: number;
}) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const div = divRef.current;
    if (!div) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(div.clientWidth || 640, height);
    div.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070b13');
    scene.fog = new THREE.Fog('#070b13', 26, 90);

    // Éclairage commun « dark lab »
    scene.add(new THREE.HemisphereLight(0x9fc9ff, 0x0a0f1a, 1.05));
    const dir = new THREE.DirectionalLight(0xffffff, 1.25);
    dir.position.set(7, 12, 6);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.5);
    rim.position.set(-8, 5, -7);
    scene.add(rim);

    const w = div.clientWidth || 640;
    const camera = new THREE.PerspectiveCamera(45, w / height, 0.1, 400);
    camera.position.set(...(handle.cameraPos ?? [7, 4.5, 9]));

    const controls = new OrbitControls(camera, renderer.domElement);
    const tgt = new THREE.Vector3(...(handle.cameraTarget ?? [0, 1, 0]));
    controls.target.copy(tgt);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 70;
    controls.minDistance = 1.5;

    scene.add(handle.root);

    const clock = new THREE.Clock();
    let raf = 0;
    let alive = true;
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.06);
      try {
        handle.update(stateRef.current, dt);
      } catch {
        /* la scène ne doit jamais casser la boucle de rendu */
      }
      controls.update();
      renderer.render(scene, camera);
    };
    loop();

    const ro = new ResizeObserver(() => {
      const cw = div.clientWidth || 640;
      renderer.setSize(cw, height);
      camera.aspect = cw / height;
      camera.updateProjectionMatrix();
    });
    ro.observe(div);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      handle.dispose?.();
      scene.remove(handle.root);
      renderer.dispose();
      if (renderer.domElement.parentElement === div) div.removeChild(renderer.domElement);
    };
  }, [handle, height, stateRef]);

  return <div className="scene3d" style={{ height }} ref={divRef} />;
}
