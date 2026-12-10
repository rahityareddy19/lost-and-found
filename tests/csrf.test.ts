import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  getRequestHost,
  isCsrfSafe,
  isSameOrigin,
  isStateChangingMethod,
  readCsrfRequestInfo,
  type CsrfRequestInfo,
} from "../src/lib/csrf";

function request(overrides: Partial<CsrfRequestInfo> = {}): CsrfRequestInfo {
  return {
    method: "POST",
    origin: "https://lost.campus.edu",
    host: "lost.campus.edu",
    forwardedHost: null,
    secFetchSite: "same-origin",
    ...overrides,
  };
}

describe("isStateChangingMethod", () => {
  test("covers POST, PUT, PATCH and DELETE in any case", () => {
    for (const method of ["POST", "put", "Patch", "DELETE"]) {
      assert.equal(isStateChangingMethod(method), true, method);
    }
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      assert.equal(isStateChangingMethod(method), false, method);
    }
  });
});

describe("getRequestHost", () => {
  test("prefers the first x-forwarded-host entry and lower-cases it", () => {
    assert.equal(
      getRequestHost({ host: "internal:3000", forwardedHost: "Lost.Campus.EDU, proxy.local" }),
      "lost.campus.edu"
    );
  });

  test("falls back to Host and returns null when neither is present", () => {
    assert.equal(getRequestHost({ host: "localhost:3000", forwardedHost: null }), "localhost:3000");
    assert.equal(getRequestHost({ host: null, forwardedHost: "  " }), null);
  });
});

describe("isSameOrigin", () => {
  test("matches the same host, normalising default ports and case", () => {
    assert.equal(isSameOrigin("https://lost.campus.edu", "lost.campus.edu"), true);
    assert.equal(isSameOrigin("https://lost.campus.edu", "lost.campus.edu:443"), true);
    assert.equal(isSameOrigin("http://localhost:3000", "LOCALHOST:3000"), true);
  });

  test("rejects other hosts, ports, opaque and malformed origins", () => {
    assert.equal(isSameOrigin("https://evil.example", "lost.campus.edu"), false);
    assert.equal(isSameOrigin("https://lost.campus.edu.evil.example", "lost.campus.edu"), false);
    assert.equal(isSameOrigin("http://localhost:4000", "localhost:3000"), false);
    assert.equal(isSameOrigin("null", "lost.campus.edu"), false);
    assert.equal(isSameOrigin("not a url", "lost.campus.edu"), false);
  });
});

describe("isCsrfSafe", () => {
  test("always allows safe methods, even cross-site", () => {
    assert.equal(
      isCsrfSafe(
        request({ method: "GET", origin: "https://evil.example", secFetchSite: "cross-site" })
      ),
      true
    );
  });

  test("allows same-origin state-changing requests", () => {
    assert.equal(isCsrfSafe(request()), true);
  });

  test("allows same-origin requests behind a reverse proxy", () => {
    assert.equal(
      isCsrfSafe(request({ host: "127.0.0.1:3000", forwardedHost: "lost.campus.edu" })),
      true
    );
  });

  test("blocks a cross-site Origin", () => {
    assert.equal(isCsrfSafe(request({ origin: "https://evil.example" })), false);
  });

  test("blocks an opaque Origin (sandboxed iframe or file://)", () => {
    assert.equal(isCsrfSafe(request({ origin: "null" })), false);
  });

  test("blocks an Origin when the request host is unknown", () => {
    assert.equal(isCsrfSafe(request({ host: null, forwardedHost: null })), false);
  });

  test("without Origin, blocks only requests the browser marks cross-site", () => {
    assert.equal(isCsrfSafe(request({ origin: null, secFetchSite: "cross-site" })), false);
    assert.equal(isCsrfSafe(request({ origin: null, secFetchSite: " Cross-Site " })), false);
    assert.equal(isCsrfSafe(request({ origin: null, secFetchSite: "same-origin" })), true);
    assert.equal(
      isCsrfSafe(request({ origin: null, secFetchSite: null })),
      true,
      "non-browser clients send neither header and carry no victim cookies"
    );
  });
});

describe("readCsrfRequestInfo", () => {
  test("extracts the relevant headers", () => {
    const headers = new Headers({
      origin: "https://lost.campus.edu",
      host: "lost.campus.edu",
      "x-forwarded-host": "lost.campus.edu",
      "sec-fetch-site": "same-origin",
    });
    assert.deepEqual(readCsrfRequestInfo("PATCH", headers), {
      method: "PATCH",
      origin: "https://lost.campus.edu",
      host: "lost.campus.edu",
      forwardedHost: "lost.campus.edu",
      secFetchSite: "same-origin",
    });
  });

  test("reports missing headers as null", () => {
    const info = readCsrfRequestInfo("POST", new Headers());
    assert.equal(info.origin, null);
    assert.equal(info.secFetchSite, null);
  });
});
