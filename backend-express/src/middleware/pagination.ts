import type { Request } from 'express';

export const parsePagination = (
	req: Request,
	defaultLimit = 20,
): { page: number; limit: number } => ({
	page: Number(req.query.page ?? 1),
	limit: Number(req.query.limit ?? defaultLimit),
});
