import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TIMINGS } from '../constants.js';
import { viewFor } from '../layout.js';

const MAX_YAW = 0.5; // rad, look-around limits
const MAX_PITCH = 0.22;
const DRAG_SPEED = 0.0042;
const RECENTER_LAMBDA = 1.1; // the view drifts back once released

// Half-width each view must keep visible (narrow screens move back).
const FIT_HALF_WIDTH = { center: 1.9, card: 1.45 };
const STATION_FIT = 1.75;

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();
const _look = new THREE.Vector3();

/**
 * Drives the camera while the room is active. Every frame it eases towards
 * the pose of the current view (frame-rate independent): changing the view
 * mid-move simply retargets, so moves are always interruptible.
 * Drag (mouse / finger) looks around within small limits.
 */
export function CameraRig({ view, roomRef, active, reducedMotion, onInteract }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const connected = useThree((s) => s.events.connected);
  const current = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), ready: false });
  const look = useRef({ yaw: 0, pitch: 0, dragging: false, x: 0, y: 0 });
  const interactRef = useRef(onInteract);
  interactRef.current = onInteract;

  // Look-around + no wheel scrolling, on the canvas container.
  useEffect(() => {
    if (!active) return undefined;
    const el = connected ?? gl.domElement;
    const l = look.current;
    const prevTouch = el.style.touchAction;
    el.style.touchAction = 'none';
    const down = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      l.dragging = true;
      l.x = e.clientX;
      l.y = e.clientY;
      interactRef.current?.();
    };
    const move = (e) => {
      if (!l.dragging) return;
      l.yaw = THREE.MathUtils.clamp(l.yaw - (e.clientX - l.x) * DRAG_SPEED, -MAX_YAW, MAX_YAW);
      l.pitch = THREE.MathUtils.clamp(l.pitch - (e.clientY - l.y) * DRAG_SPEED * 0.7, -MAX_PITCH, MAX_PITCH);
      l.x = e.clientX;
      l.y = e.clientY;
    };
    const up = () => {
      l.dragging = false;
    };
    const wheel = (e) => e.preventDefault();
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.style.touchAction = prevTouch;
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      l.dragging = false;
    };
  }, [active, connected, gl]);

  // A new view recentres the gaze.
  useEffect(() => {
    look.current.yaw = 0;
    look.current.pitch = 0;
  }, [view]);

  useFrame((state, delta) => {
    if (!active || !roomRef.current) return;
    const dt = Math.min(delta, 0.1);
    const v = viewFor(view);
    const room = roomRef.current;

    // Desired pose, world space; narrow screens step back to keep the subject.
    _pos.fromArray(v.camera.position);
    _target.fromArray(v.camera.target);
    const fit = FIT_HALF_WIDTH[v.id] ?? STATION_FIT;
    const aspect = state.size.width / Math.max(1, state.size.height);
    const dist = _pos.distanceTo(_target);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.isPerspectiveCamera ? camera.fov : 45) / 2);
    const need = fit / (tanHalf * aspect);
    if (need > dist) _pos.sub(_target).multiplyScalar(need / dist).add(_target);
    room.localToWorld(_pos);
    room.localToWorld(_target);

    const c = current.current;
    if (!c.ready || reducedMotion) {
      c.pos.copy(_pos);
      c.target.copy(_target);
      c.ready = true;
    } else {
      const k = 1 - Math.exp(-TIMINGS.cameraLambda * dt);
      c.pos.lerp(_pos, k);
      c.target.lerp(_target, k);
    }

    // Look-around: rotate the gaze around the camera, within limits.
    const l = look.current;
    if (!l.dragging) {
      const r = 1 - Math.exp(-RECENTER_LAMBDA * dt);
      l.yaw -= l.yaw * r;
      l.pitch -= l.pitch * r;
    }
    _dir.subVectors(c.target, c.pos);
    _dir.applyAxisAngle(_up, l.yaw);
    _right.crossVectors(_dir, _up).normalize();
    _dir.applyAxisAngle(_right, l.pitch);
    _look.addVectors(c.pos, _dir);

    camera.position.copy(c.pos);
    camera.lookAt(_look);
  });

  return null;
}
