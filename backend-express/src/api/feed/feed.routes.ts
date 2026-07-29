import type { FeedService } from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';
import type { SessionRequest } from '../../middleware/session.middleware';
import { requireSession } from '../../middleware/session.middleware';

export const createFeedRoutes = (feedService: FeedService): Router => {
	const router = Router();

	router.get(
		'/',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			const { page, limit } = parsePagination(req);
			res.json(await feedService.getForUser(req.user.id, page, limit));
		}),
	);

	return router;
};
