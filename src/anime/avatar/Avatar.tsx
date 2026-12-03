import { useId } from 'react';
import type { BodyParams } from '../../lib/anime';
import {
  CX,
  armPoints,
  backHairPath,
  faceMetrics,
  frontHairPath,
  geometry,
  headPath,
  lerp,
  segment,
  torsoPath,
} from './parts';
import type { FaceShape, Geometry, HairLength, Pose, Side } from './parts';
import {
  CAPE_COLOR,
  HAIR_HEX,
  OUTFIT_COLORS,
  OUTLINE,
  PANTS,
  SHOES,
  shade,
  skinHex,
} from './palette';
import { HAIR_COLORS } from './palette';
import type { HairColor, SkinTone } from './palette';
import type { AnimeSettings } from '../../hooks/useAnime';

export type Outfit = 'tee' | 'hoodie' | 'gi' | 'jacket' | 'armor' | 'cape';

export interface AvatarProps {
  face: {
    skinTone: SkinTone;
    hairColor: HairColor;
    hairLength: HairLength;
    faceShape: FaceShape;
    beard: 'none' | 'stubble' | 'short' | 'full';
    glasses: boolean;
  };
  body: BodyParams;
  outfit: Outfit;
  pose: Pose;
  aura: { color: string; level: 0 | 1 | 2 | 3 | 4 } | null;
  size?: number;
  title: string;
}

// The pulse is CSS only and only runs when the user has not asked for reduced motion.
const AURA_CSS =
  '@media (prefers-reduced-motion: no-preference){.pc-aura{animation:pc-aura-pulse 3s ease-in-out infinite}}' +
  '@keyframes pc-aura-pulse{0%,100%{opacity:.7}50%{opacity:1}}';

