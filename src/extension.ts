import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import {
    LanguageClient,
    LanguageClientOptions,
    RevealOutputChannelOn,
    ServerOptions,
    Trace
} from 'vscode-languageclient/node';
import { commandArrayInvocation, Invocation, nodusInvocation, Platform } from './invocation';

let runTerminal: vscode.Terminal | undefined;
let statusBarItem: vscode.StatusBarItem;
let diagnosticCollection: vscode.DiagnosticCollection;
let lspClient: LanguageClient | undefined;
let lspRunning = false;

export function activate(context: vscode.ExtensionContext) {
    diagnosticCollection = vscode.languages.createDiagnosticCollection('nodus');

    statusBarItem = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Right,
        100
    );
    statusBarItem.text = '$(play) Nodus';
    statusBarItem.tooltip = 'Run Nodus file (Ctrl+Alt+N)';
    statusBarItem.command = 'nodus.runFile';

    const runDisposable = vscode.commands.registerCommand('nodus.runFile', runFile);
    const formatDisposable = vscode.commands.registerCommand('nodus.formatFile', formatFile);
    const debugDisposable = vscode.commands.registerCommand('nodus.debugFile', debugFile);

    context.subscriptions.push(
        diagnosticCollection,
        runDisposable,
        formatDisposable,
        debugDisposable,
        statusBarItem,
        vscode.window.onDidChangeActiveTextEditor(updateStatusBar),
        vscode.window.onDidCloseTerminal(t => {
            if (t === runTerminal) {
                runTerminal = undefined;
            }
        }),
        vscode.workspace.onDidSaveTextDocument(doc => lintDocument(doc)),
        vscode.workspace.onDidOpenTextDocument(doc => lintDocument(doc)),
        vscode.workspace.onDidCloseTextDocument(doc => {
            diagnosticCollection.delete(doc.uri);
        })
    );

    // DAP: resolve config so F5 works without a launch.json
    const configProvider = vscode.debug.registerDebugConfigurationProvider('nodus', {
        resolveDebugConfiguration(
            _folder: vscode.WorkspaceFolder | undefined,
            config: vscode.DebugConfiguration
        ): vscode.DebugConfiguration {
            if (!config.type && !config.request && !config.name) {
                const editor = vscode.window.activeTextEditor;
                if (editor && editor.document.languageId === 'nodus') {
                    config.type = 'nodus';
                    config.name = 'Debug Nodus File';
                    config.request = 'launch';
                    config.program = editor.document.uri.fsPath;
                }
            }
            if (!config.program) {
                const editor = vscode.window.activeTextEditor;
                if (editor && editor.document.languageId === 'nodus') {
                    config.program = editor.document.uri.fsPath;
                }
            }
            return config;
        }
    });

    // DAP: launch `nodus dap` as the debug adapter process
    const adapterFactory = vscode.debug.registerDebugAdapterDescriptorFactory('nodus', {
        createDebugAdapterDescriptor(
            _session: vscode.DebugSession
        ): vscode.DebugAdapterDescriptor {
            // A .bat/.cmd launcher needs cmd.exe, which DebugAdapterExecutable cannot
            // be given a verbatim command line for; that case is passed as before.
            const inv = nodus(['dap']);
            return inv.verbatimCommandLine
                ? new vscode.DebugAdapterExecutable(nodusExecutable(), ['dap'])
                : new vscode.DebugAdapterExecutable(inv.command, inv.args);
        }
    });

    context.subscriptions.push(configProvider, adapterFactory);

    // LSP: start `nodus lsp` and wire it as a LanguageClient
    startLanguageServer(context);

    // Lint any already-open .nd files on activation (skipped once LSP is running)
    vscode.workspace.textDocuments.forEach(doc => lintDocument(doc));

    updateStatusBar();
}

