import { Channel } from '@iptvnator/shared/interfaces';
import {
    channelDuplicateKey,
    foldDuplicateChannels,
    liveFailoverCandidates,
} from './fold-duplicate-channels.util';

function channel(name: string, url: string): Channel {
    return {
        id: url,
        url,
        name,
        group: { title: 'General' },
        tvg: { id: '', name: '', url: '', logo: '', rec: '' },
        http: { referrer: '', 'user-agent': '', origin: '' },
        radio: '',
    };
}

describe('foldDuplicateChannels', () => {
    it('keeps the first entry for equal names', () => {
        const first = channel('Первый канал', 'https://example.test/one.m3u8');
        const duplicate = channel('Первый канал', 'https://example.test/two.m3u8');
        const other = channel('НТВ', 'https://example.test/ntv.m3u8');

        expect(foldDuplicateChannels([first, duplicate, other])).toEqual([
            first,
            other,
        ]);
    });

    it('ignores case and repeated whitespace in names', () => {
        const first = channel('Россия 1', 'https://example.test/a.m3u8');
        const duplicate = channel('  россия   1 ', 'https://example.test/b.m3u8');

        expect(foldDuplicateChannels([first, duplicate])).toEqual([first]);
        expect(channelDuplicateKey(duplicate)).toBe('россия 1');
    });

    it('does not merge different channels or unnamed entries', () => {
        const a = channel('', 'https://example.test/a.m3u8');
        const b = channel('', 'https://example.test/b.m3u8');
        const c = channel('Матч!', 'https://example.test/c.m3u8');

        expect(foldDuplicateChannels([a, b, c])).toEqual([a, b, c]);
    });
});

describe('liveFailoverCandidates', () => {
    const first = channel('Новости 24', 'https://example.test/one.m3u8');
    const second = channel('  новости   24 ', 'https://example.test/two.m3u8');
    const third = channel('Новости 24', 'https://example.test/three.m3u8');
    const other = channel('Спорт', 'https://example.test/sport.m3u8');
    const unnamed = channel('', 'https://example.test/unnamed.m3u8');

    it('returns the other URLs of the same channel in playlist order', () => {
        expect(
            liveFailoverCandidates(
                [first, other, second, third, unnamed],
                first
            )
        ).toEqual([second, third]);
    });

    it('skips URLs already tried so a broken stream cannot be retried', () => {
        expect(
            liveFailoverCandidates(
                [first, second, third],
                second,
                new Set([first.url, second.url])
            )
        ).toEqual([third]);
        expect(
            liveFailoverCandidates(
                [first, second],
                second,
                new Set([first.url, second.url, third.url])
            )
        ).toEqual([]);
    });

    it('has no candidates for unnamed channels or without an active channel', () => {
        expect(liveFailoverCandidates([unnamed, first], unnamed)).toEqual([]);
        expect(liveFailoverCandidates([first, second], null)).toEqual([]);
    });
});
