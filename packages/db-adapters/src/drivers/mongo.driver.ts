import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { type Db, MongoClient } from 'mongodb';
import { ensureIndexes } from '../mongo/collections';
import { MongoFeedRepository } from '../mongo/mongo-feed.repository';
import { MongoFollowRepository } from '../mongo/mongo-follow.repository';
import { MongoMediaRepository } from '../mongo/mongo-media.repository';
import { MongoPostRepository } from '../mongo/mongo-post.repository';
import { MongoSearchRepository } from '../mongo/mongo-search.repository';
import { MongoThreadRepository } from '../mongo/mongo-thread.repository';
import { MongoTopicRepository } from '../mongo/mongo-topic.repository';
import { MongoUserRepository } from '../mongo/mongo-user.repository';
import type { DatabaseDriver } from './registry';

export type MongoHandle = { db: Db };

let client: MongoClient | undefined;

export const mongoDriver: DatabaseDriver<MongoHandle> = {
	name: 'mongo',

	async connect() {
		const url = process.env.MONGO_URL;
		if (!url) throw new Error('MONGO_URL environment variable is not set');
		client = new MongoClient(url, {
			// Without this, the driver's BSON serializer converts `undefined`
			// values to BSON null on write — a partial patch DTO carries every
			// declared field as an own key (`{ title: 'x', topicId: undefined }`),
			// so `$set` would silently null out every field the caller didn't
			// actually send.
			ignoreUndefined: true,
		});
		await client.connect();
		const db = client.db();
		await ensureIndexes(db);
		return { db };
	},

	async disconnect() {
		await client?.close();
	},

	buildRepositories(handle) {
		return {
			users: new MongoUserRepository(handle),
			follows: new MongoFollowRepository(handle),
			posts: new MongoPostRepository(handle),
			threads: new MongoThreadRepository(handle),
			topics: new MongoTopicRepository(handle),
			search: new MongoSearchRepository(handle),
			feed: new MongoFeedRepository(handle),
			media: new MongoMediaRepository(handle),
		};
	},

	authAdapter(handle) {
		// No schema-mapping option exists on mongodbAdapter like drizzleAdapter's
		// `schema: {...}` — Mongo just needs a collection name, not a table
		// object, so there's nothing to map; collection names default to
		// better-auth's own model names.
		return mongodbAdapter(handle.db, {
			client: handle.db.client,
			transaction: true,
		});
	},
};