function startLanguageServer(context: vscode.ExtensionContext) {
    const config = vscode.workspace.getConfiguration('nodus');
    const lspCommand = config.get<string[]>('lspCommand', []);

    // `nodus.lspCommand` (supports dev source) or the installed nodus, started without
    // a shell. Only a Windows .bat/.cmd launcher goes through cmd.exe, spawned here
    // because the client's own spawn cannot pass a verbatim command line.
    const inv = lspCommand.length > 0
        ? commandArrayInvocation(lspCommand, currentPlatform())
        : nodus(['lsp']);
    const serverOptions: ServerOptions = inv.verbatimCommandLine
        ? () => Promise.resolve(cp.spawn(inv.command, inv.args, { windowsVerbatimArguments: true }))
        : { command: inv.command, args: inv.args };

    const outputChannel = vscode.window.createOutputChannel('Nodus Language Server');

    const clientOptions: LanguageClientOptions = {
        documentSelector: [
            { scheme: 'file', language: 'nodus' },
            { scheme: 'file', pattern: '**/*.nd' }
        ],
        outputChannel,
        traceOutputChannel: outputChannel,
        revealOutputChannelOn: RevealOutputChannelOn.Error,
    };

    lspClient = new LanguageClient(
        'nodus-lsp',
        'Nodus Language Server',
        serverOptions,
        clientOptions
    );

    lspClient.start().then(async () => {
        lspRunning = true;
        // Show errors in output channel only; use "nodus-lsp.trace.server": "verbose" to debug
        await lspClient!.setTrace(Trace.Off);
        // LSP publishes its own diagnostics — clear Phase 2 set to avoid duplicates
        diagnosticCollection.clear();
        const openNodus = vscode.workspace.textDocuments
            .filter(d => d.languageId === 'nodus' || d.uri.fsPath.endsWith('.nd'));
        outputChannel.appendLine(
            `[nodus-lsp] Language server started. Open .nd files: ${openNodus.length}`
        );
        openNodus.forEach(d =>
            outputChannel.appendLine(`  ${d.uri.toString()} (lang=${d.languageId})`)
        );
    }).catch((err: Error) => {
        // LSP failed to start — Phase 2 (nodus check) continues as fallback
        lspRunning = false;
        outputChannel.appendLine(`[nodus-lsp] Failed to start: ${err.message}`);
        outputChannel.show();
    });

    context.subscriptions.push(lspClient, outputChannel);
}

// --- Run ---

async function runFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showErrorMessage('Nodus: no active editor');
        return;
    }
    if (editor.document.languageId !== 'nodus') {
        vscode.window.showErrorMessage('Nodus: active file is not a .nd file');
        return;
    }

    await editor.document.save();

    const filePath = editor.document.uri.fsPath;
    const reuse = vscode.workspace.getConfiguration('nodus').get<boolean>('reuseTerminal', false);

    // The terminal runs nodus itself, not a shell, so nothing is typed or quoted (#5):
    // the path and the executable reach nodus as arguments, whatever they contain.
    // Reusing means replacing the previous Nodus Run terminal.
    if (reuse && runTerminal) {
        runTerminal.dispose();
    }
    const inv = nodus(['run', filePath]);
    runTerminal = vscode.window.createTerminal({
        name: 'Nodus Run',
        cwd: path.dirname(filePath),
        shellPath: inv.command,
        shellArgs: inv.verbatimCommandLine ?? inv.args,
    });
    runTerminal.show();
}

// --- Format ---

async function formatFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showErrorMessage('Nodus: no active editor');
        return;
    }
    if (editor.document.languageId !== 'nodus') {
        vscode.window.showErrorMessage('Nodus: active file is not a .nd file');
        return;
    }

    await editor.document.save();

    const filePath = editor.document.uri.fsPath;

    execNodus(['fmt', filePath], (error, _stdout, stderr) => {
        if (error) {
            vscode.window.showErrorMessage(
                `Nodus fmt failed: ${stderr.trim() || error.message}`
            );
        } else {
            vscode.commands.executeCommand('workbench.action.revertFile');
        }
    });
}

// --- Debug ---

async function debugFile() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showErrorMessage('Nodus: no active editor');
        return;
    }
    if (editor.document.languageId !== 'nodus') {
        vscode.window.showErrorMessage('Nodus: active file is not a .nd file');
        return;
    }

    await editor.document.save();

    const filePath = editor.document.uri.fsPath;
    await vscode.debug.startDebugging(undefined, {
        type: 'nodus',
        request: 'launch',
        name: 'Debug Nodus File',
        program: filePath
    });
}

