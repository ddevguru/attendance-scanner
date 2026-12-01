"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
exports.generateSecureToken = generateSecureToken;
exports.hashToken = hashToken;
exports.hashDeviceId = hashDeviceId;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
async function hashPassword(password) {
    return bcryptjs_1.default.hash(password, 12);
}
async function verifyPassword(password, hash) {
    return bcryptjs_1.default.compare(password, hash);
}
function generateSecureToken(bytes = 32) {
    return crypto_1.default.randomBytes(bytes).toString("base64url");
}
function hashToken(token) {
    return crypto_1.default.createHash("sha256").update(token).digest("hex");
}
function hashDeviceId(rawDeviceId, salt = "") {
    if (!rawDeviceId)
        return null;
    return crypto_1.default
        .createHash("sha256")
        .update(`${salt}:${rawDeviceId}`)
        .digest("hex");
}
