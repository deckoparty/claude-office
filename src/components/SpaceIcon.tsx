import { useEffect, useMemo } from 'react';
import { APP_NAME, iconCanvas, iconUrl, MARK_SIZE } from '../lib/brand';
import { inTauri, updateSpaceIcon } from '../lib/bridge';
import { useStore } from '../store';

function useCurrentIcon() {
  const shape = useStore(s => s.settings.persona.shape);
  const color = useStore(s => s.settings.persona.color);
  return useMemo(() => ({ shape, color }), [shape, color]);
}
export function SpaceIcon({ size = 22 }: { size?: number }) {
  const profile = useCurrentIcon();
  return <img src={iconUrl(profile)} width={size} height={size} alt="" draggable={false}
    data-space-icon={profile.shape + ':' + profile.color} />;
}

export function SpaceBrandRuntime() {
  const profile = useCurrentIcon();
  useEffect(() => {
    document.title = APP_NAME;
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
