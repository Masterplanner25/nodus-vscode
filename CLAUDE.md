# nodus-vscode — Claude instructions

## What this is, and where it sits

The VS Code extension for `.nd` files: a TextMate grammar
(`syntaxes/nodus.tmLanguage.json`), snippets (`snippets/nodus.json`), bracket and fold
config, Run File (`Ctrl+Alt+N`), Format File, a DAP debugger (`Ctrl+Alt+D`, spawns
`nodus dap`), and an LSP client (spawns `nodus lsp`, via `vscode-languageclient`), with
`nodus check` diagnostics as a fallback until the LSP starts. All of it is in
`src/extension.ts`. Published to the **VS Code Marketplace**, not PyPI, as
`MasterplanInfiniteWeave.nodus-lang` (publisher `MasterplanInfiniteWeave`, extension
name `nodus-lang`).

- It has **no package dependency on nodus-lang.** It shells out to whatever `nodus` is
  on `PATH`, or to `nodus.executablePath` / `nodus.lspCommand`. So **LSP, DAP and
  formatter changes in nodus-lang reach users only through a nodus-lang release**, never
  through this extension; and `nodus.lspCommand` is how to point it at dev source:
  `["C:/dev/Coding Language/.venv/Scripts/python.exe", "C:/dev/Coding Language/nodus.py", "lsp"]`.
- **The grammar must name every keyword.** A keyword it does not list renders as a plain
  identifier, which reads as "not real syntax yet" (`match`/`break`/`continue` shipped
  unhighlighted for two releases, nodus-lang #357). Two checks in the language repo
  (`C:\dev\Coding Language`) watch this file:
  - `tests/test_keyword_coverage.py` reads `C:/dev/nodus-vscode/syntaxes/nodus.tmLanguage.json`
    directly and fails if a keyword is missing. It **skips** when this checkout is absent,
    so it only runs on this machine, never on that repo's CI.
  - `nodus_gate --consumers` fingerprints the keyword set against `tools/consumers.json`
    and flags this extension when the keywords move. That is the signal to republish.
- Working notes, including the Marketplace publishing path: `docs/ecosystem/COMPANION_REPOS.md`
  § nodus-vscode in the language repo.

## Building and checking

```powershell
cd C:\dev\nodus-vscode
npm run compile     # tsc -p ./ into out/
npm run package     # compile, then vsce package -> nodus-lang-X.Y.Z.vsix
npm test            # compile, then node --test out/test/*.test.js
```

**Needs Node 22 or later** (since 0.1.6 moved `@vscode/vsce` to 4.x).

**CI** (`.github/workflows/ci.yml`, since 2026-12-07) is one job, `test`, which branch
protection requires: `npm ci`, compile, `npm test`, parse the grammar, snippets and language
configuration as JSON, then `vsce package` and check the VSIX ships what the Marketplace
needs (and not `src/` or `CLAUDE.md`). It does **not** check keyword coverage: that test
lives in the language repo. After a grammar change, run it:

```powershell
cd "C:\dev\Coding Language"
PYTHONPATH="C:/dev/Coding Language/src" "C:/dev/Coding Language/.venv/Scripts/python.exe" -m pytest tests/test_keyword_coverage.py -q
```

Keywords are mostly **contextual** in nodus-lang (`when`, `each`, the `goal` stopping
keywords): they stay usable as identifiers, so highlighting them is a judgement the
CHANGELOG entries record per keyword.

## Version

`package.json` (`version`) is the only source. `package-lock.json` repeats it and is
updated by npm. The published version is recorded in the language repo's
`tools/consumers.json` (`published`); update it there after a publish. The README's
"Status" line also names a version: update it at each publish.

## Release (VS Code Marketplace)

1. Bump `package.json`; add the `CHANGELOG.md` entry. **Build from merged `main`, after
   the changelog entry lands**: the Marketplace shows the changelog packed into the VSIX,
   and 0.1.6's first build predated its entry.
2. PR to `main`, merge, pull, then `npm run package`. Old `.vsix` files in the root are
   gitignored local leftovers.
3. Publish an **update**: on
   <https://marketplace.visualstudio.com/manage/publishers/MasterplanInfiniteWeave>,
   the **Nodus Language** row's `…` menu → **Update**, upload the VSIX. (`+ New extension`
   is for a first publish only.) Or `npx vsce publish -p <PAT>`: an Azure DevOps token
   with **Marketplace → Manage** scope and organization **All accessible organizations**;
   a single-org scope fails like a bad token. **Never write a token into any file in any
   repo.**
4. Validation takes about 4 minutes, and the gallery API reports the previous version
   until then. Verify by POSTing to
   `https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery` with
   `filterType 7`, value `MasterplanInfiniteWeave.nodus-lang`; latest is `versions[0]`.
5. Then tag `vX.Y.Z` and create the GitHub release, and update `published` (and the
   fingerprint, if keywords changed) in the language repo's `tools/consumers.json`.
   Only `v0.1.0` is tagged today; 0.1.1 to 0.1.6 were published without tags. The
   0.1.4 and 0.1.5 `CHANGELOG.md` entries were reconstructed from git log afterwards.

The one open Dependabot alert (`minimatch`, inside `vsce` 4.1.0) is **decided: it stays
open**. It is packaging-time only, and clearing it means pinning `vsce` back to 3.9.1.

## Repo mechanics

- **Default branch is `main`, and it is protected**: changes go through a PR, the `test`
  check must pass on a branch up to date with `main`, admins included, and the user
  merges. Merged branches are deleted automatically. Commit with the
  `Co-Authored-By: Claude <model you are running> <noreply@anthropic.com>` trailer.
- A commit or PR body with `fix`/`close`/`resolve` before `#N` closes issue N on merge,
  even after "not". Issue numbers in this repo's history are usually nodus-lang's; write
  them as `nodus-lang#N`.
- `CHANGELOG.md` gets an entry under `[Unreleased]` in the same PR as the change; the
  release PR cuts `[Unreleased]` into the version's dated section (the Marketplace shows
  the changelog packed into the VSIX, so the cut must land before the build).
- `SECURITY.md` lists what the extension runs and when. Keep it in step with
  `src/extension.ts` when a spawn site is added or changed.
- **Nothing is started through a shell.** Every spawn site gets its program and argument
  list from `src/invocation.ts`; `npm test` fails on `cp.exec`, `sendText` or
  `shell: true` in `src/extension.ts`. Shell command strings made file names executable
  before 0.1.7 (and caused #5).
- `Session Handoff Summary.md` at the root is gitignored: local notes on where work
  stopped, replaced each session, never committed.
- Write files containing backslashes with the editor tools, not shell heredocs.
