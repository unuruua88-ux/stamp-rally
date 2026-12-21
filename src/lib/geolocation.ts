// 端末の現在地。サーバー（collect_stamp）での距離確認と、管理画面での店舗位置の登録に使う

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  accuracy: number; // 誤差（m）
}

export class LocationError extends Error {}

const request = (options: PositionOptions) =>
  new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));

export async function getDeviceLocation(): Promise<DeviceLocation> {
  if (!('geolocation' in navigator)) throw new LocationError('このブラウザでは位置情報を利用できません。SafariまたはChromeで開いてください');
  try {
    const pos = await request({ enableHighAccuracy: true, timeout: 12_000, maximumAge: 10_000 }).catch((e: GeolocationPositionError) => {
      if (e.code === e.PERMISSION_DENIED) throw e;
      return request({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 10_000 }); // 屋内などで GPS が届かないとき
    });
    const { latitude, longitude, accuracy } = pos.coords;
    return { latitude, longitude, accuracy };
  } catch (e) {
    throw new LocationError((e as GeolocationPositionError).code === 1
      ? '位置情報が許可されていません。端末とブラウザの設定で位置情報を許可してから、もう一度お試しください'
      : '現在地を取得できませんでした。電波の良い場所でもう一度お試しください');
  }
}

/** すでに許可済みか（分からないブラウザでは false） */
export async function isLocationGranted(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted';
  } catch {
    return false;
  }
}

/** Google マップからコピーした「35.7111, 139.7964」を読む */
export function parseLatLng(text: string): { latitude: number; longitude: number } | null {
  const m = text.normalize('NFKC').trim().match(/^\(?(-?\d+(?:\.\d+)?)\s*[,、\s]\s*(-?\d+(?:\.\d+)?)\)?$/);
  if (!m) return null;
  const latitude = Number(m[1]);
  const longitude = Number(m[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}
