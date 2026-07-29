import type { MediaService } from '@pars/db-adapters';
import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../../middleware/async-handler';
import type { SessionRequest } from '../../middleware/session.middleware';
import { requireSession } from '../../middleware/session.middleware';

const upload = multer({ storage: multer.memoryStorage() });

export const createMediaRoutes = (mediaService: MediaService): Router => {
	const router = Router();

	router.post(
		'/avatar',
		requireSession,
		upload.single('file'),
		asyncHandler<SessionRequest>(async (req, res) => {
			const file = req.file as Express.Multer.File;
			res.status(201).json(await mediaService.uploadAvatar(req.user.id, file));
		}),
	);

	router.post(
		'/background',
		requireSession,
		upload.single('file'),
		asyncHandler<SessionRequest>(async (req, res) => {
			const file = req.file as Express.Multer.File;
			res
				.status(201)
				.json(await mediaService.uploadBackground(req.user.id, file));
		}),
	);

	router.delete(
		'/:id',
		requireSession,
		asyncHandler<SessionRequest>(async (req, res) => {
			res.json(await mediaService.deleteMedia(req.params.id as string));
		}),
	);

	return router;
};
