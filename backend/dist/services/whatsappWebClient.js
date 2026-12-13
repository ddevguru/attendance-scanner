"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppWebClient = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const baileys_1 = __importStar(require("@whiskeysockets/baileys"));
const pino_1 = __importDefault(require("pino"));
const qrcode_1 = __importDefault(require("qrcode"));
class WhatsAppWebClientManager {
    sock = null;
    status = "DISCONNECTED";
    qrDataUrl = null;
    phoneNumber = null;
    authDir = path_1.default.resolve(process.cwd(), ".wa_auth");
    getStatus() {
        return {
            status: this.status,
            qrDataUrl: this.qrDataUrl,
            phoneNumber: this.phoneNumber,
        };
    }
    async connect() {
        if (this.status === "CONNECTED" && this.sock) {
            return this.getStatus();
        }
        if (this.status === "CONNECTING") {
            return this.getStatus();
        }
        this.status = "CONNECTING";
        this.qrDataUrl = null;
        if (!fs_1.default.existsSync(this.authDir)) {
            fs_1.default.mkdirSync(this.authDir, { recursive: true });
        }
        const { state, saveCreds } = await (0, baileys_1.useMultiFileAuthState)(this.authDir);
        const { version } = await (0, baileys_1.fetchLatestBaileysVersion)();
        const sock = (0, baileys_1.default)({
            version,
            auth: state,
            logger: (0, pino_1.default)({ level: "silent" }),
            printQRInTerminal: false,
            browser: ["SmartQR Attendance", "Chrome", "1.0.0"],
        });
        this.sock = sock;
        sock.ev.on("creds.update", saveCreds);
        sock.ev.on("connection.update", async (update) => {
            const { connection, lastDisconnect, qr } = update;
            if (qr) {
                this.status = "QR_READY";
                this.qrDataUrl = await qrcode_1.default.toDataURL(qr, { width: 280, margin: 2 });
            }
            if (connection === "open") {
                this.status = "CONNECTED";
                this.qrDataUrl = null;
                this.phoneNumber = sock.user?.id?.split(":")[0] || null;
            }
            if (connection === "close") {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const loggedOut = statusCode === baileys_1.DisconnectReason.loggedOut;
                this.status = "DISCONNECTED";
                this.qrDataUrl = null;
                this.sock = null;
                if (loggedOut) {
                    this.phoneNumber = null;
                    fs_1.default.rmSync(this.authDir, { recursive: true, force: true });
                }
                else {
                    setTimeout(() => {
                        this.connect().catch(() => { });
                    }, 3000);
                }
            }
        });
        return this.getStatus();
    }
    async disconnect() {
        try {
            if (this.sock) {
                await this.sock.logout();
            }
        }
        catch {
            // Ignore logout errors
        }
        finally {
            this.sock = null;
            this.status = "DISCONNECTED";
            this.qrDataUrl = null;
            this.phoneNumber = null;
            fs_1.default.rmSync(this.authDir, { recursive: true, force: true });
        }
        return this.getStatus();
    }
    async listGroups() {
        if (!this.sock || this.status !== "CONNECTED") {
            return [];
        }
        const groups = await this.sock.groupFetchAllParticipating();
        return Object.values(groups)
            .map((g) => ({
            id: g.id,
            name: g.subject || g.id,
        }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }
    async sendExcelDocument(targetId, buffer, filename, caption) {
        if (!this.sock || this.status !== "CONNECTED") {
            throw new Error("WhatsApp Web is not connected. Please scan the QR code in Admin Panel -> WhatsApp Auto-Reports.");
        }
        let jid = targetId.trim();
        if (!jid.includes("@")) {
            jid = `${jid.replace(/\D/g, "")}@s.whatsapp.net`;
        }
        await this.sock.sendMessage(jid, {
            document: buffer,
            mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName: filename,
            caption,
        });
    }
}
exports.WhatsAppWebClient = new WhatsAppWebClientManager();
