import type { Readable } from 'node:stream';

export interface UploadObjectParams {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StorageStreamResult {
  stream: Readable;
  contentType?: string;
}

export interface IStorageService {
  upload(params: UploadObjectParams): Promise<void>;
  getObjectStream(key: string): Promise<StorageStreamResult>;
}
