import { Channel } from '@iptvnator/shared/interfaces';

/**
 * Key used to decide whether two M3U entries are the same channel.
 * Names are compared case-insensitively with collapsed whitespace; unnamed
 * entries fall back to their URL so they are not merged together.
 */
export function channelDuplicateKey(channel: Channel): string {
    const name = (channel.name ?? '').trim().replace(/\s+/g, ' ');
    return name ? name.toLocaleLowerCase() : channel.url;
}

/**
 * Keep the first entry for every channel name, dropping later streams of the
 * same channel. Playlists are expected to be stability-sorted, so the kept
 * entry is the preferred stream. Input order is preserved.
 */
export function foldDuplicateChannels(channels: Channel[]): Channel[] {
    const seen = new Set<string>();
    const result: Channel[] = [];

    for (const channel of channels) {
        const key = channelDuplicateKey(channel);
        if (seen.has(key)) {
            continue;
        }
        seen.add(key);
        result.push(channel);
    }

    return result;
}

/**
 * Other URLs of the same live channel that have not been tried yet.
 *
 * The full (un-folded) playlist is the source: folding keeps only the
 * preferred stream, which is exactly what a failover has to skip. Grouping
 * uses {@link channelDuplicateKey}, and the active URL plus every URL in
 * `triedUrls` are excluded so an automatic switch can never bounce between
 * two broken streams. Unnamed entries group by URL and therefore have no
 * alternatives.
 */
export function liveFailoverCandidates(
    channels: readonly Channel[],
    activeChannel: Channel | null | undefined,
    triedUrls: ReadonlySet<string> = new Set()
): Channel[] {
    if (!activeChannel) {
        return [];
    }

    const key = channelDuplicateKey(activeChannel);
    return channels.filter(
        (channel) =>
            channel.url !== activeChannel.url &&
            !triedUrls.has(channel.url) &&
            channelDuplicateKey(channel) === key
    );
}
