import { Injectable, type OnModuleInit } from '@nestjs/common';
import { getStorageProvider, type MediaStorage } from '@pars/db-adapters';

@Injectable()
export class StorageService implements OnModuleInit {
	private provider!: MediaStorage;

	onModuleInit() {
		this.provider = getStorageProvider();
	}

	get name(): string {
		return this.provider.name;
	}

	upload(buffer: Buffer, key: string, mimeType: string): Promise<string> {
		return this.provider.upload(buffer, key, mimeType);
	}

	delete(key: string): Promise<void> {
		return this.provider.delete(key);
	}

	keyFromUrl(url: string): string {
		return this.provider.keyFromUrl(url);
	}
}
