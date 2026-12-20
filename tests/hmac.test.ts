import { describe, it, expect } from "vitest";
import { createHmacSignature } from "../src/utils/createHmac.js";

describe("createHmacSignature", () => {
  it("produces the exact same signature for identical inputs", () => {
  
    const payload = { orderId: "123", amount: 500 };
    const secret = "whsec_test_secret";
    const timestamp = 1700000000;

   
    const sig1 = createHmacSignature(payload, secret, timestamp);
    const sig2 = createHmacSignature(payload, secret, timestamp);


    expect(sig1).toBe(sig2);
  });
    it("produces different signature for modified payload", () => {
  
    const payload1 = { orderId: "123", amount: 500 };
    const payload2 = { orderId: "124", amount: 500 };
    const secret = "whsec_test_secret";
    const timestamp = 1700000000;

   
    const sig1 = createHmacSignature(payload1, secret, timestamp);

    const sig2 = createHmacSignature(payload2, secret, timestamp);


    expect(sig1).not.toBe(sig2)
  });

});