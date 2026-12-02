import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n/index.js';
import BottomNav from '../components/dashboard/nav/BottomNav.jsx';
import CodeInput from '../components/auth/CodeInput.jsx';
import AmazonTicker from '../components/landing/AmazonTicker.jsx';

describe('BottomNav', () => {
  it('keeps the approved order: More, Push, Home, Deposit, Profile', () => {
    render(<MemoryRouter><BottomNav onMore={() => {}} /></MemoryRouter>);
    const labels = screen.getAllByRole('listitem').map((li) => li.textContent.trim());
    expect(labels).toEqual(['More', 'Push', 'Home', 'Deposit', 'Profile']);
  });
  it('More opens the drawer callback', () => {
    const onMore = vi.fn();
    render(<MemoryRouter><BottomNav onMore={onMore} /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('More'));
    expect(onMore).toHaveBeenCalled();
  });
});

describe('CodeInput', () => {
  let value; const onChange = (v) => { value = v; };
  beforeEach(() => { value = ''; });
  it('accepts a pasted 6-digit code', () => {
    render(<CodeInput value="" onChange={onChange} />);
    fireEvent.paste(screen.getByLabelText('Digit 1').parentElement, { clipboardData: { getData: () => '12-34 56' } });
    expect(value).toBe('123456');
  });
});

describe('AmazonTicker', () => {
  it('labels manually managed prices and hides when empty', () => {
    const { container, rerender } = render(<AmazonTicker ticker={{ visible: true, items: [] }} />);
    expect(container.textContent).toBe('');
    rerender(<AmazonTicker ticker={{ visible: true, items: [{ name: 'Echo Dot', category: 'Electronics', currentPrice: 49.99, previousPrice: 54.99, currency: 'USD', source: 'manual', updatedAt: new Date().toISOString() }] }} />);
    expect(screen.getByText(/Manually managed prices/)).toBeInTheDocument();
    expect(screen.getAllByText('Echo Dot').length).toBeGreaterThan(0);
  });
});
