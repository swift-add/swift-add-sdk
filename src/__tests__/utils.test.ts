import {
  isValidUrl,
  isValidColor,
  isValidWalletAddress,
  formatPrice,
  formatTimeRemaining,
  generateCheckoutUrl,
  generateUploadUrl,
  generateSlotId,
  createDefaultConfig,
  validateConfig,
  retryAsync,
} from "../utils";

// ── isValidUrl ────────────────────────────────────────────────────────────────
describe("isValidUrl", () => {
  it("returns true for https URL", () => expect(isValidUrl("https://example.com")).toBe(true));
  it("returns true for http URL", () => expect(isValidUrl("http://example.com")).toBe(true));
  it("returns true for URL with path", () => expect(isValidUrl("https://ad402.io/api/ads/123")).toBe(true));
  it("returns false for bare domain", () => expect(isValidUrl("example.com")).toBe(false));
  it("returns false for empty string", () => expect(isValidUrl("")).toBe(false));
  it("returns false for random string", () => expect(isValidUrl("not-a-url")).toBe(false));
});

// ── isValidColor ──────────────────────────────────────────────────────────────
describe("isValidColor", () => {
  it("returns true for 6-digit hex", () => expect(isValidColor("#000000")).toBe(true));
  it("returns true for 3-digit hex", () => expect(isValidColor("#fff")).toBe(true));
  it("returns true for uppercase hex", () => expect(isValidColor("#AABBCC")).toBe(true));
  it("returns false for color without hash", () => expect(isValidColor("000000")).toBe(false));
  it("returns false for invalid length", () => expect(isValidColor("#12345")).toBe(false));
  it("returns false for non-hex chars", () => expect(isValidColor("#GGGGGG")).toBe(false));
  it("returns false for empty string", () => expect(isValidColor("")).toBe(false));
});

// ── isValidWalletAddress ──────────────────────────────────────────────────────
describe("isValidWalletAddress", () => {
  const VALID = "0xAbCdEf1234567890AbCdEf1234567890AbCdEf12";
  it("returns true for valid Ethereum address", () => expect(isValidWalletAddress(VALID)).toBe(true));
  it("returns true for all lowercase", () => expect(isValidWalletAddress("0x" + "a".repeat(40))).toBe(true));
  it("returns false for address without 0x prefix", () => expect(isValidWalletAddress("AbCdEf1234567890AbCdEf1234567890AbCdEf12")).toBe(false));
  it("returns false for too short", () => expect(isValidWalletAddress("0x1234")).toBe(false));
  it("returns false for too long", () => expect(isValidWalletAddress("0x" + "a".repeat(41))).toBe(false));
  it("returns false for empty string", () => expect(isValidWalletAddress("")).toBe(false));
  it("returns false for non-hex characters", () => expect(isValidWalletAddress("0x" + "g".repeat(40))).toBe(false));
});

// ── formatPrice ───────────────────────────────────────────────────────────────
describe("formatPrice", () => {
  it("formats price to 2 decimal places", () => expect(formatPrice("5.5")).toBe("5.50 USDC"));
  it("uses custom currency", () => expect(formatPrice("1.0", "ETH")).toBe("1.00 ETH"));
  it("keeps raw price for very small amounts", () => expect(formatPrice("0.001")).toBe("0.001 USDC"));
  it("returns raw price string for NaN input without currency", () => expect(formatPrice("abc")).toBe("abc"));
  it("formats whole number", () => expect(formatPrice("10")).toBe("10.00 USDC"));
  it("defaults to USDC currency", () => expect(formatPrice("2.50")).toBe("2.50 USDC"));
});

// ── formatTimeRemaining ───────────────────────────────────────────────────────
describe("formatTimeRemaining", () => {
  it("returns 'Expired' for past timestamp", () => {
    expect(formatTimeRemaining(Date.now() - 1000)).toBe("Expired");
  });
  it("returns minutes for < 1 hour remaining", () => {
    const in30min = Date.now() + 30 * 60 * 1000;
    expect(formatTimeRemaining(in30min)).toBe("30m");
  });
  it("returns hours and minutes for < 1 day remaining", () => {
    const in2h30m = Date.now() + (2 * 60 + 30) * 60 * 1000;
    expect(formatTimeRemaining(in2h30m)).toMatch(/2h/);
  });
  it("returns days and hours for > 1 day remaining", () => {
    const in2days = Date.now() + 2 * 24 * 60 * 60 * 1000;
    expect(formatTimeRemaining(in2days)).toMatch(/2d/);
  });
});

// ── generateCheckoutUrl ───────────────────────────────────────────────────────
describe("generateCheckoutUrl", () => {
  const WALLET = "0x" + "a".repeat(40);
  it("generates a URL containing the checkout path", () => {
    expect(generateCheckoutUrl("slot-1", "1.00", "300x250", "site-1", WALLET)).toContain("/checkout?");
  });
  it("includes slotId in URL", () => {
    expect(generateCheckoutUrl("slot-abc", "1.00", "300x250", "site-1", WALLET)).toContain("slotId=slot-abc");
  });
  it("includes price in URL", () => {
    expect(generateCheckoutUrl("slot-1", "2.50", "300x250", "site-1", WALLET)).toContain("price=2.50");
  });
  it("uses custom apiBaseUrl", () => {
    expect(generateCheckoutUrl("slot-1", "1.00", "300x250", "site-1", WALLET, "https://custom.io").startsWith("https://custom.io")).toBe(true);
  });
  it("includes additional params", () => {
    expect(generateCheckoutUrl("slot-1", "1.00", "300x250", "site-1", WALLET, "https://ad402.io", { ref: "abc" })).toContain("ref=abc");
  });
});

