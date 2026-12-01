import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { EventLog } from "../src/state/event-log.js";

function readLines(file) {
  return fs.readFile(file, "utf8").then((raw) =>
    raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line)),
  );
}

test("appends one JSON object per event, creating parent directories", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "bot-gmgn-events-"));
  try {
    const logPath = path.join(dir, "nested", "events.jsonl");
    const now = Date.parse("2026-01-01T00:00:00Z");
    const log = new EventLog({ path: logPath, now: () => now });

    await log.append("pass", { address: "mint-1", symbol: "TEST" });
    await log.append("alert", { address: "mint-1", repeatCount: 0 });

    const entries = await readLines(logPath);
    assert.equal(entries.length, 2);
    assert.deepEqual(entries[0], {
      ts: "2026-01-01T00:00:00.000Z",
      event: "pass",
      address: "mint-1",
      symbol: "TEST",
    });
    assert.equal(entries[1].event, "alert");
    assert.equal(entries[1].repeatCount, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("keeps previous runs when appending to an existing file", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "bot-gmgn-events-"));
  try {
    const logPath = path.join(dir, "events.jsonl");
    await fs.writeFile(logPath, '{"ts":"2026-01-01T00:00:00.000Z","event":"start"}\n');

    const log = new EventLog({ path: logPath });
    await log.append("stop", { reason: "exit" });

    const entries = await readLines(logPath);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].event, "start");
    assert.equal(entries[1].event, "stop");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("is a no-op when disabled", async () => {
  const log = new EventLog({ path: null });
  assert.equal(log.enabled, false);
  assert.equal(await log.append("pass", { address: "mint-1" }), null);
});

test("logs a warning instead of throwing when the file cannot be written", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "bot-gmgn-events-"));
  try {
    const warnings = [];
    const logger = { warn: (message, meta) => warnings.push({ message, meta }) };
    // The log path is an existing directory, so appendFile always fails.
    const log = new EventLog({ path: dir, logger });

    assert.equal(await log.append("pass", { address: "mint-1" }), null);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].message, "event log write failed");
    assert.equal(warnings[0].meta.event, "pass");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
