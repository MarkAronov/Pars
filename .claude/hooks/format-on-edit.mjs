#!/usr/bin/env bun
// PostToolUse hook: auto-formats files this session just edited/wrote, using
// the repo's single root biome.json. CLAUDE.md already treats Biome as
// non-negotiable ("don't fight it"), so silently applying its fixes immediately
// is strictly better than waiting for lint-staged at commit time. When
// diagnostics survive --write (i.e. Biome can't autofix them), exit 2 feeds
// them straight back to Claude so they get fixed now, not at commit time.
import { spawnSync } from 'node:child_process';

const FORMATTABLE_EXT = /\.(ts|tsx)$/;
const SRC_DIR = /[\\/]src[\\/]/;
const MAX_FEEDBACK_CHARS = 4000;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let payload;
try {
	payload = JSON.parse(raw);
} catch {
	process.exit(0);
}

const filePath = payload?.tool_input?.file_path;
if (!filePath || !FORMATTABLE_EXT.test(filePath) || !SRC_DIR.test(filePath)) {
	process.exit(0);
}

// --error-on-warnings: Biome 2 downgrades rules like noExplicitAny to warnings,
// but "No any" is a hard CLAUDE.md rule — surviving warnings must reach Claude.
const result = spawnSync('bunx', ['biome', 'check', '--write', '--error-on-warnings', filePath], {
	encoding: 'utf8',
	shell: true,
});

if (result.status === 0 || result.status === null) {
	process.exit(0);
}

const diagnostics = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
process.stderr.write(
	`Biome reports unfixable problems in ${filePath} (autofixes were already applied):\n${diagnostics.slice(0, MAX_FEEDBACK_CHARS)}`,
);
process.exit(2);
