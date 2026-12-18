import { fmt } from '../core/trace';
import styles from './MatrixTable.module.css';

/** Small numeric grid in a monospace font. Used by the pixel inspector and by theory pages. */
export function MatrixTable({ rows, caption, centre = false, label }: { rows: number[][]; caption?: string; centre?: boolean; label?: string }) {
  const cy = rows.length >> 1;
  const cx = (rows[0]?.length ?? 0) >> 1;
  return (
    <div className={styles.wrap}>
      <table className={styles.table} aria-label={label ?? caption}>
        {caption && <caption>{caption}</caption>}
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} className={centre && i === cy && j === cx ? styles.centre : undefined}>{fmt(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
