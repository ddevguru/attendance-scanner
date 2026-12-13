"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CloudinaryService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
class CloudinaryService {
    static async uploadProfilePhoto(imageDataOrUrl) {
        if (!imageDataOrUrl)
            return null;
        const trimmed = imageDataOrUrl.trim();
        if (!trimmed)
            return null;
        // Already an external URL (e.g. existing Cloudinary URL)
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            return trimmed;
        }
        const { cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret } = env_1.env;
        if (!cloudinaryCloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
            return trimmed;
        }
        try {
            const timestamp = Math.floor(Date.now() / 1000);
            const folder = "smart_attendance/profiles";
            const paramsToSign = `folder=${folder}&timestamp=${timestamp}${cloudinaryApiSecret}`;
            const signature = crypto_1.default
                .createHash("sha1")
                .update(paramsToSign)
                .digest("hex");
            const form = new FormData();
            form.append("file", trimmed);
            form.append("api_key", cloudinaryApiKey);
            form.append("timestamp", String(timestamp));
            form.append("folder", folder);
            form.append("signature", signature);
            const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudinaryCloudName}/image/upload`, { method: "POST", body: form });
            const json = (await res.json());
            if (res.ok && json.secure_url) {
                return json.secure_url;
            }
            console.warn("Cloudinary upload returned non-OK:", json);
            return trimmed;
        }
        catch (err) {
            console.warn("Cloudinary upload failed, falling back to DB text:", err);
            return trimmed;
        }
    }
}
exports.CloudinaryService = CloudinaryService;
