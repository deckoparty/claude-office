// The renderer keeps only geometry; nothing from any draft or message is recorded.
export interface ConversationPosition { top: number; follow: boolean }
const positions = new Map<string, ConversationPosition>();
export const getConversationPosition = (id: string) => positions.get(id);
export function rememberConversationPosition(id: string, top: number, follow: boolean) {
  if (!Number.isFinite(top) || top < 0) return;
  positions.delete(id);
  positions.set(id, { top, follow });
  if (positions.size > 96) positions.delete(positions.keys().next().value!);
}

// Fade just the transcript pixels being scrolled under the fixed presence.
// A short scroll starts with a short fade; at rest the first message is intact.
export function conversationFadeDepth(top: number) {
  return Number.isFinite(top) ? Math.min(34, Math.max(0, Math.round(top))) : 0;
}
export function syncConversationFade(viewport: HTMLDivElement) {
  const depth = conversationFadeDepth(viewport.scrollTop);
  const value = depth ? depth + 'px' : '';
  if (viewport.style.getPropertyValue('--conversation-edge') !== value) {
    if (depth) viewport.style.setProperty('--conversation-edge', value);
    else viewport.style.removeProperty('--conversation-edge');
  }
  viewport.toggleAttribute('data-scrolled', depth > 0);
}
