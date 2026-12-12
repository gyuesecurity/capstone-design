# capstone-design

2026 Capstone Design Project

**현재 웹 플랫폼은 CredOc Page 5입니다.** 실행 소스와 설치 방법은 `page5` 브랜치에 있습니다. [Page 5 실행 안내](https://github.com/gyuesecurity/capstone-design/tree/page5#readme) · [Page 5 ZIP 다운로드](https://github.com/gyuesecurity/capstone-design/archive/refs/heads/page5.zip)

## 프런트엔드 작업 브랜치

프런트엔드와 연결된 웹서버 작업은 [`d_soyeon` 브랜치](https://github.com/gyuesecurity/capstone-design/tree/d_soyeon)에서 관리합니다. 
이 브랜치의 README에는 Page 4 실행 방법과 API·테스트 안내가 있습니다.

```powershell
git fetch origin
git switch d_soyeon
git pull --ff-only origin d_soyeon
```

`main`은 공통 기준 브랜치로 두고, 프런트엔드와 웹서버의 수정·커밋·푸시는 `d_soyeon`에서 진행합니다.
