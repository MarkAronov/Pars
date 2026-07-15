#!/usr/bin/env bun
// Notification hook: raises a Windows toast when Claude is blocked waiting on
// the user (permission prompt, question, idle), so long runs don't need
// babysitting. Turn-completion toasts live in stop-gate.mjs, gated on the
// typecheck so they can't announce a false "done".
import { showToast } from './lib/toast.mjs';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let message = 'Claude needs your attention.';
try {
	const payload = JSON.parse(raw);
	if (payload?.message) message = String(payload.message);
} catch {}

showToast('Claude Code — Pars', message);
process.exit(0);
