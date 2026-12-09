// Minimal RESP client: one connection, commands serialized in order.
// Supports the subset this app uses: AUTH, SELECT, PING, INCR, PEXPIRE, GET, DEL.
import net from "node:net";
import tls from "node:tls";

function encode(cmd) {
  const parts = cmd.map((p) => `$${Buffer.byteLength(String(p))}\r\n${p}\r\n`);
  return `*${cmd.length}\r\n` + parts.join("");
}

export class Redis {
  constructor(url) {
    this.url = new URL(url);
    this.buf = Buffer.alloc(0);
    this.waiters = [];
    this.ready = this.connect();
  }
  connect() {
    return new Promise((resolve, reject) => {
      const secure = this.url.protocol === "rediss:";
      const port = Number(this.url.port || (secure ? 6380 : 6379));
      const opts = { host: this.url.hostname, port };
      if (secure) opts.servername = this.url.hostname;
      this.sock = (secure ? tls.connect(opts) : net.connect(opts));
      this.sock.on("data", (d) => this.onData(d));
      this.sock.on("error", (e) => { for (const w of this.waiters.splice(0)) w.reject(e); });
      this.sock.once(secure ? "secureConnect" : "connect", async () => {
        try {
          if (this.url.password) await this.raw(["AUTH", ...(this.url.username && this.url.username !== "default" ? [decodeURIComponent(this.url.username)] : []), decodeURIComponent(this.url.password)]);
          const db = this.url.pathname.replace("/", "");
          if (db && db !== "0") await this.raw(["SELECT", db]);
          resolve();
        } catch (e) { reject(e); }
      });
    });
  }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.waiters.length) {
      const parsed = this.tryParse(this.buf, 0);
      if (!parsed) return;
      this.buf = this.buf.subarray(parsed.next);
      const w = this.waiters.shift();
      if (parsed.error) w.reject(new Error(parsed.error)); else w.resolve(parsed.value);
    }
  }
  tryParse(buf, off) {
    if (off >= buf.length) return null;
    const t = String.fromCharCode(buf[off]);
    const eol = buf.indexOf("\r\n", off);
    if (eol === -1) return null;
    const line = buf.toString("utf8", off + 1, eol);
    if (t === "+" || t === ":") return { value: t === ":" ? Number(line) : line, next: eol + 2 };
    if (t === "-") return { error: line, next: eol + 2 };
    if (t === "$") {
      const len = Number(line);
      if (len === -1) return { value: null, next: eol + 2 };
      if (buf.length < eol + 2 + len + 2) return null;
      return { value: buf.toString("utf8", eol + 2, eol + 2 + len), next: eol + 2 + len + 2 };
    }
    if (t === "*") {
      const n = Number(line);
      if (n === -1) return { value: null, next: eol + 2 };
      const arr = []; let cur = eol + 2;
      for (let i = 0; i < n; i++) { const p = this.tryParse(buf, cur); if (!p) return null; arr.push(p.value); cur = p.next; }
      return { value: arr, next: cur };
    }
    throw new Error("bad RESP type " + t);
  }
  raw(cmd) {
    return new Promise((resolve, reject) => {
      this.waiters.push({ resolve, reject });
      this.sock.write(encode(cmd));
    });
  }
  async call(...cmd) { await this.ready; return this.raw(cmd); }
}
