import { useEffect, useState } from 'react';
import { useAnime } from './AnimeContext';

export type SfxText = 'LOGGED!' | 'TARGET HIT!' | 'PR!' | 'POWER UP!';

const SHOW_MS = 900;
// Short scale-in (0.25 s). Plain CSS so it needs no animation loop of ours.
const SCALE_IN =
  '@keyframes sfx-in{from{transform:scale(.25);opacity:0}to{transform:scale(1);opacity:1}}' +
  '.sfx-word-text{transform-box:fill-box;transform-origin:center;animation:sfx-in .25s ease-out both}';

/**
 * Our own lettering (plain SVG text, no vendored art). Scales in over 0.25 s, then removes itself
 * after 900 ms. Draws only for sfx on, intensity normal or hype, and not reduced motion.
 * Re-mount it (change `key`) to play it again.
 */
export function SfxWord({ text }: { text: SfxText }) {
  const { on, sfx, intensity } = useAnime();
  const [visible, setVisible] = useState(true);
  const allowed = on && sfx && intensity !== 'calm';

  useEffect(() => {
    if (!allowed) return;
    const t = window.setTimeout(() => setVisible(false), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [allowed]);

  if (!allowed || !visible) return null;
  return (
    <svg
      aria-hidden="true"
      data-testid="sfx-word"
      viewBox="0 0 300 90"
      className="pointer-events-none fixed left-1/2 top-1/3 z-50 w-72 -translate-x-1/2"
    >
      <style>{SCALE_IN}</style>
      <text
        className="sfx-word-text"
        x="150"
        y="62"
        textAnchor="middle"
        fontSize="44"
        fontWeight="900"
        fontStyle="italic"
        fontFamily="system-ui, sans-serif"
        fill="#22C55E"
        stroke="#0B0F14"
        strokeWidth="7"
        paintOrder="stroke"
        strokeLinejoin="round"
      >
        {text}
      </text>
    </svg>
  );
}
