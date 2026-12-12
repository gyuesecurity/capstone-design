# CredOc · Page 5

**현재 웹 버전은 Page 5입니다.** 처음 실행하려면 [Page 5 ZIP](https://github.com/gyuesecurity/capstone-design/archive/refs/heads/page5.zip)을 새 폴더에 풀고, 아래 Windows 실행 방법을 따라 [Page 5](http://127.0.0.1:8000/page5/)를 여세요. [Figma Page 5 시안](https://www.figma.com/design/KTur9ZdEVI0DtyJmqPagru/?node-id=415-464)

## 웹 화면 버전

| 버전 | 소스 | 로컬 서버 화면 |
| --- | --- | --- |
| **Page 5 (현재)** | [Page 5 화면](versions/page5/) | [Page 5 열기](http://127.0.0.1:8000/page5/) |
| Page 4 | [Page 4 화면](versions/page4/) | [Page 4 열기](http://127.0.0.1:8000/page4/) |
| 초기 버전 | [초기 화면](versions/previous/) | [초기 버전 열기](http://127.0.0.1:8000/index.html) |

### Page 5에서 달라진 점

- **증거 관리**에서 폴더를 만들고 삭제할 수 있습니다. 폴더 삭제 시 ‘증거 함께 삭제’를 선택할 수 있고, 전체 증거·즐겨찾기·폴더에서도 선택한 증거만 삭제할 수 있습니다.
- **파일 증거**는 문서와 ZIP을 받습니다. 사진과 영상·음성은 전용 화면에서 등록하며, 브라우저가 지원하는 형식은 미리볼 수 있습니다. URL 화면에서는 주소와 미리보기를 확인할 수 있고, 웹페이지 원본 수집·저장은 준비 중입니다.
- **보고서**에서 Chain of Custody를 선택하면 증거 관리 이력이 요약과 PDF에 포함됩니다. 생성한 보고서의 상세 화면에서 이력도 확인할 수 있습니다.

디지털 증거 파일을 등록하고 SHA-256으로 원본 일치 여부를 재검증하는 캡스톤 프로젝트입니다. 소유자는 증거 상세의 **공유 관리**에서 가입한 이메일로 조회를 허용하고, 원본 다운로드와 검증 권한을 각각 부여하거나 회수할 수 있습니다. 증거 관리, 검증, 보고서·패키지, 감사 기록과 Chain of Custody는 같은 서버 데이터베이스를 사용합니다.

## 기술과 실행

- 프런트엔드: HTML, CSS, JavaScript
- 서버: Python 3.11+, FastAPI, SQLite
- 암호화 파일 저장: `data/files/`, 메타데이터와 이력: `data/evidence.sqlite3`
- 암호화 키: Docker secret 또는 저장소 밖의 키링 파일로 주입 (명시적 로컬 개발 모드에서만 `data/keys/` 사용)

### Windows 로컬 실행

Python 3.11 이상을 설치하고, 압축을 푼 프로젝트 폴더에서 다음 명령을 실행합니다.

```powershell
python -m pip install -r requirements.txt
.\start-server.cmd
```

다음부터는 `start-server.cmd`를 더블 클릭하고 [Page 5](http://127.0.0.1:8000/page5/)를 여세요. 사이트를 사용하는 동안 서버 창을 열어 두세요. 로그인 모드의 PDF 생성과 미리보기에는 [Pango 설치](d_package/README.md)가 필요합니다.

실행 파일은 프로젝트의 `.deps`가 있으면 우선 사용합니다. 별도 키 설정이 없으면 첫 실행 시 `secrets/evidence-master-keys.json`에 이 PC 전용 시연 키링을 만듭니다. 이 키링은 저장된 증거를 다시 열 때 필요하므로 데이터와 별도로 백업하세요.

Page 5는 `versions/page5/`의 화면과 `versions/page4/`의 공통 화면을 함께 사용합니다. 서버는 세 버전과 `/api/*`를 같은 주소에서 제공합니다. URL과 소스 파일의 대응은 [화면 경로 설정](server/web_files.py)에서 확인할 수 있습니다.

### 브라우저 정적 시연

프로젝트 폴더에서 다음 명령을 실행한 뒤 [Page 5 시연 화면](http://127.0.0.1:8080/page5/index_home.html?demo=1)을 여세요. 이 모드에서 등록한 증거는 해당 브라우저의 IndexedDB에 저장됩니다.

```powershell
python -m server.web_files page5
python -m http.server 8080 --bind 127.0.0.1 --directory .build
```

## 주요 기능

1. 회원가입 후 로그인합니다. 서버는 비밀번호를 scrypt 해시로 보관하며 8시간 세션 토큰을 발급합니다. 반복 로그인 실패는 일정 시간 제한하고, 비밀번호 변경 시 현재 기기를 제외한 기존 세션을 폐기하며, 로그아웃 시 현재 세션을 폐기합니다.
2. 파일·이미지·영상/음성을 등록합니다. 허용 확장자, 실제 파일 시그니처와 최대 크기 50 MiB를 검사합니다. 서버가 업로드 중 원본 SHA-256을 계산하고 파일별 키를 파생하여 AES-256-GCM으로 암호화한 뒤 임의의 저장 이름으로 보관합니다. 증거 ID·소유자·파일명·등록 시각 등은 AAD로 암호문에 결속합니다.
3. 증거 관리에서 이름·유형·상태·기간으로 찾고 상세 정보와 원본을 확인합니다. 목록은 10건씩 이동할 수 있고 여러 건을 선택해 검증 화면으로 보낼 수 있습니다.
4. 검증 시 서버가 암호문과 AAD를 인증·복호화하고 SHA-256을 다시 계산합니다. `일치`, `불일치`, `검증 불가` 상태와 실패 코드가 저장됩니다. 암호문·인증 태그·결속 메타데이터가 변경된 경우에도 별도의 실패 사유가 기록됩니다.
5. 다운로드는 전체 AES-GCM 인증이 성공한 평문만 임시 스풀을 통해 전송하므로 인증 전 바이트가 사용자에게 노출되지 않습니다.
6. 등록·로그인·업로드·다운로드·검증·비밀번호 변경·로그아웃은 버전별 HMAC 해시 체인 애플리케이션 감사 기록에 남습니다. `/api/audit`의 `chainStatus`에서 변조 여부를 확인할 수 있습니다. 이 기록은 증거별 공식 Chain of Custody와 역할을 구분합니다.
7. 증거별 Chain of Custody는 등록·다운로드·검증·공유·접근 거부 이벤트를 추가 전용 SHA-256 사슬로 저장하고 번호 누락, 연결 단절과 해시 불일치를 검사합니다.
8. 소유자는 이메일로 증거를 공유하고 VIEW·DOWNLOAD·VERIFY 권한을 조합해 부여하거나 회수할 수 있습니다.

`mypage.html`은 `/api/me`, `/api/evidence`, `/api/audit`를 읽어 가입 시 입력한 이름·이메일·가입일, 증거·검증 건수, 최근 이용 내역을 표시합니다. `profile_edit.html`에서 이름을 바꾸면 서버 계정에도 저장되고 다음 로그인에도 유지됩니다. 최근 활동에는 서버가 기록한 현재 사용자의 작업이 표시됩니다.

로그인한 사용자의 보고서 화면은 `/api/reports`에서 보고서를 생성·조회하고 서버에 저장된 PDF를 내려받습니다. **보고서 상세 → 패키지 생성 → ZIP 다운로드**로 해당 보고서의 증거 원본과 PDF, 검증·관리 이력을 받을 수 있습니다. 비로그인 시연에서는 브라우저에서 보고서와 예시 PDF를 확인할 수 있습니다.

등록 해시와 재검증 해시의 일치는 서버에 저장된 파일 바이트가 등록 시점과 같다는 뜻입니다. 등록 이전의 조작 여부나 내용의 진실성까지 증명하지는 않습니다. 읽기 전용 파일 권한은 일반적인 실수에 의한 수정을 줄이지만 서버 관리자나 파일 시스템 관리자의 변경까지 막지는 못합니다.

### 암호화 키 설정

서버는 기본적으로 암호화 키가 없으면 시작하지 않습니다. DB·암호문과 키가 같은 폴더나 볼륨에 복사되는 것을 막기 위해 운영·시연 키는 Docker secret 또는 저장소 밖의 파일로 주입합니다.

시연 PC에서는 실제 키를 출력하지 않는 생성 도구로 키링을 한 번 만듭니다. 기존 파일을 덮어쓰지 않으며 기본 출력은 Git에서 제외됩니다.

```powershell
python scripts/generate_demo_key.py
docker compose up --build
```

Compose는 `secrets/evidence-master-keys.json`을 컨테이너의 `/run/secrets/evidence_master_keys`에 읽기 전용으로 제공하고, `evidence-data` 볼륨에는 DB와 암호문만 저장합니다. 키링 파일은 프로젝트·데이터 볼륨과 별도로 백업해야 합니다.

컨테이너 없이 실행할 때는 저장소 밖의 키링 파일을 지정할 수 있습니다.

```powershell
$env:EVIDENCE_MASTER_KEYS_FILE = "C:\capstone-secrets\evidence-master-keys.json"
$env:EVIDENCE_KEY_VERSION = "v1"
python -m uvicorn server.main:app --host 127.0.0.1 --port 8000
```

로컬 개발에서만 자동 키 생성을 명시적으로 허용할 수 있습니다. 이 모드에서만 `data/keys/master-{version}.key`가 생성됩니다.

```powershell
$env:EVIDENCE_ALLOW_DEV_KEY_GENERATION = "true"
```

MVP에서는 키링에 `v1` 하나만 넣어 사용합니다. 키 교체 시에는 구버전 키를 제거하지 않고 키링에 유지한 채 `EVIDENCE_KEY_VERSION`만 변경합니다. 현재는 구버전 증거의 일괄 재암호화 기능이 없으므로 해당 증거가 존재하는 동안 구버전 키가 필요합니다. 단일 `EVIDENCE_MASTER_KEY`도 개발 호환용으로 지원하지만 키 교체가 필요한 환경에서는 키링을 사용합니다.

마스터 키는 소스코드, SQLite DB, Git 저장소에 넣지 않습니다. DB에는 파일별 HKDF salt, AES-GCM nonce, 인증 태그, AAD 버전만 저장됩니다.

### AAD와 감사·Custody 경계

AAD v1은 `schema: "v1"`, 증거 ID, 소유자 ID, 증거 이름, 파일명, 종류, 출처, 등록 시각, 키 버전으로 동결합니다. 등록자 표시 이름처럼 변경 가능한 값은 추가하지 않습니다. 필드를 바꿔야 할 때는 기존 v1을 수정하지 않고 v2 생성·복원 함수를 추가합니다.

현재 `audit` HMAC 체인은 로그인·프로필·다운로드 등을 포함하는 애플리케이션 활동 기록입니다. 증거별 Chain of Custody는 증거의 공식 관리 이력으로 별도 유지하며, 두 기록을 같은 법적 의미로 취급하지 않습니다. Custody 체인에 HMAC을 적용할 때는 `custody-log`처럼 별도 키 파생 목적을 사용합니다.

백엔드와 암호화 모듈 사이의 확정된 함수, 메타데이터, 실패 코드와 테스트 벡터는 [`docs/crypto-interface-v1.md`](docs/crypto-interface-v1.md)를 따릅니다. 해시 비교와 상태 기록은 백엔드가 담당하고, 암호화 모듈은 인증이 끝난 평문만 반환합니다.

### 보고서 PDF를 만들려면 (Pango 설치)

보고서 PDF는 D의 렌더러(WeasyPrint)가 만들고, WeasyPrint는 `pip` 패키지 말고 **Pango** 프로그램이 따로 필요합니다. Pango가 없어도 서버는 켜지고 다른 기능은 모두 동작하며, 보고서 만들기만 500 "PDF 생성기를 사용할 수 없어 보고서를 만들지 못했습니다."가 됩니다. 패키지는 이미 만든 보고서 PDF를 다시 쓰므로 Pango가 필요 없습니다. 그래서 **보고서를 시연하는 PC에만** 설치하면 됩니다. Docker 이미지에는 이미 포함되어 있습니다. 자세한 내용은 [`d_package/README.md`](d_package/README.md)를 참고합니다.

- Windows: [MSYS2](https://www.msys2.org/) 설치 → MSYS2 UCRT64 창에서 `pacman -S mingw-w64-ucrt-x86_64-pango` → DLL을 못 찾으면 `$env:WEASYPRINT_DLL_DIRECTORIES = "C:\msys64\ucrt64\bin"`
- Debian/Ubuntu: `apt-get install -y libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0`
- 확인: `python -m weasyprint --info`

Pango가 없는 PC에서는 실제 PDF를 만드는 테스트만 자동으로 건너뜁니다. 보고서·패키지 API 테스트는 가짜 PDF로 돌아갑니다.

### Docker 실행

```bash
docker compose up --build
```

`evidence-data` 볼륨에는 DB와 암호문만 보존됩니다. 키는 별도의 Compose secret으로 마운트됩니다. 실제 키를 `.env`, 이미지 또는 저장소에 커밋하지 말고, HTTPS 종료와 데이터·키 분리 백업을 함께 구성해야 합니다.

## API와 데이터 구조

| API | 기능 |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | 계정과 세션 |
| `PUT /api/auth/password`, `GET /api/me`, `PUT /api/me` | 비밀번호 변경, 내 계정 조회·이름 수정 |
| `POST /api/evidence`, `GET /api/evidence` | 파일 등록, 내 증거 목록 |
| `POST /api/evidence/remove` | 선택한 내 증거를 목록에서 삭제 |
| `GET /api/evidence/{id}`, `GET /api/evidence/{id}/download` | 상세, 원본 다운로드 |
| `POST /api/evidence/{id}/verify`, `GET /api/audit` | 재검증, 작업 이력 |
| `GET /api/evidence/{id}/custody`, `GET /api/evidence/{id}/custody/verify` | 관리 이력 조회·사슬 검사 |
| `GET/PUT /api/evidence/{id}/shares`, `DELETE /api/evidence/{id}/shares/{userId}` | 공유 현황, 권한 부여·수정, 회수 |
| `POST /api/reports/preview` | 선택한 증거와 포함 항목으로 PDF 미리보기 |
| `POST/GET /api/reports`, `GET /api/reports/{id}`, `GET /api/reports/{id}/download` | 보고서 생성·목록·상세·PDF 다운로드 |
| `POST/GET /api/packages`, `GET /api/packages/{id}`, `GET /api/packages/{id}/download` | 증거 패키지 생성·목록·상세·ZIP 다운로드 |

인증이 필요한 API에는 `Authorization: Bearer <token>` 헤더를 보냅니다. 업로드는 `multipart/form-data`의 `file`, `name`, `kind`, `source`, `description`, `memo`를 받습니다. 증거 등록 시각은 서버가 부여하며 응답의 `registeredAt`으로 제공합니다. API 문서는 서버 실행 후 `/docs`에서 볼 수 있고, 화면 개발용 요청·응답 모양과 오류 문구는 [`docs/backend-api.md`](docs/backend-api.md)에 정리되어 있습니다.

```mermaid
flowchart LR
  UI[브라우저 화면] --> API[FastAPI]
  API --> DB[(SQLite: 사용자·증거·검증·감사)]
  API --> FS[(AES-256-GCM 암호문 저장 폴더)]
  API --> HASH[SHA-256 계산 및 비교]
  HASH --> DB
```

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ evidence : owns
  users ||--o{ audit : performs
  evidence ||--o{ verifications : has
  users ||--o{ verifications : runs
  users { string id PK string email UK string password_hash }
  evidence { string id PK string owner_id FK string stored_name string sha256 string verification_status }
  verifications { string id PK string evidence_id FK string expected_hash string current_hash string status }
  audit { int id PK string user_id FK string action string evidence_id }
```

## 테스트와 시연

- [초기 버전 Netlify 배포용 ZIP](deploy/netlify-demo.zip)을 내려받아 배포하면 브라우저 저장소를 쓰는 프런트엔드 시연본을 열 수 있습니다.
- [무결성 시연 폴더](demo/integrity)에서 `검증_시연.html`을 브라우저로 열고 가상 거래기록의 원본과 수정본을 번갈아 검증하면 SHA-256 일치·불일치 결과를 비교할 수 있습니다.

```powershell
python -m pip install -r requirements-dev.txt
ruff check server d_package tests scripts
pip-audit -r requirements.txt
python -m unittest discover -s tests -v
npm ci
npx playwright install chromium
npm run check:js
npm run test:browser
```

브라우저 테스트는 서버가 `127.0.0.1:8177`에서 실행 중이어야 합니다(`python -m uvicorn server.main:app --port 8177`). 다른 주소를 쓰면 `EVIDENCE_TEST_URL`을 설정합니다. 기본 Chromium 대신 설치된 브라우저를 쓰려면 `EVIDENCE_BROWSER_CHANNEL` 또는 `EVIDENCE_CHROME_PATH`를 지정합니다. API 테스트는 임시 SQLite/파일 저장소를 사용합니다. GitHub Actions는 API·PDF·ZIP·JavaScript·브라우저 전체 흐름을 자동 검사합니다.

시연: 회원가입 → 로그인 → `evidence_file.html`에서 실제 파일 등록 → `evidence.html`에서 상세/선택 → `verification.html`에서 SHA-256 일치 확인 → 대시보드 건수 확인 → `report_select.html`에서 같은 파일 선택 → 검증 기록 다시 확인. 불일치 시연은 테스트 전용 저장소에서 원본 바이트를 변경해 재검증합니다. 실제 운영 증거 파일은 시연을 위해 수정하지 마세요.

## 현재 보류한 범위

- 이메일 인증코드는 화면 시연용이며 실제 메일은 발송하지 않습니다. 메일 공급자와 발송 계정 설정 후 서버에서 코드를 발급·검증해야 합니다.
- URL 수집은 기존 프런트엔드 시연 범위입니다.
- 파일 시그니처 검사는 확장자 위장 업로드를 줄이지만 악성코드 판정 기능은 아닙니다. 운영 환경에서는 별도 백신 또는 샌드박스 검사가 필요합니다.
- 감사 해시 체인은 저장된 행의 변경과 중간 삭제를 탐지하지만, 마지막 행 삭제까지 독립적으로 증명하려면 외부 앵커 또는 TSA가 필요합니다.
- 정적 페이지의 기존 Figma 생성 인라인 스타일·중복 헤더·일부 예시 콘텐츠는 전면 리팩터링 전 상태입니다. 핵심 파일 흐름 화면에는 공통 CSS, 반응형 규칙과 동적 실제 데이터 표시가 적용되었습니다.
- GitHub Pages는 정적 파일만 호스팅하므로 FastAPI와 원본 저장소를 실행할 수 없습니다. 배포용 서버가 준비되기 전에는 Pages 브랜치를 `main`으로 바꾸어도 서버 저장 기능이 작동하지 않습니다.

디자인 출처: [Figma 원본](https://www.figma.com/design/KTur9ZdEVI0DtyJmqPagru). 로그인·회원가입 SVG, DM Sans 글꼴과 라이선스는 [인증 화면 자산 폴더](versions/previous/auth/assets/)에 있습니다.
