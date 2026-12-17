import { useId, type PointerEvent, type ReactNode } from 'react';
import { spaceIdentityFor, type SpaceIdentitySource, type SpaceMotif } from '../lib/spaceIdentity';
import './ProjectMark.css';

// Shapes are designed to stay legible beside a 12px label. The silhouette, not color, carries the type.
const drawings: Record<SpaceMotif, ReactNode> = {
  weave: <><path d="m5 7 3 10 4-10 4 10 3-10" /><path d="M7.2 12h9.6" /></>,
  layers: <><rect x="6.3" y="5.5" width="12.2" height="9.2" rx="1.7" /><path d="M15.1 18.5H6.1a1.6 1.6 0 0 1-1.6-1.6V9.6m5.2 1 2.1-2.1 2.4 2.4" /></>,
  island: <><path d="M4.6 14.5H20c-1.8 2.2-4.2 3.3-7.8 3.3-3.4 0-5.8-1.2-7.6-3.3ZM8.3 14.4l3.8-6.5 3.8 6.5M17.9 6.3v3m-1.5-1.5h3" /></>,
  orbit: <><ellipse cx="12" cy="12" rx="8" ry="3.8" transform="rotate(-34 12 12)" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /></>,
  book: <path d="M12 8.3c-2.2-2-4.4-2.4-7.4-2v10.2c3-.4 5.2 0 7.4 1.8 2.2-1.8 4.4-2.2 7.4-1.8V6.3c-3-.4-5.2 0-7.4 2Zm0 0v10" />,
  peak: <path d="M4.5 17.4 9 10l2.2 3.6 3.3-6.9 5 10.7Z" />,
  bloom: <path d="M12 11c-2.6-5-7.3-2.9-6.9.4.4 3.3 3.8 4.5 6.9 2.7 3.1 1.8 6.5.6 6.9-2.7.4-3.3-4.3-5.4-6.9-.4Zm0 0v7" />,
  signal: <path d="M5.4 12h3l1.9-5.7 2.6 11.4 2.4-5.7h3.3" />,
  prism: <path d="m12 4.8 7 5.5-7 8.9-7-8.9Zm-7 5.5h14m-7-5.5v14.4" />,
  frame: <><rect x="5.4" y="5.4" width="13.2" height="13.2" rx="2.1" /><path d="m6 16.7 3.5-3.7 2.5 2.1 2.2-2.4 3.8 3.9" /><circle cx="13.1" cy="9.2" r="1.1" fill="currentColor" stroke="none" /></>,
  code: <path d="m8 8.3-4 3.7 4 3.7m8-7.4 4 3.7-4 3.7m-2.4-9.4-3.2 11.4" />,
  arch: <path d="M6.2 18v-5.8a5.8 5.8 0 0 1 11.6 0V18m-8.2 0v-5.8a2.4 2.4 0 1 1 4.8 0V18" />,
  sound: <><path d="M10 16.5V7.8l7-1.5v8.6" /><ellipse cx="7.9" cy="16.3" rx="2.1" ry="1.6" fill="currentColor" stroke="none" /><ellipse cx="14.9" cy="14.8" rx="2.1" ry="1.6" fill="currentColor" stroke="none" /></>,
  pin: <><path d="M17.7 10.6c0 4-5.7 8.5-5.7 8.5s-5.7-4.5-5.7-8.5a5.7 5.7 0 1 1 11.4 0Z" /><circle cx="12" cy="10.6" r="1.8" /></>,
  lattice: <path d="M8.3 5.4v13.2m7.4-13.2v13.2M5.4 8.3h13.2M5.4 15.7h13.2" />,
  capsule: <><rect x="6.2" y="8.3" width="11.6" height="7.4" rx="3.7" transform="rotate(-38 12 12)" /><path d="m10 10 4 4" /></>,
};

