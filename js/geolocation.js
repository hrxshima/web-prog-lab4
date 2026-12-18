import { DEVICE_ID, DEVICE_NAME, normalizeLocation } from './storage.js';

export function detectLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Геолокация недоступна. Город можно найти вручную.'));
      return;
    }

    const deadline = setTimeout(() => fail({ code: 3 }), 18_000);

    function fail(error) {
      clearTimeout(deadline);
      const reasons = {
        1: 'Доступ к местоположению отклонён.',
        2: 'Не удалось определить местоположение.',
        3: 'Время ожидания геолокации истекло.',
      };
      reject(new Error((reasons[error?.code] ?? reasons[2]) + ' Город можно найти вручную.'));
    }

    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        clearTimeout(deadline);
        const location = normalizeLocation({
          id: DEVICE_ID, name: DEVICE_NAME, latitude: coords.latitude, longitude: coords.longitude,
        });
        if (location) resolve(location);
        else fail({ code: 2 });
      }, fail, { timeout: 10_000, maximumAge: 60_000 });
    } catch (error) {
      fail(error);
    }
  });
}
