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
