import { SAMPLE_IMAGES } from '../core/samples.ts';

export function AboutPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: '84ch' }}>
      <section
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: 'var(--space-5)',
        }}
      >
        <h1 style={{ marginTop: 0 }}>About Image Processing Lab</h1>
        <p>
          Image Processing Lab is a static, browser-only learning companion for university students
          taking Digital Image Processing (CSC321). Every algorithm runs client-side in TypeScript
          inside a Web Worker; uploaded images never leave your device.
        </p>

        <h2>Technical conventions</h2>
        <ul>
          <li>
            <strong>Grayscale conversion:</strong> <code>0.299R + 0.587G + 0.114B</code> (ITU-R BT.601).
          </li>
          <li>
            <strong>Colour enhancement:</strong> converts to grayscale by default, with an option to
            process luminance <code>Y</code> only while preserving <code>Cb</code> and <code>Cr</code>.
          </li>
          <li>
            <strong>Border handling:</strong> reflects without repeating the edge pixel by default (
            <code>reflect101</code>), with zero-padding and edge-replication options.
          </li>
          <li>
            <strong>Arithmetic &amp; clipping:</strong> intermediate operations use 64-bit floating
            point and clip to <code>0–255</code> only at the end.
          </li>
          <li>
            <strong>Upload limits:</strong> PNG, JPEG, and WebP files up to 25 MB are accepted and
            resized to at most 1024 px on the longest side for responsive browser processing.
          </li>
        </ul>

        <h2>References</h2>
        <ul>
          <li>CSC321 Digital Image Processing course syllabus and laboratory manual.</li>
          <li>Rafael C. Gonzalez and Richard E. Woods, <em>Digital Image Processing</em>.</li>
        </ul>
      </section>

      <section
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: 'var(--space-5)',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Sample image sources and licences</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          All built-in sample images are deterministic CC0 Public Domain fixtures generated for this
          project. The Lenna image is intentionally not used.
        </p>

        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '14px',
              textAlign: 'left',
            }}
          >
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '8px' }}>Sample</th>
                <th style={{ padding: '8px' }}>Category</th>
                <th style={{ padding: '8px' }}>Dimensions</th>
                <th style={{ padding: '8px' }}>Author / Source</th>
                <th style={{ padding: '8px' }}>Licence</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_IMAGES.map((img) => (
                <tr key={img.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px', fontWeight: 500 }}>{img.title}</td>
                  <td style={{ padding: '8px' }}>{img.category}</td>
                  <td style={{ padding: '8px', fontFamily: 'var(--font-mono)' }}>
                    {img.width}×{img.height}
                  </td>
                  <td style={{ padding: '8px' }}>
                    {img.author} — {img.source}
                  </td>
                  <td style={{ padding: '8px' }}>{img.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
