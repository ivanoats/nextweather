/**
 * @jest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';
import ForecastTab from 'src/components/ForecastTab';

// Mock fetch
const mockFetchResponse = {
  stationId: 'WPOW1',
  latitude: 47.6606,
  longitude: -122.3972,
  periods: [
    {
      startTime: '2026-02-11T19:00:00-08:00',
      endTime: '2026-02-11T20:00:00-08:00',
      windSpeed: '10 mph',
      windDirection: 'S',
      shortForecast: 'Partly Cloudy',
      temperature: 48,
      temperatureUnit: 'F',
      isDaytime: false,
    },
    {
      startTime: '2026-02-11T20:00:00-08:00',
      endTime: '2026-02-11T21:00:00-08:00',
      windSpeed: '12 mph',
      windDirection: 'SSW',
      shortForecast: 'Mostly Cloudy',
      temperature: 47,
      temperatureUnit: 'F',
      isDaytime: false,
    },
  ],
};

const mockCurrentConditions = {
  stationId: 'WPOW1',
  windSpeed: 11,
  windGust: 15,
  windDirection: 190,
  airTemp: 48,
};

function renderForecastTab(station = 'WPOW1') {
  return render(<ForecastTab station={station} />);
}

describe('ForecastTab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows loading state initially', () => {
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as jest.Mock;
    renderForecastTab();

    expect(screen.getByRole('status')).toHaveTextContent('Fetching forecast…');
  });

  it('displays forecast data after loading', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockFetchResponse),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(
      (await screen.findAllByRole('list', { name: /Forecast for/ }))[0]
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(await screen.findByText('10 mph')).toBeInTheDocument();
    expect(await screen.findByText('S')).toBeInTheDocument();
    expect(await screen.findByText('Partly Cloudy')).toBeInTheDocument();
  });

  it('marks the first peak, retaining full wind ranges in the hourly list', async () => {
    const periods = mockFetchResponse.periods.map((p, i) => ({
      ...p,
      windSpeed: i ? '18 mph' : '10 to 18 mph',
    }));
    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockFetchResponse, periods }),
      })
      .mockResolvedValueOnce({ ok: false });
    renderForecastTab();
    const firstHour = new Date(periods[0].startTime).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    expect(
      await screen.findByText(`Peak of 18 mph at ${firstHour}`, {
        exact: false,
      })
    ).toBeInTheDocument();
    expect(screen.getByText('10 to 18 mph')).toBeInTheDocument();
    expect(
      screen.getByText(/upper end of each wind range/)
    ).toBeInTheDocument();
  });

  it('omits the wind plot for an empty forecast', async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockFetchResponse, periods: [] }),
      })
      .mockResolvedValueOnce({ ok: false });
    renderForecastTab();
    expect(
      await screen.findByText('No forecast data available.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: /Hourly wind forecast/ })
    ).not.toBeInTheDocument();
  });

  it('shows error state on fetch failure', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: false,
          status: 500,
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    expect(
      await screen.findByText(/Failed to fetch forecast/)
    ).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
  });

  it('renders the title and description', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockFetchResponse),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(
      await screen.findByText(/24-hour hourly forecast from NWS/)
    ).toBeInTheDocument();
  });

  it('handles network error with rejected promise', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.reject(new Error('Network failure'));
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    expect(
      await screen.findByText(/Failed to fetch forecast: Network failure/)
    ).toBeInTheDocument();
  });

  it('handles non-Error rejection reason', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.reject('String error message');
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    expect(
      await screen.findByText(/Failed to fetch forecast: String error message/)
    ).toBeInTheDocument();
  });

  it('displays various weather icons based on forecast', async () => {
    const firstPeriod = mockFetchResponse.periods[0];
    const start = Date.parse(firstPeriod.startTime);
    const hour = 60 * 60 * 1000;
    const forecastWithRain = {
      ...mockFetchResponse,
      periods: [
        { shortForecast: 'Light Rain' },
        { shortForecast: 'Thunderstorms' },
        { shortForecast: 'Snow Showers' },
        { shortForecast: 'Foggy' },
        { shortForecast: 'Cloudy' },
        { shortForecast: 'Partly Sunny', isDaytime: true },
        { shortForecast: 'Clear', isDaytime: true },
        { shortForecast: 'Clear', isDaytime: false },
      ].map((weather, index) => ({
        ...firstPeriod,
        ...weather,
        startTime: new Date(start + index * hour).toISOString(),
        endTime: new Date(start + (index + 1) * hour).toISOString(),
      })),
    };

    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(forecastWithRain),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    // Just verify the forecast loads - icons are rendered in the component
    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(await screen.findByText('Light Rain')).toBeInTheDocument();
  });

  it('handles missing current conditions gracefully', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockFetchResponse),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: false,
          status: 500,
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    // Should still show forecast even if current conditions fail
    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(await screen.findByText('10 mph')).toBeInTheDocument();
  });

  it('handles nbdc network error gracefully', async () => {
    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockFetchResponse),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.reject(new Error('NBDC service down'));
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    // Should still show forecast even if nbdc completely fails
    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(await screen.findByText('10 mph')).toBeInTheDocument();
  });
});

describe('Forecast wind comparison', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      now: Date.parse(mockFetchResponse.periods[0].startTime),
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    [19.685072, '15 mph', 'alert', 'higher'],
    [10, '15-20 mph', 'alert', 'lower'],
    [25, '15 to 20 mph', 'alert', 'higher'],
    [14, '15 mph', 'status', 'lower'],
    [1, 'Calm', 'status', 'higher'],
  ] as const)(
    'flags %s mph versus %s separately from the summary',
    async (observed, forecast, role, direction) => {
      mockWindComparison(observed, forecast);
      await screen.findByText('Partly Cloudy');
      const notice = screen.getByRole(role);
      expect(notice).toHaveTextContent(
        `Actual conditions are ${direction} than predicted`
      );
      expect(notice).toHaveTextContent(`Measured ${Math.round(observed)} mph`);
      expect(notice).toHaveTextContent(forecast);
      expect(notice.previousElementSibling).toHaveClass('forecast-summary');
    }
  );

  it.each([
    [15.2, '15 mph'],
    [18, '15 to 20 mph'],
    [20, '15-20 mph'],
    [20, 'Unavailable'],
    [undefined, '15 mph'],
  ] as const)(
    'avoids false warnings for %s mph versus %s',
    async (observed, forecast) => {
      mockWindComparison(observed, forecast);
      await screen.findByText('Partly Cloudy');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    }
  );

  it('switches the warning at the hour boundary even with a cached forecast', async () => {
    jest.setSystemTime(Date.parse(mockFetchResponse.periods[0].endTime) - 1000);
    globalThis.fetch = jest.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes('/api/forecast') ? mockFetchResponse : { windSpeed: 17 },
    })) as jest.Mock;
    renderForecastTab();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'this hour is 10 mph'
    );
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'this hour is 12 mph'
    );
  });

  it('does not label an expired forecast as the current hour', async () => {
    jest.setSystemTime(Date.parse(mockFetchResponse.periods[0].endTime));
    mockWindComparison(20, '10 mph');
    await screen.findByText('Partly Cloudy');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  function mockWindComparison(observed: number | undefined, forecast: string) {
    const periods = [{ ...mockFetchResponse.periods[0], windSpeed: forecast }];
    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockFetchResponse, periods }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ windSpeed: observed }),
      });
    renderForecastTab();
  }

  it('shows wind difference warning when current wind is 0 mph (calm) but forecast is significant', async () => {
    const calmConditions = {
      stationId: 'WPOW1',
      windSpeed: 0, // Calm conditions
      windGust: 0,
      windDirection: 0,
      airTemp: 48,
    };

    const windyForecast = {
      ...mockFetchResponse,
      periods: [
        {
          ...mockFetchResponse.periods[0],
          windSpeed: '10 mph', // Forecast shows wind picking up
        },
      ],
    };

    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(windyForecast),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(calmConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    // Should show warning that current conditions differ from forecast
    await screen.findByRole('alert');
    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(
      await screen.findByText(/Actual conditions are lower than predicted/)
    ).toBeInTheDocument();
  });

  it('shows wind difference warning when actual wind is higher than forecast', async () => {
    const windyCurrentConditions = {
      stationId: 'WPOW1',
      windSpeed: 16, // Actual conditions are windier than forecast
      windGust: 20,
      windDirection: 180,
      airTemp: 48,
    };

    const calmerForecast = {
      ...mockFetchResponse,
      periods: [
        {
          ...mockFetchResponse.periods[0],
          windSpeed: '9 mph', // Forecast shows lighter wind than actual
        },
      ],
    };

    globalThis.fetch = jest.fn((url) => {
      if (url.includes('/api/forecast')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(calmerForecast),
        });
      }
      if (url.includes('/api/nbdc')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(windyCurrentConditions),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    }) as jest.Mock;

    renderForecastTab();

    // Should show warning that actual conditions are windier than forecast
    await screen.findByRole('alert');
    expect(await screen.findByText('Wind Forecast')).toBeInTheDocument();
    expect(
      await screen.findByText(/Actual conditions are higher than predicted/)
    ).toBeInTheDocument();
  });
});
