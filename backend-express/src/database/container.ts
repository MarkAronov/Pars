import {
	FeedService,
	MediaService,
	type MediaStorage,
	PostService,
	type RepositoryBundle,
	SearchService,
	ThreadService,
	TopicService,
	UserService,
} from '@pars/db-adapters';

export interface RepositorySet {
	userService: UserService;
	postService: PostService;
	threadService: ThreadService;
	topicService: TopicService;
	searchService: SearchService;
	feedService: FeedService;
	mediaService: MediaService;
}

// The remaining composition step Express does for itself — which driver
// connected, and which repositories it built, are already resolved by the
// time this runs (see main.ts). This just wires the shared services on top,
// same job NestJS's DatabaseModule does with its own provider array.
export const buildServices = (
	repos: RepositoryBundle,
	storage: MediaStorage,
): RepositorySet => ({
	userService: new UserService(repos.users, repos.follows),
	postService: new PostService(repos.posts),
	threadService: new ThreadService(repos.threads),
	topicService: new TopicService(repos.topics),
	searchService: new SearchService(repos.search),
	feedService: new FeedService(repos.feed),
	mediaService: new MediaService(repos.media, storage),
});
