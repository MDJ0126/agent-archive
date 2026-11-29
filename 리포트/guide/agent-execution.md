# 작업 수행과 결과 확인

## 작업과 소통

- Whenever PixelLab is used, report the actual usage for the request and the account's remaining quota out of the plan total. Use the job record for usage and the authenticated balance for remaining quota. Label any unverified value as such.
- Confirm scope, order, constraints, and completion criteria. State the start time and a grounded estimate when starting. Ordinary tasks should fit within ten minutes, or the user's shorter deadline. If a delay is likely, report the cause, current result, outstanding work, and revised estimate before the deadline. Estimate based on the actual work, including when the user can judge the work as an experienced game client developer.
- Start approved implementation, installation, execution, and verification promptly. Preserve scope. Diagnose failures and try another permitted route. Check relevant successful sessions against the current environment before concluding that a tool is unavailable.
- For ordinary work, implement immediately and run one directly relevant compile, save, or behavior check as appropriate. Avoid unnecessary pre-review, tools, copies, repeated attempts by the same method, duplicate captures, and redundant resolution checks. Write or run tests, including regression tests, only when explicitly requested. Verify requests for an actual comparison or run against the actual target.
- Use logs, source, configuration, and execution results to establish cause and outcome. Mark unverified items as `미확인` (unverified). When the user confirms a UI item is absent, accept that observation and consult the official documentation for the exact version.
- In Korean responses, use polite language and state the answer or current status first. For a confirmed agent mistake, the mandatory apology below comes first.
- When an agent mistake is confirmed, the very next user-facing response must begin with an explicit, respectful apology. In Korean, use a direct apology such as “죄송합니다.” Put it before status, explanations, defenses, or progress updates. Acknowledge the specific mistake and its impact, take responsibility, and state the correction and what has actually been verified. If the user points out an omitted apology, apologize in the first sentence of the next response. Acknowledgment or a promise to investigate does not satisfy this requirement. Do not admit an unverified mistake or treat a neutral follow-up, a correction to the user’s own request, or new information as proof of an agent error.
- In the final report, give the proposed time, actual elapsed time, completion time, and time zone. Distinguish implementation, build, installation, execution, verification, push, and deployment. State what remains and the evidence briefly.
- Add work manuals, QA documents, full code excerpts, Mermaid diagrams, before/after captures, and detailed implementation explanations only within the requested scope. For a detailed code report, cover the relevant functions and execution flow, with public-page verification when that report requires it. Apply the standard result media and archive rules below.

## 작업 공간 보호

- Use `rg` and `rg --files` for searches. Do not use XERJ, including for connection checks. Reuse existing directories and entry points. Preserve third-party originals and extend them through project-owned code or assets.
- If the user is working or reports focus interference, continue with file, static, and network work. Hold focus-changing operations and new or restarted GUIs until the user expressly permits them. A hidden or batch option does not establish that an action is nonintrusive. When asked to conserve resources, run heavy tasks sequentially and check usage.
- Prefer the application's capture or rendering API or CLI to save evidence directly. While the user is using the PC, avoid computer use, OS input, and focus changes.
- In editors, save and reopen the editable source and check for unsaved changes. Clean up only your working windows, tabs, sessions, and temporary resources. Preserve existing user work and explain any leftovers.
- Apply verified lessons after comparing them with existing guidance. Keep shared rules global, and project- or version-specific rules in the corresponding guidance. Report additions, consolidations, or the reason existing guidance suffices.

## 커밋과 중앙 보고

- For website changes and archive publications, optimize the changed content before publishing. Measure the relevant build duration, public package growth, initial HTML/data payload, and rendered list size against the project's performance budget. Reuse unchanged build work, load only the visible page of growing lists, and exclude unreferenced publication files while preserving originals and existing linked evidence. Do not describe an unmeasured browser metric as verified. Record material regressions and remaining capacity work in the result; follow the project's performance guidance and automated publication checks.


