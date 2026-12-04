import React from 'react';
import cloudMascot from './cloud-mascot.webp';
import './CloudMascot.css';

export function CloudMascot() {
  return (
    <div className="cloud-mascot">
      <div className="cloud-mascot__sprite">
        <img src={cloudMascot} width={640} height={670} alt="" />
      </div>
    </div>
  );
}
