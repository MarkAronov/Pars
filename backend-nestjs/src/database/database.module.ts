import { Global, Module, type Provider } from '@nestjs/common';
import {
	FEED_REPOSITORY,
	FeedService,
	FOLLOW_REPOSITORY,
	getDriver,
	MEDIA_REPOSITORY,
	MEDIA_STORAGE,
	MediaService,
	POST_REPOSITORY,
	PostService,
	type RepositoryBundle,
	SEARCH_REPOSITORY,
	SearchService,
	THREAD_REPOSITORY,
	ThreadService,
	TOPIC_REPOSITORY,
	TopicService,
	USER_REPOSITORY,
	UserService,
} from '@pars/db-adapters';
import { StorageModule } from '../storage/storage.module';
import { StorageService } from '../storage/storage.service';
import { DrizzleModule } from './drizzle.module';
import { DrizzleService } from './drizzle.service';
import { MongoModule } from './mongo.module';
import { MongoService } from './mongo.service';

const REPOSITORY_BUNDLE = Symbol('REPOSITORY_BUNDLE');

const TOKEN_FOR_KEY: Record<keyof RepositoryBundle, symbol> = {
	users: USER_REPOSITORY,
	follows: FOLLOW_REPOSITORY,
	posts: POST_REPOSITORY,
	threads: THREAD_REPOSITORY,
	topics: TOPIC_REPOSITORY,
	search: SEARCH_REPOSITORY,
	feed: FEED_REPOSITORY,
	media: MEDIA_REPOSITORY,
};

// Built once, driver-agnostic: the active driver decides internally which of
// drizzle/mongo actually gets used. Both connection services are still
// injected unconditionally (DrizzleModule/MongoModule are @Global()), but
// this factory only ever reads the one matching DATABASE_DRIVER.
//
// The service instance passed in (not `.db`) is deliberate — the connection's
// `db` property is only assigned inside that service's onModuleInit(), which
// hasn't run yet when this factory executes, so capturing `.db` eagerly would
// freeze it at `undefined` for the repository's whole lifetime. Every
// repository class reads `.db` lazily per-call instead, so passing the
// not-yet-connected service is safe — by the time any repository method
// actually runs, Nest has already resolved both services' onModuleInit().
const bundleProvider: Provider = {
	provide: REPOSITORY_BUNDLE,
	useFactory: (
		drizzle: DrizzleService,
		mongo: MongoService,
	): RepositoryBundle => {
		const driver = getDriver(process.env.DATABASE_DRIVER);
		const handle = driver.name === 'mongo' ? mongo : drizzle;
		return driver.buildRepositories(handle);
	},
	inject: [DrizzleService, MongoService],
};

const repositoryProviders: Provider[] = (
	Object.keys(TOKEN_FOR_KEY) as (keyof RepositoryBundle)[]
).map((key) => ({
	provide: TOKEN_FOR_KEY[key],
	useFactory: (bundle: RepositoryBundle) => bundle[key],
	inject: [REPOSITORY_BUNDLE],
}));

@Global()
@Module({
	imports: [DrizzleModule, MongoModule, StorageModule],
	providers: [
		bundleProvider,
		...repositoryProviders,
		{ provide: MEDIA_STORAGE, useExisting: StorageService },
		{
			provide: UserService,
			useFactory: (users, follows) => new UserService(users, follows),
			inject: [USER_REPOSITORY, FOLLOW_REPOSITORY],
		},
		{
			provide: PostService,
			useFactory: (posts) => new PostService(posts),
			inject: [POST_REPOSITORY],
		},
		{
			provide: ThreadService,
			useFactory: (threads) => new ThreadService(threads),
			inject: [THREAD_REPOSITORY],
		},
		{
			provide: TopicService,
			useFactory: (topics) => new TopicService(topics),
			inject: [TOPIC_REPOSITORY],
		},
		{
			provide: FeedService,
			useFactory: (feed) => new FeedService(feed),
			inject: [FEED_REPOSITORY],
		},
		{
			provide: SearchService,
			useFactory: (search) => new SearchService(search),
			inject: [SEARCH_REPOSITORY],
		},
		{
			provide: MediaService,
			useFactory: (media, storage) => new MediaService(media, storage),
			inject: [MEDIA_REPOSITORY, MEDIA_STORAGE],
		},
	],
	exports: [
		UserService,
		PostService,
		ThreadService,
		TopicService,
		FeedService,
		SearchService,
		MediaService,
	],
})
export class DatabaseModule {}