// --- Diagnostics ---

function nodusExecutable(): string {
    return vscode.workspace.getConfiguration('nodus').get<string>('executablePath', 'nodus');
}

function currentPlatform(): Platform {
    return { platform: process.platform, env: process.env };
}

/** How to run `nodus <args...>` with the configured executable (src/invocation.ts). */
function nodus(args: string[]): Invocation {
    return nodusInvocation(nodusExecutable(), args, currentPlatform());
}

/** Run `nodus <args...>` and collect its output. No shell: see src/invocation.ts. */
function execNodus(
    args: string[],
    callback: (error: cp.ExecFileException | null, stdout: string, stderr: string) => void
) {
    const inv = nodus(args);
    cp.execFile(inv.command, inv.args, { windowsVerbatimArguments: !!inv.verbatimCommandLine }, callback);
}

function lintDocument(document: vscode.TextDocument) {
    if (lspRunning) {
        return; // LSP publishes diagnostics via textDocument/publishDiagnostics
    }
    if (document.languageId !== 'nodus' || document.uri.scheme !== 'file') {
        return;
    }

    const filePath = document.uri.fsPath;

    execNodus(['check', filePath], (_error, _stdout, stderr) => {
        if (!stderr.trim()) {
            diagnosticCollection.delete(document.uri);
            return;
        }
        const diagnostics = parseNodusErrors(stderr, filePath, document);
        diagnosticCollection.set(document.uri, diagnostics);
    });
}

function parseNodusErrors(
    stderr: string,
    filePath: string,
    document: vscode.TextDocument
): vscode.Diagnostic[] {
    const diagnostics: vscode.Diagnostic[] = [];

    for (const line of stderr.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed) {
            continue;
        }

        // "Prefix at /path/to/file.nd:LINE:COL: message"
        // Escape path for regex — handles Windows drive colons and spaces
        const escapedPath = filePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const withPath = new RegExp(
            `at ${escapedPath}:(\\d+):(\\d+): (.+)$`
        );
        let m = trimmed.match(withPath);
        if (m) {
            diagnostics.push(makeDiagnostic(
                parseInt(m[1], 10) - 1,
                parseInt(m[2], 10) - 1,
                m[3],
                document
            ));
            continue;
        }

        // "Prefix at line N, col M: message" (no path in output)
        m = trimmed.match(/at line (\d+), col (\d+): (.+)$/);
        if (m) {
            diagnostics.push(makeDiagnostic(
                parseInt(m[1], 10) - 1,
                parseInt(m[2], 10) - 1,
                m[3],
                document
            ));
            continue;
        }

        // "Prefix: message" with no location — pin to first line
        m = trimmed.match(/^(?:Syntax error|Runtime error|Sandbox error|Error|[A-Za-z]+ error): (.+)$/);
        if (m) {
            diagnostics.push(makeDiagnostic(0, 0, m[1], document));
        }
    }

    return diagnostics;
}

function makeDiagnostic(
    line: number,
    col: number,
    message: string,
    document: vscode.TextDocument
): vscode.Diagnostic {
    const safeLine = Math.max(0, Math.min(line, document.lineCount - 1));
    const lineText = document.lineAt(safeLine);
    const safeCol = Math.max(0, Math.min(col, lineText.text.length));
    // Highlight from the error column to end of line
    const range = new vscode.Range(safeLine, safeCol, safeLine, lineText.text.length);
    return new vscode.Diagnostic(range, message, vscode.DiagnosticSeverity.Error);
}

// --- Status bar ---

function updateStatusBar() {
    const editor = vscode.window.activeTextEditor;
    if (editor && editor.document.languageId === 'nodus') {
        statusBarItem.show();
    } else {
        statusBarItem.hide();
    }
}

export async function deactivate() {
    runTerminal = undefined;
    if (lspClient) {
        await lspClient.stop();
    }
}
