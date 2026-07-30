import { resolve } from 'node:path';
import type { MediaStorage } from '@pars/db-adapters';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { authRoutes } from './api/auth/auth.routes';
import { createFeedRoutes } from './api/feed/feed.routes';
import { createMediaRoutes } from './api/media/media.routes';
import { createPostRoutes } from './api/post/post.routes';
import { createSearchRoutes } from './api/search/search.routes';
import { createThreadRoutes } from './api/thread/thread.routes';
import { createTopicRoutes } from './api/topic/topic.routes';
import { createUserRoutes } from './api/user/user.routes';
import type { RepositorySet } from './database/container';
import { errorHandler } from './middleware/error.middleware';

// express.json() must be registered before authRoutes — toFetchRequest()
// (api/auth/auth.routes.ts) assumes req.body is already parsed by the time
// better-auth's handler sees the request.
export const createApp = (
	repos: RepositorySet,
	storage: MediaStorage,
): Express => {
	const app = express();

	app.use(helmet());
	app.use(cookieParser());
	app.use(compression());
	app.use(
		cors({
			origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
			credentials: true,
		}),
	);

	// Serve uploaded files from disk when using the local storage driver.
	// /media/* is intentionally outside /api — it's static file serving, not
	// an API resource. Checks the already-resolved provider's name rather than
	// re-reading STORAGE_DRIVER — one source of truth, set once in main.ts.
	if (storage.name === 'local') {
		app.use('/media', express.static(resolve(process.cwd(), 'media')));
	}

	app.use(express.json());

	const api = express.Router();
	api.use('/auth', authRoutes);
	api.use('/users', createUserRoutes(repos.userService));
	api.use('/posts', createPostRoutes(repos.postService));
	api.use('/threads', createThreadRoutes(repos.threadService));
	api.use('/topics', createTopicRoutes(repos.topicService));
	api.use('/media', createMediaRoutes(repos.mediaService));
	api.use('/search', createSearchRoutes(repos.searchService));
	api.use('/feed', createFeedRoutes(repos.feedService));
	app.use('/api', api);

	app.use(errorHandler);

	return app;
};
