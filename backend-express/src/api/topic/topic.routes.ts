import {
	CreateTopicDto,
	PatchTopicDto,
	type TopicService,
} from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';
import { requireRole } from '../../middleware/roles.middleware';
import { requireSession } from '../../middleware/session.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const createTopicRoutes = (topicService: TopicService): Router => {
	const router = Router();

	router.get(
		'/',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req, 50);
			res.json(await topicService.findAll(page, limit));
		}),
	);

	router.get(
		'/:id',
		asyncHandler(async (req, res) => {
			res.json(await topicService.findById(req.params.id as string));
		}),
	);

	router.post(
		'/',
		requireSession,
		requireRole('moderator', 'admin'),
		validateBody(CreateTopicDto),
		asyncHandler(async (req, res) => {
			res.status(201).json(await topicService.create(req.body));
		}),
	);

	router.patch(
		'/:id',
		requireSession,
		requireRole('moderator', 'admin'),
		validateBody(PatchTopicDto),
		asyncHandler(async (req, res) => {
			res.json(await topicService.patch(req.params.id as string, req.body));
		}),
	);

	router.delete(
		'/:id',
		requireSession,
		requireRole('admin'),
		asyncHandler(async (req, res) => {
			res.json(await topicService.delete(req.params.id as string));
		}),
	);

	return router;
};
