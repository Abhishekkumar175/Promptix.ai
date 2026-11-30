import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { v2 as cloudinary } from "cloudinary";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load .env from cwd, server/.env, or relative to this directory
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(process.cwd(), "server/.env") });

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

// Initial config
configureCloudinary();

/**
 * Upload a file Buffer directly to Cloudinary
 * For PDF documents, resource_type: "raw" or "auto" is used so Cloudinary preserves the document.
 */
export const uploadBufferToCloudinary = (buffer, filename, folder = "promptix_pdfs") => {
  return new Promise((resolve, reject) => {
    // Ensure config is fresh with env vars
    const c = configureCloudinary();

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY) {
      return reject(new Error("Cloudinary credentials not configured in environment."));
    }

    const cleanName = filename.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
    const publicId = `${cleanName}_${Date.now()}`;

    const stream = c.uploader.upload_stream(
      {
        folder,
        resource_type: "raw", // 'raw' ensures PDF binary is preserved accurately
        public_id: `${publicId}.pdf`,
      },
      (error, result) => {
        if (error) {
          console.error("Cloudinary upload failed:", error);
          return reject(error);
        }
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

export default cloudinary;

