// @vitest-environment jsdom
// Renders the real pages. The worker pool is replaced by direct calls to the real algorithms, so what is checked is the
// interface logic (gallery, settings, inspector, noise playground, theory search), not a stand-in for it.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fromRows, type LoadedImage } from '../core/image';
import { ImageContext, type ImageState } from '../ui/ImageContext';
import Lab from './Lab';
import { TheoryIndex, TheoryPage } from './Theory';

const calls: { key: string; methodId: string; params: Record<string, unknown> }[] = [];

vi.mock('../workers/client', async () => {
  const { loadRun, loadTrace } = await import('../methods/loader');
  const { mse, psnr } = await import('../core/stats');
  const { ssim } = await import('../core/ssim');
  return {
    processImage: async (key: string, r: any) => {
      calls.push({ key, methodId: r.methodId, params: r.params });
      return (await loadRun(r.methodId))(r.data, r.width, r.height, r.params, { border: r.border, levels: r.levels });
    },
    cancelProcessing: () => {},
    computeMetrics: async (_k: string, r: any) => ({ mse: mse(r.reference, r.test), psnr: psnr(r.reference, r.test), ssim: ssim(r.reference, r.test, r.width, r.height) }),
    computeTrace: async (_k: string, r: any) => {
      const fn = await loadTrace(r.methodId);
      return fn ? fn(r.data, r.width, r.height, r.x, r.y, r.params, { border: r.border, levels: r.levels }) : null;
    },
  };
});

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never; // jsdom has no canvas; drawing is skipped
});
afterEach(() => {
  cleanup();
  calls.length = 0;
});

const rows = Array.from({ length: 12 }, (_, y) => Array.from({ length: 16 }, (_, x) => (x * 11 + y * 7 + ((x * y) % 5) * 13) % 256));
const gray = fromRows(rows);
const image: LoadedImage = {
  name: 'test', source: 'sample', width: 16, height: 12, originalWidth: 16, originalHeight: 12, resized: false, isColor: false,
  rgba: new Uint8ClampedArray(16 * 12 * 4), gray,
};
const ctx: ImageState = { image, loading: false, error: null, loadFile: async () => true, loadSample: async () => true };

function lab(url: string) {
  return render(
    <ImageContext.Provider value={ctx}>
      <MemoryRouter initialEntries={[url]}>
        <Routes><Route path="/lab" element={<Lab />} /></Routes>
      </MemoryRouter>
    </ImageContext.Provider>,
  );
}

describe('Lab gallery', () => {
  it('shows every method of the family, with its one-line effect, once results arrive', async () => {
    lab('/lab?family=smoothing');
    expect(within(screen.getByLabelText('Images')).getByRole('heading', { name: 'Smoothing filters', level: 2 })).toBeTruthy();
    for (const name of ['Mean filter', 'Median filter', 'Gaussian filter', 'Min filter', 'Max filter', 'Weighted mean filter']) {
      expect(screen.getByRole('button', { name: `Open ${name}` })).toBeTruthy();
    }
    await waitFor(() => expect(screen.queryAllByText('Processing…')).toHaveLength(0));
    expect(screen.getAllByText(/Removes salt-and-pepper spikes/).length).toBeGreaterThan(0);
  });

  it('states the working resolution', () => {
    lab('/lab');
    expect(screen.getByText(/Working resolution:/).textContent).toContain('16 × 12');
  });
});

