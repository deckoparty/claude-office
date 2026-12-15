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
        width: '25px', height: '25px', borderRadius: '50%', boxSizing: 'border-box',
        border: '2px solid #cf5637', boxShadow: '0 0 0 1.5px white',
        transform: 'translate(-50%, -50%)', pointerEvents: 'none',
      });
      const cursor = document.createElement('span');
      Object.assign(cursor.style, {
        position: 'absolute', width: '15px', height: '20px', left: '2px', top: '2px',
        background: '#cf5637', clipPath: 'polygon(0 0, 100% 62%, 56% 65%, 48% 100%)',
        pointerEvents: 'none',
      });
      host.attachShadow({ mode: 'closed' }).append(marker, cursor);
      root.append(host);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        marker.animate([{ opacity: .55, scale: '.8' }, { opacity: 1, scale: '1' }], { duration: 140 });
        host.animate([{ opacity: 1 }, {opacity: 0}], { delay: 670, duration: 180, fill: 'forwards' });
      }
      setTimeout(() => host.remove(), 850);
    }, { x, y }).catch(() => { /* Navigation or site restrictions must not reissue the click. */ });
  } finally {
    await documentRoot.dispose().catch(() => {});
  }
}

/** The helper is self-contained so the agent can paste it into its existing Node script. */
export const agentCursorGuide = () => 'const agentClick = ' + agentClick.toString() + ';';
