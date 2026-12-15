import makeWASocket, {
  AuthenticationCreds,
  AuthenticationState,
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  SignalDataTypeMap,
  WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";
import { pool } from "../config/db";

export type WhatsAppChannel = "reports" | "match_posters" | "birthday_posters";
export type ConnectionStatus = "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";

export const WHATSAPP_CHANNELS: WhatsAppChannel[] = [
  "reports",
  "match_posters",
  "birthday_posters",
];

export function parseWhatsAppChannel(raw: unknown): WhatsAppChannel {
  if (raw === "match_posters" || raw === "birthday_posters" || raw === "reports") {
    return raw;
  }
  return "reports";
}

async function usePostgresAuthState(channel: WhatsAppChannel): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  const prefix = `${channel}:`;

  const writeData = async (key: string, data: unknown) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    await pool.query(
      `INSERT INTO whatsapp_auth_state (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
      [`${prefix}${key}`, serialized]
    );
  };

  const readData = async <T>(key: string): Promise<T | null> => {
    const res = await pool.query(
      `SELECT value FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`,
      [`${prefix}${key}`]
    );
    if (res.rows.length > 0) {
      return JSON.parse(JSON.stringify(res.rows[0].value), BufferJSON.reviver) as T;
    }
    // Backwards compatibility for legacy unprefixed keys on the default "reports" channel
    if (channel === "reports") {
      const legacy = await pool.query(
        `SELECT value FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`,
        [key]
      );
      if (legacy.rows.length > 0) {
        return JSON.parse(JSON.stringify(legacy.rows[0].value), BufferJSON.reviver) as T;
      }
    }
    return null;
  };

  const removeData = async (key: string) => {
    await pool.query(`DELETE FROM whatsapp_auth_state WHERE key = $1`, [`${prefix}${key}`]);
  };

  const creds: AuthenticationCreds =
    (await readData<AuthenticationCreds>("creds")) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data: { [id: string]: SignalDataTypeMap[typeof type] } = {};
          await Promise.all(
            ids.map(async (id) => {
              const val = await readData<SignalDataTypeMap[typeof type]>(
                `${type}-${id}`
              );
              if (val) data[id] = val;
            })
          );
          return data;
        },
        set: async (data) => {
          const tasks: Promise<void>[] = [];
          for (const category of Object.keys(data) as Array<keyof SignalDataTypeMap>) {
            const entries = data[category];
            if (!entries) continue;
            for (const id of Object.keys(entries)) {
              const val = entries[id];
              const key = `${category}-${id}`;
              if (val) tasks.push(writeData(key, val));
              else tasks.push(removeData(key));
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
  private readonly channel: WhatsAppChannel;
  private sock: WASocket | null = null;
  private status: ConnectionStatus = "DISCONNECTED";
  private qrDataUrl: string | null = null;
  private phoneNumber: string | null = null;

  constructor(channel: WhatsAppChannel) {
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

  private async clearChannelAuth() {
    await pool.query(`DELETE FROM whatsapp_auth_state WHERE key LIKE $1`, [
      `${this.channel}:%`,
    ]);
    if (this.channel === "reports") {
      await pool.query(
        `DELETE FROM whatsapp_auth_state WHERE key NOT LIKE 'reports:%' AND key NOT LIKE 'match_posters:%' AND key NOT LIKE 'birthday_posters:%'`
      );
    }
  }

  async autoReconnectIfSaved() {
    try {
      const res = await pool.query(
        `SELECT 1 FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`,
        [`${this.channel}:creds`]
      );
      if (res.rows.length > 0) {
        await this.connect();
        return;
      }
      if (this.channel === "reports") {
        const legacy = await pool.query(
          `SELECT 1 FROM whatsapp_auth_state WHERE key = 'creds' LIMIT 1`
        );
        if (legacy.rows.length > 0) {
          await this.connect();
        }
      }
    } catch {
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
    const { version } = await fetchLatestBaileysVersion();

    const browserLabel =
      this.channel === "match_posters"
        ? "SmartQR Match Posters"
        : this.channel === "birthday_posters"
          ? "SmartQR Birthday Wishes"
          : "SmartQR Reports";

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: false,
      browser: [browserLabel, "Chrome", "1.0.0"],
    });

    this.sock = sock;
    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        this.status = "QR_READY";
        this.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
      }

      if (connection === "open") {
        this.status = "CONNECTED";
        this.qrDataUrl = null;
        this.phoneNumber = sock.user?.id?.split(":")[0] || null;
      }

      if (connection === "close") {
        const statusCode = (
          lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
        )?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;

        this.status = "DISCONNECTED";
        this.qrDataUrl = null;
        this.sock = null;

        if (loggedOut) {
          this.phoneNumber = null;
          await this.clearChannelAuth();
        } else {
          setTimeout(() => {
            this.connect().catch(() => {});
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
    } catch {
      // Ignore logout errors
    } finally {
      this.sock = null;
      this.status = "DISCONNECTED";
      this.qrDataUrl = null;
      this.phoneNumber = null;
      await this.clearChannelAuth();
    }
    return this.getStatus();
  }

  async listGroups(): Promise<{ id: string; name: string }[]> {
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

  private async ensureConnected(waitSteps = 14) {
    if (this.status !== "CONNECTED") {
      await this.autoReconnectIfSaved();
      for (let i = 0; i < waitSteps; i++) {
        if (this.getStatus().status === "CONNECTED" && this.sock) break;
        await new Promise((r) => setTimeout(r, 450));
      }
    }
    if (!this.sock || this.status !== "CONNECTED") {
      throw new Error(
        `WhatsApp Web (${this.channel}) is not connected. Please scan the QR code in Admin Panel -> WhatsApp Hub.`
      );
    }
  }

  private formatJid(targetId: string): string {
    const jid = targetId.trim();
    if (jid.includes("@")) return jid;
    let digits = jid.replace(/\D/g, "");
    if (digits.length === 10) digits = `91${digits}`;
    return `${digits}@s.whatsapp.net`;
  }

  async sendExcelDocument(
    targetId: string,
    buffer: Buffer,
    filename: string,
    caption: string
  ) {
    await this.ensureConnected(16);
    await this.sock!.sendMessage(this.formatJid(targetId), {
      document: buffer,
      mimetype:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: filename,
      caption,
    });
  }

  async sendTextMessage(targetId: string, text: string) {
    await this.ensureConnected(12);
    await this.sock!.sendMessage(this.formatJid(targetId), { text });
  }

  async sendImageMessage(targetId: string, buffer: Buffer, caption: string) {
    await this.ensureConnected(12);
    await this.sock!.sendMessage(this.formatJid(targetId), {
      image: buffer,
      caption,
    });
  }
}

export const WhatsAppChannels = {
  reports: new WhatsAppWebClientManager("reports"),
  match_posters: new WhatsAppWebClientManager("match_posters"),
  birthday_posters: new WhatsAppWebClientManager("birthday_posters"),
} as const;

export const WhatsAppWebClient = WhatsAppChannels.reports;

export function getWhatsAppClient(channel?: unknown): WhatsAppWebClientManager {
  return WhatsAppChannels[parseWhatsAppChannel(channel)];
}

export function getAllWhatsAppStatuses() {
  return {
    reports: WhatsAppChannels.reports.getStatus(),
    match_posters: WhatsAppChannels.match_posters.getStatus(),
    birthday_posters: WhatsAppChannels.birthday_posters.getStatus(),
  };
}

export async function autoReconnectAllWhatsApp() {
  await Promise.all([
    WhatsAppChannels.reports.autoReconnectIfSaved(),
    WhatsAppChannels.match_posters.autoReconnectIfSaved(),
    WhatsAppChannels.birthday_posters.autoReconnectIfSaved(),
  ]);
}
