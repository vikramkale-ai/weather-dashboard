### Project-002: Weather Dashboard ###

Here's a summary of what was built:

  weather.js — run it with node weather.js

  What it does:
  1. Prompts you for a city name
  2. Calls the Open-Meteo Geocoding API to resolve the city → coordinates + timezone
  3. Calls the Open-Meteo Forecast API with auto timezone for live data
  4. Renders a clean terminal layout with ANSI colors and Unicode box-drawing characters
  
  Data shown:
  - Current temperature + feels-like, weather description, humidity, wind speed
  - 3-day forecast with high/low temps and precipitation per day
  
  No dependencies — uses only built-in https and readline modules. Just run it directly with Node 14+.
