import { after, before, describe, it } from 'node:test';
import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import express from 'express';
import { imageExtensionForMime } from './image-types';
import { applyUploadHeaders } from './upload-headers';

describe('imageExtensionForMime', () => {
  it('maps accepted image types to a fixed extension', () => {
    assert.strictEqual(imageExtensionForMime('image/jpeg'), '.jpg');
    assert.strictEqual(imageExtensionForMime('IMAGE/PNG'), '.png');
    assert.strictEqual(imageExtensionForMime('image/webp'), '.webp');
  });

  it('refuses SVG, HTML and unknown types', () => {
    assert.strictEqual(imageExtensionForMime('image/svg+xml'), null);
    assert.strictEqual(imageExtensionForMime('text/html'), null);
    assert.strictEqual(imageExtensionForMime('image/x-anything'), null);
    assert.strictEqual(imageExtensionForMime(undefined), null);
  });
});

describe('applyUploadHeaders on a real static server', () => {
  let server: http.Server;
  let baseUrl = '';
  let dir = '';

  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'toza-uploads-'));
    for (const name of ['photo.png', 'old.jpeg', 'page.html', 'image.svg', 'noext']) {
      fs.writeFileSync(path.join(dir, name), '<script>alert(1)</script>');
    }
    const app = express();
    app.use('/uploads', express.static(dir, { setHeaders: (res, filePath) => applyUploadHeaders(res, filePath) }));
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('serves an image inline with nosniff and a script-blocking CSP', async () => {
    const res = await fetch(`${baseUrl}/uploads/photo.png`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('content-type'), 'image/png');
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    assert.strictEqual(res.headers.get('content-disposition'), null);
  });

  it('still serves older .jpeg uploads inline', async () => {
    const res = await fetch(`${baseUrl}/uploads/old.jpeg`);
    assert.strictEqual(res.headers.get('content-type'), 'image/jpeg');
  });

  it('sends HTML, SVG and extension-less files as downloads, never as pages', async () => {
    for (const name of ['page.html', 'image.svg', 'noext']) {
      const res = await fetch(`${baseUrl}/uploads/${name}`);
      assert.strictEqual(res.headers.get('content-type'), 'application/octet-stream', name);
      assert.strictEqual(res.headers.get('content-disposition'), 'attachment', name);
      assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff', name);
    }
  });
});
