import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerCards } from "../web/components/AnswerCards.tsx";
import { toAnswerView } from "../web/lib/view.ts";

const noop = () => {};

describe("AnswerCards", () => {
  it("renders each block of a valid answer", () => {
    const html = renderToStaticMarkup(
      <AnswerCards
        onAsk={noop}
        view={toAnswerView({
          summary: "Short summary.",
          keyPoints: [{ title: "Point one", text: "Detail." }],
          comparisonTable: { columns: ["Metric", "A", "B"], rows: [{ label: "Price", values: ["$1", "$2"] }] },
          followUpQuestions: ["What next?"],
          sources: [{ title: "Example", url: "https://example.com" }],
        })}
      />,
    );
    expect(html).toContain("Short summary.");
    expect(html).toContain("Point one");
    expect(html).toContain('<th scope="col">Metric</th>');
    expect(html).toContain('<th scope="row">Price</th>');
    expect(html).toContain("What next?");
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("shows the fallback card instead of crashing on broken output", () => {
    const html = renderToStaticMarkup(<AnswerCards onAsk={noop} view={toAnswerView({ nope: true })} />);
    expect(html).toContain("This answer couldn&#x27;t be shown");
  });

  it("escapes model text instead of rendering it as HTML", () => {
    const html = renderToStaticMarkup(
      <AnswerCards onAsk={noop} view={toAnswerView({ summary: "<img src=x onerror=alert(1)>", keyPoints: [] })} />,
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
