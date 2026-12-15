import { create } from 'zustand';
import { useStore } from '../store';
import type { Project } from '../types';
import type { Attachment } from './Composer';

export interface Draft {
  text: string;
  pending: Attachment[];
  sending: boolean;
  notice: string;
}

const blank: Draft = { text: '', pending: [], sending: false, notice: '' };
// A saved chat gets a new id when it goes back into history, but its first
// message stays the same. Drafts are volatile: no File or text goes to disk.
export const draftId = (id: string, first = '') => JSON.stringify([id, first]);
export const currentDraftId = (p: Project) => draftId(p.id, p.messages[0]?.id);
const drafts = create<ReadonlyMap<string, Draft>>(() => new Map());
export const readDraft = (id: string) => drafts.getState().get(id) ?? blank;
export const useDraft = (id: string) => drafts(all => all.get(id) ?? blank);

export function updateDraft(id: string, changes: Partial<Draft>) {
  const all = new Map(drafts.getState());
  const next = { ...readDraft(id), ...changes };
  if (next.text || next.sending || next.pending.length || next.notice) all.set(id, next);
  else all.delete(id);
  drafts.setState(all, true);
}

export function clearDraft(id: string) {
  updateDraft(id, blank);
}

// Drop file references even when the chat gets deleted from another screen.
const unsubscribe = useStore.subscribe((s, prev) => {
  if (s.data.projects === prev.data.projects || !drafts.getState().size) return;
  const removed = new Set(drafts.getState().keys());
  for (const p of s.data.projects) {
    removed.delete(draftId(p.id));
    removed.delete(currentDraftId(p));
    for (const chat of p.history ?? []) removed.delete(draftId(p.id, chat.messages[0]?.id));
  }
  for (const id of removed) clearDraft(id);
});
if (import.meta.hot) import.meta.hot.dispose(unsubscribe);
