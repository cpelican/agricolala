---
name: ux-demo
description: Record a user-visible change on GitHub Actions and show it in the pull request description with GIFs and screenshots. Use for "/ux-demo", "record a demo", "add screenshots or a GIF to the PR", after changing a flow or a screen, and to retake media that a later commit made out of date.
argument-hint: "[PR number]"
---

# UX demo

CI records the change with Playwright, you check the media, then you put it in the PR description. Neither the demo script nor the media is added to the PR's branch.

Asking for this skill covers pushing `ux-demo/<topic>` and `pr-assets/<topic>` and editing this PR's description. It does not cover merging, or touching other `pr-assets/*` branches.

## 1. Choose what to show

Read the PR's diff and description. Take the PR from the argument, or else from the current branch. Work from that PR's branch, with everything committed and pushed.

- **One GIF per flow that changed**, 5 to 20 seconds, starting just before the first tap and ending on the result.
- **Screenshots for states**: empty, error, long text, each new status.
- **Desktop** if the layout differs there. **French and Italian** (`/fr`, `/it`) if new text could overflow.

Usually 1 to 3 GIFs and 2 to 6 screenshots. If nothing visible changed, say so and stop.

`<topic>` is a short kebab-case name for the PR. For a retake, reuse the topic in the PR's image links: find it with `git ls-remote origin 'refs/heads/pr-assets/*'`.

## 2. Write the demo

Write `e2e/demos/<topic>.demo.ts` as [/try-feature](../try-feature/SKILL.md#write-the-script) explains, or start from the script you tested the feature with.

- `demo.gif(name, act)`, `demo.screenshot(name, { fullPage })`, `demo.hold(ms)` come from [demo.ts](../../../e2e/support/demo.ts). Media names are kebab-case and unique across the file.
- Before `demo.gif`, open every page the flow visits: the dev server compiles a page on its first visit, and the wait would be in the GIF.
- Every action is followed by a short pause, so reused helpers are easy to follow. Add `demo.hold()` where there is something to read, and type with `pressSequentially(text, { delay: 70 })`.
- Assert the result inside the demo, so that a broken flow fails instead of being published.
- The repository is public: invented data only, never production or real names.

Check it with `npm run tsc`. If it needs several tries, iterate with `npm run agent:app -- run`, which is faster than CI.

## 3. Record

```bash
.agents/skills/ux-demo/scripts/record.sh <topic> <empty folder in your scratch directory>
```

It takes several minutes, so run it in the background. On failure it prints the log: fix the demo and run it again. If only the browser download timed out, just run it again. If the app itself is broken, report that instead of working around it.

## 4. Look at the media

Open every file yourself. For a GIF, open a few of its frames in `frames/<name>/`, the middle and the last included. That folder is not published. Retake if you see a loading skeleton, a half-finished animation, cut-off content, text too fast to read, or a file above 5 MB. If you see a bug in the app, tell the user.

## 5. Publish

```bash
.agents/skills/ux-demo/scripts/publish.sh <topic> <folder>
```

It prints an `<img>` tag per file, after checking that each one loads. Then read the PR's current description again and change only the demo section, between these markers:

```markdown
<!-- ux-demo -->
## See it running

All data is invented.

**Adding a reading changes the curve and the status.**

<img src="…/add-reading.gif" width="300" alt="Adding a reading at 31 °C: the status becomes Too hot">

| Normal | Stopped |
| --- | --- |
| <img …> | <img …> |
<!-- /ux-demo -->
```

- No markers yet: put the section after the introduction. If the description already shows older media of the same change, replace it.
- Each GIF gets a sentence saying what to notice. Each `alt` says what happens, for people who cannot see it.
- Phone media `width="300"` (250 in a table), desktop `width="700"`.
- Save with `gh pr edit <number> --body-file <file>`.

No PR yet: do not open one unless asked. Give the user the section instead.

## 6. Report

Give the PR link, what the media shows, and anything you could not show. Delete `e2e/demos/<topic>.demo.ts`.

When a later commit changes what the media shows, retake it.
