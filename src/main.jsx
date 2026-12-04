import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './museum.css';

const DecathlonRoom=lazy(()=>import('./rooms/decathlon/DecathlonRoom.jsx'));
createRoot(document.getElementById('root')).render(
  <Suspense fallback={<main className="lab-loading" role="status">Opening Chameleon Lab…</main>}>
    <DecathlonRoom/>
  </Suspense>
);
