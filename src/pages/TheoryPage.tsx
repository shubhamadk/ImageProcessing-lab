import { useEffect, useId, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { UNITS } from '../methods/units.ts';
import { MDX_COMPONENTS } from '../theory/components.tsx';
import { findTheoryById, THEORY_ENTRIES } from '../theory/index.ts';
import styles from './TheoryPage.module.css';

export function TheoryPage() {
  const { topicId } = useParams<{ topicId?: string }>();
  const [searchParams] = useSearchParams();
  const unitFilter = searchParams.get('unit');
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [LoadedMdx, setLoadedMdx] = useState<
    ComponentType<{ components?: Record<string, ComponentType<any>> }> | null
  >(null);

  const selectedEntry = useMemo(() => {
    if (topicId) {
      return findTheoryById(topicId);
    }
    if (unitFilter) {
      return THEORY_ENTRIES.find((e) => String(e.unit) === unitFilter) ?? THEORY_ENTRIES[0];
    }
    return THEORY_ENTRIES[0];
  }, [topicId, unitFilter]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return THEORY_ENTRIES.filter((entry) => {
      if (unitFilter && entry.unit !== 0 && String(entry.unit) !== unitFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, unitFilter]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedEntry) {
      setLoadedMdx(null);
      return;
    }
    void selectedEntry.load().then((mod) => {
      if (!cancelled) {
        setLoadedMdx(() => mod.default);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedEntry]);

  const groupedByUnit = useMemo(() => {
    const reference = filteredEntries.filter((e) => e.unit === 0);
    const units = UNITS.map((u) => ({
      unit: u,
      entries: filteredEntries.filter((e) => e.unit === u.id),
    })).filter((g) => g.entries.length > 0);
    return { reference, units };
  }, [filteredEntries]);

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="Theory index">
        <div>
          <label htmlFor={searchId} style={{ display: 'block', fontSize: '13px', marginBottom: '4px' }}>
            Search theory topics
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. gamma, median, Sobel"
            className={styles.searchInput}
          />
        </div>

        {groupedByUnit.units.map(({ unit, entries }) => (
          <div key={unit.id}>
            <h2 style={{ fontSize: '13.5px', margin: '0 0 4px 0', color: 'var(--text-muted)' }}>
              Unit {unit.id}: {unit.shortTitle}
            </h2>
            {entries.map((entry) => {
              const isActive = selectedEntry?.id === entry.id;
              return (
                <Link
                  key={entry.id}
                  to={`/theory/${entry.id}`}
                  className={
                    isActive ? `${styles.topicLink} ${styles.topicLinkActive}` : styles.topicLink
                  }
                >
                  {entry.title}
                </Link>
              );
            })}
          </div>
        ))}

        {groupedByUnit.reference.length > 0 ? (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
            <h2 style={{ fontSize: '13.5px', margin: '0 0 4px 0', color: 'var(--text-muted)' }}>
              Comparisons &amp; reference
            </h2>
            {groupedByUnit.reference.map((entry) => {
              const isActive = selectedEntry?.id === entry.id;
              return (
                <Link
                  key={entry.id}
                  to={`/theory/${entry.id}`}
                  className={
                    isActive ? `${styles.topicLink} ${styles.topicLinkActive}` : styles.topicLink
                  }
                >
                  {entry.title}
                </Link>
              );
            })}
          </div>
        ) : null}

        {filteredEntries.length === 0 ? (
          <p className={styles.unitSummary}>No matching theory pages found.</p>
        ) : null}
      </aside>

      <section className={styles.articleCard} aria-label="Theory content">
        {selectedEntry ? (
          LoadedMdx ? (
            <article className="theory-prose">
              <LoadedMdx components={MDX_COMPONENTS} />
            </article>
          ) : (
            <p>Loading theory page…</p>
          )
        ) : (
          <div>
            <h1>Topic not found</h1>
            <p>
              No theory page matches <code>{topicId}</code>.{' '}
              <Link to="/theory/conventions">Return to Lab conventions</Link>.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
