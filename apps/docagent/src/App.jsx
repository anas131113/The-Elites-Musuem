// Test bench: renders the room alone in a full-screen Canvas. Not part of the
// room; the corridor imports src/rooms/docagent/index.jsx directly.
//
// URL options:
//   ?quality=low|medium|high
//   ?x=5&z=-3           place the room elsewhere (tests the `position` prop)
//   ?stats              FPS meter
//   ?fail=correcteur    the mock agent fails at this agent (tests the error path)
//   ?api=/api/docagent  use the streaming backend instead of the mock
//   ?nokeys             captureKeys={false}
// (?forget is accepted but has no effect any more: there is no forgetting.)
//
// « Quitter la salle » unmounts the room (tests the cleanup) and offers to
// come back.

import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Stats } from '@react-three/drei';
import DocAgentRoom, { createHttpClient, createMockClient } from './rooms/docagent/index.jsx';

const params = new URLSearchParams(window.location.search);
const offset = [Number(params.get('x')) || 0, 0, Number(params.get('z')) || 0];
// THE ELITES MUSEUM: the museum's server (/api/docagent) by default; her local mock with ?mock or ?fail=…
const agentClient = params.has('mock') || params.has('fail')
  ? createMockClient({ failAt: params.get('fail') || null })
  : createHttpClient(params.get('api') || '/api/docagent');

document.documentElement.style.overflow = 'hidden';
document.body.style.overflow = 'hidden';

// THE ELITES MUSEUM: way back to the museum corridor
const MUSEUM_URL = '/?from=docagent';

export default function App() {
  const [inRoom, setInRoom] = useState(true);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      window.location.assign(MUSEUM_URL);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, height: '100dvh', overflow: 'hidden', background: '#03050c' }}>
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [offset[0], 2.55, offset[2] + 6.6], fov: 45, near: 0.1, far: 100 }}
      >
        <color attach="background" args={['#03050c']} />
        {inRoom && (
          <DocAgentRoom
            position={offset}
            agentClient={agentClient}
            captureKeys={!params.has('nokeys')}
            onExit={() => setInRoom(false)}
          />
        )}
        {params.has('stats') && <Stats />}
      </Canvas>
      <a
        href={MUSEUM_URL}
        style={{ position: 'absolute', top: 62, left: 14, zIndex: 10, color: '#fbf3e2', font: '14px system-ui', textDecoration: 'none', opacity: 0.85 }}
      >
        ⬅ Retour au musée
      </a>
      {!inRoom && (
        <button
          type="button"
          onClick={() => setInRoom(true)}
          style={{ position: 'absolute', top: 16, left: 16, padding: '10px 16px', borderRadius: 999, font: '600 15px system-ui' }}
        >
          Revenir dans la salle DocAgent
        </button>
      )}
    </div>
  );
}
