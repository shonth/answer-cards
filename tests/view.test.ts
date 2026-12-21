import { describe, expect, it } from "vitest";
import { normalizeTable, safeHref, toAnswerView } from "../web/lib/view.ts";

const good = {
  summary: "Two companies, two strategies.",
  keyPoints: [{ title: "Cloud", text: "Microsoft leans on Azure." }],
  comparisonTable: {
    columns: ["Metric", "Apple", "Microsoft"],
    rows: [{ label: "Revenue mix", values: ["Hardware", "Cloud"] }],
  },
  followUpQuestions: ["How do their margins compare?"],
  sources: [{ title: "Apple IR", url: "https://investor.apple.com" }],
};

describe("safeHref", () => {
  it("allows http and https", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("http://example.com/")).toBe("http://example.com/");
  });

  it("blocks javascript:, data: and junk", () => {
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,<script>")).toBeUndefined();
    expect(safeHref("not a url")).toBeUndefined();
  });
});

describe("normalizeTable", () => {
  it("uses the first column as the row-label header", () => {
    const t = normalizeTable(good.comparisonTable)!;
    expect(t.labelHeader).toBe("Metric");
    expect(t.valueHeaders).toEqual(["Apple", "Microsoft"]);
  });

  it("pads short rows and trims long ones to the column count", () => {
    const t = normalizeTable({
      columns: ["Metric", "A", "B"],
      rows: [
        { label: "short", values: ["1"] },
        { label: "long", values: ["1", "2", "3"] },
      ],
    })!;
    expect(t.rows[0].values).toEqual(["1", "—"]);
    expect(t.rows[1].values).toEqual(["1", "2"]);
  });

  it("returns nothing for a table with no value columns", () => {
    expect(normalizeTable({ columns: ["Metric"], rows: [{ label: "x", values: [] }] })).toBeUndefined();
  });
});

describe("toAnswerView", () => {
  it("maps a valid answer with no problems", () => {
    const v = toAnswerView(good);
    expect(v.problems).toEqual([]);
    expect(v.summary).toBe(good.summary);
    expect(v.table?.rows).toHaveLength(1);
    expect(v.sources).toEqual([{ title: "Apple IR", href: "https://investor.apple.com/" }]);
  });

  it("keeps the good parts and reports the broken ones", () => {
    const v = toAnswerView({
      ...good,
      keyPoints: [{ title: "ok", text: "fine" }, { title: 42 }],
      comparisonTable: { columns: "oops" },
      sources: [{ title: "bad", url: "javascript:alert(1)" }],
    });
    expect(v.summary).toBe(good.summary);
    expect(v.keyPoints).toHaveLength(1);
    expect(v.table).toBeUndefined();
    expect(v.sources).toEqual([]);
    expect(v.problems).toEqual(["keyPoints", "comparisonTable", "sources"]);
  });

  it("does not throw on garbage", () => {
    for (const raw of [null, undefined, "text", 42, [], {}]) {
      const v = toAnswerView(raw);
      expect(v.summary).toBeUndefined();
      expect(v.keyPoints).toEqual([]);
    }
  });
});
