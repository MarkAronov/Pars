import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { MediaStorage } from '../repositories/media-storage.interface';

export class LocalStorageProvider implements MediaStorage {
	readonly name = 'local';
	private readonly baseDir = resolve(process.cwd(), 'media');
	// No single correct port fallback here — this file is shared by both
	// backends, which default to different ports. Deriving from PORT (each
	// backend's own listen() already reads it) is correct for whichever one
	// is actually running; the literal 3001 only applies if PORT is also unset.
	private readonly publicUrl =
		process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3001}`;

	async upload(
		buffer: Buffer,
		key: string,
		_mimeType: string,
	): Promise<string> {
		const dest = join(this.baseDir, key);
		await mkdir(dirname(dest), { recursive: true });
		await writeFile(dest, buffer);
		return `${this.publicUrl}/media/${key}`;
	}

	async delete(key: string): Promise<void> {
		await unlink(join(this.baseDir, key)).catch(() => null);
	}

	keyFromUrl(url: string): string {
		const marker = '/media/';
		return url.slice(url.indexOf(marker) + marker.length);
	}
}
