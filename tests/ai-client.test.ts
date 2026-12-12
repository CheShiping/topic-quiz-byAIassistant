import { describe, expect, it } from "vitest";
import { extractJson } from "../server/services/ai-client";

describe("模型输出里的 JSON 提取", () => {
  it("整段就是 JSON", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("夹在说明文字中间", () => {
    expect(extractJson('好的，结果如下：{"a":2} 以上')).toEqual({ a: 2 });
  });

  it("带 Markdown 代码块", () => {
    expect(extractJson('```json\n{"a":3}\n```')).toEqual({ a: 3 });
  });

  it("完全不是 JSON 时报错", () => {
    expect(() => extractJson("模型拒答了")).toThrow();
  });
});
