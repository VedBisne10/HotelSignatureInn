import mongoose, { Schema, SchemaTypeOptions } from 'mongoose';
import zlib from 'zlib';

const DEFLATE_MAGIC_BYTE = 0x01;

type BinaryLike =
  | Buffer
  | Uint8Array
  | { buffer?: Buffer | Uint8Array; value?: (asRaw?: boolean) => Buffer };

const extractBuffer = (value: unknown): Buffer | null => {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(new Uint8Array(value));
  if (typeof value === 'object' && value !== null) {
    const bin = value as BinaryLike & { type?: string; data?: unknown };
    if (bin.type === 'Buffer' && Array.isArray(bin.data)) {
      return Buffer.from(bin.data as number[]);
    }
    if (typeof (bin as { value?: (asRaw?: boolean) => Buffer }).value === 'function') {
      const raw = (bin as { value: (asRaw?: boolean) => Buffer }).value(true);
      if (Buffer.isBuffer(raw)) return raw;
    }
    if ('buffer' in bin && bin.buffer) {
      if (Buffer.isBuffer(bin.buffer)) return bin.buffer;
      if (bin.buffer instanceof Uint8Array) return Buffer.from(bin.buffer);
      if (bin.buffer instanceof ArrayBuffer) return Buffer.from(new Uint8Array(bin.buffer));
    }
  }
  return null;
};

/**
 * Compresses longer text payloads into compact binary Buffers via raw Deflate (zlib level 9)
 * whenever doing so strictly reduces byte size compared to plain UTF-8.
 */
export const compressTextForDb = (value: unknown): unknown => {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'string') {
    const buf = extractBuffer(value);
    return buf ?? value;
  }

  const trimmed = value.trim();
  if (!trimmed) return '';

  const utf8 = Buffer.from(trimmed, 'utf8');
  if (utf8.length < 48) {
    return trimmed;
  }

  const deflated = zlib.deflateRawSync(utf8, { level: 9 });
  if (deflated.length + 1 < utf8.length) {
    return Buffer.concat([Buffer.from([DEFLATE_MAGIC_BYTE]), deflated]);
  }
  return trimmed;
};

/**
 * Transparently restores compressed binary text fields (or passes legacy plain strings unchanged).
 */
export const decompressTextFromDb = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;

  const buf = extractBuffer(value);
  if (!buf || buf.length === 0) return '';

  if (buf[0] === DEFLATE_MAGIC_BYTE) {
    try {
      return zlib.inflateRawSync(buf.subarray(1)).toString('utf8');
    } catch {
      return buf.toString('utf8');
    }
  }
  return buf.toString('utf8');
};

/**
 * Creates a Mongoose schema field definition (`Schema.Types.Mixed`) that transparently
 * compresses long text at rest in MongoDB and decompresses automatically on read/JSON.
 */
export const createCompressedTextField = (options: {
  maxLength: number;
  required?: boolean;
  defaultValue?: string;
}): SchemaTypeOptions<string> => ({
  type: Schema.Types.Mixed as unknown as StringConstructor,
  ...(options.required ? { required: true } : {}),
  ...(options.defaultValue !== undefined ? { default: options.defaultValue } : {}),
  set: compressTextForDb as unknown as (value: string) => string,
  get: decompressTextFromDb,
  validate: {
    validator: (val: unknown) => {
      if (val === undefined || val === null) return !options.required;
      const plain = decompressTextFromDb(val);
      if (options.required && plain.trim().length === 0) return false;
      return plain.length <= options.maxLength;
    },
    message: `Text exceeds maximum allowed length of ${options.maxLength} characters.`,
  },
});

export interface CompressedImageResult {
  imageData: Buffer;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Parses a base64 image data URL and compresses it on the server with `sharp`
 * into a high-efficiency WebP Buffer (zero Base64 33% bloat in MongoDB).
 */
export const compressDataUrlImage = async (
  dataUrl: string
): Promise<CompressedImageResult> => {
  const match = dataUrl.trim().match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('INVALID_IMAGE_DATA_URL');
  }

  const rawMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const inputBuffer = Buffer.from(match[2], 'base64');
  const originalBytes = inputBuffer.length;

  try {
    const sharpMod = await import('sharp');
    const sharpFn = sharpMod.default;
    const webpBuffer = await sharpFn(inputBuffer)
      .rotate()
      .resize({
        width: 1400,
        height: 1800,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: 74,
        effort: 5,
      })
      .toBuffer();

    return {
      imageData: webpBuffer,
      mimeType: 'image/webp',
      originalBytes,
      compressedBytes: webpBuffer.length,
    };
  } catch {
    return {
      imageData: inputBuffer,
      mimeType: rawMime as 'image/webp' | 'image/jpeg' | 'image/png',
      originalBytes,
      compressedBytes: originalBytes,
    };
  }
};

export const bufferToImageDataUrl = (
  imageData: unknown,
  mimeType = 'image/webp'
): string => {
  const buf = extractBuffer(imageData);
  if (!buf) return '';
  return `data:${mimeType};base64,${buf.toString('base64')}`;
};

export const isMongoConnected = (): boolean => mongoose.connection.readyState === 1;
