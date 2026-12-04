import React from 'react';

let sink;
export function setMuseumErrorSink(handler) { sink = handler; }

export function reportMuseumError(scope, code) {
  const event = { scope, code, time: new Date().toISOString() };
  try { sink?.(event); }
  catch { console.warn('[NEXUS] Monitoring sink unavailable'); }
  window.dispatchEvent(new CustomEvent('nexus:error', { detail: event }));
}

export class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { reportMuseumError(this.props.scope, 'render-failed'); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
