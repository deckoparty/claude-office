import { useRef, type PointerEvent, type CSSProperties } from 'react';
import { colorFor, shapeFor, type AgentMood, type AgentProfile } from '../lib/persona';
import { deckoPortrait, PORTRAIT } from '../lib/deckoPortrait';
import './PersonalAgent.css';

interface Props {
  profile: AgentProfile;
  mood?: AgentMood;
  size?: 'hero' | 'inline' | 'option' | 'preview' | 'presence';
  reactive?: boolean;
}

export function PersonalAgent({ profile, mood = 'rest', size = 'hero', reactive = false }: Props) {
  const sprite = deckoPortrait(profile, mood === 'attention');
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
  const lively = profile.motion && reactive && (size === 'hero' || size === 'preview' || size === 'presence');
  return <svg ref={root} className={'personal-agent personal-agent--' + size} viewBox="0 0 150 119" aria-hidden="true" focusable="false"
    data-mood={mood} data-motion={profile.motion || undefined} data-lively={lively || undefined} data-agent-shape={profile.shape} data-agent-color={profile.color}
    style={{ '--pet-color': colorFor(profile), '--eye-line': shapeFor(profile.shape).eyeLine + 'px' } as CSSProperties}
    onPointerMove={reactive ? look : undefined} onPointerLeave={reactive ? reset : undefined}>
    <ellipse cx="75" cy="103" rx="34" ry="4.6" className="personal-agent-floor" />
    <g className="personal-agent-body">
      <image href={sprite.body} width={PORTRAIT.width} height={PORTRAIT.height} />
      <g className="personal-agent-look">
        <image className="personal-agent-eyes" href={sprite.face} width={PORTRAIT.width} height={PORTRAIT.height} />
      </g>
    </g>
  </svg>;
}
