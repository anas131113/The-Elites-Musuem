import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { MathUtils, Vector3 } from 'three';
import { ROOMS } from '../data/rooms';
import { WatchBoundary } from './Boundary';
import { watch, watchBase } from './monitor';
import './room.css';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function roomHealth(data, id) {
  const level = data.rooms?.find((room) => room.room === id)?.level;
  if (level === 2) return 'Critical';
  if (level === 1) return 'Degraded';
  if (id === 'logs' && data.database === 'healthy' && data.service === 'healthy') return 'Healthy';
  return 'Unknown';
}
const roomEntries = Object.values(ROOMS);
const racks = [-3.7, -2.4, -1.1, 0.2];
const obstacles = [
  [-5.1, -4.05, -2.75, -1.5],
  [-0.55, 0.55, -1.55, -0.45],
  [-3.75, -1.8, 1.3, 3.5],
  [1.8, 3.75, 1.3, 3.5],
  ...racks.map((z) => [3.75, 5.35, z - 0.48, z + 0.48]),
];
const displays = [
  {
    id: 'logs',
    label: 'Logs Explorer',
    position: [-2.8, 1.3, 2.05],
    description: 'Recent operational errors from the museum, shown in your local time.'
  },
  {
    id: 'incidents',
    label: 'Incident Diagnostics',
    position: [2.8, 1.3, 2.05],
    description: 'Open and critical incidents recorded in the last 24 hours.'
  },
  {
    id: 'map',
    label: 'Museum Live Map',
    position: [0, 1.2, -1],
    description: 'Select a registered room to see recent activity.',
  },
  {
    id: 'servers',
    label: 'Server Infrastructure',
    position: [4.15, 1.65, -2.4],
    description: 'Live service availability and SQLite health.',
  },
  {
    id: 'alerts',
    label: 'Recent Alerts',
    position: [-4.4, 1.3, -2.1],
    description: 'Recent alerts received by the museum monitoring service.'
  },
];

