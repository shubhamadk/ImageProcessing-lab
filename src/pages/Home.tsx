import { Link, useNavigate } from 'react-router-dom';
import { units } from '../data/units';
import { SamplePicker, UploadZone } from '../ui/ImagePicker';
import styles from './Page.module.css';

export default function Home() {
  const navigate = useNavigate();
  const toLab = () => navigate('/lab');
  return (
    <div className={styles.page}>
      <h1>Image Processing Lab</h1>
      <p className={styles.lead}>
        Pick an image, apply a method, and see what it does next to the original. Each method comes with the formula, the settings and what to
        expect, so you can explain the result and repeat the calculation by hand.
      </p>
      <p>Everything runs in your browser. Uploaded images never leave your device.</p>

      <section className={styles.section} aria-labelledby="start">
        <h2 id="start">Start with an image</h2>
        <UploadZone onLoaded={toLab} />
        <h3>Or use a sample</h3>
        <SamplePicker onLoaded={toLab} />
      </section>

      <section className={styles.section} aria-labelledby="units">
        <h2 id="units">Units</h2>
        <ul className={styles.units}>
          {units.map((u) => (
            <li key={u.n} className={styles.unit}>
              <h3>Unit {u.n}: {u.title}</h3>
              <p>{u.summary}</p>
              {u.available ? <Link to="/lab">Open in the lab</Link> : u.partial ? <span className={styles.unitOff}>{u.partial} <Link to="/lab?view=noise">Open the noise playground</Link></span> : <span className={styles.unitOff}>Not available yet</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
