import type { AnswerView, TableView } from "../lib/view.ts";

export function AnswerCards({ view, onAsk }: { view: AnswerView; onAsk: (q: string) => void }) {
  if (!view.summary && view.keyPoints.length === 0 && !view.table) {
    return (
      <section className="card fallback" role="alert">
        <h2>This answer couldn't be shown</h2>
        <p>The model returned data in an unexpected shape. Try asking again.</p>
      </section>
    );
  }

  return (
    <div className="answer">
      {view.summary && (
        <section className="card summary" aria-labelledby="summary-h">
          <h2 id="summary-h">Summary</h2>
          <p>{view.summary}</p>
        </section>
      )}

      {view.keyPoints.length > 0 && (
        <section aria-labelledby="points-h">
          <h2 id="points-h" className="section-title">Key points</h2>
          <ul className="points">
            {view.keyPoints.map((p, i) => (
              <li key={i} className="card point">
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.table && <Comparison table={view.table} />}

      {view.followUps.length > 0 && (
        <section className="card" aria-labelledby="follow-h">
          <h2 id="follow-h">Ask next</h2>
          <ul className="chips">
            {view.followUps.map((q) => (
              <li key={q}>
                <button type="button" className="chip" onClick={() => onAsk(q)}>
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.sources.length > 0 && (
        <section className="card sources" aria-labelledby="sources-h">
          <h2 id="sources-h">Sources</h2>
          <ol>
            {view.sources.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {view.problems.length > 0 && (
        <p className="note">Some parts of this answer were skipped because they were malformed: {view.problems.join(", ")}.</p>
      )}
    </div>
  );
}

function Comparison({ table }: { table: TableView }) {
  return (
    <section className="card" aria-labelledby="table-h">
      <h2 id="table-h">Comparison</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="table-h">
        <table>
          <thead>
            <tr>
              <th scope="col">{table.labelHeader}</th>
              {table.valueHeaders.map((h) => (
                <th key={h} scope="col">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                <th scope="row">{row.label}</th>
                {row.values.map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
