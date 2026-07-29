import type { SearchService } from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';

export const createSearchRoutes = (searchService: SearchService): Router => {
	const router = Router();

	router.get(
		'/',
		asyncHandler(async (req, res) => {
			const q = (req.query.q as string) ?? '';
			const type = (req.query.type as string) ?? 'posts';
			const { page, limit } = parsePagination(req);
			res.json(await searchService.searchAll(q, type, page, limit));
		}),
	);

	return router;
};
