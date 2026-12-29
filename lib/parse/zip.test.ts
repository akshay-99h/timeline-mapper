import { describe, expect, it } from "vitest";

import { isZip, readZip } from "./zip";

// A ZIP containing two synthetic files: a stored GPX and a deflated health XML.
const SAMPLE_ZIP =
  "UEsDBBQAAAAAAOJqhF3Ka64FFwAAABcAAAAPAAAAdHJhY2tzL3dhbGsuZ3B4PGdweD5zYW1wbGUgdHJhY2s8L2dweD5QSwMEFAAAAAgA4mqEXRDPST8mAAAALQAAAB4AAABhcHBsZV9oZWFsdGhfZXhwb3J0L2V4cG9ydC54bWyz8UhNzCnJcEksSbSzCUpNzi9KUShLzClNtVUyMVLSt7PRR1IAAFBLAQIUAxQAAAAAAOJqhF3Ka64FFwAAABcAAAAPAAAAAAAAAAAAAACAAQAAAAB0cmFja3Mvd2Fsay5ncHhQSwECFAMUAAAACADiaoRdEM9JPyYAAAAtAAAAHgAAAAAAAAAAAAAAgAFEAAAAYXBwbGVfaGVhbHRoX2V4cG9ydC9leHBvcnQueG1sUEsFBgAAAAACAAIAiQAAAKYAAAAAAA==";

describe("ZIP entries", () => {
  it("reads stored data and streams deflated data", async () => {
    const archive = Uint8Array.from(Buffer.from(SAMPLE_ZIP, "base64")).buffer;
    expect(isZip(archive)).toBe(true);

    const [track, health] = readZip(archive);
    expect(track.name).toBe("tracks/walk.gpx");
    expect(new TextDecoder().decode(await track.read())).toBe("<gpx>sample track</gpx>");
    expect(health.name).toBe("apple_health_export/export.xml");
    expect(await new Response(health.stream()).text()).toBe('<HealthData><Record value="42"/></HealthData>');
  });
});
