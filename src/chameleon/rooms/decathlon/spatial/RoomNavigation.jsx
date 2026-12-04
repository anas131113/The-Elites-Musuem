import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, MathUtils, Raycaster, Vector2, Vector3 } from 'three';
import { entry, roomPath, stops, walkable, workshopStops } from './layout.js';

const forwardKeys = ['w', 'z', 'arrowup'];
const backKeys = ['s', 'arrowdown'];
const leftKeys = ['a', 'q', 'arrowleft'];
const rightKeys = ['d', 'arrowright'];
const motionKeys = [...forwardKeys, ...backKeys, ...leftKeys, ...rightKeys, 'shift'];
const center = new Vector2();

export default function RoomNavigation({active, blocked, reducedMotion, initialPosition=entry,
  initialOrientation, command, direction, controls, onLockChange, onLockError, onInteract, sensitivity=1, suspended=false}) {
  const {camera, gl, scene, invalidate} = useThree();
  const rotation = useRef(new Euler(0, 0, 0, 'YXZ'));
  const keys = useRef(new Set());
  const route = useRef([]);
  const target = useRef(null);
  const velocity = useRef(new Vector2());
  const ray = useRef(new Raycaster());
  const latest = useRef(null);
  latest.current = {blocked, onInteract, onLockChange, onLockError, sensitivity};

  useEffect(() => {
    camera.position.set(...initialPosition);
    if (initialOrientation) {
      rotation.current.set(initialOrientation[0], initialOrientation[1], 0, 'YXZ');
      camera.quaternion.setFromEuler(rotation.current);
    } else {
      camera.lookAt(...stops.overview.target);
      rotation.current.setFromQuaternion(camera.quaternion, 'YXZ');
    }
    invalidate();
  }, [camera, initialPosition, initialOrientation, invalidate]);

  useEffect(() => {
    if (!active) return;
    const canvas = gl.domElement;
    canvas.tabIndex = -1;
    let drag = null;
    let touch = false;
    let lockDenied = false;
    const locked = () => document.pointerLockElement === canvas;
    const clear = () => {
      keys.current.clear();
      direction.current = null;
      velocity.current.set(0, 0);
      drag = null;
    };
    function lockError() {
      if (lockDenied) return;
      lockDenied=true;
      latest.current.onLockChange?.(false);
      latest.current.onLockError?.();
    }
    function request() {
      if (lockDenied || matchMedia('(pointer:coarse)').matches) return;
      if (!canvas.requestPointerLock) {lockError();return;}
      try {
        canvas.requestPointerLock()?.catch(lockError);
      } catch { lockError(); }
    }
    function unlock() {
      clear();
      if (locked()) document.exitPointerLock?.();
    }
    function select() {
      camera.updateMatrixWorld();
      ray.current.setFromCamera(center, camera);
      ray.current.far = 3.6;
      const hits = ray.current.intersectObjects(scene.children, true)
        .filter(hit => hit.object.userData.exhibitAction);
      const nearest = hits[0];
      const exact = nearest && hits.find(hit =>
        hit.object.userData.precise && hit.distance <= nearest.distance + .48);
      const hit = exact || nearest;
      const nearby=controls.nearby;
      if (nearby?.interactive && nearby.workshopIndex!==undefined) latest.current.onInteract?.(nearby.id,'circular',nearby.workshopIndex);
      else if (hit) hit.object.userData.exhibitAction();
      else if (controls.nearby?.interactive) latest.current.onInteract?.(controls.nearby.id, controls.nearby.panel ?? 'product');
    }
    function lockChanged() { clear(); if(locked()) canvas.focus({preventScroll:true}); latest.current.onLockChange?.(locked()); }
    function rotate(dx, dy) {
      route.current = [];
      target.current = null;
      const rate = .0025 * latest.current.sensitivity;
      rotation.current.y -= dx * rate;
      rotation.current.x = MathUtils.clamp(rotation.current.x - dy * rate, -1.42, 1.42);
      camera.quaternion.setFromEuler(rotation.current);
      invalidate();
    }
    function down(event) {
      if (event.key === 'Escape') { unlock(); return; }
      if (latest.current.blocked || event.altKey || event.ctrlKey || event.metaKey ||
          event.target.closest?.('input,select,textarea,button,summary,[contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (key === 'e' && !event.repeat) { select(); return; }
      if (!motionKeys.includes(key)) return;
      event.preventDefault();
      keys.current.add(key);
      route.current = [];
      target.current = null;
      invalidate();
    }
    const up = event => keys.current.delete(event.key.toLowerCase());
    function pointerDown(event) {
      touch = event.pointerType === 'touch' || matchMedia('(pointer:coarse)').matches;
      if (!latest.current.blocked && !locked() && event.button === 0) {
        drag = [event.pointerId, event.clientX, event.clientY, event.clientX, event.clientY];
      }
    }
    function pointerMove(event) {
      if (latest.current.blocked || locked() || !drag || drag[0] !== event.pointerId) return;
      if (Math.hypot(event.clientX - drag[3], event.clientY - drag[4]) < 5 &&
          !canvas.hasPointerCapture(event.pointerId)) return;
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      rotate(event.clientX - drag[1], event.clientY - drag[2]);
      drag[1] = event.clientX; drag[2] = event.clientY;
    }
    function move(event) {
      if (locked() && !latest.current.blocked) rotate(event.movementX, event.movementY);
    }
    function click(event) {
      if (event.button !== 0 || latest.current.blocked || touch) return;
      if (!locked() && lockDenied) return;
      event.stopImmediatePropagation();
      if (locked()) select();
      else request();
    }
    const endDrag = () => { drag = null; };
    controls.request = request; controls.unlock = unlock; controls.interact = select;
    direction.wake = invalidate;
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', unlock);
    document.addEventListener('visibilitychange', clear);
    document.addEventListener('pointerlockchange', lockChanged);
    document.addEventListener('pointerlockerror', lockError);
    document.addEventListener('mousemove', move);
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('click', click, true);
    return () => {
      unlock();
      delete controls.request; delete controls.unlock; delete controls.interact; delete direction.wake;
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', unlock);
      document.removeEventListener('visibilitychange', clear);
      document.removeEventListener('pointerlockchange', lockChanged);
      document.removeEventListener('pointerlockerror', lockError);
      document.removeEventListener('mousemove', move);
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', endDrag);
      canvas.removeEventListener('pointercancel', endDrag);
      canvas.removeEventListener('click', click, true);
    };
  }, [active, camera, controls, direction, gl, invalidate, scene]);

  useEffect(() => {
    if (blocked) controls.unlock?.();
  }, [blocked, controls]);

  useEffect(() => {
    if (!active || !command || suspended) return;
    const stop = stops[command.id] ?? workshopStops[command.id];
    if (!stop) return;
    route.current = roomPath(camera.position.toArray(), stop.position);
    target.current = route.current.length ? stop.target : null;
    if (reducedMotion && route.current.length) {
      camera.position.set(...stop.position);
      camera.lookAt(...stop.target);
      rotation.current.setFromQuaternion(camera.quaternion, 'YXZ');
      route.current = []; target.current = null;
    }
    invalidate();
  }, [active, command, camera, reducedMotion, invalidate, suspended]);

  useEffect(()=>{
    route.current=[];target.current=null;
    if(!suspended)rotation.current.setFromQuaternion(camera.quaternion,"YXZ");
  },[suspended,camera]);

  useFrame((_, rawDelta) => {
    if (!active || suspended) return;
    const dt = Math.min(rawDelta, .24);
    const here = camera.position;
    const angle = rotation.current.y;
    const pressed = keys.current;
    const vertical = Number(forwardKeys.some(key => pressed.has(key)) || direction.current === 'forward') -
      Number(backKeys.some(key => pressed.has(key)) || direction.current === 'back');
    const horizontal = Number(rightKeys.some(key => pressed.has(key)) || direction.current === 'right') -
      Number(leftKeys.some(key => pressed.has(key)) || direction.current === 'left');
    const speed = (pressed.has('shift') ? 4.6 : 2.8) / Math.max(1, Math.hypot(vertical, horizontal));
    const vx = (-Math.sin(angle) * vertical + Math.cos(angle) * horizontal) * speed;
    const vz = (-Math.cos(angle) * vertical - Math.sin(angle) * horizontal) * speed;
    const v = velocity.current;
    if (!blocked && (vertical || horizontal || v.lengthSq() > .0004)) {
      route.current = []; target.current = null;
      v.x = reducedMotion ? vx : MathUtils.damp(v.x, vx, 14, dt);
      v.y = reducedMotion ? vz : MathUtils.damp(v.y, vz, 14, dt);
      const steps = Math.max(1, Math.ceil(dt / .025));
      for (let step = 0; step < steps; step++) {
        const x = here.x + v.x * dt / steps, z = here.z + v.y * dt / steps;
        if (walkable(x, here.z)) here.x = x;
        if (walkable(here.x, z)) here.z = z;
      }
      invalidate();
      return;
    }
    const next = route.current[0];
    if (next) {
      const dist = Math.hypot(next[0] - here.x, next[2] - here.z);
      const stride = Math.min(1, 3.2 * dt / Math.max(.0001, dist));
      here.x += (next[0] - here.x) * stride;
      here.z += (next[2] - here.z) * stride;
      if (stride === 1) route.current.shift();
    }
    if (target.current) {
      const focus = route.current[0] ?? target.current;
      const yaw = Math.atan2(here.x - focus[0], here.z - focus[2]);
      const pitch = next ? 0 : Math.atan2(focus[1] - here.y, Math.hypot(focus[0] - here.x, focus[2] - here.z));
      const change = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle));
      const easing = 1 - Math.exp(-8 * dt);
      rotation.current.y += change * easing;
      rotation.current.x += (pitch - rotation.current.x) * easing;
      camera.quaternion.setFromEuler(rotation.current);
      if (!next && Math.abs(change) < .003 && Math.abs(pitch - rotation.current.x) < .003) target.current = null;
      invalidate();
    }
  });
  return null;
}
