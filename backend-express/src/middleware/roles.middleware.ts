import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from './session.middleware';

// Must run after requireSession — reads req.user.role, which only
// requireSession sets.
export const requireRole =
	(...roles: string[]) =>
	(req: AuthedRequest, _res: Response, next: NextFunction) => {
		if (!roles.includes(req.user?.role ?? '')) {
			next(new ForbiddenException('Insufficient role'));
			return;
		}
		next();
	};
