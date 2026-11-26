import { ApiError } from '../../utils/ApiError.js';

const PREFIX = 'cloudinary:';
let client;

/** Loaded lazily so the package is only touched when STORAGE_DRIVER=cloudinary. Reads CLOUDINARY_URL. */
async function getClient() {
  if (!client) {
    const mod = await import('cloudinary');
    client = mod.v2 ?? mod.default?.v2;
    client.config({ secure: true });
  }
  return client;
}

export async function save({ buffer }, kind) {
  const cloudinary = await getClient();

  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `artbid/${kind}`, resource_type: 'image', format: 'webp' },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: `${PREFIX}${result.public_id}`,
      width: result.width,
      height: result.height,
    };
  } catch (err) {
    console.error('✖ Cloudinary upload failed:', err.message);
    throw new ApiError(502, 'Image storage is unavailable right now. Please try again.');
  }
}

export async function remove(publicId) {
  const cloudinary = await getClient();
  await cloudinary.uploader.destroy(publicId.slice(PREFIX.length));
}
