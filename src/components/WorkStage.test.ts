import { describe, expect, it } from 'vitest';
import { displayedSurface } from './WorkStage';

const journal = { kind: 'journal' } as const;
const code = { kind: 'file', path: 'src/route.ts' } as const;
const image = { kind: 'file', path: 'output/seoul.svg' } as const;
const browser = { kind: 'browser' } as const;
const files = [code, image].map(({ path }) => ({ path, is_dir: false, size: 1, modified: 1 }));

describe('작업 화면 전환 중 제목과 고정 대상', () => {
  it('다음 파일이 준비될 때까지 작업 기록이나 앞서 보고 있던 파일을 유지한다', () => {
    expect(displayedSurface(code, journal, files)).toEqual(journal);
    expect(displayedSurface(image, code, files)).toEqual(code);
    expect(displayedSurface(image, image, files)).toEqual(image);
  });

  it('삭제된 파일은 다시 고정하지 않는다', () => {
    expect(displayedSurface(image, code, files.slice(1))).toEqual(image);
  });

  it('별도 네이티브 브라우저를 열거나 닫을 때는 이전 화면을 유지하지 않는다', () => {
    expect(displayedSurface(browser, code, files)).toEqual(browser);
    expect(displayedSurface(image, browser, files)).toEqual(image);
  });
});
