import type { betterAuth } from 'better-auth';
import type { FeedRepository } from '../repositories/feed.repository.interface';
import type { FollowRepository } from '../repositories/follow.repository.interface';
import type { MediaRepository } from '../repositories/media.repository.interface';
import type { PostRepository } from '../repositories/post.repository.interface';
import type { SearchRepository } from '../repositories/search.repository.interface';
import type { ThreadRepository } from '../repositories/thread.repository.interface';
import type { TopicRepository } from '../repositories/topic.repository.interface';
import type { UserRepository } from '../repositories/user.repository.interface';
import { mongoDriver } from './mongo.driver';
import { postgresDriver } from './postgres.driver';

export interface RepositoryBundle {
	users: UserRepository;
	follows: FollowRepository;
	posts: PostRepository;
	threads: ThreadRepository;
	topics: TopicRepository;
	search: SearchRepository;
	feed: FeedRepository;
	media: MediaRepository;
}

// Derived from betterAuth's own parameter type rather than a hand-typed
// guess, so both backends get real type-checking on the adapter they pass
// through instead of an `unknown`-shaped cast at the call site.
export type AuthAdapter = Parameters<typeof betterAuth>[0]['database'];

// Handle defaults to unknown, not any — connect()/buildRepositories()/
// authAdapter() all being interface *methods* (not arrow-typed properties)
// means TS checks their parameter types bivariantly, so a driver typed with
// a concrete Handle (e.g. { db: DrizzleDB }) still satisfies
// DatabaseDriver<unknown> without a cast.
export interface DatabaseDriver<Handle = unknown> {
	readonly name: string;
	connect(): Promise<Handle>;
	disconnect(): Promise<void>;
	buildRepositories(handle: Handle): RepositoryBundle;
	authAdapter(handle: Handle): AuthAdapter;
}

export const DRIVERS = {
	postgres: postgresDriver,
	mongo: mongoDriver,
} satisfies Record<string, DatabaseDriver>;

export type DatabaseDriverName = keyof typeof DRIVERS;

export const getDriver = (name: string | undefined): DatabaseDriver => {
	const key = (name ?? 'postgres') as DatabaseDriverName;
	const driver: DatabaseDriver | undefined = DRIVERS[key];
	if (!driver) {
		throw new Error(
			`Unknown DATABASE_DRIVER "${name}". Available: ${Object.keys(DRIVERS).join(', ')}`,
		);
	}
	return driver;
};
