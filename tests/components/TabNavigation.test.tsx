/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Home from 'src/pages/index';

async function renderConditions() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ stationId: 'WPOW1' }),
  });
  render(<Home />);
  await screen.findByText('Station WPOW1');
  return user;
}

beforeEach(() => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Tab navigation integration', () => {
  it('renders the tab bar with all four tabs', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));

    render(<Home />);

    expect(screen.getByRole('tab', { name: 'Conditions' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Forecast' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'About' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Custom' })).toBeInTheDocument();
  });

  it('shows the conditions tab by default', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));

    render(<Home />);

    expect(screen.getByRole('tab', { name: 'Conditions' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('Fetching conditions…')).toBeInTheDocument();
  });

  it('switches to the About tab when clicked', async () => {
    const user = await renderConditions();

    await user.click(screen.getByRole('tab', { name: 'About' }));

    expect(screen.getByText('About WestPointWind')).toBeInTheDocument();
    expect(screen.queryByText('Wind Speed')).not.toBeInTheDocument();
  });

  it('switches to the Custom tab when clicked', async () => {
    const user = await renderConditions();

    await user.click(screen.getByRole('tab', { name: 'Custom' }));

    expect(screen.getByText('Custom Station')).toBeInTheDocument();
    expect(screen.getByLabelText('Weather Station ID')).toBeInTheDocument();
    expect(screen.queryByText('Wind Speed')).not.toBeInTheDocument();
  });

  it('returns to conditions tab after navigating away', async () => {
    const user = await renderConditions();

    // Navigate to About
    await user.click(screen.getByRole('tab', { name: 'About' }));
    expect(screen.getByText('About WestPointWind')).toBeInTheDocument();

    // Navigate back to Conditions
    await user.click(screen.getByRole('tab', { name: 'Conditions' }));
    expect(screen.getByText('Station WPOW1')).toBeInTheDocument();
  });

  it('applies custom station from Custom tab and returns to Conditions', async () => {
    const user = await renderConditions();
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ stationId: 'SISW1' }),
    });

    // Navigate to Custom tab
    await user.click(screen.getByRole('tab', { name: 'Custom' }));

    // Change station
    const stationInput = screen.getByLabelText('Weather Station ID');
    await user.clear(stationInput);
    await user.type(stationInput, 'SISW1');

    // Apply
    await user.click(screen.getByRole('button', { name: /apply/i }));

    // Should switch back to conditions and re-fetch
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Conditions' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });

    expect(await screen.findByText('Station SISW1')).toBeInTheDocument();

    // Verify new fetch was made with custom station
    const fetchCalls = (globalThis.fetch as jest.Mock).mock.calls;
    const lastCall = fetchCalls[fetchCalls.length - 1][0];
    expect(lastCall).toContain('station=SISW1');
  });
});
