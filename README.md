# Codex 전역 지침

## 외부 보고서 사이트

**https://mdj0126.github.io/codex-config/** 에서 프로젝트별 작업 결과·버그·수정사항을 볼 수 있습니다. 원본은 `리포트/projects/<project>/posts/`의 Markdown이며 main에 푸시하면 GitHub Actions가 빌드·검증·배포합니다. 원문 보존과 이전 내역은 `리포트/projects/<project>/originals/`, `리포트/migration/`에 있으며 Pages 패키지에는 포함하지 않습니다. Git 저장소 자체는 공개이므로 저장소에 커밋한 원문도 공개됩니다.

## Affinity 전용 CLI

품질 우선 디자인 자동화를 위한 CLI를 [tools/affinity-cli/](tools/affinity-cli/README.md)에 보관합니다. 외부 npm 의존성 없이 Node.js 22 이상에서 실행하며, PowerShell 래퍼는 Codex 번들 Node도 찾습니다.

```powershell
./tools/affinity-cli/affinity.ps1 doctor --timeout 3000
./tools/affinity-cli/affinity.ps1 status
./tools/affinity-cli/affinity.ps1 help
```

실제 Affinity MCP 서버 연결이 필요합니다. 구현·자동 테스트와 실제 앱 검증 상태는 [VALIDATION.md](tools/affinity-cli/VALIDATION.md)에 구분하여 기록합니다. 전역 지침에서 이 CLI의 진단·문서 조회·디자인 작업·출력 검증 사용 순서를 안내합니다.

## 결과 보고서 사이트

`리포트/index.html`을 열면 날짜·버전별 보고서를 게시글 목록으로 볼 수 있습니다. 원본은 `리포트/projects/<project>/posts/`의 Markdown이며 `node 리포트/build.mjs`로 HTML을 갱신합니다. 작성 규칙은 [리포트/README.md](리포트/README.md)를 참고하세요. 사이트는 로컬 파일로 제공되며 인터넷에 배포한 상태는 아닙니다.

여러 Windows PC에서 사용하는 전역 AGENTS.md와 동기화 스크립트입니다. 세션·config.toml은 포함하지 않습니다.

## 새 PC 연결

### 이 README를 읽는 Codex에 대한 설치 지시

사용자가 이 저장소 주소를 알려주고 설정을 요청하면, 이 README를 읽은 Codex가 아래 작업을 직접 끝까지 수행하세요. 사용자에게 로컬 경로나 실행 명령을 다시 지정하도록 요구하지 마세요. Git 및 이 비공개 저장소의 접근 인증이 필요합니다.

1. `CODEX_HOME`이 설정되어 있으면 해당 디렉터리를, 없으면 현재 Windows 사용자 홈의 `.codex`를 설정 루트로 사용하세요. 다른 PC의 사용자 이름이나 `C:\Users\ehdwn`을 그대로 사용하지 마세요.
2. 저장소는 반드시 설정 루트 아래 `config-repo`에 복제하세요. 이미 있으면 원격 주소와 로컬 변경을 확인하고 기존 체크아웃을 재사용하세요. 다른 원격 저장소나 충돌하는 파일을 덮어쓰지 마세요.
3. 해당 저장소의 `Sync.ps1 -Direction Pull`을 실행하여 전역 지침과 누락된 사용자 스킬·CLI를 설치하세요. `tools/skills/manifest.json`과 실제 설치 결과를 확인하고 앱 관리 플러그인은 해당 계정에서 연결하세요. 실행 환경의 권한 승인이 필요하면 정상 승인 절차를 따르세요.
4. 인증정보를 출력하지 말고, 설치 경로와 지침 동기화의 실제 결과를 검증하여 보고하세요. 실패하면 오류를 확인하고 기존 파일을 보존하세요.

새 PC에서 Codex에 전달할 요청은 다음 한 문장이면 됩니다.

> https://github.com/MDJ0126/codex-config 의 README를 읽고 이 PC에 설정해 주세요.

아래는 저장소가 아직 없는 PC에서 수행할 PowerShell 절차입니다. 기존 체크아웃이 있으면 `git clone`을 반복하지 말고 위 지시에 따라 확인 후 재사용하세요.

```powershell
$codexDirectory = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE '.codex' }
New-Item -ItemType Directory -Force -Path $codexDirectory | Out-Null
git clone https://github.com/MDJ0126/codex-config.git (Join-Path $codexDirectory 'config-repo')
if ($LASTEXITCODE -ne 0) { throw 'Repository clone failed.' }
& (Join-Path $codexDirectory 'config-repo/Sync.ps1') -Direction Pull
```

기존 전역 파일이 저장소와 다르면 안전을 위해 중단합니다. 기존 지침을 검토해 합치거나 별도로 보관한 뒤 설치하세요. 설치된 지침은 덮어쓰기 전에 instruction-backups에 백업합니다.

## 수정 및 푸시

```powershell
& "$HOME/.codex/config-repo/Sync.ps1" -Direction Push -Message 'Update global instructions'
```

