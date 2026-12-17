/** A persona is independent of these local transports. Adding a label here
 * does not grant execution capability. The native registry enforces scope too. */
export type Provider = 'claude' | 'codex' | 'gemini';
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
  { id: 'codex', name: 'Codex', scope: 'project', transport: 'exec JSONL' },
  { id: 'gemini', name: 'Gemini', scope: 'project', transport: 'stream-json' },
  { id: 'pi', name: 'pi', scope: 'discovery', transport: 'RPC' },
  { id: 'copilot', name: 'GitHub Copilot', scope: 'discovery', transport: 'CLI JSONL' },
  { id: 'cursor', name: 'Cursor', scope: 'discovery', transport: 'CLI' },
];

export const OFFICE_PROVIDER: Provider = 'claude';
export const engineFor = (id: string) => ENGINES.find(engine => engine.id === id);
export const providerName = (id: Provider) => engineFor(id)?.name ?? id;
export const allowsOffice = (id: string): id is Provider => engineFor(id)?.scope === 'office';
export const allowsDirect = (id: string): id is Provider => {
  const engine = engineFor(id);
  return engine !== undefined && engine.scope !== 'discovery';
};

export function connectionLabel(engine: Engine, known: { installed: boolean } | undefined, native: boolean) {
  if (engine.scope === 'discovery') return known?.installed ? '설치 감지 · 연결 준비 중' : '연결 준비 중';
  if (!native) return '미리보기';
  if (!known) return '확인 중';
  return known.installed ? '설치 감지' : '설치 필요';
}
