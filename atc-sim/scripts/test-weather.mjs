/** Stored answers of the weather services, shortened, so that no test asks them. */
export const brightSkyReply = (changes = {}) => ({
  weather: { source_id: 9757, timestamp: "2026-12-29T10:30:00+00:00", cloud_cover: 100, condition: "rain", precipitation_10: 0, precipitation_30: 0, precipitation_60: 0, visibility: 20363, wind_direction_10: 230, wind_direction_30: 230, wind_direction_60: 230, wind_speed_10: 19.4, wind_speed_30: 18.7, wind_speed_60: 18.4, wind_gust_speed_10: 32, wind_gust_speed_30: 32, wind_gust_speed_60: 34.9, temperature: 7.9, icon: "cloudy", ...changes },
  sources: [{ id: 9757, station_name: "Dinslaken", distance: 7012, observation_type: "synop" }],
});
const value = (number) => ({ unitCode: "wmoUnit:m", value: number });
export const nwsReply = (changes = {}) => ({
  type: "Feature", properties: { stationId: "KSAT", stationName: "San Antonio, San Antonio International Airport", timestamp: "2026-12-29T10:05:00+00:00", textDescription: "Clear", presentWeather: [], windDirection: value(330), windSpeed: value(11.124), windGust: value(null), visibility: value(16093.44), cloudLayers: [{ base: value(3810), amount: "CLR" }], ...changes },
});
