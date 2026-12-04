import React from 'react';
import { Link } from 'react-router-dom';
export default function Placeholder({ room }) {
  return <main id="main" className="lobby-intro placeholder" style={{'--accent': room.theme}}>
    <p className="eyebrow">Exhibition in development</p><h1>{room.name}</h1><p>{room.description}</p>
    <Link className="primary" to="/">Return to museum lobby</Link>
  </main>;
}
