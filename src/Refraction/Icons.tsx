import React from 'react';

const icons = {
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  sound: 'M11 4 5.5 9H2v6h3.5L11 20z M15 8a5.5 5.5 0 0 1 0 8 M18 4a10 10 0 0 1 0 16',
  mute: 'M11 4 5.5 9H2v6h3.5L11 20z M16 9l6 6m0-6-6 6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3v.1',
  expand: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  shrink: 'M8 4v5H3m18 0h-5V4M3 15h5v5m8 0v-5h5',
  code: 'm6.5 7-5 5 5 5 M17.5 7l5 5-5 5 M14 4l-4 16',
  distance: 'M2 12h19m-5-5 5 5-5 5M3 7v10',
  trophy: 'M6 3h12v5c0 5-3 8-6 8s-6-3-6-8z M6 5H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7M12 16v5m-4 0h8',
  bounces: 'M2 19h20M3 5l8 11L21 4m0 6V4h-6',
  power: 'M14 2 4 14h7l-1 8 10-12h-7z',
  angle: 'M21 19H2L18 3m-6 6a13 13 0 0 1 4 10',
  intensity: 'M2 12h4l3-9 5 18 3-9h5',
  launch: 'm5 5 7 7-7 7m8-14 7 7-7 7',
  dice: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z M8 8h.2M16 8h.2M12 12h.2M8 16h.2M16 16h.2',
  pause: 'M8 5v14m8-14v14',
  reset: 'M3 4v6h6M3.6 10A8.5 8.5 0 1 1 5 17',
  close: 'm5 5 14 14M19 5 5 19',
  mouse: 'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={name === 'launch' || name === 'pause' ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

export function Logo() {
  return <svg className="rf-logo" aria-hidden="true" viewBox="0 0 70 50" fill="none">
    <defs>
      <linearGradient id="rf-spectrum" x1="0" x2="1" y1="0.3" y2="0.8">
        <stop stopColor="#63ffff" /><stop offset=".5" stopColor="#27e7ff" /><stop offset="1" stopColor="#a265ff" />
      </linearGradient>
    </defs>
    <path d="M28 4 5 44h47Z" fill="url(#rf-spectrum)" fillOpacity=".15" stroke="url(#rf-spectrum)" strokeWidth="4.5" strokeLinejoin="round" />
    <path d="M0 31h20l14-7h33" stroke="#59faff" strokeWidth="3.4" />
    <path d="m34 24 32-10" stroke="#a177ff" strokeWidth="3.2" />
    <path d="m34 24 32 10" stroke="#6383ff" strokeWidth="3.2" />
    <path d="m32 24-12 7h13l6 8-1-11z" fill="#56dfff" opacity=".35" />
  </svg>;
}
