import { useId, useRef, type PointerEvent, type CSSProperties } from 'react';
import { COLORS, type AgentMood, type AgentProfile } from '../lib/persona';
import './PersonalAgent.css';

import { CHARACTER_OUTLINES, SEED_TOP } from '../lib/brand';

const face = {
  rest: { mouth: 'M71 74c2.2 2.7 5.8 2.7 8 0' },
  working: { mouth: 'M72 75c1.5 1 4.5 1 6 0' },
  attention: { mouth: 'M72.1 76.5c0-3.5 5.8-3.5 5.8 0' },
};

interface Props {
  profile: AgentProfile;
  mood?: AgentMood;
  size?: 'hero' | 'inline' | 'option' | 'preview';
  reactive?: boolean;
}

export function PersonalAgent({ profile, mood = 'rest', size = 'hero', reactive = false }: Props) {
  const shape = CHARACTER_OUTLINES[profile.shape];
  const palette = COLORS.find(c => c.id === profile.color) ?? COLORS[0];
  const clip = useId();
  const root = useRef<SVGSVGElement>(null);
  const box = useRef<DOMRect | undefined>(undefined);
  const look = (event: PointerEvent<SVGSVGElement>) => {
    if (!profile.motion || !reactive || event.pointerType !== 'mouse' || !root.current ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = box.current ??= event.currentTarget.getBoundingClientRect();
    const amount = (relative: number) => Math.max(-1, Math.min(1, relative)).toFixed(3);
    root.current.style.setProperty('--look-x', amount((event.clientX - bounds.x - bounds.width * .5) / (bounds.width * .45)));
    root.current.style.setProperty('--look-y', amount((event.clientY - bounds.y - bounds.height * .51) / (bounds.height * .45)));
  };
  const reset = () => {
    box.current = undefined;
    root.current?.style.removeProperty('--look-x');
    root.current?.style.removeProperty('--look-y');
  };
  const lively = profile.motion && reactive && (size === 'hero' || size === 'preview');
  return <svg ref={root} className={'personal-agent personal-agent--' + size} viewBox="0 0 150 119" aria-hidden="true" focusable="false"
    data-mood={mood} data-motion={profile.motion || undefined} data-lively={lively || undefined} data-agent-shape={profile.shape} data-agent-color={profile.color}
    style={{ '--pet-color': palette.body, '--pet-shade': palette.dim, '--pet-face': palette.face, '--pet-glint': palette.glint } as CSSProperties}
    onPointerMove={reactive ? look : undefined} onPointerLeave={reactive ? reset : undefined}>
    <defs><clipPath id={clip}><path d={shape} /></clipPath></defs>
    <ellipse cx="75" cy="104" rx="34" ry="5" className="personal-agent-floor" />
    <g className="personal-agent-body">
      {profile.shape === 'seed' && <path d={SEED_TOP}
        fill="var(--pet-shade)" stroke="var(--pet-face)" strokeOpacity=".3" strokeWidth="1.25" strokeLinejoin="round" />}
      <path d={shape} fill="var(--pet-color)" stroke="var(--pet-face)" strokeWidth="1.4" strokeOpacity=".24" />
      <g clipPath={`url(#${clip})`}>
        <path d="M97 23c12 13 16 26 15 42-1 12-7 22-23 26-10 3-33 6-50-2l3 15h85V23Z" fill="var(--pet-shade)" opacity=".64" />
        <path d="M45 54c4-10 11-15 19-17" fill="none" stroke="var(--pet-glint)" strokeLinecap="round" strokeWidth="2.4" opacity=".72" />
        {profile.shape === 'perk' && <path d="M47 20c4 0 10 7 11 13-6-3-11-7-11-13Zm57 2c-4 1-9 8-10 13 5-3 10-8 10-13Z" fill="var(--pet-shade)" opacity=".57" />}
        <g className="personal-agent-look">
          <g className="personal-agent-eyes" fill="var(--pet-face)">
            <rect x="59" y="62" width="5" height={mood === 'attention' ? '9' : '7.7'} rx="2.5" />
            <rect x="85" y="62" width="5" height="7.7" rx="2.5" />
            <circle cx="60.8" cy="63.7" r=".8" fill="var(--pet-glint)" opacity=".88" />
            <circle cx="86.8" cy="63.7" r=".8" fill="var(--pet-glint)" opacity=".88" />
          </g>
          {mood === 'attention' && <path d="M57 58l4-1.5" stroke="var(--pet-face)" strokeLinecap="round" strokeWidth="1.7" />}
          <path d={face[mood].mouth} fill="none" stroke="var(--pet-face)" strokeWidth="1.72" strokeLinecap="round" />
        </g>
      </g>
    </g>
  </svg>;
}
