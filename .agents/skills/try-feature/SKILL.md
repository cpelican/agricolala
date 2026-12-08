---
name: try-feature
description: Run the app with test data and a signed-in user, and drive it with a short Playwright script. Use to check that a change to a screen or a flow works before finishing, to reproduce a UI bug, or to iterate on a /ux-demo recording.
---

# Try a feature

One command gives a test database, test data and a signed-in user, on ports of this checkout's own:

| Task | Command |
| --- | --- |
| Run a script (starts the app if needed) | `npm run agent:app -- run e2e/demos/<topic>.demo.ts` |
| Only start the app, and print its address | `npm run agent:app -- up` |
| Stop the app and delete its database | `npm run agent:app -- down` |

The app stays up between runs. It replaces this checkout's `npm run dev`, as Next allows one dev server per checkout. After a change to `prisma/schema.prisma`, run `down` first.

## Write the script

Copy [example.demo.ts](../../../e2e/demos/example.demo.ts) to `e2e/demos/<topic>.demo.ts`. Git ignores it there.

- Each test starts from the seeded data, signed in, on a phone. `test.use(desktopUse)` gives a desktop.
- Before you write steps, look in `e2e/flows/` and `e2e/support/` for a helper. Selector rules: [TESTING.md](../../../e2e/TESTING.md#waits--selectors).
- Assert with `expect` what you want to know. Read the output first, and open a screenshot only when the look matters: it costs far fewer tokens.
- `demo.screenshot` and `demo.gif` save to `test-results/ux-demo/`. On failure, `test-results/*/error-context.md` describes the page as text.

This is for one script at a time. CI runs the Vitest and e2e suites.

## Afterwards

- **Worth checking on every PR:** move it to `e2e/<name>.spec.ts`, and steps that others can reuse to `e2e/support/` or `e2e/flows/`.
- **Worth showing in the PR:** use [/ux-demo](../ux-demo/SKILL.md) with the same script.
- **Neither:** delete it. A script that nothing runs goes stale.

Then run `npm run agent:app -- down`.
