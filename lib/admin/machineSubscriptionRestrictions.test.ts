import assert from "node:assert/strict";
import test from "node:test";
import { handler } from "../../pages/api/admin/subscriptions/[id]/machines/[machineId]/restrictions";
import { supportContext } from "./context";
import { canSupportUseRoute } from "./permissions";

async function change(
  t: import("node:test").TestContext,
  options: {
    body?: unknown;
    owner?: number;
    available?: boolean;
    ignored?: boolean;
    authorized?: boolean;
  } = {},
) {
  const calls: Array<{ method: string; body?: unknown }> = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string, init?: RequestInit) => {
      const url = new URL(input);
      assert.equal(url.pathname, "/api/machines/125");
      assert.equal(
        (init?.headers as Record<string, string>).Authorization,
        "Bearer operator-token",
      );
      const method = init?.method || "GET";
      calls.push({
        method,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return Response.json({
        data: {
          id: 125,
          attributes:
            method === "GET"
              ? {
                  client: { data: { id: options.owner ?? 30, attributes: {} } },
                  ...(options.available === false
                    ? {}
                    : { subscription_restrictions_enabled: true }),
                }
              : {
                  subscription_restrictions_enabled: options.ignored
                    ? true
                    : ((options.body as { enabled?: boolean } | undefined)
                        ?.enabled ?? false),
                },
        },
      });
    },
  );
  const req = {
    method: "PUT",
    query: { id: "30", machineId: "125" },
    body: options.body ?? { enabled: false },
  };
  const res = {
    statusCode: 200,
    body: undefined as any,
    setHeader() {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  const run = () => handler(req as any, res as any);
  if (options.authorized === false) await run();
  else
    await supportContext.run(
      {
        id: 1,
        username: "operator",
        jwt: "operator-token",
        sid: "sid",
        expiresAt: Date.now() + 60000,
        updatedAt: "version",
      },
      run,
    );
  return { ...res, calls };
}

test("only an authenticated admin can change a machine exemption", async (t) => {
  const result = await change(t, { authorized: false });
  assert.equal(result.statusCode, 401);
  assert.deepEqual(result.calls, []);
});

test("admin exemption changes only the selected machine access flag", async (t) => {
  for (const enabled of [false, true]) {
    await t.test(String(enabled), async (subtest) => {
      const result = await change(subtest, { body: { enabled } });
      assert.equal(result.statusCode, 200);
      assert.deepEqual(result.calls[1].body, {
        data: { subscription_restrictions_enabled: enabled },
      });
      assert.equal(
        result.body.machine.subscription_restrictions_enabled,
        enabled,
      );
    });
  }
});

test("cross-client machines and extra write fields are rejected", async (t) => {
  for (const options of [
    { owner: 77 },
    { body: { enabled: false, price: 0 } },
    { body: { enabled: "false" } },
  ]) {
    await t.test(JSON.stringify(options), async (subtest) => {
      const result = await change(subtest, options);
      assert.ok([400, 403].includes(result.statusCode));
      assert.ok(result.calls.every((call) => call.method === "GET"));
    });
  }
});

test("an undeployed or ignored backend field cannot falsely report a saved exemption", async (t) => {
  const missing = await change(t, { available: false });
  assert.equal(missing.statusCode, 503);
  assert.equal(missing.calls.length, 1);
  const ignored = await change(t, { ignored: true });
  assert.equal(ignored.statusCode, 502);
});

test("support access to the exemption route is limited to PUT", () => {
  const path = "/api/admin/subscriptions/30/machines/125/restrictions";
  assert.equal(canSupportUseRoute(path, "PUT", "admin"), true);
  assert.equal(canSupportUseRoute(path, "POST", "admin"), false);
  assert.equal(canSupportUseRoute(path, "DELETE", "admin"), false);
});
