import { useState } from 'react';
import { KatexBlock } from '../ui/KatexBlock.tsx';
import styles from './PracticePage.module.css';

interface NumericalProblem {
  readonly id: string;
  readonly unit: number;
  readonly title: string;
  readonly prompt: string;
  readonly answerSummary: string;
  readonly solutionSteps: readonly string[];
  readonly formula?: string;
}

interface QuizQuestion {
  readonly id: string;
  readonly unit: number;
  readonly question: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
  readonly explanation: string;
}

const NUMERICAL_PROBLEMS: readonly NumericalProblem[] = [
  {
    id: 'num-u1-dist',
    unit: 1,
    title: 'Pixel distances (D_e, D₄, D₈)',
    prompt: 'Compute the Euclidean (D_e), City-block (D₄), and Chessboard (D₈) distances between pixels p = (2, 3) and q = (7, 15).',
    formula: 'D_e = \\sqrt{(7-2)^2 + (15-3)^2}, \\quad D_4 = |7-2| + |15-3|, \\quad D_8 = \\max(|7-2|, |15-3|)',
    answerSummary: 'D_e = 13, D₄ = 17, D₈ = 12',
    solutionSteps: [
      'Δx = |7 - 2| = 5 and Δy = |15 - 3| = 12.',
      'Euclidean: sqrt(5² + 12²) = sqrt(25 + 144) = sqrt(169) = 13.',
      'City-block (D₄): 5 + 12 = 17.',
      'Chessboard (D₈): max(5, 12) = 12.',
    ],
  },
  {
    id: 'num-u2-he',
    unit: 2,
    title: '3-bit histogram equalization',
    prompt: 'A 4×4 (16-pixel) 3-bit image (L = 8) has counts n₀=2, n₁=4, n₂=6, n₃=4 (all higher levels 0). Find the equalized output levels s_k.',
    formula: 's_k = \\operatorname{round}\\!\\left((L - 1) \\sum_{j=0}^{k} \\frac{n_j}{16}\\right)',
    answerSummary: 's₀ = 1, s₁ = 3, s₂ = 5, s₃ = 7',
    solutionSteps: [
      'PDFs: p₀ = 2/16 = 0.125, p₁ = 4/16 = 0.25, p₂ = 6/16 = 0.375, p₃ = 4/16 = 0.25.',
      'CDFs: c₀ = 0.125, c₁ = 0.375, c₂ = 0.750, c₃ = 1.000.',
      'Multiply by (L - 1) = 7: 0.875 → 1, 2.625 → 3, 5.250 → 5, 7.000 → 7.',
    ],
  },
  {
    id: 'num-u2-spatial',
    unit: 2,
    title: '3×3 Median vs Mean on an impulse',
    prompt: 'Given the 3×3 patch [40, 42, 41; 39, 250, 43; 38, 44, 41], compare the center output of Mean 3×3 and Median 3×3.',
    answerSummary: 'Mean ≈ 64.2 (rounded 64), Median = 41',
    solutionSteps: [
      'Sum of all 9 pixels = 40+42+41+39+250+43+38+44+41 = 578.',
      'Mean = 578 / 9 ≈ 64.22 → 64 (pulled strongly upward by the 250 salt spike).',
      'Sorted ascending: [38, 39, 40, 41, 41, 42, 43, 44, 250].',
      'Median (index 4, 5th element) = 41 (outlier completely rejected).',
    ],
  },
  {
    id: 'num-u3-butterworth',
    unit: 3,
    title: 'Butterworth vs Gaussian LPF attenuation',
    prompt: 'With cutoff D₀ = 15 pixels, compute H(u, v) at distance D = 30 for Butterworth LPF (n = 2) and Gaussian LPF.',
    formula: 'H_B = \\frac{1}{1 + (D/D_0)^{2n}}, \\quad H_G = e^{-D^2/(2D_0^2)}',
    answerSummary: 'Butterworth H_B ≈ 0.059, Gaussian H_G ≈ 0.135',
    solutionSteps: [
      'Ratio D / D₀ = 30 / 15 = 2.',
      'Butterworth (n = 2): 1 / (1 + 2⁴) = 1 / 17 ≈ 0.0588.',
      'Gaussian: exp(-4 / 2) = exp(-2) ≈ 0.1353.',
    ],
  },
  {
    id: 'num-u4-huffman',
    unit: 4,
    title: 'Entropy, Huffman length & compression ratio',
    prompt: 'An 8-bit image contains 4 symbols with probabilities p = [0.50, 0.25, 0.125, 0.125]. Compute entropy H, Huffman L_avg, CR, and redundancy R_D.',
    formula: 'H = -\\sum p_i \\log_2 p_i, \\quad CR = \\frac{8}{L_{\\text{avg}}}, \\quad R_D = 1 - \\frac{1}{CR}',
    answerSummary: 'H = 1.75 bpp, L_avg = 1.75 bpp, CR ≈ 4.57 : 1, R_D ≈ 78.1%',
    solutionSteps: [
      'H = -(0.5×(-1) + 0.25×(-2) + 2×0.125×(-3)) = 0.5 + 0.5 + 0.75 = 1.75 bits/pixel.',
      'Huffman code lengths: [1, 2, 3, 3], giving L_avg = 0.5(1) + 0.25(2) + 0.25(3) = 1.75 bpp.',
      'CR = 8 / 1.75 ≈ 4.57 : 1.',
      'Redundancy R_D = 1 - 1/4.571 = 78.125%.',
    ],
  },
  {
    id: 'num-u6-otsu',
    unit: 6,
    title: 'Otsu between-class variance',
    prompt: 'At threshold t, class 0 has ω₀ = 0.4, μ₀ = 30 and class 1 has ω₁ = 0.6, μ₁ = 180. Compute σ_B²(t).',
    formula: '\\sigma_B^2(t) = \\omega_0 \\omega_1 (\\mu_0 - \\mu_1)^2',
    answerSummary: 'σ_B²(t) = 5400',
    solutionSteps: [
      'μ₀ - μ₁ = 30 - 180 = -150, squared = 22,500.',
      'ω₀ × ω₁ = 0.4 × 0.6 = 0.24.',
      'σ_B²(t) = 0.24 × 22,500 = 5,400.',
    ],
  },
  {
    id: 'num-u7-chain',
    unit: 7,
    title: '4-direction chain code, first difference & shape number',
    prompt: 'Find the circular first difference and shape number of the 4-direction chain code 0 0 3 2 2 1.',
    answerSummary: 'First difference: 3 0 3 3 0 3, Shape number: 0 3 3 0 3 3',
    solutionSteps: [
      'Circular transitions (cur - prev) mod 4 starting from last → first:',
      '1→0: 3, 0→0: 0, 0→3: 3, 3→2: 3, 2→2: 0, 2→1: 3.',
      'First difference = 3 0 3 3 0 3.',
      'Rotate cyclically to smallest numerical value: 0 3 3 0 3 3.',
    ],
  },
];

