import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { DrizzleDB } from '../postgres/db';
import { PostgresFeedRepository } from '../postgres/postgres-feed.repository';
import { PostgresFollowRepository } from '../postgres/postgres-follow.repository';
import { PostgresMediaRepository } from '../postgres/postgres-media.repository';
import { PostgresPostRepository } from '../postgres/postgres-post.repository';
import { PostgresSearchRepository } from '../postgres/postgres-search.repository';
import { PostgresThreadRepository } from '../postgres/postgres-thread.repository';
import { PostgresTopicRepository } from '../postgres/postgres-topic.repository';
import { PostgresUserRepository } from '../postgres/postgres-user.repository';
import * as schema from '../schema';
import {
	accounts,
	sessions,
	twoFactors,
	users,
	verifications,
} from '../schema';
import type { DatabaseDriver } from './registry';

export type PostgresHandle = { db: DrizzleDB };

// Module-level, not on the handle — the handle only carries the query
// interface (DrizzleDB); closing the connection needs the underlying socket
// client, which nothing downstream of connect() ever needs a reference to.
let client: ReturnType<typeof postgres> | undefined;

export const postgresDriver: DatabaseDriver<PostgresHandle> = {
	name: 'postgres',

	async connect() {
		const dbUrl = process.env.DATABASE_URL;
		if (!dbUrl) throw new Error('DATABASE_URL environment variable is not set');
		client = postgres(dbUrl);
		const db = drizzle(client, { schema });
		await db.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
		return { db };
	},

	async disconnect() {
		await client?.end();
	},

	buildRepositories(handle) {
		return {
			users: new PostgresUserRepository(handle),
			follows: new PostgresFollowRepository(handle),
			posts: new PostgresPostRepository(handle),
			threads: new PostgresThreadRepository(handle),
			topics: new PostgresTopicRepository(handle),
			search: new PostgresSearchRepository(handle),
			feed: new PostgresFeedRepository(handle),
			media: new PostgresMediaRepository(handle),
		};
	},

	authAdapter(handle) {
		return drizzleAdapter(handle.db, {
			provider: 'pg',
			schema: {
				user: users,
				session: sessions,
				account: accounts,
				verification: verifications,
				twoFactor: twoFactors,
			},
		});
	},
};
