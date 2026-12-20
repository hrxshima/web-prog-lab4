import { DEVICE_ID, DEVICE_NAME, normalizeLocation } from './storage.js';

const locationErrors = {
  1: 'Доступ к геолокации запрещён. Разрешите его в настройках сайта или добавьте город вручную',
  2: 'Не удалось определить местоположение. Город можно найти вручную.',
  3: 'Время ожидания геолокации истекло. Попробуйте снова или добавьте город вручную.',
};

export function detectLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Геолокация недоступна. Город можно найти вручную.'));
      return;
    }

    const deadline = setTimeout(() => fail({ code: 3 }), 18_000);

    function fail(error) {
      clearTimeout(deadline);
      reject(new Error(locationErrors[error?.code] ?? locationErrors[2]));
    }

    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        clearTimeout(deadline);
        const location = normalizeLocation({
          id: DEVICE_ID, name: DEVICE_NAME, latitude: coords.latitude, longitude: coords.longitude,
        });
        if (location) resolve(location);
        else fail({ code: 2 });
      }, fail, { timeout: 10_000, maximumAge: 0 });
    } catch (error) {
      fail(error.name === 'SecurityError' || error.name === 'NotAllowedError' ? { code: 1 } : error);
    }
  });
}
