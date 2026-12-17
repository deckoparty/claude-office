import { useEffect, useMemo } from 'react';
import { appDisplayName, iconCanvas, iconUrl, MARK_SIZE } from '../lib/brand';
import { inTauri, updateSpaceIcon } from '../lib/bridge';
import { useStore } from '../store';

function useCurrentIcon() {
  const shape = useStore(s => s.settings.persona.shape);
  const color = useStore(s => s.settings.persona.color);
  return useMemo(() => ({ shape, color }), [shape, color]);
}
export function SpaceBrandRuntime() {
  const profile = useCurrentIcon();
  useEffect(() => {
    const paintTitle = () => { document.title = appDisplayName(navigator.language); };
    paintTitle();
    window.addEventListener('languagechange', paintTitle);
    return () => window.removeEventListener('languagechange', paintTitle);
  }, []);
  useEffect(() => {
    let node = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!node) {
      node = document.createElement('link');
      node.rel = 'icon';
      document.head.append(node);
    }
    node.href = iconUrl(profile);
    if (!inTauri) return;
    let stale = false;
    void iconCanvas(profile).then(({ canvas, context }) => {
      if (stale) return;
      const rgba = Array.from(context.getImageData(0, 0, MARK_SIZE, MARK_SIZE).data);
      const png = canvas.toDataURL('image/png').split(',')[1];
      return updateSpaceIcon(rgba, png);
    }).catch(() => {
      // Local icon stays in sync even when the OS cannot refresh its shell.
    });
    return () => { stale = true; };
  }, [profile]);
  return null;
}
