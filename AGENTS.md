# Claude Office 작업 규칙

Windows용 Tauri 2 + React 19 + TypeScript 앱이다. 구조와 실행 환경은 [README.md](README.md)를 참고한다.

## 검증과 커밋

- 기능이나 작업 단위별로 저장소 루트에서 `npx tsc --noEmit`과 `npm test`를 모두 통과한 뒤 바로 커밋한다. 커밋 제목은 영어 한 줄로 쓰고, 이유가 필요하면 빈 줄 뒤에 적는다.
- `src/store.ts`나 `src/lib/*`의 핵심 로직을 바꾸면 `src/lib/*.test.ts`에 테스트를 추가한다.
- `src-tauri/src/lib.rs`의 Claude 실행 인자나 `src/lib/bridge.ts`의 Claude 이벤트 해석을 바꾸면 실제 `claude -p --output-format stream-json --verbose "Reply OK"`로 이벤트 형태를 확인한다. `npm run dev`의 브라우저 미리보기는 Claude 실행을 모의한다.
- 푸시 후 커밋 해시와 변경 내용을 한두 줄로 알린다. 자동 검사, 실제 CLI 실행, 화면에서 직접 확인한 범위를 구분한다.

## 구현 경계

- 세션은 코드에서 `Project`/`projects`, 화면에서 ‘세션’으로 부른다.
- 파일과 프로세스는 `src-tauri/src/lib.rs`의 명령을 통해서만 다룬다. 로그인 등 앱의 브라우저 작업은 외부 창 대신 `BrowserView`와 Rust `browser_*` 명령으로 앱 안에 표시한다.
- 웹뷰에서 멈출 수 있는 `window.confirm`과 `alert` 대신 `src/components/Confirm.tsx`를 사용한다.
- 기본 창 프레임 대신 `TitleBar`를 사용하고 하단 `UsageBar`는 항상 렌더링한다. 기본은 어두운 테마이며 밝은 테마도 지원한다. 얇은 구분선, 산세리프, 작은 모서리의 평평한 디자인을 유지하고 이모지, 장식 아이콘, 글로우, 깜빡임은 넣지 않는다.
- `src/lib/profiles.ts`의 Claude 지침은 짧게 유지한다. 기본값은 낮은 노력 수준과 요청당 비용 상한을 적용한 절약 모드다.

## Windows에서 실행 파일만 빌드할 때

실행 중인 `claude-office.exe`를 먼저 종료한 뒤 루트에서 `npm run tauri build -- --no-bundle`을 실행한다. 바탕화면의 `클로드 오피스` 바로가기는 `src-tauri/target/release/claude-office.exe`를 가리킨다. 긴 일회용 JS는 셸 한 줄에 넣지 말고 파일로 실행한 뒤 삭제한다.
