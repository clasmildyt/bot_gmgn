import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ConfigSchema } from "../src/config.js";
import { createLogger } from "../src/logger.js";
import { runBot } from "../src/runtime.js";

const ENV = {
  GMGN_API_KEY: "test-key",
  TELEGRAM_BOT_TOKEN: "123:test-token",
  TELEGRAM_CHAT_ID: "456",
};

function quietLogger() {
  return createLogger({ level: "error", sink: { log() {} } });
}

function row(overrides = {}) {
  return {
    address: "mint-1",
    symbol: "TEST",
    name: "Test Token",
    creation_timestamp: Math.floor(Date.now() / 1000) - 600,
    price: 0.001,
    market_cap: 200_000,
    liquidity: 60_000,
    volume: 500_000,
    swaps: 1_000,
    buys: 600,
    sells: 400,
    holder_count: 1_200,
    visiting_count: 500,
    is_honeypot: 0,
    is_wash_trading: false,
    renounced_mint: 1,
    renounced_freeze_account: 1,
    ...overrides,
  };
}

async function readEvents(file) {
  const raw = await fs.readFile(file, "utf8");
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

test("event log records start, pass, alert, drop and stop across runs", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "bot-gmgn-runtime-"));
  try {
    const statePath = path.join(dir, "state.json");
    const eventPath = path.join(dir, "events.jsonl");
    const config = ConfigSchema.parse({
      filters: { server: { min_visiting_count: 450, min_volume: 450_000 } },
      state: { path: statePath },
      event_log: { path: eventPath },
    });
    const logger = quietLogger();
    const sent = [];

    const clients = (rows) => ({
      gmgn: { rank: async () => rows },
      meteora: { getBestPool: async () => null },
      telegram: { sendMessage: async (html) => sent.push(html) },
    });

    // Cycle 1: the token passes and is alerted.
    await runBot({
      config,
      configPath: "test",
      env: ENV,
      logger,
      once: true,
      clients: clients([row()]),
    });

    // Cycle 2: the token is gone, so the log must record the drop.
    await runBot({
      config,
      configPath: "test",
      env: ENV,
      logger,
      once: true,
      clients: clients([]),
    });

    // Cycle 3: still gone, so no second drop event.
    await runBot({
      config,
      configPath: "test",
      env: ENV,
      logger,
      once: true,
      clients: clients([]),
    });

    const events = await readEvents(eventPath);
    assert.deepEqual(
      events.map((entry) => entry.event),
      ["start", "pass", "alert", "stop", "start", "drop", "stop", "start", "stop"],
    );

    const pass = events.find((entry) => entry.event === "pass");
    assert.equal(pass.address, "mint-1");
    assert.equal(pass.symbol, "TEST");
    assert.equal(pass.visitingCount, 500);

    const alert = events.find((entry) => entry.event === "alert");
    assert.equal(alert.address, "mint-1");
    assert.equal(alert.repeatCount, 0);
    assert.equal(alert.pool, null);
    assert.equal(alert.dryRun, false);
    assert.equal(sent.length, 1);

    const drop = events.find((entry) => entry.event === "drop");
    assert.equal(drop.address, "mint-1");
    assert.equal(drop.symbol, "TEST");
    assert.ok(Date.parse(drop.lastPassedAt) > 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("event log can be disabled", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "bot-gmgn-runtime-"));
  try {
    const config = ConfigSchema.parse({
      state: { path: path.join(dir, "state.json") },
      event_log: { path: null },
    });

    await runBot({
      config,
      configPath: "test",
      env: { ...ENV, GMGN_API_KEY: "test-key" },
      logger: quietLogger(),
      once: true,
      clients: {
        gmgn: { rank: async () => [row()] },
        meteora: { getBestPool: async () => null },
        telegram: { sendMessage: async () => {} },
      },
    });

    const files = await fs.readdir(dir);
    assert.ok(!files.includes("events.jsonl"));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
