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
    await documentRoot.evaluate((root, point) => {
      if (root !== document.documentElement || document.hidden ||
          point.x < 0 || point.y < 0 || point.x >= innerWidth || point.y >= innerHeight) return;
      const key = 'data-claude-office-agent-pointer';
      root.querySelector(':scope > [' + key + ']')?.remove();
      const host = document.createElement('div');
      host.setAttribute(key, '');
      host.setAttribute('aria-hidden', 'true');
      for (const [name, value] of Object.entries({
        position: 'fixed', left: point.x + 'px', top: point.y + 'px',
        'z-index': '2147483647', 'pointer-events': 'none',
      })) {
        host.style.setProperty(name, value, 'important');
      }
      const marker = document.createElement('div');
      Object.assign(marker.style, {
        position: 'absolute', left: '-10px', top: '-10px', width: '20px', height: '20px',
        borderRadius: '50%', boxSizing: 'border-box', border: '2px solid #e67858',
        boxShadow: '0 0 0 1px #25201d', pointerEvents: 'none',
      });
      // The arrow tip, not its centre, sits at the point that Playwright clicked.
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '18'); svg.setAttribute('height', '23');
      svg.setAttribute('viewBox', '0 0 18 23');
      Object.assign(svg.style, { position: 'absolute', left: '-2px', top: '-2px', pointerEvents: 'none' });
      const arrow = document.createElementNS(svg.namespaceURI, 'path');
      arrow.setAttribute('d', 'M2 2l13 10-6 .6-2 6.4L2 2Z');
      arrow.setAttribute('fill', '#fff5eb');
      arrow.setAttribute('stroke', '#25201d');
      arrow.setAttribute('stroke-width', '1.4');
      arrow.setAttribute('stroke-linejoin', 'round');
      svg.append(arrow);
      const label = document.createElement('span');
      label.textContent = '에이전트';
      Object.assign(label.style, {
        position: 'absolute', whiteSpace: 'nowrap', font: '600 11px system-ui, sans-serif',
        lineHeight: '16px', color: '#fff5eb', background: '#292522', padding: '2px 6px',
        borderRadius: '4px', border: '1px solid #fff5eb44', pointerEvents: 'none',
        ...(point.x + 90 > innerWidth ? { right: '13px' } : { left: '17px' }),
        ...(point.y + 45 > innerHeight ? { bottom: '11px' } : { top: '15px' }),
      });
      host.attachShadow({ mode: 'closed' }).append(marker, svg, label);
      root.append(host);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        marker.animate([{ opacity: 1, scale: '.45' }, { opacity: 0, scale: '1.45' }],
          { duration: 410, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'forwards' });
        host.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 670, duration: 180, fill: 'forwards' });
      }
      setTimeout(() => host.remove(), 850);
    }, { x, y }).catch(() => { /* Navigation or site restrictions must not reissue the click. */ });
  } finally {
    await documentRoot.dispose().catch(() => {});
  }
}

/** The helper is self-contained so the agent can paste it into its existing Node script. */
export const agentCursorGuide = () => 'const agentClick = ' + agentClick.toString() + ';';
