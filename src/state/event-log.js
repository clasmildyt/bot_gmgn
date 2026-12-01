import fs from "node:fs/promises";
import path from "node:path";

/**
 * Append-only JSONL history of what the screener saw: when a token started
 * passing the filters, when it dropped out, and every alert that was sent.
 *
 * Unlike `StateStore`, entries are never rewritten or pruned, so the file can
 * be used to reconstruct the full timeline of a token. Disabled when `path`
 * is falsy.
 */
export class EventLog {
  constructor({ path: logPath, logger = null, now = () => Date.now() } = {}) {
    this.path = logPath ?? null;
    this.logger = logger;
    this.now = now;
  }

  get enabled() {
    return Boolean(this.path);
  }

  async append(event, data = {}) {
    if (!this.path) return null;

    const entry = { ts: new Date(this.now()).toISOString(), event, ...data };
    try {
      await fs.mkdir(path.dirname(this.path), { recursive: true });
      await fs.appendFile(this.path, `${JSON.stringify(entry)}\n`, "utf8");
      return entry;
    } catch (error) {
      // Logging must never break the poll loop.
      this.logger?.warn("event log write failed", {
        path: this.path,
        event,
        error,
      });
      return null;
    }
  }
}
