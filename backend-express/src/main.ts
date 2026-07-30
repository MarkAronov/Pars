import { createServer } from 'node:http';
import { getDriver, getStorageProvider } from '@pars/db-adapters';
import { initAuth } from './api/auth/auth.config';
import { createApp } from './app';
import { buildServices } from './database/container';
import { createRedisClient } from './database/redis';
import { attachSockets } from './gateways/sockets';

const bootstrap = async () => {
	const driver = getDriver(process.env.DATABASE_DRIVER);
	const handle = await driver.connect();

	initAuth(driver.authAdapter(handle));
	const storage = getStorageProvider();
	const repos = buildServices(driver.buildRepositories(handle), storage);
	const app = createApp(repos, storage);

	const httpServer = createServer(app);
	const redis = createRedisClient();
	attachSockets(httpServer, redis);

	httpServer.listen(process.env.PORT ?? 3001);
};

bootstrap();
