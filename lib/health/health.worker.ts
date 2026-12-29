// Worker: streams export.xml (bare or inside export.zip) through the
// HealthScanner without ever holding the whole document in memory.

import { HealthScanner } from "./parser";
import { isZip, readZip } from "../parse/zip";

interface Msg {
  /** the File is transferred; Files are cheap to structured-clone (no copy) */
  file: File;
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
  try {
    const file = e.data.file;
    const scanner = new HealthScanner();
    const decoder = new TextDecoder();

    let stream: ReadableStream<Uint8Array> = file.stream();
    let size = file.size;
    if (file.name.toLowerCase().endsWith(".zip") || isZip(await file.slice(0, 4).arrayBuffer())) {
      // find export.xml inside the archive
      const buf = await file.arrayBuffer();
      const entries = readZip(buf);
      const entry = entries.find((en) => /(^|\/)export\.xml$/i.test(en.name));
      if (!entry) throw new Error("NO_EXPORT_XML");
      stream = entry.stream();
      size = entry.size;
    }

    const reader = stream.getReader();
    let done = 0;
    let lastReport = 0;
    try {
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        done += value.byteLength;
        scanner.push(decoder.decode(value, { stream: true }));
        if (size > 0 && (done - lastReport >= 8 * 1024 * 1024 || done === size)) {
          post({ progress: done / size });
          lastReport = done;
        }
      }
    } catch (err) {
      await reader.cancel().catch(() => {});
      throw err;
    } finally {
      reader.releaseLock();
    }
    scanner.push(decoder.decode());

    const data = scanner.finish();
    if (!data) throw new Error("NO_HEALTH_DATA");
    post({ ok: true, data });
  } catch (err) {
    post({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
