import React from 'react';
import './rotScenery.css';

const assets = `${(process.env.PUBLIC_URL || '').replace(/\/$/, '')}/assets/typing-boss/rot/scenery`;
export const ROT_SCENERY = {
  distance: `${assets}/forest-distance.webp`,
  midground: `${assets}/forest-midground.webp`,
  foreground: `${assets}/forest-foreground.webp`,
};

export default function RotScenery({foreground = false}: {foreground?: boolean}) {
  if (foreground) return <img className="rot-forest-foreground" data-scenery-layer="foreground"
    src={ROT_SCENERY.foreground} alt="" aria-hidden="true" draggable={false}/>;
  return <div className="rot-forest" aria-hidden="true">
    <img className="rot-forest-distance" data-scenery-layer="distance" src={ROT_SCENERY.distance} alt="" draggable={false}/>
    <img className="rot-forest-midground" data-scenery-layer="midground" src={ROT_SCENERY.midground} alt="" draggable={false}/>
    <div className="rot-forest-mist" data-scenery-layer="mist"/>
    <div className="rot-forest-spores" data-scenery-layer="spores"><i/><i/><i/><i/><i/><i/></div>
  </div>;
}
