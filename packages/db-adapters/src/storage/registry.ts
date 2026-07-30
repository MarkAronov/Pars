import type { MediaStorage } from '../repositories/media-storage.interface';
import { LocalStorageProvider } from './local.storage.provider';
import { S3StorageProvider } from './s3.storage.provider';

export const STORAGE_PROVIDERS: Record<string, () => MediaStorage> = {
	local: () => new LocalStorageProvider(),
	s3: () => new S3StorageProvider(),
};

export type StorageDriverName = keyof typeof STORAGE_PROVIDERS;

export const getStorageProvider = (): MediaStorage => {
	const name = process.env.STORAGE_DRIVER ?? 's3';
	const factory = STORAGE_PROVIDERS[name];
	if (!factory) {
		throw new Error(
			`Unknown STORAGE_DRIVER "${name}". Available: ${Object.keys(STORAGE_PROVIDERS).join(', ')}`,
		);
	}
	return factory();
};
