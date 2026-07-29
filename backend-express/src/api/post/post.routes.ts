import {
	CreatePostDto,
	PatchPostDto,
	type PostService,
} from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';
import type { SessionRequest } from '../../middleware/session.middleware';
import { requireSession } from '../../middleware/session.middleware';
import { validateBody } from '../../middleware/validate.middleware';

// Like/unlike toggle -> 201, matching create — neither route ever overrides
// Express's default POST status, so both stay 201.
export const createPostRoutes = (postService: PostService): Router => {
	const router = Router();

	router.get(
		'/',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req);
			const authorId = req.query.authorId as string | undefined;
			res.json(await postService.findAll(page, limit, authorId));
		}),
	);

	router.get(
		'/:id',
		asyncHandler(async (req, res) => {
			res.json(await postService.findById(req.params.id as string));
		}),
	);

	router.post(
		'/',
		requireSession,
		validateBody(CreatePostDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.status(201).json(await postService.create(req.user.id, req.body));
		}),
	);

	router.patch(
		'/:id',
		requireSession,
		validateBody(PatchPostDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await postService.patch(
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
				await postService.delete(
					req.params.id as string,
					req.user.id,
					req.user.role,
				),
			);
		}),
	);

	router.post(
		'/:id/like',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res
				.status(201)
				.json(
					await postService.toggleLike(req.params.id as string, req.user.id),
				);
		}),
	);

	return router;
};
