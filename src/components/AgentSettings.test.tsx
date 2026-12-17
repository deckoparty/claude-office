import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import packagedToruIcon from '../../src-tauri/icons/icon.png';
import { DEFAULT_PROFILE, type AgentProfile } from '../lib/persona';
import { AgentSettings } from './AgentSettings';

describe('agent settings and Toru branding', () => {
  const render = (profile: AgentProfile) =>
    renderToStaticMarkup(<AgentSettings profile={profile} save={vi.fn()} close={vi.fn()} />);

  it('labels the round character Decko without changing the default persona', () => {
    expect(DEFAULT_PROFILE.shape).toBe('drop');
    expect(render(DEFAULT_PROFILE)).toContain('>덱코<');
  });

  it('previews the packaged Toru app icon regardless of the selected persona', () => {
    for (const profile of [DEFAULT_PROFILE, { ...DEFAULT_PROFILE, shape: 'round', color: 'coral' } as const]) {
      expect(render(profile)).toContain(`src="${packagedToruIcon}"/><span>앱 아이콘</span>`);
    }
  });
});
