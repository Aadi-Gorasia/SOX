import React from 'react';
import './SoxBrand.css';

// A theme-aware version of the nine-board mark, including the move in flight.
export function SoxMark({ className = '' }) {
  return <svg className={`sox-mark ${className}`} viewBox="0 0 72 72" fill="none" aria-hidden="true" focusable="false">
    {[0, 1, 3, 4, 5, 6, 7, 8].map(index => <rect key={index} x={4 + (index % 3) * 21} y={8 + Math.floor(index / 3) * 21} width="18" height="18" rx="4" fill="currentColor" />)}
    <rect x="48" y="4" width="17" height="17" rx="4" stroke="currentColor" strokeWidth="2.5" transform="rotate(15 56.5 12.5)" />
  </svg>;
}

export default function SoxBrand() {
  return <span className="sox-brand"><SoxMark /><span className="sox-brand-word">SOX</span></span>;
}
