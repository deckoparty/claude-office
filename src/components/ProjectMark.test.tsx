import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProjectMark } from './ProjectMark';

describe('Toru Drop icons', () => {
  it('uses the same water-drop outline with distinct saved motifs, not external markup', () => {
    const a = renderToStaticMarkup(<ProjectMark space={{ id: 'decko', name: '덱코', identity: { version: 1, motif: 'layers', tone: 'ochre' } }} />);
    const b = renderToStaticMarkup(<ProjectMark space={{ id: 'twillroom', name: '이름 변경', identity: { version: 1, motif: 'weave', tone: 'lilac' } }} />);
    expect(a.match(/<path data-drop-frame[^>]+>/)?.[0]).toBe(b.match(/<path data-drop-frame[^>]+>/)?.[0]);
    expect(a).toContain('data-drop-frame');
    expect(a).toContain('data-motif="layers"');
    expect(b).toContain('data-motif="weave"');
    expect(a).toContain('aria-hidden="true"');
    expect(a + b).not.toMatch(/href=|<img|<script/);
  });
});
