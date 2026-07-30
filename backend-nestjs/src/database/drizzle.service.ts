import {
	Injectable,
	type OnModuleDestroy,
	type OnModuleInit,
} from '@nestjs/common';
import { type DrizzleDB, getDriver } from '@pars/db-adapters';

@Injectable()
export class DrizzleService implements OnModuleInit, OnModuleDestroy {
	db!: DrizzleDB;

	async onModuleInit() {
		// Mirrors MongoService's own driver check — DrizzleModule is imported
		// unconditionally (DatabaseModule/AuthModule need it available for the
		// default Postgres branch), but connecting shouldn't be when Mongo is
		// the selected driver.
		if (process.env.DATABASE_DRIVER === 'mongo') return;
		const handle = (await getDriver('postgres').connect()) as { db: DrizzleDB };
		this.db = handle.db;
	}

	async onModuleDestroy() {
		await getDriver('postgres').disconnect();
	}
}
