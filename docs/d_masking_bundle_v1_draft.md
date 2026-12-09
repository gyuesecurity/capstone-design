# 증거 이미지 마스킹과 MaskDetectBundle·MaskApplyBundle v1 (D 초안)

> D가 작성한 **초안**입니다. C가 검토·수정해 확정하면 그때부터 명세로 씁니다.
> 형식은 C 명세(ReportRenderBundle v1, PackageBuildBundle v1)를 따랐습니다.

- 마스킹본은 원본을 대체하지 않는 **별개의 파생 파일**입니다. 원본과 원본 해시는 그대로 둡니다.
- D는 C가 권한 확인·복호화·해시 확인을 끝내고 넘긴 **바이트만** 처리합니다. D는 DB, 저장소, 키에 접근하지 않습니다.
- 자동 검출 결과는 **후보**일 뿐입니다. 사람이 검수해서 확정한 영역만 마스킹합니다.

## 1. 범위 (v1)

| 항목 | v1 | 비고 |
|---|---|---|
| 입력 형식 | PNG, JPEG, WEBP | GIF(움직이는 이미지), 영상, PDF, 문서는 제외 |
| 가리는 대상 | 글자 영역 전체, 얼굴 전체 | 개인정보만 골라 가리기(R14)는 v2 |
| 가리는 방식 | 검은색으로 채우기 (글자·얼굴 모두) | 모자이크는 복원 위험이 있어 쓰지 않음 |
| 출력 형식 | 항상 PNG | 다시 저장하므로 EXIF(GPS 등) 메타데이터가 남지 않음 |

## 2. 처리 흐름

검수 단계가 중간에 있어서 D 함수는 두 개로 나눕니다.

```text
[C] 권한 확인 → 복호화·해시 확인 → (관리 이력 기록)
[D] detect_mask_regions(MaskDetectBundle)  → 후보 영역 목록
[A] 검수 화면: 후보를 보고 지우거나 추가해서 확정
[C] 확정 영역 저장 → 다시 복호화·해시 확인
[D] apply_masks(MaskApplyBundle)           → 마스킹본 PNG 바이트
[C] 결과 검사 → 해시 계산 → 암호화·저장 → 원본과 연결 → 관리 이력 기록
```

## 3. MaskDetectBundle v1 (C → D)

| 필드 | 형식 | 내용 |
|---|---|---|
| bundleVersion | 문자열 | `"mask-detect-v1"` |
| evidenceId | 문자열 | 원본 증거 ID. D는 확인·오류 위치 표시에만 씀 |
| mime | 문자열 | `image/png` / `image/jpeg` / `image/webp` 중 하나 |
| data | 바이트(bytes) | 복호화한 원본 바이트 그대로 |
| size | 정수 | `data`의 바이트 수 (확인용) |
| sha256 | 문자열 | `data`의 SHA-256, 소문자 64자 (확인용, C가 계산한 기준 해시) |
| targets | 배열 | `"text"`, `"face"` 중 1개 이상, 중복 없음 |

### 결과 (D → C)

| 필드 | 형식 | 내용 |
|---|---|---|
| resultVersion | 문자열 | `"mask-detect-result-v1"` |
| width, height | 정수 | 이미지 크기(픽셀) |
| engines | 객체 | 사용한 도구와 버전. 예: `{"text": "tesseract 5.4.0 kor+eng", "face": "yunet 2023mar"}` |
| regions | 배열 | 후보 영역. 없으면 빈 배열 |

`regions[]` 항목:

| 필드 | 형식 | 내용 |
|---|---|---|
| kind | 문자열 | `"text"` / `"face"` |
| x, y, w, h | 정수 | 픽셀 좌표. 여백을 더하고 이미지 안으로 잘라낸 값 |
| score | 실수 | 0~1, 검출 신뢰도 (검수 화면 표시용) |

**OCR로 읽은 글자는 결과에 넣지 않습니다.** 글자 자체가 개인정보이므로 좌표만 돌려줍니다.

## 4. MaskApplyBundle v1 (C → D)

| 필드 | 형식 | 내용 |
|---|---|---|
| bundleVersion | 문자열 | `"mask-apply-v1"` |
| evidenceId, mime, data, size, sha256 |  | MaskDetectBundle과 같음 |
| regions | 배열 | **사람이 확정한** 영역. 항목은 `{kind, x, y, w, h}`이고 `kind`에 `"manual"` 허용. 빈 배열 불가 |

D는 이 단계에서 다시 검출하지 않고 받은 영역만 칠합니다.

### 결과

- 마스킹본 PNG 바이트 (`bytes`)
- 크기는 원본과 같고, 메타데이터 청크(EXIF, 텍스트)는 넣지 않습니다.
- 같은 묶음이면 같은 바이트가 나옵니다.

## 5. 함수 형태

```python
# d_package/masking.py (제안)
def detect_mask_regions(bundle: dict) -> dict:
    """MaskDetectBundle v1 → 후보 영역. 파일을 쓰지 않고 로그를 남기지 않음"""

def apply_masks(bundle: dict) -> bytes:
    """MaskApplyBundle v1 → 마스킹본 PNG 바이트"""

class MaskBundleError(ValueError):
    """묶음 형식 오류. code, path만 가짐 (입력값 없음)"""

class MaskRenderError(RuntimeError):
    """검출·이미지 처리 실패. 고정 메시지"""
```

`MaskBundleError.code`: 기존 `FIELD_MISSING` / `FIELD_TYPE` / `FIELD_FORMAT` / `FIELD_UNKNOWN` / `DATA_MISMATCH`에 더해 아래를 씁니다.

