import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProjectMark } from './ProjectMark';

describe('Toru Drop icons', () => {
  it('uses the same spherical outline with distinct saved motifs, not external markup', () => {
    const a = renderToStaticMarkup(<ProjectMark space={{ id: 'decko', name: '덱코', identity: { version: 1, motif: 'layers', tone: 'ochre' } }} />);
    const b = renderToStaticMarkup(<ProjectMark space={{ id: 'twillroom', name: '이름 변경', identity: { version: 1, motif: 'weave', tone: 'lilac' } }} />);
    for (const svg of [a,b]) {
      expect(svg).toContain('<circle data-drop-frame="" cx="12" cy="12" r="10.05"');
      expect(svg).not.toContain('<path data-drop-frame');
      expect(svg).toContain('translate(3.48 3.48) scale(.71)');
    }
    expect(a).toContain('<radialGradient');
    expect(a.match(/<radialGradient id="([^"]+)"/)?.[1]).toBe(a.match(/fill="url\(#([^)]+)\)/)?.[1]);
    expect(a).toContain('data-drop-shine');
    expect(a).toContain('data-drop-motif');
    expect(a).toContain('data-drop-frame');
    expect(a).toContain('data-motif="layers"');
    expect(b).toContain('data-motif="weave"');
    expect(a).toContain('aria-hidden="true"');
    expect(a + b).not.toMatch(/href=|<img|<script/);
  });
  it('uses a local unique paint source for each mark rendered in the same list', () => {
    const project = { id: 'p', name: '지도' };
    const list = renderToStaticMarkup(<><ProjectMark space={project} size={16} /><ProjectMark space={project} size={32} /></>);
    const ids = [...list.matchAll(/<radialGradient id="([^"]+)"/g)].map(m => m[1]);
    expect(new Set(ids).size).toBe(2);
    expect(list).toContain('data-small="true"');
    expect(list.match(/data-small=/g)).toHaveLength(1);
    ids.forEach(id => expect(list).toContain(`url(#${id})`));
  });
});
