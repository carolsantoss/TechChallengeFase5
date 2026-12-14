import { Readable } from 'node:stream';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type {
  IStorageService,
  StorageStreamResult,
  UploadObjectParams,
} from '../../application/interfaces/IStorageService.js';
import { NotFoundError } from '../../domain/errors/DomainError.js';
import { env } from '../config/env.js';

export class S3StorageService implements IStorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    this.bucket = env.MINIO_BUCKET;
    this.client = new S3Client({
      endpoint: env.MINIO_ENDPOINT,
      region: env.MINIO_REGION,
      forcePathStyle: env.MINIO_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.MINIO_ACCESS_KEY,
        secretAccessKey: env.MINIO_SECRET_KEY,
      },
    });
  }

  public async upload(params: UploadObjectParams): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      }),
    );
  }

  public async getObjectStream(key: string): Promise<StorageStreamResult> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    if (!response.Body) {
      throw new NotFoundError('Arquivo não encontrado no storage');
    }

    const stream =
      response.Body instanceof Readable
        ? response.Body
        : Readable.fromWeb(response.Body.transformToWebStream() as never);

    return {
      stream,
      contentType: response.ContentType,
    };
  }
}
