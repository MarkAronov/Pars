import {
	type FeedRepository,
	FeedService,
	type FollowRepository,
	type MediaRepository,
	MediaService,
	MongoFeedRepository,
	MongoFollowRepository,
	MongoMediaRepository,
	MongoPostRepository,
	MongoSearchRepository,
	MongoThreadRepository,
	MongoTopicRepository,
	MongoUserRepository,
	PostgresFeedRepository,
	PostgresFollowRepository,
	PostgresMediaRepository,
	PostgresPostRepository,
	PostgresSearchRepository,
	PostgresThreadRepository,
	PostgresTopicRepository,
	PostgresUserRepository,
	type PostRepository,
	PostService,
	type SearchRepository,
	SearchService,
	type ThreadRepository,
	ThreadService,
	type TopicRepository,
	TopicService,
	type UserRepository,
	UserService,
} from '@pars/db-adapters';
import type { Db } from 'mongodb';
import type { StorageProvider } from '../storage/storage.interface';
import type { DrizzleDb } from './drizzle';

// Manual composition root — Express has no DI container, so this builds the
// full repository/service set once at boot from an already-connected db
// handle, keyed on which driver actually connected (DATABASE_DRIVER).
export interface RepositorySet {
	userService: UserService;
	postService: PostService;
	threadService: ThreadService;
	topicService: TopicService;
	searchService: SearchService;
	feedService: FeedService;
	mediaService: MediaService;
}

interface RepositoryBundle {
	users: UserRepository;
	follows: FollowRepository;
	posts: PostRepository;
	threads: ThreadRepository;
	topics: TopicRepository;
	search: SearchRepository;
	feed: FeedRepository;
	media: MediaRepository;
}

const buildServices = (
	repos: RepositoryBundle,
	storage: StorageProvider,
): RepositorySet => ({
	userService: new UserService(repos.users, repos.follows),
	postService: new PostService(repos.posts),
	threadService: new ThreadService(repos.threads),
	topicService: new TopicService(repos.topics),
	searchService: new SearchService(repos.search),
	feedService: new FeedService(repos.feed),
	mediaService: new MediaService(repos.media, storage),
});

export const buildContainer = (
	drizzleDb: DrizzleDb | null,
	mongoDb: Db | null,
	storage: StorageProvider,
): RepositorySet => {
	let repos: RepositoryBundle;
	if (mongoDb) {
		const db = mongoDb;
		repos = {
			users: new MongoUserRepository({ db }),
			follows: new MongoFollowRepository({ db }),
			posts: new MongoPostRepository({ db }),
			threads: new MongoThreadRepository({ db }),
			topics: new MongoTopicRepository({ db }),
			search: new MongoSearchRepository({ db }),
			feed: new MongoFeedRepository({ db }),
			media: new MongoMediaRepository({ db }),
		};
	} else {
		const db = drizzleDb as DrizzleDb;
		repos = {
			users: new PostgresUserRepository({ db }),
			follows: new PostgresFollowRepository({ db }),
			posts: new PostgresPostRepository({ db }),
			threads: new PostgresThreadRepository({ db }),
			topics: new PostgresTopicRepository({ db }),
			search: new PostgresSearchRepository({ db }),
			feed: new PostgresFeedRepository({ db }),
			media: new PostgresMediaRepository({ db }),
		};
	}

	return buildServices(repos, storage);
};
