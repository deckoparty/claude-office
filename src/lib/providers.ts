/** A persona is independent of these local transports. Adding a label here
 * does not grant execution capability. The native registry enforces scope too. */
export type OfficeProvider = 'claude' | 'codex';
export type Provider = OfficeProvider | 'gemini';
export type EngineId = Provider | 'pi' | 'copilot' | 'cursor';
export type EngineScope = 'office' | 'project' | 'discovery';
export interface Engine {
  id: EngineId;
  name: string;
  scope: EngineScope;
  transport: string;
}

export const ENGINES: readonly Engine[] = [
  { id: 'claude', name: 'Claude', scope: 'office', transport: 'stream-json' },
  { id: 'codex', name: 'Codex', scope: 'office', transport: 'exec JSONL' },
  { id: 'gemini', name: 'Gemini', scope: 'project', transport: 'stream-json' },
  { id: 'pi', name: 'pi', scope: 'discovery', transport: 'RPC' },
  { id: 'copilot', name: 'GitHub Copilot', scope: 'discovery', transport: 'CLI JSONL' },
  { id: 'cursor', name: 'Cursor', scope: 'discovery', transport: 'CLI' },
];

export const engineFor = (id: unknown) => ENGINES.find(engine => engine.id === id);
export const providerName = (id: Provider) => engineFor(id)?.name ?? id;
export const allowsOffice = (id: unknown): id is OfficeProvider => engineFor(id)?.scope === 'office';
export const allowsDirect = (id: unknown): id is Provider => {
  const engine = engineFor(id);
  return engine !== undefined && engine.scope !== 'discovery';
};

export function connectionLabel(engine: Engine, known: { installed: boolean } | undefined, native: boolean) {
  if (engine.scope === 'discovery') return known?.installed ? '설치 감지 · 연결 준비 중' : '연결 준비 중';
  if (!native) return '미리보기';
  if (!known) return '확인 중';
  return known.installed ? '설치 감지' : '설치 필요';
}

interface ProjectEngineChoice { engine?: Provider; sessionId?: string; agent?: Provider }

export function chosenEngine(byDefault: OfficeProvider | null, drop?: ProjectEngineChoice): Provider | null {
  return allowsDirect(drop?.engine) ? drop.engine : byDefault;
}

/** A real thread ID and its engine are indivisible, even when a preference has changed. */
export function conversationEngine(byDefault: OfficeProvider | null, drop?: ProjectEngineChoice): Provider | null {
  if (!drop?.sessionId) return chosenEngine(byDefault, drop);
  return allowsDirect(drop.agent) ? drop.agent : 'claude'; // Legacy thread IDs came from Claude.
}
