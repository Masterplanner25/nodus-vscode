# Security Policy

## Supported versions

Fixes go into a new release on the VS Code Marketplace. Only the latest version is
supported; VS Code updates extensions automatically unless you have turned that off.

## What the extension runs

The extension has no language engine of its own. It starts programs from your
nodus-lang install:

| When | What runs |
|---|---|
| A `.nd` file opens (the extension activates) | the language server: `nodus lsp`, or `nodus.lspCommand` if set |
| A `.nd` file is opened or saved, while the language server is not running | `nodus check <file>` |
| Nodus: Format File | `nodus fmt <file>` |
| Nodus: Run File | `nodus run <file>`, as the process of a new terminal (no shell) |
| Nodus: Debug File, or F5 | `nodus dap` |

None of these goes through a shell: the program is started directly, and the file path
reaches it as an argument, so no character in a file or folder name can run as a
command. (Before 0.1.7, Run File, Format File and `nodus check` built shell command
strings, and on Linux and macOS a file name containing `'`, or on Windows a name
containing `$(...)` run with Run File in PowerShell, ran as a command.) The one exception
is a Windows `.bat`/`.cmd` launcher, which only `cmd.exe` can start: every argument is
then wrapped in double quotes, which a Windows path cannot contain.

`nodus` means the `nodus.executablePath` setting, which defaults to the `nodus` on
`PATH`. **`nodus.executablePath` and `nodus.lspCommand` choose a program to run**, and a
workspace can set them in its `.vscode/settings.json`.

**The extension is disabled in Restricted Mode.** It declares no support for untrusted
workspaces, and VS Code's default for such an extension is to disable it until you
trust the workspace. So a folder you have not trusted cannot make it run anything.
Trusting a folder trusts its settings too, including the two above: check them in a
repository you did not write before you trust it.

Running a `.nd` file runs it with nodus-lang's CLI defaults, which do not sandbox a
script (see nodus-lang's documentation).

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Report security issues privately to: **shawnknight@the-master-plan.com**

Include a description, steps to reproduce, the extension version, and the potential
impact. You will receive a response within 72 hours.

A vulnerability in nodus-lang itself (the language server, debugger, formatter or
runtime) belongs to [Nodus](https://github.com/Masterplanner25/Nodus/security); report
it there.
