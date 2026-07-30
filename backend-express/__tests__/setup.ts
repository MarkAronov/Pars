/**
 * Per-test-file setup — bootstraps the Express app once per file, clears
 * DB rows/documents between tests. Mirrors backend-nestjs/__tests__/setup.ts.
 */
import {
	COLLECTIONS,
	type DrizzleDB,
	getDriver,
	getStorageProvider,
} from '@pars/db-adapters';
import {
	accounts,
	follows,
	media,
	postLikes,
	postMentions,
	posts,
	sessions,
	threads,
	topics,
	twoFactors,
	users,
	verifications,
} from '@pars/db-adapters/schema';
import type { Db } from 'mongodb';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { initAuth } from '../src/api/auth/auth.config';
import { createApp } from '../src/app';
import { buildServices } from '../src/database/container';

let app: ReturnType<typeof createApp>;
let drizzleDb: DrizzleDB | null = null;
let mongoDb: Db | null = null;

beforeAll(async () => {
	const driver = getDriver(process.env.DATABASE_DRIVER);
	const handle = await driver.connect();
	if (driver.name === 'mongo') {
		mongoDb = (handle as { db: Db }).db;
	} else {
		drizzleDb = (handle as { db: DrizzleDB }).db;
	}

	initAuth(driver.authAdapter(handle));
	const storage = getStorageProvider();
	const repos = buildServices(driver.buildRepositories(handle), storage);
	app = createApp(repos, storage);
});

afterEach(async () => {
	if (mongoDb) {
		const db = mongoDb;
		await Promise.all(
			Object.values(COLLECTIONS).map((name) =>
				db.collection(name).deleteMany({}),
			),
		);
		return;
	}
	const db = drizzleDb as DrizzleDB;
	await db.delete(postMentions);
	await db.delete(postLikes);
	await db.delete(media);
	await db.delete(posts);
	await db.delete(threads);
	await db.delete(topics);
	await db.delete(follows);
	await db.delete(twoFactors);
	await db.delete(verifications);
	await db.delete(accounts);
	await db.delete(sessions);
	await db.delete(users);
});

afterAll(async () => {
	await getDriver(process.env.DATABASE_DRIVER).disconnect();
});

export { app, drizzleDb, mongoDb };
