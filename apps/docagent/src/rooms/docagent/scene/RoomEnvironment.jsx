import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  domeVertex,
  domeFragment,
  floorVertex,
  floorFragment,
  dustVertex,
  dustFragment,
} from '../shaders/environment.js';
import { COLORS } from '../constants.js';

const DOME_RADIUS = 14;
const FLOOR_RADIUS = 9;

/** Dark room shell: dome, floor with an ember light pool, floating dust. */
export function RoomEnvironment({ quality, reducedMotion }) {
  const res = useMemo(() => {
    const dome = new THREE.SphereGeometry(DOME_RADIUS, 32, 16);
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: domeVertex,
      fragmentShader: domeFragment,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uBottom: { value: new THREE.Color(COLORS.night) },
        uHorizon: { value: new THREE.Color(COLORS.nightMid) },
        uTop: { value: new THREE.Color(COLORS.night) },
      },
    });

    const floor = new THREE.CircleGeometry(FLOOR_RADIUS, 64);
    const floorMat = new THREE.ShaderMaterial({
      vertexShader: floorVertex,
      fragmentShader: floorFragment,
      uniforms: {
        uBase: { value: new THREE.Color(COLORS.night) },
        uGlow: { value: new THREE.Color(COLORS.emberDeep) },
        uGlowIntensity: { value: 0.35 },
        uTime: { value: 0 },
        uRadius: { value: FLOOR_RADIUS },
      },
    });

    let dust = null;
    let dustMat = null;
    if (quality.dust > 0) {
      const n = quality.dust;
      const pos = new Float32Array(n * 3);
      const seed = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 9;
        pos[i * 3 + 1] = Math.random() * 4.5;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.5;
        seed[i] = Math.random();
      }
      dust = new THREE.BufferGeometry();
      dust.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      dust.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      dust.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.25, -0.5), 8);
      dustMat = new THREE.ShaderMaterial({
        vertexShader: dustVertex,
        fragmentShader: dustFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uProjScale: { value: 500 },
          uColor: { value: new THREE.Color(COLORS.ember) },
        },
      });
    }
    return { dome, domeMat, floor, floorMat, dust, dustMat };
  }, [quality.dust]);

  useEffect(
    () => () => {
      for (const r of Object.values(res)) r?.dispose();
    },
    [res],
  );

  useFrame((state, delta) => {
    const dt = reducedMotion ? 0 : Math.min(delta, 0.1);
    res.floorMat.uniforms.uTime.value += dt;
    if (res.dustMat) {
      const u = res.dustMat.uniforms;
      u.uTime.value += dt;
      const bufferHeight = state.size.height * state.gl.getPixelRatio();
      u.uProjScale.value = bufferHeight / (2 * Math.tan(THREE.MathUtils.degToRad(state.camera.fov ?? 50) / 2));
    }
  });

  return (
    <group>
      <mesh geometry={res.dome} material={res.domeMat} renderOrder={-10} />
      <mesh geometry={res.floor} material={res.floorMat} rotation={[-Math.PI / 2, 0, 0]} />
      {res.dust && <points geometry={res.dust} material={res.dustMat} frustumCulled={false} />}
    </group>
  );
}
