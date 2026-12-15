type Point = { x: number; y: number };
type Page = {
  evaluateHandle(fn: () => HTMLElement): Promise<{
    evaluate(fn: (root: HTMLElement, point: Point) => void, point: Point): Promise<void>;
    dispose(): Promise<void>;
  }>;
  mouse: { click(x: number, y: number): Promise<void> };
};

/** The agent runs this on its existing Playwright page; no user input is monitored. */
export async function agentClick(page: Page, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Invalid click coordinates');
  // A handle cannot migrate into another document, even when the new page has the same URL.
  const documentRoot = await page.evaluateHandle(() => document.documentElement);
  try {
    await page.mouse.click(x, y);
    await documentRoot.evaluate((root, { x, y }) => {
      if (root !== document.documentElement) return;
      const key = 'data-claude-office-agent-pointer';
      root.querySelector(':scope > [' + key + ']')?.remove();
      if (document.hidden || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return;
      const host = document.createElement('div');
      host.setAttribute(key, '');
      host.setAttribute('aria-hidden', 'true');
      // Keep the point anchored even on pages styling every div or using RTL text.
      for (const [name, value] of Object.entries({
        all: 'initial', direction: 'ltr', position: 'fixed', left: x + 'px', top: y + 'px',
        width: '0', height: '0', 'z-index': '2147483647', 'pointer-events': 'none',
      })) host.style.setProperty(name, value, 'important');

      const ink = document.createElement('div');
      const ring = document.createElement('div');
      Object.assign(ring.style, {
        position: 'absolute', left: '-10px', top: '-10px', width: '20px', height: '20px',
        borderRadius: '50%', boxSizing: 'border-box', border: '2px solid #e96747',
        boxShadow: '0 0 0 1px #fff5ebaa',
      });
      // Mirror the arrow about its tip, never offset or interpolate between clicks.
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '20'); svg.setAttribute('height', '24');
      Object.assign(svg.style, {
        position: 'absolute', left: '-2px', top: '-2px', transformOrigin: '2px 2px',
        transform: 'scale(' + (x + 20 > innerWidth ? -1 : 1) + ',' + (y + 24 > innerHeight ? -1 : 1) + ')',
        filter: 'drop-shadow(0 1px 1px #25171166)',
      });
      const arrow = document.createElementNS(svg.namespaceURI, 'path');
      arrow.setAttribute('d', 'M2 2L17 13L10 14L7 21Z');
      arrow.setAttribute('fill', '#cc5031');
      arrow.setAttribute('stroke', '#fff9f3');
      arrow.setAttribute('stroke-width', '1.6');
      arrow.setAttribute('stroke-linejoin', 'round');
      svg.append(arrow);
      const label = document.createElement('span');
      label.textContent = '에이전트';
      Object.assign(label.style, {
        position: 'absolute', whiteSpace: 'nowrap', font: '600 11px system-ui, sans-serif',
        lineHeight: '16px', color: '#fff5eb', background: '#292522', padding: '2px 7px',
        borderRadius: '6px', border: '1px solid #fff5eb44',
        [x + 80 > innerWidth ? 'right' : 'left']: '15px',
        [y + 44 > innerHeight ? 'bottom' : 'top']: '15px',
      });
      ink.append(ring, svg, label);
      host.attachShadow({ mode: 'closed' }).append(ink);
      root.append(host);
      setTimeout(() => host.remove(), 950);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && ink.animate) {
        ring.animate([{ opacity: 1, scale: '.5' }, { opacity: 0, scale: '1.55' }],
          { duration: 390, easing: 'cubic-bezier(.22,.68,.2,1)', fill: 'forwards' });
        svg.animate([{ scale: '.78' }, { scale: '1' }],
          { duration: 175, easing: 'cubic-bezier(.22,.68,.2,1)' });
        ink.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 740, duration: 210, fill: 'forwards' });
      }
    }, { x, y }).catch(() => { /* Navigation or site restrictions must not reissue the click. */ });
  } finally {
    await documentRoot.dispose().catch(() => {});
  }
}

/** The helper is self-contained so the agent can paste it into its existing Node script. */
export const agentCursorGuide = () => 'const agentClick = ' + agentClick.toString() + ';';