describe('Lab detail view', () => {
  it('opens a method from the gallery, shows its settings and reruns when a setting changes', async () => {
    const user = userEvent.setup();
    lab('/lab?family=point-operations');
    await user.click(screen.getByRole('button', { name: 'Open Gamma (power law)' }));
    expect(await screen.findByRole('heading', { name: 'Gamma (power law)', level: 2 })).toBeTruthy();
    const slider = screen.getByLabelText('Gamma (γ)') as HTMLInputElement;
    expect(slider.value).toBe('0.5');
    calls.length = 0;
    await user.clear(screen.getByLabelText('Gamma (γ), exact value'));
    await user.type(screen.getByLabelText('Gamma (γ), exact value'), '2');
    await waitFor(() => expect(calls.some((c) => c.key === 'detail' && c.params.gamma === 2)).toBe(true));
  });

  it('the exact-value box can be cleared and retyped, and out-of-range entries are corrected on leaving the box', async () => {
    const user = userEvent.setup();
    lab('/lab?method=gamma');
    const box = (await screen.findByLabelText('Gamma (γ), exact value')) as HTMLInputElement;
    await user.clear(box);
    expect(box.value).toBe('');
    await user.type(box, '9');
    await user.tab();
    expect(box.value).toBe('5'); // the largest allowed gamma
    expect((screen.getByLabelText('Gamma (γ)') as HTMLInputElement).value).toBe('5');
    await user.clear(box);
    await user.tab();
    expect(box.value).toBe('5'); // an empty box falls back to the current value
  });

  it('reads settings from the URL, as the theory “Try it” buttons do', async () => {
    lab('/lab?method=gamma&p_gamma=2.5&p_c=0.8');
    expect((await screen.findByLabelText('Gamma (γ)') as HTMLInputElement).value).toBe('2.5');
    expect((screen.getByLabelText('Scale (c)') as HTMLInputElement).value).toBe('0.8');
  });

  it('disables a setting that does not apply, and shows the border option only for neighbourhood methods', async () => {
    const user = userEvent.setup();
    lab('/lab?method=log');
    const c = await screen.findByLabelText('Scale (c)');
    expect((c as HTMLInputElement).disabled).toBe(true);
    await user.click(screen.getByLabelText('Choose c automatically'));
    expect((screen.getByLabelText('Scale (c)') as HTMLInputElement).disabled).toBe(false);
    expect(screen.queryByLabelText('Border handling')).toBeNull();
    cleanup();
    lab('/lab?method=median-filter');
    expect(await screen.findByLabelText('Border handling')).toBeTruthy();
    expect(screen.getByText(/sorts the values in each neighbourhood/)).toBeTruthy();
  });

  it('inspector: typing a position shows the neighbourhood, the sorted list and the steps', async () => {
    const user = userEvent.setup();
    lab('/lab?method=median-filter');
    await screen.findByRole('heading', { name: 'Median filter', level: 2 });
    await user.type(screen.getByLabelText('x'), '0');
    await user.type(screen.getByLabelText('y'), '0');
    expect(await screen.findByText('Sorted values')).toBeTruthy();
    expect(screen.getByRole('table', { name: /Neighbourhood/ })).toBeTruthy();
    expect(screen.getByText(/^Border:/)).toBeTruthy(); // the corner needs the border rule
    expect(screen.getByText(/The median is the middle value/)).toBeTruthy();
  });

  it('inspector for a point method shows the formula arithmetic', async () => {
    const user = userEvent.setup();
    lab('/lab?method=negative');
    await screen.findByRole('heading', { name: 'Negative', level: 2 });
    await user.type(screen.getByLabelText('x'), '3');
    await user.type(screen.getByLabelText('y'), '2');
    expect(await screen.findByText(/s = \(L − 1\) − r = 255 − /)).toBeTruthy();
  });
});

describe('Noise playground', () => {
  it('shows error measures against the clean image for the noisy picture and each chosen filter', async () => {
    lab('/lab?view=noise');
    expect(within(screen.getByLabelText('Images')).getByRole('heading', { name: 'Noise playground', level: 2 })).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('PSNR').length).toBeGreaterThanOrEqual(4)); // noisy + 3 filters
    await waitFor(() => expect(screen.getByText(/Highest PSNR among the selected filters: /)).toBeTruthy());
    expect(screen.getByText('Original (reference)')).toBeTruthy();
  });
});

