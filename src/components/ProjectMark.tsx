import { useId, type ReactNode } from 'react';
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

export function ProjectMark({ space, size = 23 }: { space: SpaceIdentitySource; size?: number }) {
  const { motif, tone } = spaceIdentityFor(space);
  const volume = useId() + '-drop';
  return <svg className="office-project-mark" width={size} height={size} viewBox="0 0 24 24"
    aria-hidden="true" focusable="false" data-tone={tone} data-motif={motif} data-small={size < 20 || undefined}>
    <defs>
      <radialGradient id={volume} cx="38%" cy="32%" r="76%">
        <stop offset="0" stopColor="var(--stamp-face)" />
        <stop offset=".69" stopColor="var(--stamp-paper)" />
        <stop offset="1" stopColor="var(--stamp-edge)" />
      </radialGradient>
    </defs>
    <circle data-drop-frame="" cx="12" cy="12" r="10.05" fill={`url(#${volume}) var(--stamp-paper)`}
      stroke="var(--stamp-rim)" strokeWidth=".75" />
    <path data-drop-shine="" d="M5.55 8.55a7.3 7.3 0 0 1 4.54-3.62" fill="none"
      stroke="var(--stamp-glint)" strokeLinecap="round" strokeWidth="1.08" />
    <path data-drop-refraction="" d="M18.8 15.55a7.63 7.63 0 0 1-4.56 3.78" fill="none"
      stroke="var(--stamp-prism)" strokeLinecap="round" strokeWidth=".9" />
    <g transform="translate(3.48 3.48) scale(.71)" fill="none" stroke="currentColor" strokeWidth="1.95"
      strokeLinecap="round" strokeLinejoin="round" data-drop-motif="">
      {drawings[motif]}
    </g>
  </svg>;
}
