import {
	Injectable,
	type OnModuleDestroy,
	type OnModuleInit,
} from '@nestjs/common';
import { getDriver } from '@pars/db-adapters';
import type { Db } from 'mongodb';

@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
	db!: Db;

	async onModuleInit() {
		// Importing MongoModule is unconditional (DatabaseModule needs it
		// available for the DATABASE_DRIVER=mongo branch), but connecting
		// shouldn't be — most setups run Postgres-only and never provision
		// Mongo, so this only connects when actually selected as the driver.
		if (process.env.DATABASE_DRIVER !== 'mongo') return;
		const handle = (await getDriver('mongo').connect()) as { db: Db };
		this.db = handle.db;
	}

	async onModuleDestroy() {
		await getDriver('mongo').disconnect();
	}
}
