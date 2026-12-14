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

type ConnectionStatus = "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";

async function usePostgresAuthState(): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  const writeData = async (key: string, data: unknown) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    await pool.query(
      `INSERT INTO whatsapp_auth_state (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
      [key, serialized]
    );
  };

  const readData = async <T>(key: string): Promise<T | null> => {
    const res = await pool.query(
      `SELECT value FROM whatsapp_auth_state WHERE key = $1 LIMIT 1`,
      [key]
    );
    if (res.rows.length === 0) return null;
    return JSON.parse(JSON.stringify(res.rows[0].value), BufferJSON.reviver) as T;
  };

  const removeData = async (key: string) => {
    await pool.query(`DELETE FROM whatsapp_auth_state WHERE key = $1`, [key]);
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
  private sock: WASocket | null = null;
  private status: ConnectionStatus = "DISCONNECTED";
  private qrDataUrl: string | null = null;
  private phoneNumber: string | null = null;

  getStatus() {
    return {
      status: this.status,
      qrDataUrl: this.qrDataUrl,
      phoneNumber: this.phoneNumber,
    };
  }

  async autoReconnectIfSaved() {
    try {
      const res = await pool.query(
        `SELECT 1 FROM whatsapp_auth_state WHERE key = 'creds' LIMIT 1`
      );
      if (res.rows.length > 0) {
        await this.connect();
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

    const { state, saveCreds } = await usePostgresAuthState();
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: false,
      browser: ["SmartQR Attendance", "Chrome", "1.0.0"],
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
          await pool.query(`DELETE FROM whatsapp_auth_state`);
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
      await pool.query(`DELETE FROM whatsapp_auth_state`);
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

  async sendExcelDocument(
    targetId: string,
    buffer: Buffer,
    filename: string,
    caption: string
  ) {
    if (this.status !== "CONNECTED") {
      await this.autoReconnectIfSaved();
      // Wait up to 8s for socket open after wake-up
      for (let i = 0; i < 16; i++) {
        if (this.getStatus().status === "CONNECTED" && this.sock) break;
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    if (!this.sock || this.status !== "CONNECTED") {
      throw new Error(
        "WhatsApp Web is not connected. Please scan the QR code in Admin Panel -> WhatsApp Auto-Reports."
      );
    }

    let jid = targetId.trim();
    if (!jid.includes("@")) {
      jid = `${jid.replace(/\D/g, "")}@s.whatsapp.net`;
    }

    await this.sock.sendMessage(jid, {
      document: buffer,
      mimetype:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: filename,
      caption,
    });
  }

  async sendTextMessage(targetId: string, text: string) {
    if (this.status !== "CONNECTED") {
      await this.autoReconnectIfSaved();
      for (let i = 0; i < 12; i++) {
        if (this.getStatus().status === "CONNECTED" && this.sock) break;
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    if (!this.sock || this.status !== "CONNECTED") {
      throw new Error("WhatsApp Web is not connected.");
    }

    let jid = targetId.trim();
    if (!jid.includes("@")) {
      let digits = jid.replace(/\D/g, "");
      if (digits.length === 10) digits = `91${digits}`;
      jid = `${digits}@s.whatsapp.net`;
    }

    await this.sock.sendMessage(jid, { text });
  }

  async sendImageMessage(targetId: string, buffer: Buffer, caption: string) {
    if (this.status !== "CONNECTED") {
      await this.autoReconnectIfSaved();
      for (let i = 0; i < 12; i++) {
        if (this.getStatus().status === "CONNECTED" && this.sock) break;
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    if (!this.sock || this.status !== "CONNECTED") {
      throw new Error("WhatsApp Web is not connected.");
    }

    let jid = targetId.trim();
    if (!jid.includes("@")) {
      let digits = jid.replace(/\D/g, "");
      if (digits.length === 10) digits = `91${digits}`;
      jid = `${digits}@s.whatsapp.net`;
    }

    await this.sock.sendMessage(jid, { image: buffer, caption });
  }
}

export const WhatsAppWebClient = new WhatsAppWebClientManager();