function moveReflection(event: PointerEvent<SVGSVGElement>) {
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const mark = event.currentTarget;
  const box = mark.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const axis = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1));
  const x = axis((event.clientX - box.left) / box.width);
  const y = axis((event.clientY - box.top) / box.height);
  mark.style.setProperty('--drop-light-x', (x * 2.15).toFixed(2) + 'px');
  mark.style.setProperty('--drop-light-y', (y * 1.65).toFixed(2) + 'px');
  mark.style.setProperty('--drop-light-tilt', (x * 6).toFixed(2) + 'deg');
}
function restReflection({ currentTarget }: PointerEvent<SVGSVGElement>) {
  for (const key of ['--drop-light-x', '--drop-light-y', '--drop-light-tilt']) currentTarget.style.removeProperty(key);
}

export function ProjectMark({ space, size = 23 }: { space: SpaceIdentitySource; size?: number }) {
  const { motif, tone } = spaceIdentityFor(space);
  const volume = useId() + '-drop';
  const film = volume + '-film';
  const inner = volume + '-inner';
  return <svg className="office-project-mark" width={size} height={size} viewBox="0 0 24 24"
    aria-hidden="true" focusable="false" data-tone={tone} data-motif={motif} data-small={size < 20 || undefined}
    onPointerMove={moveReflection} onPointerLeave={restReflection} onPointerCancel={restReflection}>
    <defs>
      <radialGradient id={volume} cx="34%" cy="28%" r="79%">
        <stop offset="0" stopColor="var(--stamp-face)" />
        <stop offset=".55" stopColor="var(--stamp-paper)" />
        <stop offset=".83" stopColor="var(--stamp-basin)" />
        <stop offset="1" stopColor="var(--stamp-edge)" />
      </radialGradient>
      <linearGradient id={film} x1="7%" y1="0%" x2="73%" y2="100%">
        <stop offset="0" stopColor="var(--stamp-glint)" stopOpacity=".88" />
        <stop offset=".33" stopColor="var(--stamp-rim)" stopOpacity=".35" />
        <stop offset=".66" stopColor="var(--stamp-celadon)" stopOpacity=".68" />
        <stop offset="1" stopColor="var(--stamp-prism)" />
      </linearGradient>
      <clipPath id={inner}><circle cx="12" cy="12" r="9.5" /></clipPath>
    </defs>
    <circle data-drop-frame="" cx="12" cy="12" r="10.05" fill={`url(#${volume}) var(--stamp-paper)`}
      stroke={`url(#${film}) var(--stamp-rim)`} strokeWidth=".89" />
    <g data-drop-film="" clipPath={`url(#${inner})`}>
      <path data-drop-refraction="" d="M4.62 16.2a8.58 8.58 0 0 0 14.82-1.74"
        stroke={`url(#${film}) var(--stamp-prism)`} strokeWidth="1.13" strokeLinecap="round" fill="none" />
      <path data-drop-caustic="" d="M13.6 18.6c1.98-.42 3.34-1.41 4.15-2.77"
        stroke="var(--stamp-glint)" strokeLinecap="round" strokeWidth=".56" fill="none" />
      <g data-drop-light="">
        <path d="M5.3 9.28a7.67 7.67 0 0 1 5.49-4.51"
          stroke="var(--stamp-glint)" strokeLinecap="round" strokeWidth="1.75" opacity=".27" fill="none" />
        <path data-drop-shine="" d="M5.75 8.64c.81-1.58 2.5-2.91 3.94-3.28"
          stroke="var(--stamp-glint)" strokeLinecap="round" strokeWidth=".95" fill="none" />
        <ellipse data-drop-fleck="" cx="11.12" cy="4.96" rx=".59" ry=".33" fill="var(--stamp-glint)" />
      </g>
    </g>
    <g transform="translate(3.48 3.48) scale(.71)" fill="none" stroke="currentColor" strokeWidth="1.95"
      strokeLinecap="round" strokeLinejoin="round" data-drop-motif="">
      {drawings[motif]}
    </g>
  </svg>;
}
