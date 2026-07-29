import {
	CreateThreadDto,
	PatchThreadDto,
	type ThreadService,
} from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';
import type { SessionRequest } from '../../middleware/session.middleware';
import { requireSession } from '../../middleware/session.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const createThreadRoutes = (threadService: ThreadService): Router => {
	const router = Router();

	router.get(
		'/',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req);
			const topicId = req.query.topicId as string | undefined;
			res.json(await threadService.findAll(page, limit, topicId));
		}),
	);

	router.get(
		'/:id',
		asyncHandler(async (req, res) => {
			res.json(await threadService.findById(req.params.id as string));
		}),
	);

	router.post(
		'/',
		requireSession,
		validateBody(CreateThreadDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.status(201).json(await threadService.create(req.user.id, req.body));
		}),
	);

	router.patch(
		'/:id',
		requireSession,
		validateBody(PatchThreadDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await threadService.patch(
					req.params.id as string,
					req.user.id,
					req.user.role,
					req.body,
				),
			);
		}),
	);

	router.delete(
		'/:id',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await threadService.delete(
					req.params.id as string,
					req.user.id,
					req.user.role,
				),
			);
		}),
	);

	return router;
};
