/**
 * @jest-environment jsdom
 */
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Home from 'src/pages/index';

const mockObservations = {
  stationId: 'WPOW1',
  windSpeed: 12.5,
  windDirection: 225,
  windGust: 18.3,
  airTemp: 55.4,
  currentTide: '3.21',
  nextTide: '2/10/2026 3:45:00 PM 0.12 ft L',
  nextTideAfter: '2/10/2026 9:30:00 PM 8.45 ft H',
};

function renderHome() {
  return render(<Home />);
}

beforeEach(() => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Home page', () => {
  it.each([
    [0.45, 'Flooding · 0.45 kn'],
    [-0.23, 'Ebbing · 0.23 kn'],
    [0, 'Slack · 0.00 kn'],
  ])(
    'distinguishes the observed tide from predicted current (%s)',
    async (signedKnots, label) => {
      (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...mockObservations,
          tideTrend: 'Rising',
          westPointCurrent: { at: Date.now(), signedKnots },
        }),
      });
      renderHome();
      expect(await screen.findByText('Rising')).toBeInTheDocument();
      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(/Predicted current at/)).toBeInTheDocument();
    }
  );

  it('shows the current level and all four upcoming tides in order', async () => {
    const upcomingTides = [
      '12/25/2026, 6:40 AM PST 12.926 ft H',
      '12/25/2026, 11:54 AM PST 8.088 ft L',
      '12/25/2026, 4:30 PM PST 11.437 ft H',
      '12/26/2026, 12:15 AM PST -1.2 ft L',
    ];
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...mockObservations, upcomingTides }),
    });
    renderHome();
    expect(
      await screen.findByRole('link', { name: /OpenWaters/ })
    ).toHaveAttribute(
      'href',
      'https://openwaters.io/currents/en/us/wa/west-point/'
    );
    const tides = (await screen.findByText('Tides')).closest('section')!;
    expect(
      Array.from(tides.querySelectorAll('dd'), (el) => el.textContent)
    ).toEqual(['3.21 ft', ...upcomingTides]);
  });

  it('plots the lower low below zero and lists its Pacific time', async () => {
    const tideEvents = [
      { at: Date.parse('2026-12-25T14:40Z'), height: '12.926', type: 'H' },
      { at: Date.parse('2026-12-25T19:54Z'), height: '8.088', type: 'L' },
      { at: Date.parse('2026-12-26T00:30Z'), height: '11.437', type: 'H' },
      { at: Date.parse('2026-12-26T08:15Z'), height: '-1.2', type: 'L' },
    ];
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...mockObservations, tideEvents }),
    });
    renderHome();
    const datum = await screen.findByText('0 ft');
    const mark = screen.getByText('-1.2').parentElement!;
    expect(parseFloat(mark.style.top)).toBeGreaterThan(
      parseFloat(datum.style.top)
    );
    expect(screen.getByText('12:15 AM PST').closest('dd')).toHaveTextContent(
      '12/26/2026 12:15 AM PST -1.2 ft'
    );
    expect(screen.getAllByText('Low')).toHaveLength(2);
  });

  it('refreshes at the next tide even after an intervening poll', async () => {
    const nextTideAt = Date.now() + 330000;
    const initial = {
      ok: true,
      json: async () => ({ ...mockObservations, nextTideAt }),
    };
    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockObservations, nextTide: 'Updated tide' }),
      });
    await act(async () => {
      renderHome();
    });
    await act(async () => {
      jest.advanceTimersByTime(300000);
    });
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    await act(async () => {
      jest.advanceTimersByTime(30000);
    });
    expect(screen.getByText('Updated tide')).toBeInTheDocument();
  });

  it('shows a loading spinner before data arrives', () => {
    // fetch never resolves
    (globalThis.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));

    renderHome();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Fetching conditions…'
    );
  });

  it('renders weather data after a successful fetch', async () => {
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockObservations,
    });

    await act(async () => {
      renderHome();
    });

    await waitFor(() => {
      // Station ID
      expect(screen.getByText('Station WPOW1')).toBeInTheDocument();
    });

    // Wind speed (rounded)
    expect(screen.getByText('13')).toBeInTheDocument();

    // Wind direction – compass label and degrees
    expect(screen.getByText(/SW 225°/)).toBeInTheDocument();

    // Gusts card
    expect(screen.getByText('Gusts')).toBeInTheDocument();

    // Air temp card (rounded)
    expect(screen.getByText('Air Temp')).toBeInTheDocument();
    expect(screen.getByText('55')).toBeInTheDocument();

    // Tide section
    expect(screen.getByText('Tides')).toBeInTheDocument();
    expect(screen.getByText('3.21 ft')).toBeInTheDocument();

    // Compass SVG cardinal labels
    expect(screen.getByText('N')).toBeInTheDocument();
    expect(screen.getByText('E')).toBeInTheDocument();

    // Logo
    const logo = screen.getByAltText('west point wind');
    expect(logo).toBeInTheDocument();
  });

  it('shows an error state when fetch fails', async () => {
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    await act(async () => {
      renderHome();
    });

    await waitFor(() => {
      expect(
        screen.getByText('Failed to fetch data (500)')
      ).toBeInTheDocument();
    });

    expect(screen.getByText('Try again')).toBeInTheDocument();
  });

  it('shows an error state on network failure', async () => {
    (globalThis.fetch as jest.Mock).mockRejectedValueOnce(
      new Error('Network error')
    );

    await act(async () => {
      renderHome();
    });

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('refetches data when the refresh button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    const updatedObs = { ...mockObservations, windSpeed: 20.1 };

    (globalThis.fetch as jest.Mock)
      .mockResolvedValueOnce({ ok: true, json: async () => mockObservations })
      .mockResolvedValueOnce({ ok: true, json: async () => updatedObs });

    await act(async () => {
      renderHome();
    });

    await waitFor(() => {
      expect(screen.getByText('13')).toBeInTheDocument();
    });

    await user.click(screen.getByText('↻ Refresh'));

    await waitFor(() => {
      expect(screen.getByText('20')).toBeInTheDocument();
    });

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  function hourlyForecast() {
    const now = Date.now();
    return {
      stationId: 'WPOW1',
      periods: [
        {
          startTime: new Date(now - 60000).toISOString(),
          endTime: new Date(now + 3600000).toISOString(),
          windSpeed: '10 mph',
          windDirection: 'S',
          shortForecast: 'Clear',
          temperature: 50,
          temperatureUnit: 'F',
          isDaytime: true,
        },
      ],
    };
  }

  it('keeps Forecast available when the shared observation fails', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    (globalThis.fetch as jest.Mock)
      .mockRejectedValueOnce(new Error('Station offline'))
      .mockResolvedValueOnce({ ok: true, json: async () => hourlyForecast() });
    await act(async () => {
      renderHome();
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Station offline');
    await user.click(screen.getByRole('tab', { name: 'Forecast' }));
    expect(await screen.findByText('Clear')).toBeInTheDocument();
    expect(screen.queryByText(/Measured/)).not.toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('shares wind on tab switches, Forecast refresh and background polls', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const forecast = hourlyForecast();
    const readings = [20, 15, 8];
    const observations = jest.fn(async () => ({
      ...mockObservations,
      windSpeed: readings.shift(),
    }));
    (globalThis.fetch as jest.Mock).mockImplementation(async (url: string) => ({
      ok: true,
      json: url.startsWith('/api/forecast?')
        ? async () => forecast
        : observations,
    }));
    await act(async () => {
      renderHome();
    });
    expect(screen.getByText('20')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Forecast' }));
    expect(await screen.findByText(/Measured 20 mph/)).toBeInTheDocument();
    expect(observations).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Refresh forecast' }));
    expect(await screen.findByText(/Measured 15 mph/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Conditions' }));
    expect(screen.getByText('15')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Forecast' }));
    await screen.findByText(/Measured 15 mph/);
    await act(async () => {
      jest.advanceTimersByTime(300000);
    });
    expect(screen.getByText(/Measured 8 mph/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Conditions' }));
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(observations).toHaveBeenCalledTimes(3);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/nbdc?station=WPOW1&tideStation=9447130',
      { cache: 'no-store' }
    );
  });

  it('displays dash placeholders when optional fields are missing', async () => {
    const partial = { stationId: 'WPOW1', windSpeed: 5 };

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => partial,
    });

    await act(async () => {
      renderHome();
    });

    await waitFor(() => {
      expect(screen.getByText('Station WPOW1')).toBeInTheDocument();
    });

    // Multiple dash placeholders for missing data
    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThanOrEqual(1);
  });
});
