import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { aiApi } from '../api';
import { AskAboutWork } from '../AskAboutWork';
import { ReadIn, useReadingLanguage } from '../ReadIn';

vi.mock('../api', () => ({ aiApi: { ask: vi.fn() } }));

afterEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe('Ask about this work', () => {
  it('asks a starter question, shows the answer, then offers its follow-ups', async () => {
    aiApi.ask.mockResolvedValueOnce({ answer: 'Look at the foam.', followUps: ['Who made it?'] });
    render(<AskAboutWork artworkId="a1" />);

    fireEvent.click(screen.getByRole('button', { name: 'What should I notice first?' }));
    expect(await screen.findByText('Look at the foam.')).toBeInTheDocument();
    expect(aiApi.ask).toHaveBeenCalledWith('a1', 'What should I notice first?', []);
    expect(screen.getByRole('button', { name: 'Who made it?' })).toBeInTheDocument();

    // the next question carries the conversation so far
    aiApi.ask.mockResolvedValueOnce({ answer: 'Hokusai.', followUps: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Who made it?' }));
    await screen.findByText('Hokusai.');
    expect(aiApi.ask).toHaveBeenLastCalledWith('a1', 'Who made it?', [
      { role: 'collector', text: 'What should I notice first?' },
      { role: 'guide', text: 'Look at the foam.' },
    ]);
  });

  it('keeps the question and explains when the AI fails', async () => {
    aiApi.ask.mockRejectedValueOnce(new Error('The AI is busy right now.'));
    render(<AskAboutWork artworkId="a1" />);
    const box = screen.getByLabelText('Your question about this work');
    fireEvent.change(box, { target: { value: 'Is it framed?' } });
    fireEvent.submit(box.closest('form'));

    expect(await screen.findByRole('alert')).toHaveTextContent('The AI is busy right now.');
    await waitFor(() => expect(box).toHaveValue('Is it framed?'));
    expect(screen.queryByText('Is it framed?', { selector: 'p' })).not.toBeInTheDocument();
  });
});

describe('Read it in', () => {
  it('remembers the chosen language, and ignores unknown ones', () => {
    const { result } = renderHook(() => useReadingLanguage());
    expect(result.current[0]).toBe('en');
    act(() => result.current[1]('hi'));
    expect(result.current[0]).toBe('hi');
    expect(window.localStorage.getItem('artbid_read_lang')).toBe('hi');
    act(() => result.current[1]('fr'));
    expect(result.current[0]).toBe('hi');
    expect(renderHook(() => useReadingLanguage()).result.current[0]).toBe('hi');
  });

  it('shows each language in its own script and says when it is translating', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ReadIn lang="hi" onChange={onChange} status="loading" />);
    expect(screen.getByRole('button', { name: 'हिन्दी' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Translating into Hindi…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(onChange).toHaveBeenCalledWith('ta');
    rerender(<ReadIn lang="hi" onChange={onChange} status="success" />);
    expect(screen.getByText('Translated by AI')).toBeInTheDocument();
    rerender(<ReadIn lang="en" onChange={onChange} status="success" />);
    expect(screen.queryByText('Translated by AI')).not.toBeInTheDocument();
  });
});