CODEX_HOME을 별도로 사용하는 경우 해당 경로에서 스크립트를 실행하세요. Codex는 전역 지침 수정 시 검토·커밋·푸시하도록 AGENTS.md에 지시되어 있습니다. 상주 감시나 예약 작업은 설치하지 않습니다. 다른 PC에서는 Pull을 실행해야 변경 사항이 적용됩니다. 이미 열린 대화에 즉시 다시 로드되는 것은 보장하지 않으므로 새 대화에서 지침을 확인하세요.

Pull은 fast-forward만 허용하며 로컬 변경을 보존합니다. Push는 지정된 네 파일만 추가하고 강제 푸시하지 않습니다. 동시 수정으로 푸시가 거부되면 변경을 보존한 채 수동으로 병합하세요.

## 스킬·CLI의 다른 PC 복원

설치 정본과 복원 명령은 [tools/skills](tools/skills/README.md)에 있습니다. Pull 시 누락을 설치하고 Push 시 스킬 스냅샷을 갱신합니다. 파일이 다르면 보존하며 .system·공식 플러그인은 앱·계정에서 관리합니다.

## 문서 관계

- 상위 문서: [Tracefolio 게시물 작성 가이드](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/guide/authoring.md)
- 문서 역할: 중앙 아카이브의 구성, 운영 방식과 저장소 안내를 확인합니다.
- 하위 문서 1: [전역 스킬 복원](https://github.com/MDJ0126/agent-archive/blob/main/tools/skills/README.md)
- 문서 역할 1: 전역 스킬 복원 문서의 기준과 사용 방법을 확인합니다.
- 하위 문서 2: [2026-11-21 · PixelLab 제출 승인과 작업 실수 보고](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/dotaction/guidelines.md)
- 문서 역할 2: dotaction 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 3: [SNSManager 작업 지침](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/snsmanager/guidelines.md)
- 문서 역할 3: snsmanager 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 4: [tracefolio.md](https://github.com/MDJ0126/agent-archive/blob/main/.github/ISSUE_TEMPLATE/tracefolio.md)
- 문서 역할 4: tracefolio 문서의 기준과 사용 방법을 확인합니다.
- 하위 문서 5: [Affinity CLI](https://github.com/MDJ0126/agent-archive/blob/main/tools/affinity-cli/README.md)
- 문서 역할 5: Affinity CLI 문서의 기준과 사용 방법을 확인합니다.
- 하위 문서 6: [검증 상태](https://github.com/MDJ0126/agent-archive/blob/main/tools/affinity-cli/VALIDATION.md)
- 문서 역할 6: 검증 상태 문서의 기준과 사용 방법을 확인합니다.
- 하위 문서 7: [Tracefolio — Reports & Issues](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/README.md)
- 문서 역할 7: Tracefolio — Reports & Issues 문서의 기준과 사용 방법을 확인합니다.
- 하위 문서 8: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/affinity-cli/guidelines.md)
- 문서 역할 8: affinity-cli 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 9: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/afternoon-pause/guidelines.md)
- 문서 역할 9: afternoon-pause 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 10: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/blog-manager/guidelines.md)
- 문서 역할 10: blog-manager 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 11: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/codeassist/guidelines.md)
- 문서 역할 11: codeassist 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 12: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/codex-config/guidelines.md)
- 문서 역할 12: codex-config 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 13: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/designdatatable/guidelines.md)
- 문서 역할 13: designdatatable 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 14: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/enginemigrator/guidelines.md)
- 문서 역할 14: enginemigrator 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 15: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/entityforge/guidelines.md)
- 문서 역할 15: entityforge 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 16: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/fantasya/guidelines.md)
- 문서 역할 16: fantasya 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 17: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/github-blog/guidelines.md)
- 문서 역할 17: github-blog 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 18: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/growingcity/guidelines.md)
- 문서 역할 18: growingcity 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 19: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/last37n/guidelines.md)
- 문서 역할 19: last37n 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 20: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/moa/guidelines.md)
- 문서 역할 20: moa 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 21: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/pengutown/guidelines.md)
- 문서 역할 21: pengutown 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 22: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/pixelcamera/guidelines.md)
- 문서 역할 22: pixelcamera 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 23: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/pixelfoliage/guidelines.md)
- 문서 역할 23: pixelfoliage 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 24: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/pixora/guidelines.md)
- 문서 역할 24: pixora 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 25: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/sampleprojectforunity/guidelines.md)
- 문서 역할 25: sampleprojectforunity 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 26: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/turnroom/guidelines.md)
- 문서 역할 26: turnroom 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 27: [작업 시 참고 사항](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/windowsfoldersize/guidelines.md)
- 문서 역할 27: windowsfoldersize 프로젝트의 운영과 보고 지침을 확인합니다.
- 하위 문서 28: [OVERDOX 복원 프로젝트 지침](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/projects/overdox/guidelines.md)
- 문서 역할 28: OVERDOX 복원 프로젝트의 작업 기록과 검증 기준을 확인합니다.

#Codex-전역-지침 #외부-보고서-사이트 #Affinity-전용-CLI #결과-보고서-사이트 #새-PC-연결 #이-README를-읽는-Codex에-대한-설치-지시 #수정-및-푸시 #스킬-CLI의-다른-PC-복원 #QA #검증