| 코드 | 경우 |
|---|---|
| `IMAGE_UNSUPPORTED` | 이미지로 열리지 않음, 또는 실제 형식이 `mime`과 다름 |
| `IMAGE_TOO_LARGE` | 픽셀 수가 상한 초과 (제안: 4천만 화소. 압축 폭탄 방지) |
| `REGION_OUT_OF_BOUNDS` | 영역이 이미지 밖이거나 넓이가 0 |

## 6. D가 지키는 것

- 받은 `data`만 처리하고, 원본을 바꾸거나 다른 파일을 읽지 않습니다.
- 네트워크를 쓰지 않습니다. 모델은 서버 안에서만 실행합니다.
- 모델 파일의 출처·라이선스·SHA-256을 문서로 남기고, 시작할 때 해시가 다르면 `MaskRenderError`를 냅니다.
- OCR 글자, 이미지 내용, 좌표를 로그·`print`·예외 메시지에 넣지 않습니다.
- 결과를 캐시하지 않습니다.
- **알려진 문제:** PoC에서 쓴 `pytesseract`는 이미지를 임시 파일로 디스크에 썼다가 지웁니다. 평문이 잠시 디스크에 남으므로, 메모리에서만 처리하는 방식(`tesserocr` 등)으로 바꾸거나 임시 폴더 위치를 C와 정해야 합니다.

## 7. C에게 요청하는 것

| # | 항목 | 이유 |
|---|---|---|
| 1 | 권한 확인과 복호화·해시 확인 뒤에만 D 호출 | D는 원본 조회·복호화 금지. 권한 확인은 C 한 곳에서 |
| 2 | 관리 이력 이벤트 추가 | 마스킹본 생성 근거 기록 |
| 3 | 검출 단계에서 원본을 연 것도 기록할지 결정 | 원본 접근 기록의 완전성 |
| 4 | 마스킹본 해시 계산·암호화·저장, 원본과 연결 | D는 해시 최초 생성·암호화·저장 금지 |
| 5 | 확정 영역 저장 (누가 언제 검수했는지 포함) | 재현과 근거 표시 |
| 6 | 결과 검사: PNG로 열림, 크기가 원본과 같음 | 출력 검증 |
| 7 | 마스킹 권한 종류 결정 | 현재 권한은 VIEW·DOWNLOAD·VERIFY뿐 |
| 8 | ZIP에 마스킹본 포함 여부와 manifest 형식 결정 | 원본과 파생본 구분 |
| 9 | Docker 이미지에 Tesseract와 한글 데이터 설치 | 실행 환경 |
| 10 | 파일 시그니처 검사 통합 | 위장 파일이 이미지 처리 코드에 도달하지 않게 함 |

A(프런트)에게: 후보 영역을 이미지 위에 표시하고 지우기·추가·확정하는 검수 화면.

## 8. 아직 정하지 않은 것

- 4천만 화소 상한, 여백 비율(글자 5%, 얼굴 15%), 검출 기준값(글자 40, 얼굴 0.6)은 PoC 값이라 조정이 필요합니다.
- 처리 시간은 아직 측정하지 않았습니다.
- 한글 인식률 개선, 개인정보만 골라 가리기, 영상·PDF는 v2 이후입니다.

## 9. B 검토 결과 (2026-12-10)

### B 범위에서 확정

- 등록 시 브라우저가 보낸 MIME을 신뢰하지 않고 파일 시그니처 검사 후 서버 기준 MIME으로 정규화합니다.
- C가 복호화·SHA-256 확인을 마친 뒤 D를 호출하기 직전에 `masking_input_signature_matches(mime, data)`로 PNG/JPEG/WEBP 형식을 다시 확인합니다.
- 원본은 계속 AES-256-GCM 암호문으로 보관하고, 마스킹 결과도 별도 파생 증거로 AES-256-GCM 암호화해 저장해야 합니다.
- D에 전달하는 평문 이미지·OCR 내용·좌표는 로그에 기록하지 않습니다.
- `pytesseract`가 평문 임시 파일을 만드는 상태로는 운영·시연용 확정 구현으로 보지 않습니다. 메모리 처리 또는 접근 제한된 전용 임시 경로와 즉시 삭제 검증이 필요합니다.

### C·팀 결정 필요

- v1 권한은 임의의 VIEW 사용자에게 허용하지 않고 **원본 소유자만 마스킹 생성 가능**으로 시작하는 것을 권장합니다. 공유 사용자 지원이 필요해질 때 별도 `MASK` 권한을 추가합니다.
- Custody에는 최종 파생본 생성 성공·실패를 기록하고, 자동 후보 검출만 실행한 단계는 일반 활동 기록으로 남기는 것을 권장합니다.
- ZIP에서 마스킹본은 원본을 조용히 대체하지 않습니다. 사용자가 명시적으로 선택하며 manifest에 `kind: "masked"`, `derivedFromEvidenceId`, 마스킹본 SHA-256을 기록해야 합니다.
- 마스킹본용 AAD는 기존 증거 AAD v1을 수정하지 않고 별도 버전으로 추가하며 원본 증거 ID·원본 SHA-256·검수자·확정 시각을 결속해야 합니다.

### 구현 연결점

- 형식 검사: `server/upload_checks.py`
- 기존 등록 경계: `server/routers/evidence.py`
- 자동 테스트: `tests/test_security.py`

마스킹 API·DB·Custody 이벤트와 D 함수 호출은 C 담당 범위이므로, C가 이 초안을 확정한 뒤 별도 마이그레이션과 라우터에서 연결합니다.
