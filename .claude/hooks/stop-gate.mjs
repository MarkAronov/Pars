#!/usr/bin/env bun
// Stop hook: "done" must mean "typechecks", not "Claude feels finished". Scans
// the session transcript for edited .ts/.tsx files, maps them to the packages
// whose compile they can break (packages/db-adapters has no own tsc script —
// its consumers are where errors surface), runs tsc there, and blocks the stop
// with the errors so Claude keeps fixing. A per-session counter caps blocking
// at MAX_BLOCKS so an unfixable failure can't loop forever. Also raises the
// walk-away toast, gated on the typecheck so "done" toasts are never false.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { showToast } from './lib/toast.mjs';

const MAX_BLOCKS = 3;
const MAX_ERROR_CHARS = 6000;

// frontend's own build script uses `tsc -b` (project references), the backends'
// pre-push hooks use plain `tsc --noEmit` — mirror each package's real check.
const PACKAGE_CHECKS = {
	'backend-nestjs': ['tsc', '--noEmit'],
	'backend-express': ['tsc', '--noEmit'],
	frontend: ['tsc', '-b'],
};

const CONSUMERS = [
	{ prefix: 'packages/db-adapters/', packages: ['backend-nestjs', 'backend-express'] },
	{ prefix: 'packages/ui/', packages: ['frontend'] },
	{ prefix: 'backend-nestjs/', packages: ['backend-nestjs'] },
	{ prefix: 'backend-express/', packages: ['backend-express'] },
	{ prefix: 'frontend/', packages: ['frontend'] },
];

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let payload;
try {
	payload = JSON.parse(raw);
} catch {
	process.exit(0);
}

const projectRoot = process.cwd();
const sessionId = payload?.session_id ?? 'unknown';
const counterFile = join(tmpdir(), `pars-stop-gate-${sessionId}`);
const readCounter = () => {
	try {
		return Number(readFileSync(counterFile, 'utf8')) || 0;
	} catch {
		return 0;
	}
};

const editedTsFiles = new Set();
try {
	const transcript = readFileSync(payload.transcript_path, 'utf8');
	for (const line of transcript.split('\n')) {
		if (!line.includes('"tool_use"')) continue;
		try {
			const entry = JSON.parse(line);
			const blocks = entry?.message?.content;
			if (!Array.isArray(blocks)) continue;
			for (const block of blocks) {
				if (block?.type !== 'tool_use') continue;
				if (block.name !== 'Edit' && block.name !== 'Write') continue;
				const file = String(block.input?.file_path ?? '').replace(/\\/g, '/');
				if (/\.(ts|tsx)$/.test(file)) editedTsFiles.add(file);
			}
		} catch {}
	}
} catch {
	process.exit(0);
}

// Windows drive letters vary in case between cwd and tool payloads (D:\ vs d:\)
const rootPrefix = `${projectRoot.replace(/\\/g, '/')}/`.toLowerCase();
const affected = new Set();
for (const file of editedTsFiles) {
	const relative = file.toLowerCase().startsWith(rootPrefix) ? file.slice(rootPrefix.length) : file;
	for (const { prefix, packages } of CONSUMERS) {
		if (relative.startsWith(prefix)) {
			for (const pkg of packages) affected.add(pkg);
		}
	}
}

if (affected.size === 0) {
	writeFileSync(counterFile, '0');
	showToast('Claude Code — Pars', 'Turn finished.');
	process.exit(0);
}

const failures = [];
for (const pkg of affected) {
	const cwd = join(projectRoot, pkg);
	if (!existsSync(cwd)) continue;
	const result = spawnSync('bunx', PACKAGE_CHECKS[pkg], {
		cwd,
		encoding: 'utf8',
		shell: true,
	});
	if (result.status !== 0) {
		const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
		failures.push(`--- ${pkg} ---\n${output}`);
	}
}

if (failures.length === 0) {
	writeFileSync(counterFile, '0');
	showToast('Claude Code — Pars', `Turn finished — typecheck passed (${[...affected].join(', ')}).`);
	process.exit(0);
}

const blocks = readCounter() + 1;
writeFileSync(counterFile, String(blocks));
const report = failures.join('\n\n').slice(0, MAX_ERROR_CHARS);

if (blocks > MAX_BLOCKS) {
	showToast('Claude Code — Pars', 'Turn finished with type errors (gate limit reached).');
	process.stdout.write(
		JSON.stringify({
			systemMessage: `Stop gate: type errors remain after ${MAX_BLOCKS} fix attempts — letting the turn end. Run bunx tsc manually to see them.`,
		}),
	);
	process.exit(0);
}

process.stdout.write(
	JSON.stringify({
		decision: 'block',
		reason: `Type errors in package(s) this session edited — fix them before finishing (attempt ${blocks}/${MAX_BLOCKS}):\n${report}`,
	}),
);
process.exit(0);
