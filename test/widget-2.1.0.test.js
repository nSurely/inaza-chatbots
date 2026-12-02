// Tests for bots/2.1.0 — the `customer` option.
// Run: node test/widget-2.1.0.test.js
//
//   (C1) buildCustomerMetadata keeps name / organization / organizationId only,
//        trims, caps at 200 characters, and returns null when nothing is left
//   (C2) the three start_chat calls send { metadata: { customer } } when set
//   (C3) and send no metadata key when the option is not set (2.0.7 body unchanged)

const fs = require("fs");
const path = require("path");
const assert = require("assert");

// Input is the repo's own source-controlled chatbot.js — never external data.
function loadChatbotClass() {
  const src = fs
    .readFileSync(path.join(__dirname, "..", "bots", "2.1.0", "chatbot.js"), "utf8")
    .replace(/export default[^\n]*\n?/, "");
  const noop = () => {};
  const node = () => ({ style: {}, classList: { add: noop, remove: noop }, appendChild: noop, setAttribute: noop });
  const doc = { createElement: node, head: node(), body: node(), getElementById: () => null, querySelector: () => null, addEventListener: noop };
  const win = { addEventListener: noop };
  new Function("window", "document", "console", "navigator", src)(win, doc, console, { userAgent: "node" });
  return win.Chatbot;
}

const Chatbot = loadChatbotClass();
const build = Chatbot.buildCustomerMetadata;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("(C1) buildCustomerMetadata shapes and cleans the option", () => {
  assert.deepStrictEqual(
    build({ name: " Jane Doe ", organization: "Example Agency", organizationId: 12345, extra: "x" }),
    { customer: { name: "Jane Doe", organization: "Example Agency", organization_id: "12345" } }
  );
  assert.strictEqual(build(null), null);
  assert.strictEqual(build("Jane"), null);
  assert.strictEqual(build({ name: "   ", organization: {} }), null);
  assert.strictEqual(build({ name: "a".repeat(500) }).customer.name.length, 200);
});

// Fake instance that only runs the session-start methods.
function makeBot(customer) {
  const bot = Object.create(Chatbot.prototype);
  bot.server = "https://example.test";
  bot.assistant = "agent-1";
  bot.authToken = "tok";
  bot.externalId = "ext";
  bot.customerMetadata = build(customer);
  bot.retryWithBackoff = (fn) => fn();
  bot.showError = () => {};
  bot.startPolling = () => {};
  bot.startSSE = () => {};
  return bot;
}

async function capturedBodies(bot) {
  const bodies = [];
  global.fetch = async (url, opts) => {
    bodies.push(JSON.parse(opts.body));
    return { ok: true, status: 200, json: async () => ({ session_id: "s1", response: "" }), headers: { get: () => null } };
  };
  for (const method of ["startNewSession", "startNewSessionForFileUpload"]) {
    try { await bot[method](); } catch (_) { /* UI side effects after the POST are out of scope */ }
  }
  return bodies;
}

test("(C2) start_chat bodies carry metadata.customer when set", async () => {
  const bodies = await capturedBodies(makeBot({ name: "Jane Doe", organizationId: "A1" }));
  assert.ok(bodies.length >= 2, `expected 2 start_chat calls, got ${bodies.length}`);
  for (const b of bodies) {
    assert.deepStrictEqual(b.metadata, { customer: { name: "Jane Doe", organization_id: "A1" } });
    assert.strictEqual(b.external_id, "ext");
    assert.strictEqual(b.auth_token, "tok");
  }
});

test("(C3) no metadata key when the option is not set", async () => {
  const bodies = await capturedBodies(makeBot(null));
  assert.ok(bodies.length >= 2);
  for (const b of bodies) assert.ok(!("metadata" in b), "metadata must be absent");
});

test("(C2b) the first-message path sends the same metadata", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "bots", "2.1.0", "chatbot.js"), "utf8");
  assert.strictEqual((src.match(/metadata: this\.customerMetadata/g) || []).length, 3, "all three start_chat bodies");
  assert.strictEqual((src.match(/\/start_chat`/g) || []).length, 3, "no fourth start_chat call site");
});

(async () => {
  let passed = 0, failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log(`  ok   - ${name}`); }
    catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.message}`); }
  }
  console.log(`\n${passed}/${passed + failed} passed`);
  process.exitCode = failed > 0 ? 1 : 0;
})();