function Box({ at, size, color, metal = 0, emissive, opacity = 1, onClick }) {
  return (
    <mesh position={at} onClick={onClick}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={metal}
        roughness={metal ? 0.29 : 0.65}
        emissive={emissive}
        emissiveIntensity={0.6}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
}

export function WatchDoor({ open, onEnter, near, onOpened }) {
  const left = useRef(),
    right = useRef(),
    reported = useRef(false);
  useFrame((_, delta) => {
    const value = open ? 1.7 : 0.69;
    left.current.position.x = reduce() ? -value : MathUtils.damp(left.current.position.x, -value, 8, delta);
    right.current.position.x = -left.current.position.x;
    if (open && !reported.current && right.current.position.x > 1.58) {
      reported.current = true;
      onOpened();
    }
  });
  return (
    <group position={[0, 0, 4.5]}>
      <Box at={[-1.53, 1.5, 0]} size={[0.27, 3, 0.35]} color="#7b8f9b" metal={0.75} />
      <Box at={[1.53, 1.5, 0]} size={[0.27, 3, 0.35]} color="#7b8f9b" metal={0.75} />
      <Box at={[0, 3.02, 0]} size={[3.34, 0.3, 0.4]} color="#24465c" metal={0.55} />
      <Html zIndexRange={[5, 0]} position={[0, 2.43, 0.25]} center transform scale={0.35} pointerEvents="none">
        <strong className="watch-door-label">MUSEUM WATCH 2046</strong>
      </Html>
      {[0, 1].map((i) => (
        <group key={i} ref={i === 0 ? left : right} position={[i ? 0.69 : -0.69, 0, 0]}>
          <Box
            at={[0, 1.4, 0]}
            size={[1.37, 2.8, 0.19]}
            color="#263b53"
            metal={0.65}
            onClick={near && !open ? onEnter : undefined}
          />
          <Box at={[i ? -0.46 : 0.46, 1.4, 0.11]} size={[0.035, 2.2, 0.035]} color="#6ddceb" emissive="#64e7ff" />
          <Box at={[0, 1.7, 0.11]} size={[0.79, 0.55, 0.045]} color="#3a6b80" opacity={0.65} />
        </group>
      ))}
      <Box
        at={[1.83, 1.35, 0.18]}
        size={[0.25, 0.43, 0.14]}
        color={near ? '#75eaf3' : '#334b62'}
        emissive={near ? '#4ab1c6' : '#233d4e'}
        onClick={near && !open ? onEnter : undefined}
      />
    </group>
  );
}

function Navigation({ open, passed, setNear, setActive, onEnter, onArrive, onDisplay, suspended }) {
  const { camera, gl } = useThree();
  const keys = useRef(new Set());
  const previous = useRef({ near: false, active: null });
  const movingIn = useRef(false);
  useEffect(() => {
    const canvas = gl.domElement;
    let drag = null;
    const keydown = (event) => {
      if (event.repeat || suspended) return;
      if (document.pointerLockElement !== canvas && event.target.closest?.('button,input,select,textarea,a')) return;
      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'z', 'q', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
        keys.current.add(key);
      }
      if (key === 'e') {
        if (previous.current.near && !open) onEnter();
        else if (previous.current.active) onDisplay(previous.current.active);
      }
    };
    const keyup = (event) => keys.current.delete(event.key.toLowerCase());
    const clear = () => keys.current.clear();
    const rotate = (x, y) => {
      camera.rotation.order = 'YXZ';
      camera.rotation.y -= x * 0.0025;
      camera.rotation.x = MathUtils.clamp(camera.rotation.x - y * 0.0025, -1.4, 1.4);
    };
    const look = (event) => {
      if (document.pointerLockElement === canvas && !suspended) rotate(event.movementX, event.movementY);
    };
    const startDrag = (event) => {
      if (suspended || document.pointerLockElement || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const dragLook = (event) => {
      if (drag?.id !== event.pointerId || document.pointerLockElement || suspended) return;
      rotate(event.clientX - drag.x, event.clientY - drag.y);
      drag.x = event.clientX;
      drag.y = event.clientY;
    };
    const stopDrag = () => { drag = null; };
    const lock = () => {
      if (!suspended) Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clear);
    document.addEventListener('mousemove', look);
    document.addEventListener('pointerlockchange', clear);
    canvas.addEventListener('dblclick', lock);
    canvas.addEventListener('pointerdown', startDrag);
    window.addEventListener('pointermove', dragLook);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);
    return () => {
      clear();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
      document.removeEventListener('mousemove', look);
      document.removeEventListener('pointerlockchange', clear);
      canvas.removeEventListener('dblclick', lock);
      canvas.removeEventListener('pointerdown', startDrag);
      window.removeEventListener('pointermove', dragLook);
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('blur', stopDrag);
    };
  }, [camera, gl, open, onDisplay, onEnter, suspended]);
  useFrame(({ camera }, delta) => {
    const dt = Math.min(0.1, delta);
    const p = camera.position;
    if (passed && !movingIn.current) {
      p.x = reduce() ? 0 : MathUtils.damp(p.x, 0, 7, dt);
      p.z = reduce() ? 3.75 : MathUtils.damp(p.z, 3.75, 7, dt);
      if (Math.abs(p.z - 3.75) < 0.06) {
        movingIn.current = true;
        onArrive();
      }
      return;
    }
    if (!suspended) {
      const pressed = (...list) => list.some((key) => keys.current.has(key));
      const direction = new Vector3(
        Number(pressed('d', 'arrowright')) - Number(pressed('a', 'q', 'arrowleft')),
        0,
        Number(pressed('s', 'arrowdown')) - Number(pressed('w', 'z', 'arrowup')),
      );
      direction
        .normalize()
        .applyAxisAngle(new Vector3(0, 1, 0), camera.rotation.y)
        .multiplyScalar(dt * 3.5);
      const allowed = (x, z) =>
        Math.abs(x) < 5.55 &&
        z > -5.55 &&
        z < 8.1 &&
        !(Math.abs(z - 4.5) < 0.29 && (!passed || Math.abs(x) > 1.12)) &&
        !obstacles.some(
          ([left, right, back, front]) =>
            x > left - 0.25 && x < right + 0.25 && z > back - 0.25 && z < front + 0.25,
        );
      if (allowed(p.x + direction.x, p.z)) p.x += direction.x;
      if (allowed(p.x, p.z + direction.z)) p.z += direction.z;
    }
    const near = p.z > 4.3 && p.z < 8 && Math.abs(p.x) < 2.4;
    const active =
      p.z < 4.1 ? displays.find(({ position: [x, , z] }) => Math.hypot(x - p.x, z - p.z) < 1.9)?.id : null;
    if (near !== previous.current.near) setNear(near);
    if (active !== previous.current.active) setActive(active);
    previous.current = { near, active };
  });
  return null;
}

function Desk({ x, title, onDisplay, showLabel }) {
  return (
    <group position={[x, 0, 2.25]}>
      <Box at={[0, 0.87, 0]} size={[2.05, 0.14, 1.32]} color="#c0cbd1" metal={0.25} />
      {[-0.88, 0.88].map((leg) => (
        <Box key={leg} at={[leg, 0.43, 0]} size={[0.15, 0.86, 1.07]} color="#304658" metal={0.55} />
      ))}
      <Box at={[0, 1.07, -0.3]} size={[0.18, 0.32, 0.18]} color="#213149" />
      <Box at={[0, 1.43, -0.42]} size={[1.55, 0.77, 0.14]} color="#172947" metal={0.45} onClick={onDisplay} />
      <Box
        at={[0, 1.43, -0.34]}
        size={[1.44, 0.65, 0.025]}
        color="#164867"
        emissive="#134762"
        onClick={onDisplay}
      />
      {showLabel && (
        <Html zIndexRange={[5, 0]} position={[0, 1.44, -0.31]} center transform scale={0.35}>
          <button className="watch-screen-button" onClick={onDisplay}>
            {title}
          </button>
        </Html>
      )}
      <Box at={[0, 0.97, 0.28]} size={[0.74, 0.045, 0.29]} color="#273947" />
      <Box at={[0.58, 0.97, 0.28]} size={[0.12, 0.05, 0.19]} color="#273947" />
    </group>
  );
}
function OpsScene({
  doorDemo,
  onMapRoom,
  data,
  open,
  passed,
  near,
  setNear,
  setActive,
  onEnter,
  onOpened,
  onArrive,
  onDisplay,
  suspended,
}) {
  return (
    <>
      <color attach="background" args={['#091321']} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[-4, 7, 5]} intensity={2.2} color="#e0f1ff" />
      <pointLight position={[1, 3, -3]} intensity={35} color="#70b6e2" distance={11} />
      <Box at={[0, -0.11, 1.25]} size={[12, 0.22, 15]} color="#586a78" metal={0.38} />
      {[-4.5, -3, -1.5, 0, 1.5, 3, 4.5].map((x) => (
        <Box key={x} at={[x, 0.002, 1.25]} size={[0.014, 0.003, 14.7]} color="#425464" />
      ))}
      {[-4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6, 7.5].map((z) => (
        <Box key={z} at={[0, 0.003, z]} size={[11.7, 0.003, 0.014]} color="#425464" />
      ))}
      {[-1.56, 1.56].map((x) => (
        <Box key={x} at={[x, 0.006, 2.8]} size={[0.04, 0.006, 10]} color="#b0cad2" metal={0.4} />
      ))}
      <Box at={[0, 4.25, 1.25]} size={[12, 0.2, 15]} color="#e1e9ed" />
      <Box at={[0, 2, -5.9]} size={[12, 4, 0.22]} color="#a8b9c1" />
      <Box at={[0, 2, 8.45]} size={[12, 4, 0.22]} color="#627786" />
      {[-5.9, 5.9].map((x) => (
        <group key={x}>
          <Box at={[x, 2, 1.25]} size={[0.22, 4, 15]} color="#adbdc4" />
          <Box at={[x * 0.97, 0.48, 1.25]} size={[0.15, 0.92, 15]} color="#213e55" metal={0.45} />
          {[-4, -1.5, 1, 3.5, 6].map((z) => (
            <Box
              key={z}
              at={[x * 0.975, 2.25, z]}
              size={[0.15, 2.48, 2.42]}
              color={z === 1 ? '#9aafb8' : '#c0cdd1'}
              metal={0.16}
            />
          ))}
          <Box at={[x * 0.95, 3.8, 1.25]} size={[0.05, 0.06, 14]} color="#78c9ec" emissive="#65b0f4" />
        </group>
      ))}
      {[-3, 0, 3, 6].map((z) => (
        <group key={z}>
          <Box at={[0, 4.08, z]} size={[9, 0.13, 0.24]} color="#344b5a" metal={0.4} />
          <Box at={[0, 3.99, z]} size={[7.9, 0.03, 0.13]} color="#d2eaff" emissive="#b7d5ea" />
        </group>
      ))}
      <Box at={[0, 2.55, -5.6]} size={[9.7, 2.52, 0.22]} color="#132b43" metal={0.52} />
      {passed && (
        <Html zIndexRange={[5, 0]} position={[0, 2.23, -5.46]} transform center scale={0.95} pointerEvents="none">
          <div className="watch-wall">
            <b>GLOBAL MONITORING WALL</b>
            <hr />
            {data.state === 'live' ? (
              <>
                <strong>
                  {data.errors} events · {data.open} open · {data.critical} critical
                </strong>
                <div className="watch-chart" aria-label="Hourly activity">
                  {data.activity.map(({ hour, errors }) => (
                    <i
                      title={hour + ' UTC · ' + errors}
                      key={hour}
                      style={{ height: Math.min(38, errors * 4) + 4 }}
                    />
                  ))}
                </div>
                {data.components?.length > 0 && (
                  <span>
                    {data.components
                      .map(({ component_name, errors }) => component_name + ' ' + errors)
                      .join(' · ')}
                  </span>
                )}
                <span>
                  {data.latest.length
                    ? 'Latest alert · ' + data.latest[0].severity
                    : 'No recent operational alerts'}{' '}
                  · last 24h
                </span>
              </>
            ) : (
              <span>{data.state}</span>
            )}
          </div>
        </Html>
      )}
      <Desk showLabel={passed} x={-2.8} title="LOGS EXPLORER" onDisplay={() => onDisplay('logs')} />
      <Desk showLabel={passed} x={2.8} title="INCIDENT DIAGNOSTICS" onDisplay={() => onDisplay('incidents')} />
      {racks.map((z) => (
        <group key={z} position={[4.63, 0, z]}>
          <Box at={[0, 1.19, 0]} size={[0.96, 2.38, 0.86]} color="#172b3a" metal={0.65} />
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i}>
              <Box at={[-0.49, 0.44 + i * 0.22, 0]} size={[0.03, 0.15, 0.66]} color="#536877" metal={0.7} />
              <Box
                at={[-0.51, 0.44 + i * 0.22, 0.25]}
                size={[0.03, 0.035, 0.055]}
                color={data.state === 'live' ? '#61d3a4' : '#84919c'}
              />
            </group>
          ))}
          <Box
            at={[-0.53, 1.19, 0]}
            size={[0.03, 2.11, 0.76]}
            color="#75a4b7"
            opacity={0.28}
            onClick={() => onDisplay('servers')}
          />
        </group>
      ))}
      <Box at={[-4.65, 0.7, -2.1]} size={[0.6, 1.4, 1.05]} color="#334d65" metal={0.5} />
      <Box
        at={[-4.57, 1.44, -2.1]}
        size={[0.6, 0.15, 1.06]}
        color="#bb8253"
        metal={0.6}
        onClick={() => onDisplay('alerts')}
      />
      {passed && (
        <Html zIndexRange={[5, 0]} position={[-4.35, 1.7, -2.1]} center>
          <button className="watch-screen-button" onClick={() => onDisplay('alerts')}>
            RECENT ALERTS
          </button>
        </Html>
      )}
      <Box at={[0, 0.4, -1]} size={[0.95, 0.8, 0.95]} color="#405b6c" metal={0.35} />
      <Box
        at={[0, 0.83, -1]}
        size={[1.1, 0.08, 1.1]}
        color="#8fd7e9"
        opacity={0.72}
        onClick={() => onDisplay('map')}
      />
      {roomEntries.map(({ id }, index) => {
        const status = roomHealth(data, id);
        return (
          <Box
            key={id}
            at={[((index % 3) - 1) * 0.29, 0.91, -1 + (index < 3 ? -0.15 : 0.15)]}
            size={[0.22, 0.09, 0.22]}
            color={{ Critical: '#d66061', Degraded: '#df9e59', Healthy: '#69d4a7', Unknown: '#9bb0be' }[status]}
            metal={0.3}
            onClick={() => onMapRoom(id)}
          />
        );
      })}
      {passed && (
        <Html zIndexRange={[5, 0]} position={[0, 1.2, -1]} center>
          <button className="watch-screen-button" onClick={() => onDisplay('map')}>
            MUSEUM MAP
          </button>
        </Html>
      )}
      {doorDemo && <WatchDoor near={near} open={open} onEnter={onEnter} onOpened={onOpened} />}
      {[-3.85, 3.85].map((x) => (
        <group key={x}>
          <Box at={[x, 1.58, 4.5]} size={[4.5, 3.16, 0.08]} color="#70a7bd" opacity={0.28} />
          <Box at={[x, 0.07, 4.5]} size={[4.5, 0.14, 0.15]} color="#8495a1" metal={0.8} />
          <Box at={[x, 3.18, 4.5]} size={[4.5, 0.13, 0.15]} color="#8495a1" metal={0.8} />
        </group>
      ))}
      <Navigation
        open={open}
        passed={passed}
        setNear={setNear}
        setActive={setActive}
        onArrive={onArrive}
        onEnter={onEnter}
        onDisplay={onDisplay}
        suspended={suspended}
      />
    </>
  );
}