const STROKE = { stroke: OUTLINE, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

// A limb drawn as a thick round-capped line with an outline behind it.
function Limb({ d, width, fill }: { d: string; width: number; fill: string }) {
  return (
    <>
      <path d={d} fill="none" stroke={OUTLINE} strokeWidth={width + 4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={fill} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Aura({ color, level }: { color: string; level: number }) {
  return (
    <g data-part="aura" className="pc-aura" aria-hidden="true">
      {Array.from({ length: level }, (_, i) => (
        <ellipse key={i} cx={CX} cy={172} rx={64 + 12 * i} ry={132 + 8 * i} fill={color} opacity={0.15} />
      ))}
    </g>
  );
}

function Legs({ g, color }: { g: Geometry; color: string }) {
  const hip = g.ww + g.belly + 5;
  const leg = (s: 1 | -1) => {
    const d = `M${CX + s * hip} 194 L${CX + s * (hip - 3)} 299 L${CX + s * 3} 299 L${CX + s * 1.5} 194 Z`;
    const toe = CX + s * (hip + 3);
    const heel = CX + s * 2;
    return (
      <g key={s}>
        <path d={d} fill={color} {...STROKE} />
        <rect x={Math.min(toe, heel)} y={298} width={Math.abs(toe - heel)} height={13} rx={5} fill={SHOES} {...STROKE} />
      </g>
    );
  };
  return (
    <g>
      {leg(-1)}
      {leg(1)}
    </g>
  );
}

function Face({ skin, hair, bald, shape }: { skin: string; hair: string; bald: boolean; shape: FaceShape }) {
  const brow = bald ? shade(skin, 0.5) : shade(hair, 0.3);
  const lowFace = shape === 'long' ? 3 : 0;
  return (
    <g data-part="face" aria-hidden="true">
      <circle cx={CX - 17} cy={73 + lowFace} r={5} fill="#e5736f" opacity={0.22} />
      <circle cx={CX + 17} cy={73 + lowFace} r={5} fill="#e5736f" opacity={0.22} />
      {[-1, 1].map((s) => (
        <g key={s}>
          <ellipse cx={CX + s * 12} cy={65 + lowFace} rx={3.6} ry={4.4} fill={OUTLINE} />
          <circle cx={CX + s * 12 + 1.2} cy={63.6 + lowFace} r={1.2} fill="#ffffff" />
          <path
            d={`M${CX + s * 12 - 6} ${56 + lowFace} Q${CX + s * 12} ${53.5 + lowFace} ${CX + s * 12 + 6} ${56.5 + lowFace}`}
            fill="none"
            stroke={brow}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
        </g>
      ))}
      <path d={`M${CX - 1.5} ${69 + lowFace} Q${CX + 2.5} ${74 + lowFace} ${CX - 1} ${75 + lowFace}`} fill="none" stroke={shade(skin, 0.3)} strokeWidth={1.8} strokeLinecap="round" />
      <path d={`M${CX - 8} ${82 + lowFace} Q${CX} ${88.5 + lowFace} ${CX + 8} ${82 + lowFace}`} fill="none" stroke={OUTLINE} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

function Beard({
  kind,
  hair,
  clipId,
  shape,
}: {
  kind: 'stubble' | 'short' | 'full';
  hair: string;
  clipId: string;
  shape: FaceShape;
}) {
  const start = kind === 'full' ? 71 : kind === 'short' ? 77 : 75;
  const rx = kind === 'full' ? 10 : 9;
  const my = 83 + (shape === 'long' ? 3 : 0);
  const hole = `M${CX - rx} ${my} a${rx} 5.5 0 1 0 ${2 * rx} 0 a${rx} 5.5 0 1 0 ${-2 * rx} 0 Z`;
  const { hw, chin } = faceMetrics(shape);
  return (
    <g data-part="beard" aria-hidden="true">
      <path
        clipPath={`url(#${clipId})`}
        d={`M60 ${start} H140 V120 H60 Z ${hole}`}
        fillRule="evenodd"
        fill={hair}
        opacity={kind === 'stubble' ? 0.32 : 1}
      />
      {kind !== 'stubble' && (
        <path
          d={`M${CX - hw + 1} ${chin - 14} Q${CX - hw + 3} ${chin + (kind === 'full' ? 12 : 4)} ${CX} ${chin + (kind === 'full' ? 12 : 4)} Q${CX + hw - 3} ${chin + (kind === 'full' ? 12 : 4)} ${CX + hw - 1} ${chin - 14} Z`}
          fill={hair}
          stroke={OUTLINE}
          strokeWidth={2}
          strokeLinejoin="round"
          clipPath={undefined}
        />
      )}
      {kind !== 'stubble' && (
        <path d={`M${CX - 8} ${my} Q${CX} ${my + 5.5} ${CX + 8} ${my}`} fill="none" stroke="#f3dcd0" strokeWidth={2} strokeLinecap="round" />
      )}
    </g>
  );
}

function Glasses() {
  return (
    <g data-part="glasses" aria-hidden="true" fill="#ffffff" fillOpacity={0.22} stroke={OUTLINE} strokeWidth={2.2} strokeLinecap="round">
      <rect x={CX - 21} y={57} width={17} height={14} rx={5} />
      <rect x={CX + 4} y={57} width={17} height={14} rx={5} />
      <path d={`M${CX - 4} 63 Q${CX} 61 ${CX + 4} 63`} fill="none" />
      <path d={`M${CX - 21} 62 L${CX - 27} 60`} fill="none" />
      <path d={`M${CX + 21} 62 L${CX + 27} 60`} fill="none" />
    </g>
  );
}

function Outfit({
  outfit,
  pose,
  g,
  skin,
}: {
  outfit: Outfit;
  pose: Pose;
  g: Geometry;
  skin: string;
}) {
  const c = OUTFIT_COLORS[outfit];
  const grow = outfit === 'armor' ? 1 : 1.6;
  const torso = torsoPath(g, grow);
  const arm = (side: Side) => armPoints(pose, g, side);
  const sleeve = (side: Side, upper: number, fore: number) => {
    const a = arm(side);
    const parts: string[] = [];
    if (upper > 0) parts.push(segment(a.shoulder, lerp(a.shoulder, a.elbow, upper)));
    if (fore > 0) parts.push(segment(a.elbow, lerp(a.elbow, a.hand, fore)));
    // Make the upper and lower sleeve meet at the elbow when both are long.
    if (upper >= 1 && fore > 0) return <Limb key={side} d={`${segment(a.shoulder, a.elbow)} L${lerp(a.elbow, a.hand, fore).x} ${lerp(a.elbow, a.hand, fore).y}`} width={g.aw + 3} fill={c.main} />;
    return parts.map((d, i) => <Limb key={`${side}${i}`} d={d} width={g.aw + 3} fill={c.main} />);
  };
  const sleeves = (upper: number, fore: number) => (
    <>
      {sleeve('l', upper, fore)}
      {sleeve('r', upper, fore)}
    </>
  );
  const wx = g.ww + g.belly;
  return (
    <g data-part="outfit" aria-hidden="true">
      <path d={torso} fill={c.main} {...STROKE} />
      {outfit === 'tee' && sleeves(0.7, 0)}
      {outfit === 'cape' && sleeves(0.7, 0)}
      {outfit === 'hoodie' && (
        <>
          <path d={`M${CX - wx + 6} 176 H${CX + wx - 6} L${CX + wx - 10} 198 H${CX - wx + 10} Z`} fill={c.trim} {...STROKE} strokeWidth={1.6} />
          <path d={`M${CX - 6} 120 V140 M${CX + 6} 120 V140`} stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" />
          {sleeves(1, 1)}
        </>
      )}
      {outfit === 'gi' && (
        <>
          <path d={`M${CX - 11} 112 L${CX + 5} 176 M${CX + 11} 112 L${CX - 5} 176`} stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" fill="none" />
          <path d={`M${CX - 11} 112 L${CX} 150 L${CX + 11} 112 Z`} fill={shade(skin, 0.06)} />
          <path d={`M${CX - wx - 1.5} 186 H${CX + wx + 1.5} V197 H${CX - wx - 1.5} Z`} fill={OUTLINE} />
          <path d={`M${CX - 4} 197 L${CX - 9} 212 M${CX + 4} 197 L${CX + 9} 212`} stroke={OUTLINE} strokeWidth={3.2} strokeLinecap="round" />
          {sleeves(1, 0.35)}
        </>
      )}
      {outfit === 'jacket' && (
        <>
          <path d={`M${CX - 9} 112 L${CX - 7} 206 H${CX + 7} L${CX + 9} 112 Z`} fill="#f1f1f6" stroke={OUTLINE} strokeWidth={1.8} strokeLinejoin="round" />
          <path d={`M${CX - 14} 113 L${CX - 7} 132 L${CX - 1} 113 M${CX + 14} 113 L${CX + 7} 132 L${CX + 1} 113`} fill={c.trim} stroke={OUTLINE} strokeWidth={1.8} strokeLinejoin="round" />
          {sleeves(1, 1)}
        </>
      )}
      {outfit === 'armor' && (
        <>
          <path d={`M${CX - g.cw + 4} 152 H${CX + g.cw - 4}`} stroke={c.trim} strokeWidth={4} strokeLinecap="round" />
          <path d={`M${CX} 130 L${CX + 8} 141 L${CX} 152 L${CX - 8} 141 Z`} fill={c.trim} stroke={OUTLINE} strokeWidth={1.8} strokeLinejoin="round" />
          {(['l', 'r'] as const).map((s) => {
            const a = arm(s);
            return <circle key={s} cx={a.shoulder.x} cy={a.shoulder.y - 1} r={g.aw * 0.55 + 6} fill={c.trim} {...STROKE} />;
          })}
        </>
      )}
    </g>
  );
}

function pick<T extends string>(v: string, list: readonly T[], fallback: T): T {
  return list.find((x) => x === v) ?? fallback;
}

export const HAIR_LENGTHS = ['bald', 'buzz', 'short', 'medium', 'long'] as const;
export const FACE_SHAPES = ['oval', 'round', 'square', 'long', 'heart'] as const;
export const BEARDS = ['none', 'stubble', 'short', 'full'] as const;
const OUTFITS = ['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape'] as const;
const POSES = ['stand', 'flex', 'rest'] as const;

/** Builds avatar props from saved settings; unknown values fall back to the defaults. */
export function avatarFromSettings(
  s: AnimeSettings,
  title: string,
  extra: Partial<Pick<AvatarProps, 'size' | 'aura'>> = {},
): AvatarProps {
  const tone = Math.min(8, Math.max(1, Math.round(s.skin_tone))) as SkinTone;
  return {
    face: {
      skinTone: tone,
      hairColor: pick(s.hair_color, HAIR_COLORS, 'black'),
      hairLength: pick(s.hair_length, HAIR_LENGTHS, 'short'),
      faceShape: pick(s.face_shape, FACE_SHAPES, 'oval'),
      beard: pick(s.beard, BEARDS, 'none'),
      glasses: s.glasses,
    },
    body: {
      shoulder: s.body_shoulder,
      chest: s.body_chest,
      arm: s.body_arm,
      waist: s.body_waist,
      fat: s.body_fat,
    },
    outfit: pick(s.outfit, OUTFITS, 'tee'),
    pose: pick(s.pose, POSES, 'stand'),
    aura: null,
    title,
    ...extra,
  };
}

export function Avatar({ face, body, outfit, pose, aura, size = 240, title }: AvatarProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const clipId = `pc-head-${uid}`;
  const g = geometry(body);
  const skin = skinHex(face.skinTone);
  const skinDark = shade(skin, 0.1);
  const hair = HAIR_HEX[face.hairColor];
  const back = backHairPath(face.hairLength, face.faceShape);
  const front = frontHairPath(face.hairLength, face.faceShape);
  const head = headPath(face.faceShape);
  const { hw } = faceMetrics(face.faceShape);
  const pants = outfit === 'gi' ? '#ece8dc' : PANTS;
  const showAura = aura !== null && aura.level > 0;
  const hairProps = { fill: hair, ...STROKE };
  const arms = (['l', 'r'] as const).map((s) => {
    const a = armPoints(pose, g, s);
    const d = `${segment(a.shoulder, a.elbow)} L${a.hand.x} ${a.hand.y}`;
    return (
      <g key={s}>
        <Limb d={d} width={g.aw} fill={skin} />
        {pose === 'flex' && (
          <circle cx={lerp(a.shoulder, a.elbow, 0.5).x} cy={lerp(a.shoulder, a.elbow, 0.5).y - 2} r={g.aw * 0.72} fill={skin} {...STROKE} />
        )}
        <circle cx={a.hand.x} cy={a.hand.y} r={g.aw * 0.45 + 3} fill={skin} {...STROKE} />
      </g>
    );
  });

  return (
    <svg
      viewBox="0 0 200 320"
      role="img"
      aria-label={title}
      height={size}
      width={(size * 200) / 320}
      xmlns="http://www.w3.org/2000/svg"
    >
      <style>{AURA_CSS}</style>
      <defs>
        <clipPath id={clipId}>
          <path d={head} />
        </clipPath>
      </defs>
      {showAura && <Aura color={aura.color} level={aura.level} />}
      <g aria-hidden="true">
        {outfit === 'cape' && (
          <path
            d={`M${CX - g.sw + 2} 120 Q${CX - g.sw - 14} 220 ${CX - g.sw - 22} 270 Q${CX} 286 ${CX + g.sw + 22} 270 Q${CX + g.sw + 14} 220 ${CX + g.sw - 2} 120 Z`}
            fill={CAPE_COLOR}
            {...STROKE}
          />
        )}
        {outfit === 'hoodie' && (
          <ellipse cx={CX} cy={110} rx={24} ry={12} fill={OUTFIT_COLORS.hoodie.trim} {...STROKE} />
        )}
        {back && <path data-part="back-hair" d={back} {...hairProps} />}
      </g>
      <g data-part="body" aria-hidden="true">
        <Legs g={g} color={pants} />
        <path d={torsoPath(g)} fill={skin} {...STROKE} />
        {arms}
      </g>
      <Outfit outfit={outfit} pose={pose} g={g} skin={skin} />
      <g data-part="head" aria-hidden="true">
        <path d={`M${CX - 9} 88 V116 Q${CX} 121 ${CX + 9} 116 V88 Z`} fill={skinDark} {...STROKE} />
        <circle cx={CX - hw} cy={66} r={5.5} fill={skin} {...STROKE} />
        <circle cx={CX + hw} cy={66} r={5.5} fill={skin} {...STROKE} />
        <path d={head} fill={skin} {...STROKE} />
      </g>
      <Face skin={skin} hair={hair} bald={face.hairLength === 'bald'} shape={face.faceShape} />
      {face.beard !== 'none' && <Beard kind={face.beard} hair={hair} clipId={clipId} shape={face.faceShape} />}
      {front && <path data-part="front-hair" d={front} {...hairProps} />}
      {face.glasses && <Glasses />}
    </svg>
  );
}

export default Avatar;
