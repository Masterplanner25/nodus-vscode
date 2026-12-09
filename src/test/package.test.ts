// Tests for the debugger contribution in package.json. Plain Node (`node --test`),
// no VS Code: `npm test`.

import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { test } from 'node:test';

// out/test/package.test.js -> the extension root
const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')
);
const debuggerContribution = manifest.contributes.debuggers.find(
    (d: { type: string }) => d.type === 'nodus'
);

test('launch declares stopOnEntry as a boolean, off by default', () => {
    // nodus-lang 6.5.0's `nodus dap` pauses at entry only when a launch asks
    // (nodus-lang #1176); VS Code validates launch.json against these attributes.
    const props = debuggerContribution.configurationAttributes.launch.properties;
    assert.strictEqual(props.stopOnEntry.type, 'boolean');
    assert.strictEqual(props.stopOnEntry.default, false);
    assert.match(props.stopOnEntry.description, /6\.5\.0/);
});

test('the generated launch configuration and the snippet show stopOnEntry', () => {
    // Written out so a user finds the option without reading the schema.
    for (const config of [
        ...debuggerContribution.initialConfigurations,
        ...debuggerContribution.configurationSnippets.map((s: { body: object }) => s.body),
    ]) {
        assert.strictEqual(config.stopOnEntry, false, JSON.stringify(config));
    }
});
