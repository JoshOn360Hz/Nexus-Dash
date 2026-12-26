export type ForecastData = {
  current: {
    time: string;
    weather_code: number;
    is_day: number;
    temperature_2m: number;
    apparent_temperature: number;
    wind_speed_10m: number;
    relative_humidity_2m: number;
  };
  current_units: { temperature_2m: string; wind_speed_10m: string };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    is_day: number[];
    precipitation_probability: number[];
  };
  daily: {
    time: string[];
    temperature_2m_min: number[];
    temperature_2m_max: number[];
    weather_code: number[];
    sunrise: string[];
    sunset: string[];
  };
};
export type WeatherState =
  | { setup: true; data?: never }
  | { setup?: false; data: ForecastData; at: number; stale?: boolean }
  | null;
