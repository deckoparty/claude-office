import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Composer } from './Composer';

const noop = () => {};
const file = { id: '1', file: new File(['draft'], '초안.txt') };
const render = (overrides: Partial<ComponentProps<typeof Composer>> = {}) => renderToStaticMarkup(
  <Composer
    value="" active={false} sending={false} attachments={[]} provider="Claude"
    onChange={noop} onSend={noop} onStop={noop} onFiles={noop} onRemove={noop}
    {...overrides}
  />,
);

describe('대화 입력창', () => {
  it('공백만 있을 때는 전송하지 않지만 첨부만 있는 경우는 허용한다', () => {
    expect(render({ value: ' \n' })).toMatch(/aria-label="보내기"[^>]+disabled/);
    const html = render({ attachments: [file] });
    expect(html).toContain('aria-label="초안.txt 빼기"');
    expect(html).toContain('aria-label="보내기"');
    expect(html).not.toContain('disabled');
  });

  it('파일 저장 중에는 초안과 첨부를 바꾸거나 다시 보낼 수 없다', () => {
    const html = render({ sending: true, attachments: [file] });
    expect(html).toMatch(/<textarea[^>]+readonly/i);
    expect(html).toMatch(/aria-label="초안.txt 빼기"[^>]+disabled/);
    expect(html).toMatch(/aria-label="보내기"[^>]+disabled/);
    expect(html).toContain('첨부 중');
  });

  it('답변을 기다릴 때만 끝이 부드러운 윤곽 펄스를 표시한다', () => {
    expect(render({ sending: true })).not.toContain('composer-edge');
    expect(render()).not.toContain('composer-edge');
    const active = render({ active: true });
    const main = render({ pendingWork: true });
    expect(active.match(/stroke-opacity=/g)).toHaveLength(8);
    expect(main).toContain('class="composer-edge" aria-hidden="true"');
    expect(main).toContain('aria-label="보내기"');
  });

  it('작업 중에는 중지만 표시하고 다음 요청을 작성할 수 있다', () => {
    const html = render({ active: true, value: '다음 요청' });
    expect(html).toContain('aria-label="중지"');
    expect(html).not.toContain('aria-label="보내기"');
    expect(html).not.toMatch(/<textarea[^>]+(disabled|readonly)/i);
    expect(html).toContain('>다음 요청</textarea>');
    expect(html).toContain('Claude');
    expect(html).toContain('role="status"> · 작업 중');
  });
});
