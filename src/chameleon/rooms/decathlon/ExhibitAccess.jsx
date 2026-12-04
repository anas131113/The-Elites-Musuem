import React, { useEffect, useState } from 'react';
import { reportMuseumError } from '../../core/errors.jsx';

export function Accessibility({ prefs, change }) {
  return <details className="access-settings"><summary>Accessibility</summary>
    <div className="access-controls">
      {Object.entries({ flat:'2D exhibit', motion:'Reduced motion', contrast:'High contrast', simple:'Simplified reading', muted:'Mute narration' }).map(([key,label]) =>
        <label key={key}><input type="checkbox" checked={prefs[key]} onChange={event => change(key,event.target.checked)}/>{label}</label>)}
      <label>Mouse sensitivity <input type="range" min=".4" max="2" step=".1" value={prefs.sensitivity ?? 1} onChange={event=>change("sensitivity",+event.target.value)}/></label>
      <label>Graphics quality <select value={prefs.quality ?? "auto"} onChange={event=>change("quality",event.target.value)}><option value="auto">Automatic</option><option value="standard">Standard</option><option value="low">Low</option></select></label>
      <label>Text size <select value={prefs.scale} onChange={event => change('scale',+event.target.value)}>
        <option value={1}>Default</option><option value={1.15}>Large</option><option value={1.3}>Extra large</option>
      </select></label>
    </div>
  </details>;
}

export function Narration({ text, muted }) {
  const [status, setStatus] = useState('idle');
  const available = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  useEffect(() => {
    if (!available) return;
    const synth = window.speechSynthesis;
    return () => { synth.cancel(); if (synth.paused) synth.resume(); };
  }, [available]);
  function speak() {
    const synth = window.speechSynthesis;
    if (status === 'paused') { synth.resume(); setStatus('speaking'); return; }
    if (status === 'speaking') { synth.pause(); setStatus('paused'); return; }
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = 'en';
    speech.onend = () => setStatus('idle');
    speech.onerror = event => {
      if (['canceled','interrupted'].includes(event.error)) return;
      reportMuseumError('decathlon-audio', 'speech-failed');
      setStatus('unavailable');
    };
    try { synth.speak(speech); setStatus('speaking'); }
    catch { reportMuseumError('decathlon-audio', 'speech-failed'); setStatus('unavailable'); }
  }
  if (!available || status === 'unavailable') return <small role="status">Narration is unavailable on this device.</small>;
  return <div className="narration-controls"><button type="button" onClick={speak} disabled={muted}>{status === 'paused' ? 'Resume narration' : status === 'speaking' ? 'Pause narration' : 'Listen to description'}</button>{status!=='idle' && <button type='button' onClick={()=>{window.speechSynthesis.cancel();if(window.speechSynthesis.paused)window.speechSynthesis.resume();setStatus('idle');}}>Stop narration</button>}</div>;
}

export function supportsWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch { return false; }
}
