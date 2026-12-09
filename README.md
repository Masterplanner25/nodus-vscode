# Nodus Language Support

> **Status:** v0.1.8 — published on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=MasterplanInfiniteWeave.nodus-lang).

VS Code extension for [Nodus](https://github.com/Masterplanner25/Nodus) — a workflow and scripting language for AI-native applications.

## Features

- **Syntax highlighting** for `.nd` files — keywords, DSL blocks, string interpolation, integer suffix (`42i`), both `//` and `#` comments
- **Code snippets** — `fn`, `workflow`, `goal`, `step`, `tryc`, `spawn`, and more (24 total)
- **Diagnostics** — errors shown as squiggly lines, from the language server (`nodus lsp`); if it does not start, from `nodus check` when a file is opened or saved
- **Run File** — press `Ctrl+Alt+N` or click `▶ Nodus` in the status bar
- **Format File** — runs `nodus fmt` via right-click or the Command Palette
- **Debug** — press `Ctrl+Alt+D` or `F5` to launch the DAP debugger (`nodus dap`); supports breakpoints and step-through
- **Hover docs** — hover over any variable or function to see its type or signature (language server)
- **Go to Definition** — press `F12` to jump to where a symbol is defined (language server)
- **Completions** — `Ctrl+Space` shows functions, variables, keywords, and stdlib module names (language server)

## Requirements

Install Nodus:

```
pip install nodus-lang
```

Verify: `nodus --version` prints the installed version, for example `Nodus 6.2.0`.

The extension runs whatever `nodus` is on `PATH` (or `nodus.executablePath`), so the
language server, debugger and formatter are the ones in your installed nodus-lang.

## Commands

| Command | Keybinding | Description |
|---------|-----------|-------------|
| Nodus: Run File | `Ctrl+Alt+N` | Run the current `.nd` file in a terminal |
| Nodus: Format File | — | Format with `nodus fmt` |
| Nodus: Debug File | `Ctrl+Alt+D` | Launch the DAP debugger |

All three are in the editor's right-click menu for a `.nd` file and in the Command Palette (`Ctrl+Shift+P`); Run File and Debug File are also buttons in the editor title bar.

### Debugging

Debug File and `F5` run the file to the first breakpoint. To pause on its first line
instead, add `"stopOnEntry": true` to the configuration in `.vscode/launch.json`:

```json
{
  "type": "nodus",
  "request": "launch",
  "name": "Debug Nodus File",
  "program": "${file}",
  "stopOnEntry": true
}
```

This needs nodus-lang 6.5.0 or later. With an earlier nodus-lang, every debug session
pauses on the first line whatever `stopOnEntry` says, and a file that imports anything
cannot be debugged (it stops with `Undefined variable`). Upgrade with
`pip install --upgrade nodus-lang`.

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `nodus.executablePath` | `nodus` | Path to the nodus executable. Use an absolute path if nodus is not on PATH. |
| `nodus.reuseTerminal` | `false` | Close the previous Nodus Run terminal when a new run starts, instead of keeping one terminal per run. |
| `nodus.lspCommand` | `[]` | Override the language server command. Use to point at a specific Python or dev source. |

### Custom executable path example

```json
{
  "nodus.executablePath": "C:/path/to/nodus.exe"
}
```

### Development: point LSP at dev source

```json
{
  "nodus.lspCommand": ["python", "C:/dev/Coding Language/nodus.py", "lsp"]
}
```

## Snippets

Type the prefix and press `Tab`:

| Prefix | Description |
|--------|-------------|
| `fn` | Function definition |
| `fnr` | Function with return type |
| `let` | Variable declaration |
| `workflow` | Workflow DSL block |
| `goal` | Goal DSL block |
| `goalover` | Goal with a stopping condition over a workflow |
| `step` | Step definition |
| `stepafter` | Step with dependency (`after`) |
| `stepwith` | Step with retry/timeout options |
| `import` | `import "std:..." as name` |
| `importfrom` | Named import from file |
| `tryc` | Try/catch block |
| `trycf` | Try/catch/finally block |
| `if` | If statement |
| `ife` | If/else block |
| `while` | While loop |
| `whilei` | While loop with integer counter |
| `fori` | For-in loop |
| `print` | print() call |
| `spawn` | Spawn a coroutine |
| `channel` | Channel producer/consumer pattern |
| `record` | Record literal |
| `runwf` | Run a workflow |
| `check` | Test check helper |

## About Nodus

Nodus `.nd` files are compiled and run by the Nodus VM. The language features:

- First-class functions, closures, coroutines, channels
- `workflow` and `goal` DSL blocks with `step` definitions and `after` dependencies
- `try/catch/finally`, `throw`, `yield`, `spawn`
- String interpolation: `"\(expr)"`
- Integer literals: `42i` (vs `42` which is float)
- Standard library: `import "std:strings" as strings`

See the [Nodus documentation](https://github.com/Masterplanner25/Nodus) for the full language reference.

## Contributing and security

[CONTRIBUTING.md](https://github.com/Masterplanner25/nodus-vscode/blob/main/CONTRIBUTING.md)
says how to build, what CI checks, and how changes land. Report vulnerabilities
privately; [SECURITY.md](https://github.com/Masterplanner25/nodus-vscode/blob/main/SECURITY.md)
also lists what the extension runs and when.
