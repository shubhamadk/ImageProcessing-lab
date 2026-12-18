import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import 'katex/dist/katex.min.css';
import { methods } from '../methods';
import { glossary } from '../theory/glossary';
import { theoryEntries, type TheoryEntry } from '../theory';
import { loadTheoryPage } from '../theory/loader';
import { mdxComponents } from '../theory/components';
import { units } from '../data/units';
import styles from './Theory.module.css';

const norm = (s: string) => s.toLowerCase();

export function TheoryIndex() {
  const [query, setQuery] = useState('');
  const q = norm(query.trim());
  const match = (e: TheoryEntry) => !q || norm(e.title).includes(q) || e.keywords.some((k) => norm(k).includes(q)) || methods.some((m) => m.theoryId === e.id && norm(m.name).includes(q));
  const hits = theoryEntries.filter(match);
  const glossaryHit = !q || norm('glossary').includes(q) || glossary.some((g) => norm(g.term).includes(q));
  const byUnit = (n: number) => hits.filter((e) => e.kind === 'topic' && e.unit === n);
  const compare = hits.filter((e) => e.kind === 'compare');

  return (
    <div className={styles.layout}>
      <h1>Theory</h1>
      <p>Each page explains one topic in plain words, then gives the formula, a worked example you can check by hand, and a button that opens the method in the lab.</p>
      <label className={styles.search}>
        Search topics
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="For example: median, histogram, sobel" />
      </label>
      <p role="status" aria-live="polite" className={styles.muted}>{q ? `${hits.length + (glossaryHit ? 1 : 0)} result${hits.length + (glossaryHit ? 1 : 0) === 1 ? '' : 's'}` : ''}</p>

      {units.map((u) => {
        const list = byUnit(u.n);
        if (list.length === 0) return null;
        return (
          <section key={u.n} aria-labelledby={`u${u.n}`}>
            <h2 id={`u${u.n}`} className={styles.unitTitle}>Unit {u.n}: {u.title}</h2>
            <ul className={styles.list}>
              {list.map((e) => <li key={e.id}><Link to={`/theory/${e.id}`}>{e.title}</Link></li>)}
            </ul>
          </section>
        );
      })}
      {compare.length > 0 && (
        <section aria-labelledby="cmp">
          <h2 id="cmp" className={styles.unitTitle}>Comparisons</h2>
          <ul className={styles.list}>{compare.map((e) => <li key={e.id}><Link to={`/theory/${e.id}`}>{e.title}</Link></li>)}</ul>
        </section>
      )}
      {glossaryHit && (
        <section aria-labelledby="gl">
          <h2 id="gl" className={styles.unitTitle}>Reference</h2>
          <ul className={styles.list}><li><Link to="/theory/glossary">Glossary</Link></li></ul>
        </section>
      )}
      {q && hits.length === 0 && !glossaryHit && <p>No topics match “{query}”. Units that are not built yet have no theory pages.</p>}
    </div>
  );
}

export function Glossary() {
  return (
    <div className={styles.layout}>
      <p className={styles.crumbs}><Link to="/theory">Theory</Link> / Glossary</p>
      <h1>Glossary</h1>
      <dl className={styles.glossary}>
        {glossary.map((g) => (
          <div key={g.term}><dt>{g.term}</dt><dd>{g.definition}</dd></div>
        ))}
      </dl>
    </div>
  );
}

export function TheoryPage() {
  const { '*': splat } = useParams();
  const id = splat ?? '';
  const entry = theoryEntries.find((e) => e.id === id);
  const Content = useMemo(() => (entry ? lazy(() => loadTheoryPage(id)) : null), [entry, id]);
  const siblings = entry ? theoryEntries.filter((e) => e.kind === entry.kind && e.unit === entry.unit) : [];
  const i = entry ? siblings.indexOf(entry) : -1;

  if (id === 'glossary') return <Glossary />;
  if (!entry || !Content) {
    return (
      <div className={styles.layout}>
        <h1>Page not found</h1>
        <p>There is no theory page called “{id}”. <Link to="/theory">Back to the theory index</Link>.</p>
      </div>
    );
  }
  return (
    <div className={styles.layout}>
      <p className={styles.crumbs}><Link to="/theory">Theory</Link> / {entry.kind === 'compare' ? 'Comparisons' : `Unit ${entry.unit}`}</p>
      <article className={styles.article}>
        <Suspense fallback={<p>Loading…</p>}>
          <Content components={mdxComponents} />
        </Suspense>
      </article>
      <nav className={styles.nav} aria-label="More pages">
        <span>{i > 0 && <Link to={`/theory/${siblings[i - 1].id}`}>← {siblings[i - 1].title}</Link>}</span>
        <span>{i < siblings.length - 1 && <Link to={`/theory/${siblings[i + 1].id}`}>{siblings[i + 1].title} →</Link>}</span>
      </nav>
    </div>
  );
}
