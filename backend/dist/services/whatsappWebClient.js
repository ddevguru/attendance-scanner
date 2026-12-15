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
exports.WhatsAppWebClient = exports.WhatsAppChannels = exports.WHATSAPP_CHANNELS = void 0;
exports.parseWhatsAppChannel = parseWhatsAppChannel;
exports.getWhatsAppClient = getWhatsAppClient;
exports.getAllWhatsAppStatuses = getAllWhatsAppStatuses;
exports.autoReconnectAllWhatsApp = autoReconnectAllWhatsApp;
const baileys_1 = __importStar(require("@whiskeysockets/baileys"));
const pino_1 = __importDefault(require("pino"));
const qrcode_1 = __importDefault(require("qrcode"));
const db_1 = require("../config/db");
exports.WHATSAPP_CHANNELS = [
    "reports",
    "match_posters",
    "birthday_posters",
];
function parseWhatsAppChannel(raw) {
    if (raw === "match_posters" || raw === "birthday_posters" || raw === "reports") {
        return raw;
    }
    return "reports";
}
async function usePostgresAuthState(channel) {
    const prefix = `${channel}:`;
    const writeData = async (key, data) => {
        const serialized = JSON.stringify(data, baileys_1.BufferJSON.replacer);
        await db_1.pool.query(`INSERT INTO whatsapp_auth_state (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`, [`${prefix}${key}`, serialized]);
    };
    const readData = async (key) => {
        const res = await db_1.pool.query(`SELECT value FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`, [`${prefix}${key}`]);
        if (res.rows.length > 0) {
            return JSON.parse(JSON.stringify(res.rows[0].value), baileys_1.BufferJSON.reviver);
        }
        // Backwards compatibility for legacy unprefixed keys on the default "reports" channel
        if (channel === "reports") {
            const legacy = await db_1.pool.query(`SELECT value FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`, [key]);
            if (legacy.rows.length > 0) {
                return JSON.parse(JSON.stringify(legacy.rows[0].value), baileys_1.BufferJSON.reviver);
            }
        }
        return null;
    };
    const removeData = async (key) => {
        await db_1.pool.query(`DELETE FROM whatsapp_auth_state WHERE key = $1`, [`${prefix}${key}`]);
    };
    const creds = (await readData("creds")) || (0, baileys_1.initAuthCreds)();
    return {
        state: {
            creds,
            keys: {
                get: async (type, ids) => {
                    const data = {};
                    await Promise.all(ids.map(async (id) => {
                        const val = await readData(`${type}-${id}`);
                        if (val)
                            data[id] = val;
                    }));
                    return data;
                },
                set: async (data) => {
                    const tasks = [];
                    for (const category of Object.keys(data)) {
                        const entries = data[category];
                        if (!entries)
                            continue;
                        for (const id of Object.keys(entries)) {
                            const val = entries[id];
                            const key = `${category}-${id}`;
                            if (val)
                                tasks.push(writeData(key, val));
                            else
                                tasks.push(removeData(key));
                        }
                    }
                    await Promise.all(tasks);
                },
            },
        },
        saveCreds: async () => {
            await writeData("creds", creds);
        },
    };
}
class WhatsAppWebClientManager {
    channel;
    sock = null;
    status = "DISCONNECTED";
    qrDataUrl = null;
    phoneNumber = null;
    constructor(channel) {
        this.channel = channel;
    }
    getStatus() {
        return {
            channel: this.channel,
            status: this.status,
            qrDataUrl: this.qrDataUrl,
            phoneNumber: this.phoneNumber,
        };
    }
    async clearChannelAuth() {
        await db_1.pool.query(`DELETE FROM whatsapp_auth_state WHERE key LIKE $1`, [
            `${this.channel}:%`,
        ]);
        if (this.channel === "reports") {
            await db_1.pool.query(`DELETE FROM whatsapp_auth_state WHERE key NOT LIKE 'reports:%' AND key NOT LIKE 'match_posters:%' AND key NOT LIKE 'birthday_posters:%'`);
        }
    }
    async autoReconnectIfSaved() {
        try {
            const res = await db_1.pool.query(`SELECT 1 FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`, [`${this.channel}:creds`]);
            if (res.rows.length > 0) {
                await this.connect();
                return;
            }
            if (this.channel === "reports") {
                const legacy = await db_1.pool.query(`SELECT 1 FROM whatsapp_auth_state WHERE key = 'creds' LIMIT 1`);
                if (legacy.rows.length > 0) {
                    await this.connect();
                }
            }
        }
        catch {
            // Ignore startup reconnect failures
        }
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
        const { state, saveCreds } = await usePostgresAuthState(this.channel);
        const { version } = await (0, baileys_1.fetchLatestBaileysVersion)();
        const browserLabel = this.channel === "match_posters"
            ? "SmartQR Match Posters"
            : this.channel === "birthday_posters"
                ? "SmartQR Birthday Wishes"
                : "SmartQR Reports";
        const sock = (0, baileys_1.default)({
            version,
            auth: state,
            logger: (0, pino_1.default)({ level: "silent" }),
            printQRInTerminal: false,
            browser: [browserLabel, "Chrome", "1.0.0"],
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
                    await this.clearChannelAuth();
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
            await this.clearChannelAuth();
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
    async ensureConnected(waitSteps = 14) {
        if (this.status !== "CONNECTED") {
            await this.autoReconnectIfSaved();
            for (let i = 0; i < waitSteps; i++) {
                if (this.getStatus().status === "CONNECTED" && this.sock)
                    break;
                await new Promise((r) => setTimeout(r, 450));
            }
        }
        if (!this.sock || this.status !== "CONNECTED") {
            throw new Error(`WhatsApp Web (${this.channel}) is not connected. Please scan the QR code in Admin Panel -> WhatsApp Hub.`);
        }
    }
    formatJid(targetId) {
        const jid = targetId.trim();
        if (jid.includes("@"))
            return jid;
        let digits = jid.replace(/\D/g, "");
        if (digits.length === 10)
            digits = `91${digits}`;
        return `${digits}@s.whatsapp.net`;
    }
    async sendExcelDocument(targetId, buffer, filename, caption) {
        await this.ensureConnected(16);
        await this.sock.sendMessage(this.formatJid(targetId), {
            document: buffer,
            mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName: filename,
            caption,
        });
    }
    async sendTextMessage(targetId, text) {
        await this.ensureConnected(12);
        await this.sock.sendMessage(this.formatJid(targetId), { text });
    }
    async sendImageMessage(targetId, buffer, caption) {
        await this.ensureConnected(12);
        await this.sock.sendMessage(this.formatJid(targetId), {
            image: buffer,
            caption,
        });
    }
}
exports.WhatsAppChannels = {
    reports: new WhatsAppWebClientManager("reports"),
    match_posters: new WhatsAppWebClientManager("match_posters"),
    birthday_posters: new WhatsAppWebClientManager("birthday_posters"),
};
exports.WhatsAppWebClient = exports.WhatsAppChannels.reports;
function getWhatsAppClient(channel) {
    return exports.WhatsAppChannels[parseWhatsAppChannel(channel)];
}
function getAllWhatsAppStatuses() {
    return {
        reports: exports.WhatsAppChannels.reports.getStatus(),
        match_posters: exports.WhatsAppChannels.match_posters.getStatus(),
        birthday_posters: exports.WhatsAppChannels.birthday_posters.getStatus(),
    };
}
async function autoReconnectAllWhatsApp() {
    await Promise.all([
        exports.WhatsAppChannels.reports.autoReconnectIfSaved(),
        exports.WhatsAppChannels.match_posters.autoReconnectIfSaved(),
        exports.WhatsAppChannels.birthday_posters.autoReconnectIfSaved(),
    ]);
}
