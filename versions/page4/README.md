# CredOc · Page 4 웹 버전

Figma Page 4의 서비스 소개, 로그인, 증거 등록·관리, 무결성 검증, 보고서, 내 계정 화면을 웹에 적용했습니다. 소스는 기능별 폴더에 있고 공통 스타일과 스크립트는 `shared/`에 있습니다.

**서버로 사용하기** — 프로젝트 루트에서 `start-server.cmd`를 실행한 뒤 [Page 4](http://127.0.0.1:8000/page4/)를 여세요. 기존 버전과 같은 계정·증거·검증 이력을 사용합니다. [설치 방법](../../README.md#windows-로컬-실행)

**Netlify 배포** — ZIP을 풀고 `index.html`이 들어 있는 폴더를 Netlify의 Deploys 화면에 끌어다 놓으세요. 첫 화면에서 **로그인 없이 시연하기**를 누르면 파일을 등록하고 검증할 수 있습니다. 증거는 접속한 브라우저에 저장됩니다. [Page 4 배포용 ZIP](deploy/page4-netlify.zip)

GitHub에서 배포할 때는 `d_soyeon` 브랜치를 선택하세요. 저장소의 `netlify.toml`에 빌드 명령과 배포 폴더가 지정되어 있습니다. 같은 ZIP을 다시 만들고 로컬에서 확인하려면 프로젝트 루트에서 실행하세요.

```powershell
python -m server.web_files page4 --zip versions/page4/deploy/page4-netlify.zip
python -m http.server 8080 --directory .build/page4
```

ZIP은 도메인 루트 배포용입니다. 하위 경로에 배포할 때는 첫 명령에 `--base-path /배포경로/`를 추가하세요.

정적 시연은 브라우저에서 보고서 PDF를 생성합니다. 서버에 보고서를 저장하거나 증거 패키지를 받으려면 보고서·패키지 API가 필요합니다. 동봉한 서버의 지원 범위는 [프로젝트 README](../../README.md#주요-기능)에서 확인할 수 있습니다.

**증거 폴더와 즐겨찾기** — 서비스 홈의 **증거 폴더**에서 폴더를 만든 뒤 증거명 아래의 메뉴로 파일을 분류하세요. 별표를 누르면 즐겨찾기에 추가됩니다. 정적 시연은 현재 브라우저에, 서버 모드는 로그인 계정별로 분류를 저장합니다.
