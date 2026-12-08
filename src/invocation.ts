// How the extension starts nodus: one decision, used by every place that runs it
// (the language server, `nodus check`, Format, Run File, the debug adapter).
//
// The result is a program and an argument list, never a command string for a shell.
// A file path can contain a space, a quote, `$(...)` or `&`; through a shell those are
// syntax, so a file name could run as code and a path with a space broke Run File (#5).
//
// No `vscode` import, so it can be tested with plain Node (src/test/).

import * as fs from 'fs';
import * as path from 'path';

export interface Invocation {
    command: string;
    args: string[];
    /**
     * Set only for a Windows .bat/.cmd launcher, which cannot be started without
     * cmd.exe: then `args` is one already-quoted command line for `cmd.exe`, to pass
     * verbatim (Node `windowsVerbatimArguments`, or a terminal's `shellArgs` string).
     */
    verbatimCommandLine?: string;
}

export interface Platform {
    platform: NodeJS.Platform;
    env: NodeJS.ProcessEnv;
    /** Defaults to a filesystem check; replaced in tests. */
    isFile?: (p: string) => boolean;
}

const BATCH = /\.(bat|cmd)$/i;

function defaultIsFile(p: string): boolean {
    try {
        return fs.statSync(p).isFile();
    } catch {
        return false;
    }
}

/**
 * On Windows, find what a bare `nodus` on PATH is (nodus.exe, or a nodus.cmd shim),
 * the way cmd.exe would: each PATH directory, each PATHEXT extension. Anywhere else,
 * or for a name with a directory or an extension, the name is returned unchanged.
 */
export function resolveExecutable(executable: string, p: Platform): string {
    if (p.platform !== 'win32' || /[\\/]/.test(executable) || path.win32.extname(executable)) {
        return executable;
    }
    const isFile = p.isFile ?? defaultIsFile;
    const pathVar = p.env.PATH ?? p.env.Path ?? '';
    const exts = (p.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
    for (const dir of pathVar.split(';').filter(Boolean)) {
        for (const ext of exts) {
            const candidate = path.win32.join(dir, executable + ext.toLowerCase());
            if (isFile(candidate)) {
                return candidate;
            }
        }
    }
    return executable;
}

/**
 * The program and arguments that run `nodus <args...>` with the given executable
 * (`nodus.executablePath`, default `nodus`).
 */
export function nodusInvocation(executable: string, args: string[], p: Platform): Invocation {
    const resolved = resolveExecutable(executable, p);
    if (p.platform === 'win32' && BATCH.test(resolved)) {
        // cmd.exe is the only way to run a batch file. Every element is wrapped in
        // double quotes, which a Windows path cannot contain, so none can end the
        // quoting; /s strips the outer pair and runs the rest as written.
        const line = [resolved, ...args].map(a => `"${a}"`).join(' ');
        const verbatim = `/d /s /c "${line}"`;
        return { command: p.env.ComSpec ?? 'cmd.exe', args: [verbatim], verbatimCommandLine: verbatim };
    }
    return { command: resolved, args };
}

/** For an explicit `nodus.lspCommand`: the first element is the program. */
export function commandArrayInvocation(commandArray: string[], p: Platform): Invocation {
    const [program, ...args] = commandArray;
    return nodusInvocation(program, args, p);
}