const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 'q1',
    unit: 1,
    question: 'Reducing an image from 8 bits/pixel to 2 bits/pixel primarily introduces which artifact?',
    options: ['Checkerboard aliasing', 'False contouring (banding)', 'Gibbs ringing', 'Salt-and-pepper noise'],
    correctIndex: 1,
    explanation: 'Reducing intensity resolution (gray levels L = 2^k) turns smooth gradients into flat plateaus separated by visible contour ridges.',
  },
  {
    id: 'q2',
    unit: 2,
    question: 'Which filter removes salt-and-pepper impulse noise best while preserving sharp step edges?',
    options: ['Box mean filter', 'Gaussian filter', 'Median filter', 'Laplacian filter'],
    correctIndex: 2,
    explanation: 'Median filtering rejects extreme 0/255 outliers completely via rank sorting instead of averaging them into neighbours.',
  },
  {
    id: 'q3',
    unit: 3,
    question: 'Which frequency-domain low-pass filter produces strictly zero spatial ringing?',
    options: ['Ideal LPF', 'Butterworth LPF (n=6)', 'Gaussian LPF', 'Rectangular notch filter'],
    correctIndex: 2,
    explanation: 'The inverse Fourier transform of a Gaussian is another strictly positive Gaussian with no oscillating sidelobes.',
  },
  {
    id: 'q4',
    unit: 4,
    question: 'A contraharmonic mean filter with order Q > 0 is designed to eliminate which type of noise?',
    options: ['Salt noise (255)', 'Pepper noise (0)', 'Periodic stripes', 'Quantization banding'],
    correctIndex: 1,
    explanation: 'Positive Q weights bright pixels higher so 0-valued pepper spikes vanish; negative Q eliminates bright salt spikes.',
  },
  {
    id: 'q5',
    unit: 5,
    question: 'Morphological opening (A ∘ B) is defined as:',
    options: ['Dilation followed by erosion', 'Erosion followed by dilation', 'A minus erosion of A', 'Union of 4 hit-or-miss passes'],
    correctIndex: 1,
    explanation: 'Opening performs erosion first to remove small specks/protrusions, then dilation to restore the main object sizes.',
  },
  {
    id: 'q6',
    unit: 6,
    question: 'Which thresholding method handles uneven lighting or strong page shadows best?',
    options: ['Otsu global thresholding', 'Iterative global thresholding', 'Adaptive local thresholding', 'Single fixed threshold T = 128'],
    correctIndex: 2,
    explanation: 'Adaptive thresholding compares each pixel to its own local neighbourhood mean minus C, tracking smooth illumination shifts.',
  },
  {
    id: 'q7',
    unit: 7,
    question: 'Taking the circular first difference of a Freeman chain code makes the representation invariant to:',
    options: ['90° grid rotations', 'Scaling by 2×', 'Heavy Gaussian noise', 'Non-rigid shearing'],
    correctIndex: 0,
    explanation: 'First difference encodes relative direction changes rather than absolute orientations; rotating it cyclically to minimum magnitude normalizes the starting point.',
  },
];

