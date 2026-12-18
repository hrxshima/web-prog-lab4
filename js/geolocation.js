import { DEVICE_ID, normalizeLocation } from './storage.js';

export function detectLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is unavailable. You can search for a city below.'));
      return;
    }

    const deadline = setTimeout(() => fail({ code: 3 }), 18_000);

    function fail(error) {
      clearTimeout(deadline);
      const reasons = {
        1: 'Location access was denied.',
        2: 'Your location could not be determined.',
        3: 'Location detection timed out.',
      };
      reject(new Error((reasons[error?.code] ?? reasons[2]) + ' You can search for a city below.'));
    }

    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        clearTimeout(deadline);
        const location = normalizeLocation({
          id: DEVICE_ID, name: 'Current location', latitude: coords.latitude, longitude: coords.longitude,
        });
        if (location) resolve(location);
        else fail({ code: 2 });
      }, fail, { timeout: 10_000, maximumAge: 60_000 });
    } catch (error) {
      fail(error);
    }
  });
}
