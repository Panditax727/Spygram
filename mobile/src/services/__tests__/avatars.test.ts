import { Image } from 'expo-image';
import { prefetchAvatars, uniquePicUrls } from '../avatars';
import type { IgUser } from '@/api/instagram';

// jest eleva este mock por encima de los imports.
jest.mock('expo-image', () => ({ Image: { prefetch: jest.fn().mockResolvedValue(true) } }));

const u = (pk: string, pic: string): IgUser => ({
  pk, username: `u${pk}`, fullName: '', pic, verified: false, private: false,
});

describe('uniquePicUrls', () => {
  it('quita vacíos y repetidos entre listas, conservando el orden', () => {
    const a = [u('1', 'https://x/1.jpg'), u('2', ''), u('3', 'https://x/3.jpg')];
    const b = [u('1', 'https://x/1.jpg'), u('4', 'https://x/4.jpg')];
    expect(uniquePicUrls([a, b])).toEqual(['https://x/1.jpg', 'https://x/3.jpg', 'https://x/4.jpg']);
  });
});

describe('prefetchAvatars', () => {
  it('descarga por tandas al disco y sigue si una tanda falla', async () => {
    const prefetch = Image.prefetch as jest.Mock;
    prefetch.mockReset();
    prefetch.mockRejectedValueOnce(new Error('red')).mockResolvedValue(true);
    const many = Array.from({ length: 85 }, (_, i) => u(String(i), `https://x/${i}.jpg`));

    await prefetchAvatars([many]);

    expect(prefetch).toHaveBeenCalledTimes(3);
    expect(prefetch.mock.calls[0][0]).toHaveLength(40);
    expect(prefetch.mock.calls[2][0]).toHaveLength(5);
    expect(prefetch.mock.calls[0][1]).toBe('disk');
  });
});
