# Windows 릴리스

또르 Windows x64 설치 파일은 기본 브랜치의 `Verify Toru`가 성공했을 때만 릴리스 후보로 빌드됩니다. PR 검사에서는 설치 파일을 빌드해 확인하지만 업로드하지 않습니다.

1. 버전을 올리는 PR에서 `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`을 함께 갱신합니다.
2. PR을 병합하면 현재 `main`의 성공한 검사에 연결된 커밋만 확인합니다. `0.1.0`이나 기존 태그·릴리스와 같은 버전은 건너뜁니다.
3. 저장소 Actions 변수 `TORU_WINDOWS_RELEASE_MODE`가 비어 있으면 릴리스는 비활성입니다. `draft`는 공개되지 않는 GitHub 릴리스 초안까지만 만듭니다. `public-unsigned`는 초안의 설치 파일과 SHA-256 목록을 검증한 뒤 공개합니다.

현재 Windows 코드 서명은 설정하지 않았습니다. 서명되지 않은 설치 파일은 Windows에서 게시자를 확인할 수 없다는 경고가 나올 수 있습니다. 이 워크플로는 macOS 배포나 설치된 앱의 자동 업데이트를 설정하지 않습니다.
