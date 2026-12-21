import { describe, expect, it } from "vitest";
import { cleanAnswer, cleanText, countLeftovers, hasLeftovers } from "../server/clean.ts";

describe("cleanText", () => {
  it("removes numbered citation links that Google Search adds", () => {
    const text =
      "Apple rose 24.2% to $337.76[[1](https://www.google.com/url?sa=E&q=abc)][[2](https://www.google.com/url?q=x)], ahead of the S&P 500 [3].";
    expect(cleanText(text)).toBe("Apple rose 24.2% to $337.76, ahead of the S&P 500.");
  });

  it("keeps the words of a normal markdown link and drops the URL", () => {
    expect(cleanText("See [Apple's 10-K](https://investor.apple.com/10k) for details.")).toBe(
      "See Apple's 10-K for details.",
    );
  });

  it("removes bare URLs", () => {
    expect(cleanText("More at https://example.com/page today")).toBe("More at today");
  });

  it("leaves clean text alone", () => {
    const text = "Microsoft's revenue grew 19% year over year.";
    expect(cleanText(text)).toBe(text);
    expect(hasLeftovers(text)).toBe(false);
  });
});

describe("cleanAnswer", () => {
  it("cleans every text field and counts leftovers before cleaning", () => {
    const answer = {
      summary: "Summary [1](https://a.com)",
      keyPoints: [{ title: "Growth", text: "Fast [2](https://b.com)." }],
      comparisonTable: { columns: ["Metric", "A"], rows: [{ label: "P/E", values: ["30x [3]"] }] },
      followUpQuestions: ["What next?"],
    };
    expect(countLeftovers(answer)).toBe(3);
    const cleaned = cleanAnswer(answer);
    expect(countLeftovers(cleaned)).toBe(0);
    expect(cleaned.keyPoints[0].text).toBe("Fast.");
    expect(cleaned.comparisonTable?.rows[0].values[0]).toBe("30x");
  });
});