export default function WatchRoom({ onExit, doorDemo = false }) {
  const [data, setData] = useState({
    state: doorDemo ? 'Door demonstration' : watchBase ? 'Loading telemetry…' : 'Monitoring service unavailable',
  });
  const [open, setOpen] = useState(!doorDemo);
  const [passed, setPassed] = useState(!doorDemo);
  const [arrived, setArrived] = useState(!doorDemo);
  const [near, setNear] = useState(true);
  const [active, setActive] = useState(null);
  const [panel, setPanel] = useState(null);
  const [room, setRoom] = useState('gallery');
  const [locked, setLocked] = useState(false);
  const canvas = useRef();
  useEffect(() => {
    const change = () => setLocked(document.pointerLockElement === canvas.current);
    document.addEventListener('pointerlockchange', change);
    return () => {
      document.removeEventListener('pointerlockchange', change);
      if (document.pointerLockElement === canvas.current) document.exitPointerLock();
    };
  }, []);
  useEffect(() => {
    if (!watchBase || doorDemo) return;
    let request;
    let mounted = true;
    const update = async () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch(watchBase + '/api/public/summary', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
        });
        if (!response.ok) throw new Error();
        const summary = await response.json();
        if (mounted && !controller.signal.aborted) setData({ ...summary, state: 'live' });
      } catch {
        if (mounted && !controller.signal.aborted)
          setData({ state: navigator.onLine ? 'Monitoring service unavailable' : 'Offline' });
      }
    };
    update();
    const timer = setInterval(update, 12000);
    return () => {
      mounted = false;
      request?.abort();
      clearInterval(timer);
    };
  }, [doorDemo]);
  const show = useCallback((id) => {
    if (document.pointerLockElement) document.exitPointerLock();
    setPanel(id);
  }, []);
  const enter = useCallback(() => setOpen(true), []);
  const markOpen = useCallback(() => setPassed(true), []);
  const markArrived = useCallback(() => setArrived(true), []);
  const selected = displays.find(({ id }) => id === panel);
  const summary = data.rooms?.find((item) => item.room === room);
  const health = roomHealth(data, room);
  return (
    <section className="watch-room" aria-label="Museum Watch 2046">
      <WatchBoundary
        collector={watch}
        source="webgl"
        component="watch-canvas"
        fallback={<p className="watch-unavailable">3D view unavailable. Open Logs Explorer below to read recent alerts.</p>}
      >
        <Canvas
          camera={{ position: [0, 1.62, doorDemo ? 7.75 : 3.75], fov: 64 }}
          dpr={[1, 1.5]}
          onCreated={({ gl }) => {
            canvas.current = gl.domElement;
          }}
        >
          <OpsScene
            doorDemo={doorDemo}
            onMapRoom={(id) => {
              setRoom(id);
              show('map');
            }}
            data={data}
            open={open}
            passed={passed}
            near={near}
            setNear={setNear}
            setActive={setActive}
            onEnter={enter}
            onOpened={markOpen}
            onArrive={markArrived}
            onDisplay={show}
            suspended={!!panel}
          />
        </Canvas>
      </WatchBoundary>
      <header className="watch-hud">
        <strong>Museum Watch 2046</strong>
        <div>
          <button onClick={onExit}>Return to hallway</button>
        </div>
      </header>
      <div className="watch-controls">
        {!open && near && <button onClick={() => setOpen(true)}>Enter operations center · E</button>}
        {arrived && (
          <button
            disabled={locked}
            onClick={(event) => {
              event.currentTarget.blur();
              Promise.resolve(canvas.current?.requestPointerLock?.()).catch(() => {});
            }}
          >
            {locked ? 'Mouse look active' : 'Enable mouse look'}
          </button>
        )}
        {active && (
          <button onClick={() => show(active)}>{displays.find(({ id }) => id === active).label} · E</button>
        )}
        <span>{locked ? 'WASD / ZQSD / arrows · Esc releases mouse' : 'Drag the scene to look · WASD / ZQSD / arrows'}</span>
        <nav aria-label="Installations">
          {displays.map(({ id, label }) => (
            <button key={id} onClick={() => show(id)}>
              {label}
            </button>
          ))}
        </nav>
      </div>
      {selected && (
        <div
          className="watch-tablet"
          role="dialog"
          aria-label={selected.label}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              setPanel(null);
            }
          }}
        >
          <button autoFocus onClick={() => setPanel(null)}>
            Close tablet
          </button>
          <h2>{selected.label}</h2>
          <p>{selected.description}</p>
          {panel === 'map' && (
            <>
              <label>
                Registered room{' '}
                <select value={room} onChange={(event) => setRoom(event.target.value)}>
                  {roomEntries.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <p className={'watch-status ' + health.toLowerCase()}>
                {health} ·{' '}
                {data.state === 'live' ? (summary?.errors ?? 0) + ' events in the last 24 hours' : data.state}
              </p>
            </>
          )}
          {panel === 'servers' && (
            <p>
              Monitoring API · {data.service ?? data.state}
              <br />
              SQLite · {data.database ?? 'Unknown'}
            </p>
          )}
          {['logs', 'alerts'].includes(panel) && (
            data.state !== 'live' ? <p role="status">{data.state}</p> : data.latest.length ? (
              <ul className="watch-alerts">
                {data.latest.map((event, index) => (
                  <li key={event.timestamp + index}>
                    <strong className={'watch-status ' + event.severity}>{event.severity}</strong>
                    {' · '}{ROOMS[event.room]?.name ?? 'Museum'}{' · '}{event.category ?? 'Application error'}
                    <br /><time dateTime={event.timestamp}>{new Date(event.timestamp).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
            ) : <p>No operational errors recorded in the last 24 hours.</p>
          )}
          {panel === 'incidents' && <p role="status">{data.state === 'live' ?
            data.open + ' open incidents · ' + data.critical + ' critical' : data.state}</p>}
        </div>
      )}
    </section>
  );
}
