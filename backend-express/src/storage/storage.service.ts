import { LocalStorageProvider } from './providers/local.storage.provider';
import { S3StorageProvider } from './providers/s3.storage.provider';
import type { StorageProvider } from './storage.interface';

// STORAGE_DRIVER follows the same env-driven switch as DATABASE_DRIVER —
// 's3' is the default since local disk storage doesn't persist across
// deploys (see the free-tier deployment checklist in CLAUDE.md).
export const createStorageProvider = (): StorageProvider => {
	const driver = process.env.STORAGE_DRIVER ?? 's3';
	return driver === 'local'
		? new LocalStorageProvider()
		: new S3StorageProvider();
};
