import fs from "fs";
import path from "path";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";

type ConnectionStatus = "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";

class WhatsAppWebClientManager {
  private sock: WASocket | null = null;
  private status: ConnectionStatus = "DISCONNECTED";
  private qrDataUrl: string | null = null;
  private phoneNumber: string | null = null;
  private authDir = path.resolve(process.cwd(), ".wa_auth");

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

    if (!fs.existsSync(this.authDir)) {
      fs.mkdirSync(this.authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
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
          fs.rmSync(this.authDir, { recursive: true, force: true });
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
      fs.rmSync(this.authDir, { recursive: true, force: true });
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
}

export const WhatsAppWebClient = new WhatsAppWebClientManager();

