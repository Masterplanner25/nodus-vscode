// Tests for src/invocation.ts: how the extension starts nodus (#5).
// Plain Node (`node --test`), no VS Code: `npm test`.

import * as assert from 'assert';
import * as cp from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { test } from 'node:test';

import { commandArrayInvocation, nodusInvocation, Platform, resolveExecutable } from '../invocation';

const posix: Platform = { platform: 'linux', env: { PATH: '/usr/bin' } };

function win(files: string[], env: NodeJS.ProcessEnv = {}): Platform {
    const set = new Set(files.map(f => f.toLowerCase()));
    return {
        platform: 'win32',
        env: { PATH: 'C:\\Windows;C:\\py\\Scripts', PATHEXT: '.COM;.EXE;.BAT;.CMD', ComSpec: 'C:\\Windows\\cmd.exe', ...env },
        isFile: p => set.has(p.toLowerCase()),
    };
}

// The shapes that broke a shell command: a quote, $(...), & and a space.
const HOSTILE = "/work/my scripts/a'$(touch pwned)'&b.nd";

test('posix: arguments are passed through untouched, with no shell', () => {
    const inv = nodusInvocation('nodus', ['run', HOSTILE], posix);
    assert.deepStrictEqual(inv, { command: 'nodus', args: ['run', HOSTILE] });
});

test('posix: an executable path with a space is one program, not two words (#5)', () => {
    const inv = nodusInvocation('/opt/my tools/nodus', ['run', 'a.nd'], posix);
    assert.deepStrictEqual(inv, { command: '/opt/my tools/nodus', args: ['run', 'a.nd'] });
});

test('windows: a bare nodus resolves to nodus.exe on PATH and runs directly', () => {
    const p = win(['C:\\py\\Scripts\\nodus.exe']);
    const inv = nodusInvocation('nodus', ['run', 'C:\\work\\a $(x).nd'], p);
    assert.deepStrictEqual(inv, { command: 'C:\\py\\Scripts\\nodus.exe', args: ['run', 'C:\\work\\a $(x).nd'] });
});

test('windows: an executable path with a space runs directly (#5)', () => {
    const inv = nodusInvocation('C:\\Program Files\\Nodus\\nodus.exe', ['run', 'a.nd'], win([]));
    assert.deepStrictEqual(inv, { command: 'C:\\Program Files\\Nodus\\nodus.exe', args: ['run', 'a.nd'] });
});

test('windows: a .cmd launcher goes through cmd.exe with every element quoted', () => {
    const p = win(['C:\\py\\Scripts\\nodus.cmd']);
    const inv = nodusInvocation('nodus', ['run', 'C:\\my work\\a&b.nd'], p);
    const line = '/d /s /c ""C:\\py\\Scripts\\nodus.cmd" "run" "C:\\my work\\a&b.nd""';
    assert.deepStrictEqual(inv, { command: 'C:\\Windows\\cmd.exe', args: [line], verbatimCommandLine: line });
});

test('windows: PATHEXT order decides between nodus.exe and nodus.cmd', () => {
    const p = win(['C:\\py\\Scripts\\nodus.exe', 'C:\\py\\Scripts\\nodus.cmd']);
    assert.strictEqual(resolveExecutable('nodus', p), 'C:\\py\\Scripts\\nodus.exe');
});

test('windows: nothing on PATH leaves the name for the OS to report', () => {
    assert.strictEqual(resolveExecutable('nodus', win([])), 'nodus');
});

test('nodus.lspCommand: the first element is the program, the rest its arguments', () => {
    const inv = commandArrayInvocation(['python', '/src/nodus.py', 'lsp'], posix);
    assert.deepStrictEqual(inv, { command: 'python', args: ['/src/nodus.py', 'lsp'] });
});

// Real processes: what the program receives, and that nothing else ran.

function run(command: string, args: string[], verbatim: boolean): string {
    const r = cp.spawnSync(command, args, { windowsVerbatimArguments: verbatim, encoding: 'utf8' });
    assert.strictEqual(r.status, 0, `exit ${r.status}: ${r.stderr}`);
    return r.stdout;
}

function printArgsScript(dir: string): string {
    const script = path.join(dir, 'print-args.js');
    fs.writeFileSync(script, 'process.stdout.write(JSON.stringify(process.argv.slice(2)))');
    return script;
}

test('a file name with shell syntax reaches the program as one argument, and runs nothing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nodus vscode '));
    const marker = path.join(dir, 'pwned');
    const name = path.join(dir, `a'$(node -e "require('fs').writeFileSync('${marker.replace(/\\/g, '/')}','')")'&b.nd`);
    const plat: Platform = { platform: process.platform, env: process.env };
    const inv = nodusInvocation(process.execPath, [printArgsScript(dir), 'check', name], plat);
    const out = run(inv.command, inv.args, !!inv.verbatimCommandLine);
    assert.deepStrictEqual(JSON.parse(out), ['check', name]);
    assert.ok(!fs.existsSync(marker), 'the file name ran as a command');
});

test('windows only: a .cmd launcher in a folder with a space gets the path whole', { skip: process.platform !== 'win32' }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nodus vscode '));
    const script = printArgsScript(dir);
    const launcher = path.join(dir, 'nodus.cmd');
    fs.writeFileSync(launcher, `@"${process.execPath}" "${script}" %*\r\n`);
    const name = path.join(dir, 'my work', 'a&b $(x).nd');
    const inv = nodusInvocation(launcher, ['check', name], { platform: 'win32', env: process.env });
    assert.ok(inv.verbatimCommandLine);
    const out = run(inv.command, inv.args, true);
    assert.deepStrictEqual(JSON.parse(out), ['check', name]);
});

// The shape, asserted on the source: every place that starts nodus goes through
// src/invocation.ts. A shell command string, or text typed into a terminal, is how
// #5 and the file-name injection happened.
test('extension.ts starts nothing through a shell', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'extension.ts'), 'utf8');
    assert.ok(!/\bcp\.exec\(/.test(src), 'cp.exec runs a command string through a shell');
    assert.ok(!/\.sendText\(/.test(src), 'sendText types a command into a shell');
    assert.ok(!/shell:\s*true/.test(src), 'shell: true');
});
