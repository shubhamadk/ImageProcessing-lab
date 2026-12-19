import { Link, useNavigate } from 'react-router-dom';
import { UNITS } from '../methods/units.ts';
import type { UnitId } from '../methods/types.ts';
import { SampleUploadBar } from '../ui/SampleUploadBar.tsx';
import styles from './HomePage.module.css';

const UNIT_METHOD_COUNTS: Record<UnitId, number> = {
  1: 3,
  2: 23,
  3: 11,
  4: 14,
  5: 13,
  6: 10,
  7: 4,
};

export function HomePage() {
  const navigate = useNavigate();

  return (
    <div className={styles.page}>
      <section className={styles.intro}>
        <div className={styles.introCopy}>
          <h1 className={styles.title}>Image Processing Lab</h1>
          <p className={styles.lead}>
            An interactive study workspace for CSC321. Pick a test image or upload your own, compare
            all 78 classical algorithms side by side, inspect pixel-level arithmetic, and follow the
            matching theory notes so you can explain every result and reproduce it by hand.
          </p>
          <div className={styles.actions}>
            <Link to="/lab" className={styles.primaryLink}>
              Open Lab workspace
            </Link>
            <Link to="/theory" className={styles.secondaryLink}>
              Browse theory notes
            </Link>
            <Link to="/practice" className={styles.secondaryLink}>
              Practice numericals
            </Link>
          </div>
        </div>

        <div className={styles.previewBox} aria-label="Sample images preview">
          <div className={styles.previewPair}>
            <img
              src={`${import.meta.env.BASE_URL}samples/strong-edges.png`}
              alt="Geometric shapes sample with crisp edges"
              className={styles.previewImg}
            />
            <img
              src={`${import.meta.env.BASE_URL}samples/periodic-noise.png`}
              alt="Periodic noise sample illustrating sinusoidal interference"
              className={styles.previewImg}
            />
          </div>
          <div className={styles.previewCaption}>
            <span>7 units · 78 algorithms</span>
            <span className="mono">100% in-browser</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="sample-heading">
        <h2 id="sample-heading" className={styles.sectionHeading}>
          Choose a sample image or upload your own
        </h2>
        <SampleUploadBar onSelected={() => navigate('/lab')} />
      </section>

      <section aria-labelledby="units-heading">
        <h2 id="units-heading" className={styles.sectionHeading}>
          Course units (CSC321)
        </h2>
        <div className={styles.unitGrid}>
          {UNITS.map((unit) => (
            <article key={unit.id} className={styles.unitCard}>
              <div className={styles.unitHeader}>
                <h3 className={styles.unitTitle}>{unit.title}</h3>
                <span className={styles.countBadge}>
                  {UNIT_METHOD_COUNTS[unit.id]} methods
                </span>
              </div>
              <p className={styles.unitDesc}>{unit.description}</p>
              <div className={styles.unitLinks}>
                <Link to={`/lab?unit=${unit.id}`}>Open in Lab</Link>
                <Link to={`/theory?unit=${unit.id}`}>Read theory</Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
