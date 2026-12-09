# Changelog

## [Unreleased]

## [0.1.8] — 2026-12-09

Debugging can pause on the first line or run to the first breakpoint, with nodus-lang 6.5.0.

- Added: **a `stopOnEntry` launch option.** `"stopOnEntry": true` in a `nodus` launch
  configuration pauses on the program's first line; without it, Debug File and `F5` run to
  the first breakpoint. The generated `launch.json` and the configuration snippet include
  it, set to `false`. It needs nodus-lang 6.5.0, whose `nodus dap` stopped pausing at entry
  on every launch and can debug a file with imports (nodus-lang #1176 and #1179); with an
  earlier nodus-lang every session pauses on the first line. The README's new Debugging
  section says so.

## [0.1.7] — 2026-12-07

A security fix: a file name could run as a command (below). Update from any earlier
version.

- Security: **a file name can no longer run as a command.** Run File, Format File and
  the `nodus check` diagnostics built a shell command string around the file path. On
  Linux and macOS, opening or saving a `.nd` file whose name contains `'` (with the
  language server not running), or formatting it, ran the rest of the name as a shell
  command; on Windows, Run File in a PowerShell terminal did the same for a name
  containing `$(...)`. In a trusted workspace, cloning a repository with such a file
  name was enough. Present since 0.1.0. Every place that starts nodus now passes the
  program and its arguments without a shell (`src/invocation.ts`).
- Fixed: **Run File works with a `nodus.executablePath` that contains a space**
  ([#5](https://github.com/Masterplanner25/nodus-vscode/issues/5)). It was the only
  command that did not quote it. Run File's terminal now runs nodus directly rather than
  a shell. `nodus.reuseTerminal` now closes the previous Nodus Run terminal and opens a
  new one, rather than typing into it.
- The language server on Windows is started directly rather than through `cmd /c`. A
  bare `nodus` is found on `PATH` (`nodus.exe`, or a `nodus.cmd` launcher) the way `cmd`
  would, so a launcher keeps working.
- Tests: `npm test` runs unit tests for how nodus is started, including real processes
  given hostile file names, and CI runs them.

- Docs: `SECURITY.md` (what the extension runs and when, Restricted Mode, private
  reporting) and `CONTRIBUTING.md`, linked from the README. Neither ships in the VSIX.

## [0.1.6] — 2026-11-04

- Security: update the bundled `brace-expansion` from 2.1.1 to 2.1.7, which fixes
  six denial-of-service advisories. It ships inside the extension through
  `vscode-languageclient` and `minimatch`. Exposure was low, because the patterns
  it receives come from this extension and from the language server.
- Packaging: move `@vscode/vsce` from 2.x to 4.x, which clears its vulnerable
  `markdown-it` and `linkify-it`, and update the other dev dependencies. **Building
  the extension now needs Node 22 or later.** No change to editor behaviour.

## [0.1.5] — 2026-08-29

*Reconstructed 2026-12-05 from `git log 31d9978..271d36d` (no version tags exist
for 0.1.1 to 0.1.6); these are the commits' own descriptions, dated by the release commit.*

- Highlight `extern`, the host-surface declaration keyword added in nodus-lang 5.7.0
  ([nodus-lang#489](https://github.com/Masterplanner25/Nodus/issues/489)), grouped
  with `let`/`fn`/`import`/`export`. Committed after 0.1.4 and first published here.
- Highlight `compensates`
  ([nodus-lang#577](https://github.com/Masterplanner25/Nodus/issues/577)), grouped
  with the workflow DSL words it appears beside in a step header.

## [0.1.4] — 2026-08-28

*Reconstructed 2026-12-05 from `git log 8f1978b..31d9978`; these are the commits'
own descriptions, dated by the release commit.*

- Highlight `each` (nodus-lang 5.6.0,
  [nodus-lang#480](https://github.com/Masterplanner25/Nodus/issues/480)):
  `step render each page in discover { ... }` rendered `each` as a plain identifier.

## [0.1.3] — 2026-08-19

- Highlight `when`, the step guard keyword added in nodus-lang
  ([nodus-lang#471](https://github.com/Masterplanner25/Nodus/issues/471)).
  A step can now carry a condition, using the same restricted predicate grammar
  as a goal's `until`:

  ```nd
  step ship     after review when reached("approved")  { ... }
  step escalate after review when !reached("approved") { ... }
  ```

  `when` is contextual, so it remains usable as an identifier.

## [0.1.2] — 2026-08-17

- Highlight the five `goal` keywords added in nodus-lang v5.0.0: `over`,
  `until`, `budget`, `reached` and `retry`, plus the `budget` option names
  `max_iterations` and `deadline_ms`
  ([nodus-lang#409](https://github.com/Masterplanner25/Nodus/issues/409)).

  ```nd
  goal reach_quality over tune {
      until reached("good_enough")
      budget { max_iterations: 5, deadline_ms: 30000 }
  }
  ```

  Same reason as 0.1.1: they are *contextual* keywords, so without this they
  render as plain identifiers and the syntax reads as not-yet-real. nodus-lang's
  `test_keyword_coverage.py` caught the omission the moment the keywords were
  added — which is the guard that release added after `match`/`break`/`continue`
  shipped unhighlighted for two releases.

- New snippet: `goalover` scaffolds the stopping-condition form, alongside the
  existing `goal` snippet for the step-containing form. Both remain valid.

- README now says `nodus --version` should print `5.x.x`.


## [0.1.1] — 2026-08-15

- Highlight `match`, `break` and `continue`. They shipped in nodus-lang v4.1.0
  and rendered as plain identifiers, which reads as "this isn't real syntax yet"
  to anyone following the Control Flow docs
  ([nodus-lang#357](https://github.com/Masterplanner25/Nodus/issues/357)).

  They are *contextual* keywords — recognised by the parser from identifier
  tokens rather than reserved by the lexer — so nothing listed them anywhere a
  tool could read. nodus-lang now exports `lexer.ALL_KEYWORDS` and has a test
  that fails when this grammar does not highlight every entry, run from a
  checkout that has both repos.

## [0.1.0] — 2026-06-13

Initial release.

- Syntax highlighting for `.nd` files (keywords, types, strings with `\()` interpolation, DSL blocks, built-in functions, numeric literals including `42i` integer suffix)
- Both `//` and `#` comment styles supported
- Language configuration: bracket matching, auto-close, comment toggling, code folding
- **Nodus: Run File** command (`Ctrl+Alt+N`) — runs the current file in an integrated terminal
- **Nodus: Format File** command — runs `nodus fmt` and reloads the editor
- Status bar `▶ Nodus` button when editing a `.nd` file
- 17 code snippets: `fn`, `workflow`, `goal`, `step`, `stepafter`, `stepwith`, `import`, `tryc`, `trycf`, `if`, `ife`, `while`, `whilei`, `fori`, `spawn`, `channel`, `record`, `runwf`, `check`
- `nodus.executablePath` setting for custom nodus binary location
- `nodus.reuseTerminal` setting to reuse the run terminal between runs
