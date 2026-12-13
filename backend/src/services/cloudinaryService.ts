import crypto from "crypto";
import { env } from "../config/env";

export class CloudinaryService {
  static async uploadProfilePhoto(
    imageDataOrUrl: string | null | undefined
  ): Promise<string | null> {
    if (!imageDataOrUrl) return null;
    const trimmed = imageDataOrUrl.trim();
    if (!trimmed) return null;

    // Already an external URL (e.g. existing Cloudinary URL)
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }

    const { cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret } = env;
    if (!cloudinaryCloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
      return trimmed;
    }

    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = "smart_attendance/profiles";
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}${cloudinaryApiSecret}`;
      const signature = crypto
        .createHash("sha1")
        .update(paramsToSign)
        .digest("hex");

      const form = new FormData();
      form.append("file", trimmed);
      form.append("api_key", cloudinaryApiKey);
      form.append("timestamp", String(timestamp));
      form.append("folder", folder);
      form.append("signature", signature);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudinaryCloudName}/image/upload`,
        { method: "POST", body: form }
      );
      const json = (await res.json()) as { secure_url?: string };
      if (res.ok && json.secure_url) {
        return json.secure_url;
      }
      console.warn("Cloudinary upload returned non-OK:", json);
      return trimmed;
    } catch (err) {
      console.warn("Cloudinary upload failed, falling back to DB text:", err);
      return trimmed;
    }
  }
}

