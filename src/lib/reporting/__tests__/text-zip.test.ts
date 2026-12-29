import { describe, expect, it } from "vitest";
import { createTextZip } from "../text-zip";

describe("createTextZip", () => {
  it("writes UTF-8 entries and a central directory", async () => {
    const blob = createTextZip([{ name: "notes/hello.md", content: "Hello 🌍" }]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const nameLength = view.getUint16(26, true);
    const size = view.getUint32(18, true);
    const decoder = new TextDecoder();
    expect(decoder.decode(bytes.slice(30, 30 + nameLength))).toBe("notes/hello.md");
    expect(decoder.decode(bytes.slice(30 + nameLength, 30 + nameLength + size))).toBe("Hello 🌍");
    const directory = 30 + nameLength + size;
    expect(view.getUint32(directory, true)).toBe(0x02014b50);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint32(bytes.length - 6, true)).toBe(directory);
  });
  it("supports empty archives", async () => {
    const bytes = new Uint8Array(await createTextZip([]).arrayBuffer());
    expect(bytes.length).toBe(22);
    expect(new DataView(bytes.buffer).getUint32(0, true)).toBe(0x06054b50);
  });
});
