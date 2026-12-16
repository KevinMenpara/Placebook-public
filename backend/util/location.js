const axios = require('axios');

const HttpError = require('../models/http-error');

/**
 * Turn an address into coordinates with OpenStreetMap's Nominatim service.
 * Free and keyless; its usage policy asks for an identifying User-Agent and
 * at most one request per second, which suits adding places by hand.
 */
async function getCoordsForAddress(address) {
  // Tests set this so they never call the real service.
  if (process.env.GEOCODER_FIXED_COORDS) {
    const [lat, lng] = process.env.GEOCODER_FIXED_COORDS.split(',').map(Number);
    return { lat, lng };
  }

  let data;
  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: { q: address, format: 'json', limit: 1 },
      headers: {
        'User-Agent': 'Placebook (https://github.com/KevinMenpara/Placebook-public)',
        'Accept-Language': 'en',
      },
      timeout: 10000,
    });
    data = response.data;
  } catch (err) {
    throw new HttpError('Could not look up that address right now, please try again.', 503);
  }

  if (!Array.isArray(data) || data.length === 0) {
    throw new HttpError('Could not find location for the specified address.', 422);
  }

  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}

module.exports = getCoordsForAddress;
