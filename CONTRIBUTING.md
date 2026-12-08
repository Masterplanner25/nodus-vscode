# Contributing to nodus-vscode

## Setup

Needs **Node 22 or later** (`@vscode/vsce` 4.x requires it).

```bash
git clone https://github.com/Masterplanner25/nodus-vscode.git
cd nodus-vscode
npm ci
npm run compile          # tsc into out/
npm run package          # compile, then vsce package -> nodus-lang-X.Y.Z.vsix
```

To try a change, press F5 in VS Code with this folder open (Extension Development
Host), or install the packaged VSIX with **Extensions: Install from VSIX...**.

The extension runs your installed nodus-lang (`nodus` on `PATH`, or
`nodus.executablePath`). To use a nodus-lang checkout for the language server instead,
set `nodus.lspCommand`, for example
`["python", "path/to/nodus-lang/nodus.py", "lsp"]`.

## What CI checks

One job, `test` (`.github/workflows/ci.yml`): `npm ci`, compile, `npm test` (unit tests
with Node's built-in runner, `src/test/`), parse the grammar,
snippets and language configuration as JSON, then package the VSIX and check it holds
what the Marketplace needs and nothing `.vscodeignore` excludes. Branch protection
requires it.

## Grammar changes

The grammar (`syntaxes/nodus.tmLanguage.json`) must name every nodus-lang keyword, or a
keyword renders as a plain identifier. The check for that lives in the nodus-lang
repository (`tests/test_keyword_coverage.py`, which reads this checkout), so run it there
after a grammar change. Most keywords are contextual, so whether to highlight one is a
judgement: record it in the CHANGELOG entry.

## Running programs

Every place that starts nodus gets the program and its arguments from
`src/invocation.ts` and passes them as an array (`execFile`, `spawn`, a terminal's
`shellPath`/`shellArgs`), never as a command string through a shell (`exec`, or
`sendText` into a terminal). A file path can contain a space, a quote, `$(...)` or `&`;
a shell reads those as syntax. `npm test` covers `src/invocation.ts` and fails if
`src/extension.ts` uses `cp.exec`, `sendText` or `shell: true`.

## Submitting changes

`main` is protected: every change, the maintainer's included, goes through a pull
request, and nothing merges until the `test` check passes on a branch up to date with
`main`.

1. Create a branch from `main` (or from a fork).
2. Add a `CHANGELOG.md` entry under `[Unreleased]` in the same pull request, for any
   change a user could notice. Reference the issue number.
3. Bump the version only in a release, in `package.json` (npm updates
   `package-lock.json`).
4. Open a pull request saying what changes and why.

Releases are published to the VS Code Marketplace by the maintainer.

## Security

Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).
