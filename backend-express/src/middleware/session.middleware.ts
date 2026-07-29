import { UnauthorizedException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { getAuth } from '../api/auth/auth.config';

export interface AuthedRequest extends Request {
	user?: { id: string; role: string };
	sessionId?: string;
}

// Narrows AuthedRequest for handlers that run after requireSession, so route
// handlers can type their req param as SessionRequest and use req.user.id
// directly — no per-handler `req.user as {...}` cast needed. This is the one
// place that trust boundary lives, same as requireSession's own cast below.
export interface SessionRequest extends AuthedRequest {
	user: { id: string; role: string };
	sessionId: string;
}

export const requireSession = async (
	req: AuthedRequest,
	_res: Response,
	next: NextFunction,
) => {
	const auth = getAuth();
	const session = await auth.api.getSession({
		headers: new Headers(req.headers as Record<string, string>),
	});

	if (!session?.user) {
		next(new UnauthorizedException());
		return;
	}

	// better-auth's static session type doesn't know about the `role`
	// additionalField, so the underlying object needs an unknown-first cast.
	req.user = session.user as unknown as { id: string; role: string };
	req.sessionId = session.session.id;
	next();
};
