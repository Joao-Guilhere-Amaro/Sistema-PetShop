import { describe, expect, it } from "vitest";

import { lerTrustProxy } from "../proxy";

describe("lerTrustProxy", () => {
  it("usa false como padrão seguro", () => {
    expect(lerTrustProxy({})).toBe(false);
    expect(lerTrustProxy({ TRUST_PROXY: "   " })).toBe(false);
    expect(lerTrustProxy({ TRUST_PROXY: "false" })).toBe(false);
  });

  it("aceita hops numéricos e valores do Express", () => {
    expect(lerTrustProxy({ TRUST_PROXY: "1" })).toBe(1);
    expect(lerTrustProxy({ TRUST_PROXY: "0" })).toBe(0);
    expect(lerTrustProxy({ TRUST_PROXY: "loopback" })).toBe("loopback");
    expect(lerTrustProxy({ TRUST_PROXY: "10.0.0.0/8,172.16.0.0/12" })).toBe(
      "10.0.0.0/8,172.16.0.0/12",
    );
  });

  it("só confia em tudo quando pedido explicitamente", () => {
    expect(lerTrustProxy({ TRUST_PROXY: "true" })).toBe(true);
    expect(lerTrustProxy({ TRUST_PROXY: "TRUE" })).toBe(true);
  });
});