export function PracticePage() {
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = QUIZ_QUESTIONS.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex,
  ).length;

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Practice &amp; exam numericals</h1>
        <p className={styles.subtitle}>
          Work each numerical by hand first, then reveal the step-by-step calculation. All numbers are fresh practice sets covering CSC321 Units 1–7.
        </p>
      </header>

      <section aria-labelledby="quiz-heading" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 id="quiz-heading" className={styles.sectionTitle}>Concept check quiz</h2>
          <span className={styles.scoreBadge}>
            Score: {correctCount} / {QUIZ_QUESTIONS.length} ({answeredCount} answered)
          </span>
        </div>

        {QUIZ_QUESTIONS.map((q, idx) => {
          const picked = selectedAnswers[q.id];
          const isAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;
          return (
            <article key={q.id} className={styles.card}>
              <div className={styles.questionText}>
                <span className={styles.questionTag}>Q{idx + 1} · Unit {q.unit}</span>
                {q.question}
              </div>
              <div className={styles.options}>
                {q.options.map((opt, oi) => {
                  const chosen = picked === oi;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      className={chosen ? `${styles.optionBtn} ${styles.optionSelected}` : styles.optionBtn}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {isAnswered ? (
                <p className={isCorrect ? styles.feedbackCorrect : styles.feedbackWrong}>
                  <strong>{isCorrect ? 'Correct.' : 'Not quite.'}</strong> {q.explanation}
                </p>
              ) : null}
            </article>
          );
        })}
      </section>

      <section aria-labelledby="num-heading" className={styles.section}>
        <h2 id="num-heading" className={styles.sectionTitle}>Worked numerical problems</h2>

        {NUMERICAL_PROBLEMS.map((p) => {
          const open = Boolean(revealedSolutions[p.id]);
          return (
            <article key={p.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <strong style={{ fontSize: '15px' }}>
                  Unit {p.unit}: {p.title}
                </strong>
                <button
                  type="button"
                  onClick={() => setRevealedSolutions((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                  className={open ? `${styles.toggleBtn} ${styles.toggleBtnOpen}` : styles.toggleBtn}
                >
                  {open ? 'Hide worked solution' : 'Show worked solution'}
                </button>
              </div>
              <p className={styles.promptText}>{p.prompt}</p>
              {open ? (
                <div className={styles.solutionBox}>
                  {p.formula ? <KatexBlock latex={p.formula} displayMode /> : null}
                  <ol className={styles.stepsList}>
                    {p.solutionSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <p className={styles.finalAnswer}>
                    <strong>Final answer:</strong> <code className="mono">{p.answerSummary}</code>
                  </p>
                </div>
              ) : null}
            </article>
          );
        })}
      </section>
    </div>
  );
}