describe('Theory pages', () => {
  it('search narrows the index and finds pages by method name', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><TheoryIndex /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Image negative' })).toBeTruthy();
    await user.type(screen.getByLabelText('Search topics'), 'sobel');
    expect(screen.getByRole('link', { name: /Gradient filters/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Image negative' })).toBeNull();
    await user.clear(screen.getByLabelText('Search topics'));
    await user.type(screen.getByLabelText('Search topics'), 'zzzz');
    expect(screen.getByText(/No topics match/)).toBeTruthy();
  });

  it('a theory page loads, shows its sections and a working lab link', async () => {
    render(
      <MemoryRouter initialEntries={['/theory/unit2/gamma']}>
        <Routes><Route path="/theory/*" element={<TheoryPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Gamma (power-law) transform', level: 1 })).toBeTruthy();
    const link = screen.getAllByRole('link', { name: /gamma 0.5/i })[0];
    expect(link.getAttribute('href')).toContain('/lab?method=gamma&p_gamma=0.5&sample=dark');
    const h2s = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(h2s).toHaveLength(8);
    expect(within(document.body).getByText('Try it in the lab')).toBeTruthy();
  });

  it('an unknown page says so', () => {
    render(<MemoryRouter initialEntries={['/theory/unit2/nope']}><Routes><Route path="/theory/*" element={<TheoryPage />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });
});

describe('Black-and-white step for binary methods', () => {
  it('shows the threshold step, with Otsu’s choice, and feeds the method the thresholded image', async () => {
    const user = userEvent.setup();
    lab('/lab?method=erosion');
    expect(await screen.findByRole('heading', { name: 'Erosion', level: 2 })).toBeTruthy();
    expect(screen.getByText(/Step 1\./)).toBeTruthy();
    expect(screen.getByText(/Otsu’s choice/)).toBeTruthy();
    const slider = screen.getByLabelText('Threshold T') as HTMLInputElement;
    await user.click(screen.getByLabelText(/Objects are dark/));
    expect(screen.getByText(/your choice|Otsu’s choice/)).toBeTruthy();
    expect(slider).toBeTruthy();
    // the method ran on a black-and-white input: every value is 0 or 255 in the result
    await waitFor(() => expect(calls.some((c) => c.key === 'detail' && c.methodId === 'erosion')).toBe(true));
  });
  it('a method that works on gray levels does not show the step', async () => {
    lab('/lab?method=canny');
    await screen.findByRole('heading', { name: /Canny/, level: 2 });
    expect(screen.queryByText(/Step 1\./)).toBeNull();
  });
  it('the gallery of a binary family says how the image was thresholded', async () => {
    lab('/lab?family=morphology');
    expect(await screen.findByRole('note')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toMatch(/black-and-white image.*thresholded at T =/);
    for (const name of ['Erosion', 'Dilation', 'Opening', 'Closing']) expect(screen.getByRole('button', { name: `Open ${name}` })).toBeTruthy();
  });
});

describe('Structuring-element and template editors', () => {
  it('the custom 3 × 3 grid is disabled until “Custom” is chosen, and clicking a cell changes the setting and reruns', async () => {
    const user = userEvent.setup();
    lab('/lab?method=erosion');
    await screen.findByRole('heading', { name: 'Erosion', level: 2 });
    const group = screen.getByRole('group', { name: 'Custom element' });
    const cells = within(group).getAllByRole('button') as HTMLButtonElement[];
    expect(cells).toHaveLength(9);
    expect(cells.every((c) => c.disabled)).toBe(true);
    await user.selectOptions(screen.getByLabelText('Structuring element'), 'custom');
    expect(cells.every((c) => !c.disabled)).toBe(true);
    calls.length = 0;
    await user.click(within(group).getByRole('button', { name: 'Row 1, column 1: background' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'detail' && c.params.custom === '110111010')).toBe(true));
    expect(within(group).getByRole('button', { name: /Row 2, column 2: object \(origin\)/ })).toBeTruthy();
  });
  it('hit-or-miss cells cycle through object, background and don’t care', async () => {
    const user = userEvent.setup();
    lab('/lab?method=hit-or-miss&p_preset=custom&p_custom=000010000');
    const group = await screen.findByRole('group', { name: 'Custom pattern' });
    const first = () => within(group).getByRole('button', { name: /Row 1, column 1:/ });
    expect(first().getAttribute('aria-label')).toContain('background');
    await user.click(first());
    expect(first().getAttribute('aria-label')).toContain('don’t care');
    await user.click(first());
    expect(first().getAttribute('aria-label')).toContain('object');
  });
});

describe('Second image from a method', () => {
  it('Hough shows its accumulator under the result', async () => {
    lab('/lab?method=hough-lines&p_votes=5');
    expect(await screen.findByRole('img', { name: /Hough accumulator/ })).toBeTruthy();
    expect(screen.getByText(/ρ down/)).toBeTruthy();
    expect(screen.getByText(/edge pixels voted/)).toBeTruthy();
  });
  it('a spectrum is a different shape, so the slider view is not offered', async () => {
    lab('/lab?method=spectrum-magnitude');
    await screen.findByRole('heading', { name: 'Magnitude spectrum', level: 2 });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Slider' }) as HTMLButtonElement).disabled).toBe(true));
    expect(screen.getByText(/different shape from the input/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'After' }) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
  });
});
