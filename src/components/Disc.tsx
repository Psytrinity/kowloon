import { useState } from 'react';
import type { Player } from '../game/othello';

interface DiscProps {
  owner: Player;
  size?: 'sm' | 'md';
}

function FaceArtwork({ player }: { player: Player }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = player === 'green' ? './green.jpg' : './blue.jpg?v=2';

  if (!imgFailed) {
    return (
      <img
        src={src}
        alt={`${player} disc`}
        className="disc-photo"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const isGreen = player === 'green';
  return (
    <svg viewBox="0 0 100 100" className="disc-svg" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill={isGreen ? '#2d7a46' : '#255c99'} />
      <ellipse cx="50" cy="56" rx="24" ry="28" fill={isGreen ? '#7ad488' : '#8ec5fc'} />
      <circle cx="41" cy="43" r="4.5" fill="#102018" />
      <circle cx="59" cy="43" r="4.5" fill="#102018" />
      <polygon points="50,47 44,55 56,55" fill="#f4b400" />
    </svg>
  );
}

export function Disc({ owner, size = 'md' }: DiscProps) {
  return (
    <div className={`disc disc-${size} ${owner === 'blue' ? 'is-flipped' : ''}`}>
      <div className="disc-face disc-front">
        <FaceArtwork player="green" />
      </div>
      <div className="disc-face disc-back">
        <FaceArtwork player="blue" />
      </div>
    </div>
  );
}
