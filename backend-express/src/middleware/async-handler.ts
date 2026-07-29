import type { NextFunction, Request, Response } from 'express';

// Express doesn't forward rejected promises from async handlers to next()
// automatically — this wrapper does that one job, so route handlers never
// need their own try/catch.
export const asyncHandler =
	<Req extends Request = Request>(
		fn: (req: Req, res: Response) => Promise<void>,
	) =>
	(req: Request, res: Response, next: NextFunction) => {
		fn(req as Req, res).catch(next);
	};
