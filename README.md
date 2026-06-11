# HTML Renderer (Whitelist)

텍스트(`text/plain`)로 내려오는 HTML 파일을 **지정한 URL에서만** 자동 렌더링하는 Chrome 확장 프로그램입니다.
Slack 파일 링크(`slack-files.com/files-pri-safe/...`)처럼 소스 코드만 보이는 페이지를 실제 화면으로 보기 위한 용도입니다.

## 설치 방법

1. 이 폴더 전체를 PC에 압축 해제합니다.
2. Chrome 주소창에 `chrome://extensions` 입력 → 이동
3. 오른쪽 위 **개발자 모드(Developer mode)** 토글을 켭니다.
4. **압축해제된 확장 프로그램을 로드합니다(Load unpacked)** 클릭 → 이 폴더 선택
5. 끝. 툴바에 `</>` 아이콘이 생깁니다.

## 사용

- **자동:** 화이트리스트에 등록된 사이트(기본값: `slack-files.com`)에서 HTML 파일을 열면 자동으로 렌더링됩니다.
- **수동(아무 사이트나):** 코드가 보이는 페이지에서 툴바 아이콘 클릭 → **"이 페이지 지금 렌더링 (새 탭)"**.
  화이트리스트에 없어도 그 페이지 한정으로 즉시 렌더링합니다(`activeTab` 권한).
- **화이트리스트 관리:** 아이콘 → "화이트리스트 관리" 또는 `chrome://extensions`에서 이 확장의 **세부정보 → 확장 프로그램 옵션**.
  도메인만 입력해도 `*://도메인/*` 패턴으로 자동 변환됩니다. 추가 시 그 사이트 접근 권한을 한 번 확인합니다.

## 동작 원리 (왜 깨지지 않는가)

Slack은 `-pri-safe` 응답에 `Content-Type: text/plain`과 CSP/sandbox 헤더를 붙여 렌더링을 막습니다.
단순 `document.write`는 이 원본 응답의 CSP를 그대로 물려받아 인라인 스타일/외부 CSS가 차단될 수 있습니다.

이 확장은 화면의 HTML 소스를 읽어 **Blob 문서**로 만들어 새로 그립니다. Blob 문서는 원본 응답의
CSP/sandbox 헤더를 상속하지 않으므로 인라인 `<style>`, 외부 CSS(jsDelivr 등), 스크립트가 정상 적용됩니다.

## 권한 설명

- `storage` — 화이트리스트 저장
- `scripting` — 화이트리스트 사이트에 렌더링 스크립트 등록 / 수동 렌더링 주입
- `activeTab` — 아이콘 클릭 시 현재 탭 한정 렌더링
- `host_permissions: slack-files.com` — 기본 자동 렌더링 대상
- `optional_host_permissions: *://*/*` — 사용자가 옵션에서 도메인을 추가할 때만 개별 요청

## 한계

- Blob 내비게이션이 막힌 환경에서는 `document.write`로 폴백하며, 이 경우 원본 CSP에 따라 일부 스타일이 빠질 수 있습니다.
- 외부 리소스를 **상대경로**로 참조하는 HTML은 일부 리소스가 404날 수 있습니다(자체 완결형 문서는 문제 없음).
