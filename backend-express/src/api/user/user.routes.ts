import {
	PatchUserImportantDto,
	PatchUserPasswordDto,
	PatchUserRegularDto,
	type UserService,
} from '@pars/db-adapters';
import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler';
import { parsePagination } from '../../middleware/pagination';
import { requireRole } from '../../middleware/roles.middleware';
import type { SessionRequest } from '../../middleware/session.middleware';
import { requireSession } from '../../middleware/session.middleware';
import { validateBody } from '../../middleware/validate.middleware';

// POST :id/follow -> 200, not Express's default 201 for POST — following an
// already-followed user is idempotent, so it never represents a "created".
export const createUserRoutes = (userService: UserService): Router => {
	const router = Router();

	router.get(
		'/',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req);
			res.json(await userService.findAll(page, limit));
		}),
	);

	router.get(
		'/me',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(await userService.findById(req.user.id));
		}),
	);

	router.get(
		'/:id',
		asyncHandler(async (req, res) => {
			res.json(await userService.findByIdOrUsername(req.params.id as string));
		}),
	);

	router.patch(
		'/me',
		requireSession,
		validateBody(PatchUserRegularDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(await userService.patchRegular(req.user.id, req.body));
		}),
	);

	router.patch(
		'/me/important',
		requireSession,
		validateBody(PatchUserImportantDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(await userService.patchImportant(req.user.id, req.body));
		}),
	);

	router.patch(
		'/me/password',
		requireSession,
		validateBody(PatchUserPasswordDto),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(await userService.patchPassword(req.user.id, req.body));
		}),
	);

	router.delete(
		'/me',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await userService.deleteUser(req.user.id, req.user.id, req.user.role),
			);
		}),
	);

	router.delete(
		'/:id',
		requireSession,
		requireRole('admin'),
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await userService.deleteUser(
					req.user.id,
					req.params.id as string,
					req.user.role,
				),
			);
		}),
	);

	router.get(
		'/:id/following-status',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await userService.isFollowing(req.user.id, req.params.id as string),
			);
		}),
	);

	router.post(
		'/:id/follow',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res
				.status(200)
				.json(await userService.follow(req.user.id, req.params.id as string));
		}),
	);

	router.delete(
		'/:id/follow',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(
				await userService.unfollow(req.user.id, req.params.id as string),
			);
		}),
	);

	router.get(
		'/:id/followers',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req);
			res.json(
				await userService.getFollowers(req.params.id as string, page, limit),
			);
		}),
	);

	router.get(
		'/:id/following',
		asyncHandler(async (req, res) => {
			const { page, limit } = parsePagination(req);
			res.json(
				await userService.getFollowing(req.params.id as string, page, limit),
			);
		}),
	);

	return router;
};