// ── generateUploadUrl ─────────────────────────────────────────────────────────
describe("generateUploadUrl", () => {
  const WALLET = "0x" + "a".repeat(40);
  it("generates a URL containing the upload path", () => {
    expect(generateUploadUrl("slot-1", "1.00", "300x250", "site-1", WALLET)).toContain("/upload?");
  });
  it("includes slotId in URL", () => {
    expect(generateUploadUrl("slot-xyz", "1.00", "300x250", "site-1", WALLET)).toContain("slotId=slot-xyz");
  });
});

// ── generateSlotId ────────────────────────────────────────────────────────────
describe("generateSlotId", () => {
  it("generates a string", () => expect(typeof generateSlotId()).toBe("string"));
  it("uses default prefix 'slot'", () => expect(generateSlotId()).toMatch(/^slot-/));
  it("uses custom prefix", () => expect(generateSlotId("ad")).toMatch(/^ad-/));
  it("generates unique IDs", () => expect(generateSlotId()).not.toBe(generateSlotId()));
});

// ── createDefaultConfig ───────────────────────────────────────────────────────
describe("createDefaultConfig", () => {
  const WALLET = "0x" + "a".repeat(40);
  it("sets websiteId correctly", () => expect(createDefaultConfig("site-1", WALLET).websiteId).toBe("site-1"));
  it("sets walletAddress correctly", () => expect(createDefaultConfig("site-1", WALLET).walletAddress).toBe(WALLET));
  it("sets default apiBaseUrl", () => expect(createDefaultConfig("site-1", WALLET).apiBaseUrl).toBe("https://ad402.io"));
  it("applies overrides", () => expect(createDefaultConfig("site-1", WALLET, { apiBaseUrl: "https://custom.io" }).apiBaseUrl).toBe("https://custom.io"));
  it("sets default theme", () => expect(createDefaultConfig("site-1", WALLET).theme?.primaryColor).toBe("#000000"));
});

// ── validateConfig ────────────────────────────────────────────────────────────
describe("validateConfig", () => {
  const VALID_WALLET = "0x" + "a".repeat(40);
  it("returns no errors for valid config", () => {
    expect(validateConfig(createDefaultConfig("site-1", VALID_WALLET))).toHaveLength(0);
  });
  it("returns error for missing websiteId", () => {
    const cfg = createDefaultConfig("site-1", VALID_WALLET);
    cfg.websiteId = "";
    expect(validateConfig(cfg).some(e => e.code === "MISSING_WEBSITE_ID")).toBe(true);
  });
  it("returns error for missing walletAddress", () => {
    const cfg = createDefaultConfig("site-1", VALID_WALLET);
    cfg.walletAddress = "";
    expect(validateConfig(cfg).some(e => e.code === "MISSING_WALLET_ADDRESS")).toBe(true);
  });
  it("returns error for invalid walletAddress format", () => {
    expect(validateConfig(createDefaultConfig("site-1", "not-a-wallet")).some(e => e.code === "INVALID_WALLET_ADDRESS")).toBe(true);
  });
  it("returns error for invalid apiBaseUrl", () => {
    expect(validateConfig(createDefaultConfig("site-1", VALID_WALLET, { apiBaseUrl: "not-a-url" })).some(e => e.code === "INVALID_API_URL")).toBe(true);
  });
  it("returns error for invalid primaryColor", () => {
    const cfg = createDefaultConfig("site-1", VALID_WALLET);
    cfg.theme = { ...cfg.theme!, primaryColor: "not-a-color" };
    expect(validateConfig(cfg).some(e => e.code === "INVALID_PRIMARY_COLOR")).toBe(true);
  });
  it("can return multiple errors at once", () => {
    const cfg = createDefaultConfig("site-1", VALID_WALLET);
    cfg.websiteId = "";
    cfg.walletAddress = "";
    expect(validateConfig(cfg).length).toBeGreaterThan(1);
  });
});

// ── retryAsync ────────────────────────────────────────────────────────────────
describe("retryAsync", () => {
  it("resolves immediately on first success", async () => {
    const fn = jest.fn().mockResolvedValue("ok");
    await expect(retryAsync(fn, { retries: 3, delay: 0 })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on failure and succeeds", async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error("fail"))
      .mockResolvedValueOnce("success");
    await expect(retryAsync(fn, { retries: 3, delay: 0 })).resolves.toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting retries", async () => {
    const fn = jest.fn().mockRejectedValue(new Error("always fails"));
    await expect(retryAsync(fn, { retries: 2, delay: 0 })).rejects.toThrow("always fails");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not retry 4xx client errors by default", async () => {
    const clientError = Object.assign(new Error("Bad Request"), { status: 400 });
    const fn = jest.fn().mockRejectedValue(clientError);
    await expect(retryAsync(fn, { retries: 3, delay: 0 })).rejects.toThrow("Bad Request");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("stops retrying when AbortSignal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fn = jest.fn().mockRejectedValue(new Error("fail"));
    await expect(retryAsync(fn, { retries: 3, delay: 0, signal: controller.signal })).rejects.toThrow("Aborted");
    expect(fn).toHaveBeenCalledTimes(0);
  });

  it("uses custom retryOn predicate to skip retries", async () => {
    const fn = jest.fn().mockRejectedValue(new Error("custom error"));
    await expect(retryAsync(fn, { retries: 3, delay: 0, retryOn: () => false })).rejects.toThrow("custom error");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
