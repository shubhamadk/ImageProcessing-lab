// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fromRows } from '../core/image';
import { CodingLab, parseSymbols } from './CodingLab';

afterEach(cleanup);

describe('parseSymbols', () => {
  it('reads symbols and weights in several layouts', () => {
    expect(parseSymbols('a 0.5\nb, 0.25\nc: 0.25')).toEqual({ symbols: [{ symbol: 'a', weight: 0.5 }, { symbol: 'b', weight: 0.25 }, { symbol: 'c', weight: 0.25 }] });
  });
  it('explains what is wrong', () => {
    expect(parseSymbols('a 0.5\nb')).toMatchObject({ error: expect.stringContaining('Line 2') });
    expect(parseSymbols('a 0.5\nb x')).toMatchObject({ error: expect.stringContaining('not a non-negative number') });
    expect(parseSymbols('a 1\na 2')).toMatchObject({ error: expect.stringContaining('twice') });
    expect(parseSymbols('a 1')).toMatchObject({ error: expect.stringContaining('at least two') });
  });
});

describe('Coding lab', () => {
  const img = fromRows(Array.from({ length: 8 }, (_, y) => Array.from({ length: 16 }, (_, x) => (x < 8 ? 10 : 200) + (y % 2))));
  it('shows entropy, Huffman length and compression for the image, and the textbook symbol table', () => {
    render(<CodingLab image={img} />);
    expect(screen.getByText('Pixels (M × N)').nextSibling?.textContent).toBe('128');
    expect(screen.getByText('Distinct gray levels used').nextSibling?.textContent).toBe('4');
    // four levels, each with probability 1/4: entropy 2 bits, Huffman length 2 bits, C = 4
    expect(screen.getAllByText(/Entropy H/, { selector: 'dt' })[0].nextSibling?.textContent).toContain('2.000 bits per pixel');
    expect(screen.getByText(/Compression ratio C = 8/).nextSibling?.textContent).toContain('4.00 : 1');
    expect(screen.getAllByText('2.200 bits per symbol').length).toBeGreaterThan(0); // the default a1…a6 table
  });
  it('recomputes for a new table and reports mistakes', async () => {
    const user = userEvent.setup();
    render(<CodingLab image={img} />);
    const box = screen.getByLabelText('Symbols and weights');
    await user.clear(box);
    await user.type(box, 'x 1{enter}y 1');
    expect(screen.getAllByText('1.000 bits per symbol').length).toBeGreaterThan(0);
    await user.clear(box);
    await user.type(box, 'x 1');
    expect((await screen.findByRole('alert')).textContent).toContain('at least two');
  });
  it('encodes a message and flags unknown symbols', async () => {
    const user = userEvent.setup();
    render(<CodingLab image={img} />);
    const msg = screen.getByLabelText(/Encode a message/);
    await user.clear(msg);
    await user.type(msg, 'a1 a2 zz');
    expect(screen.getByText(/⟨zz\?⟩/)).toBeTruthy();
  });
});
