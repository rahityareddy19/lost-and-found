import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  detectImageType,
  sanitizeFileName,
  saveUploadedImage,
  validateImageUpload,
} from "../src/lib/storage";
import { MAX_UPLOAD_BYTES } from "../src/lib/constants";
import { HttpError } from "../src/lib/errors";
import { SAFE_IMAGE_URL_PATTERN } from "../src/lib/validation";
import { withEnvAsync } from "./helpers/env";

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));
const bytes = (...parts: number[][]) => Buffer.from(parts.flat());

const SAMPLES = {
  jpeg: bytes([0xff, 0xd8, 0xff, 0xe0], [0, 0x10]),
  png: bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 0x0d]),
  gif87: bytes(ascii("GIF87a"), [1, 0]),
  gif89: bytes(ascii("GIF89a"), [1, 0]),
  webp: bytes(ascii("RIFF"), [0x24, 0, 0, 0], ascii("WEBP"), ascii("VP8 ")),
};

const SERVERLESS_OFF = {
  VERCEL: undefined,
  VERCEL_ENV: undefined,
  AWS_LAMBDA_FUNCTION_NAME: undefined,
};

function expectHttpError(status: number, message?: RegExp) {
  return (err: unknown) => {
    assert.ok(err instanceof HttpError, `expected HttpError, got ${String(err)}`);
    assert.equal(err.status, status);
    if (message) assert.match(err.message, message);
    return true;
  };
}

describe("detectImageType (magic-byte sniffing)", () => {
  const expected: Array<[keyof typeof SAMPLES, string, string]> = [
    ["jpeg", "image/jpeg", ".jpg"],
    ["png", "image/png", ".png"],
    ["gif87", "image/gif", ".gif"],
    ["gif89", "image/gif", ".gif"],
    ["webp", "image/webp", ".webp"],
  ];
  for (const [name, mimeType, extension] of expected) {
    test(`recognises ${name}`, () => {
      assert.deepEqual(detectImageType(SAMPLES[name]), { mimeType, extension });
    });
  }

  const rejected: Array<[string, Buffer]> = [
    ["an empty buffer", Buffer.alloc(0)],
    ["SVG markup", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')],
    ["HTML", Buffer.from("<!doctype html><script>alert(1)</script>")],
    ["a PDF", Buffer.from("%PDF-1.7")],
    ["a truncated PNG signature", SAMPLES.png.subarray(0, 4)],
    ["a RIFF file that is not WebP", bytes(ascii("RIFF"), [0, 0, 0, 0], ascii("WAVE"))],
  ];
  for (const [label, buffer] of rejected) {
    test(`rejects ${label}`, () => {
      assert.equal(detectImageType(buffer), null);
    });
  }
});

describe("sanitizeFileName", () => {
  test("replaces path separators and unsafe characters", () => {
    assert.equal(sanitizeFileName("../../etc/passwd"), ".._.._etc_passwd");
    assert.equal(sanitizeFileName('my "lost" wallet.png'), "my__lost__wallet.png");
  });

  test("caps the length and never returns an empty name", () => {
    assert.equal(sanitizeFileName(`${"a".repeat(200)}.png`).length, 80);
    assert.equal(sanitizeFileName(""), "image");
  });
});

describe("validateImageUpload", () => {
  const upload = (data: Buffer, declaredMimeType = "image/png") => ({
    data,
    originalName: "photo.png",
    declaredMimeType,
  });

  test("accepts a real image whose declared type matches", () => {
    assert.equal(validateImageUpload(upload(SAMPLES.png)).mimeType, "image/png");
  });

  test("accepts JPEG aliases and a missing declared type", () => {
    assert.equal(validateImageUpload(upload(SAMPLES.jpeg, "image/jpg")).mimeType, "image/jpeg");
    assert.equal(validateImageUpload(upload(SAMPLES.jpeg, " IMAGE/JPEG ")).mimeType, "image/jpeg");
    assert.equal(validateImageUpload(upload(SAMPLES.webp, "")).mimeType, "image/webp");
  });

  test("rejects empty files with 400", () => {
    assert.throws(() => validateImageUpload(upload(Buffer.alloc(0))), expectHttpError(400));
  });

  test("rejects oversized files with 413", () => {
    const big = Buffer.concat([SAMPLES.png, Buffer.alloc(MAX_UPLOAD_BYTES)]);
    assert.throws(() => validateImageUpload(upload(big)), expectHttpError(413));
  });

  test("rejects SVG/HTML disguised as an image", () => {
    const svg = Buffer.from("<svg onload=alert(1)>");
    assert.throws(() => validateImageUpload(upload(svg)), expectHttpError(400, /Unsupported/));
  });

  test("rejects content that does not match the declared type", () => {
    assert.throws(
      () => validateImageUpload(upload(SAMPLES.gif89, "image/png")),
      expectHttpError(400, /do not match/)
    );
  });
});

describe("saveUploadedImage", () => {
  let uploadDir: string;

  before(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "lfd-upload-test-"));
  });

  after(async () => {
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  const input = {
    data: SAMPLES.png,
    originalName: "../evil name.png",
    declaredMimeType: "image/png",
  };

  test("writes the file under a random UUID name and returns a safe URL", async () => {
    const stored = await withEnvAsync({ ...SERVERLESS_OFF, UPLOAD_DIR: uploadDir }, () =>
      saveUploadedImage(input)
    );
    assert.match(stored.url, SAFE_IMAGE_URL_PATTERN);
    assert.match(stored.url, /^\/uploads\/[0-9a-f-]{36}\.png$/);
    assert.equal(stored.fileName, ".._evil_name.png");
    assert.equal(stored.mimeType, "image/png");
    assert.equal(stored.sizeBytes, SAMPLES.png.byteLength);

    const written = await fs.readFile(path.join(uploadDir, path.basename(stored.url)));
    assert.deepEqual(written, SAMPLES.png);
  });

  test("stores an inline data URI on serverless platforms", async () => {
    const stored = await withEnvAsync(
      { ...SERVERLESS_OFF, VERCEL: "1", UPLOAD_DIR: uploadDir },
      () => saveUploadedImage(input)
    );
    assert.equal(stored.url, `data:image/png;base64,${SAMPLES.png.toString("base64")}`);
    assert.match(stored.url, SAFE_IMAGE_URL_PATTERN);
  });

  test("validates before writing anything", async () => {
    const before = await fs.readdir(uploadDir);
    await assert.rejects(
      withEnvAsync({ ...SERVERLESS_OFF, UPLOAD_DIR: uploadDir }, () =>
        saveUploadedImage({ ...input, data: Buffer.from("<svg/>") })
      ),
      expectHttpError(400)
    );
    assert.deepEqual(await fs.readdir(uploadDir), before);
  });
});