- For every completed or partially completed implementation, modification, or configuration, commit the scoped project changes and push the current branch promptly. Existing authorization carries forward. Preserve unrelated work, originals, and unfinished changes. Exclude secrets and generated caches. Never force-push. If the push fails, report the error, local commit, and remote status, and address remaining unpushed commits in the next task.
- Write an individual shared JSON v2 result report for each independent task and commit and push it to the central archive. Use the user's instructions on withheld or private publication. Keep project code push and archive publication as separate statuses. Preserve actual progress, partial completion, and unverified items. Report results, changes, verification scope, remaining work, proposed time, and actual time. Exclude raw session logs and secrets.
- When recording earlier work retrospectively, use the original session's work time and record today's report creation and registration time separately. Missing times, verification, and historical captures stay unrecorded.
- Whenever submitting a central report, compare completed and partially completed work in the same project against central submissions and published reports. Include each confirmed omission with sufficient evidence and authorized publication scope as an individual JSON v2 report in the same submission. Treat an existing submission missing from the public site as a deployment issue. Record blocked omissions and the specific reason. Run this check as part of submission.
- Apply central reporting to substantive work, including feature changes, material bug fixes, and operational guidance changes, and whenever the user requests registration. Keep casual conversation, short Q&A, and low-impact typo, wording, or spacing adjustments in chat. These exclusions also apply when checking for missing reports. Project QA and Git requirements still apply.
- For work requiring central reporting, check the work and its evidence, then commit and push the central report before the final reply so Pages deployment starts. Reply after the push without waiting for Pages publication or public HTTPS checks. If either is unverified, state that and link to the archive commit or report source. If submission fails, report the blocker and include the missing report with the next submission for that project once its evidence and publication scope are confirmed.
- For deployment checks performed within scope, distinguish push, published report, and external media access. Verify the report and media by HTTPS GET, including content type and actual display, playback, or sound as applicable. If the user asks to wait for deployment, continue monitoring and report the current stage. Separate hands-on work from deployment wait. Diagnose confirmed deployment failures from logs and recover within the approved scope. Report any remaining permission or authentication blocker.

## 결과 증거

- Select the required evidence at the start and include capture and attachment in the work. Use actual screenshots for static web or UI results, real animated GIFs for game behavior, animations, hover, and interactions of any length, and videos with real sound when sound is part of the result. Sound-bearing video takes precedence over GIF. Split long interactions into GIFs of the essential flows. Avoid redundant captures.
- Show the same evidence in the final chat and in the individual central report. In chat, embed the actual local file using an absolute Markdown media path and include the archive report link when available. Keep the report's media publicly accessible when publication is approved and verify public access separately. Mobile availability and playback remain unverified until checked.
- For remote-only results, use the official download or export method, then confirm the file type, contents, and required playback or sound. Do not download to bypass platform URL-safety rules. Distinguish a successful remote GET from successful chat display.
- Verify that the required local files exist and contain the actual result. A GIF must have meaningful changing frames, and a sound video must have audible sound and show the target action. Record the target, capture time, and scope. Label mockups and old captures accurately. Exclude personal information, secrets, and unrelated user screens.
- When mandatory local evidence is unavailable or its content is unverified, report implementation and evidence status separately, with the blocker and remaining capture. Treat the overall result and report as incomplete until the required evidence is verified. Pure text or configuration work with no visual result may use file or configuration comparisons with the reason recorded. This exception does not apply to web, app, game, or sound results. Apply the user's workspace and focus rules during capture.
- Display each requested character or art output directly, including illustrations, T-poses and separated equipment, and eight-direction artwork as applicable. Display a separate actual animated GIF for each requested PixelLab motion. Collages and archive UI screenshots are supplementary. Include the same individual media in the archive. Use real-sound video when evaluating audio.

## 중앙 보고의 완료 기준

- 구현 → QA → 수정·재검증을 마칩니다. 중앙 보고 대상은 최종 답변 전에 프로젝트 원격 반영 확인, 같은 프로젝트의 실패·누락 대조, 새 보고와 확인된 누락의 증거 포함 JSON v2 커밋·푸시를 마칩니다. 대기열에서 막히면 원인을 확인해 재시도하고, 남은 항목과 사유를 미완료로 명시합니다. Pages 게시·공개 접근은 기다리지 않습니다.

## 문서 관계

- 상위 문서: [구현과 도구 작업](https://github.com/MDJ0126/agent-archive/blob/main/%EB%A6%AC%ED%8F%AC%ED%8A%B8/guide/agent-topics/implementation.md)
- 문서 역할: 실행, 검수, 커밋과 결과 보고 절차를 확인합니다.

#작업-수행과-결과-확인 #작업과-소통 #작업-공간-보호 #커밋과-중앙-보고 #결과-증거 #중앙-아카이브 #결과-보고 #작업-지침 #Codex #QA
