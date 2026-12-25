/* eslint-disable @typescript-eslint/no-require-imports */
// A stand-in for Ziina inside the e2e server (playwright.config.ts preloads it), so a payment can be simulated and nothing
// leaves the machine. Its state is a JSON file that the specs read and edit.
const fs = require("node:fs");
const path = require("node:path");

const FILE = path.join(__dirname, ".ziina-state.json");
const load = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return { intents: {}, refunds: [] };
  }
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith("https://api-v2.ziina.com/")) return realFetch(input, init);
  const state = load();
  const body = init?.body ? JSON.parse(init.body) : {};
  if (url.endsWith("/payment_intent")) {
    const id = `pi_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    state.intents[id] = { id, status: "requires_payment_instrument", amount: body.amount, currency_code: "AED", redirect_url: body.success_url };
    fs.writeFileSync(FILE, JSON.stringify(state));
    return reply(state.intents[id]);
  }
  if (url.endsWith("/refund")) {
    state.refunds.push(body);
    fs.writeFileSync(FILE, JSON.stringify(state));
    return reply({ id: body.id, status: "completed" });
  }
  const intent = state.intents[decodeURIComponent(url.split("/").pop())];
  return intent ? reply(intent) : reply({ error: "not_found" }, 404);
};
