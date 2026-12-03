import { AsyncPipe } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { StorageMap } from '@ngx-pwa/local-storage';
import { TranslatePipe } from '@ngx-translate/core';
import { MockPipe } from 'ng-mocks';
import { of } from 'rxjs';
import { ChannelActions } from '@iptvnator/m3u-state';
import { EpgService } from '@iptvnator/epg/data-access';
import { PlaylistContextFacade } from '@iptvnator/playlist/shared/util';
import {
    PORTAL_EXTERNAL_PLAYBACK,
    LIVE_EPG_PANEL_STATE_STORAGE_KEY,
} from '@iptvnator/portal/shared/util';
import {
    DataService,
    NotificationService,
    PlaylistsService,
    RuntimeCapabilitiesService,
    SettingsStore,
} from '@iptvnator/services';
import { Channel, VideoPlayer } from '@iptvnator/shared/interfaces';
import type { VideoPlayerComponent as VideoPlayerComponentInstance } from './video-player.component';
import {
    activeChannel,
    activePlaybackUrl,
    channels,
    channelsLoading,
    currentEpgProgram,
    activeEpgProgram,
    dataServiceMock,
    epgPrograms$,
    epgServiceMock,
    externalSession,
    playlistsServiceMock,
    routerMock,
    sampleChannel,
    storeMock,
    stripCountryPrefix,
    syncStoreState,
    translateServiceProvider,
} from './video-player.spec-harness';
import {
    StubAudioPlayerComponent,
    StubChannelListLoadingStateComponent,
    StubEpgGuideComponent,
    StubEpgGuideNowPlayingComponent,
    StubEpgTimelineComponent,
    StubPortalEmptyStateComponent,
    StubResizableDirective,
    StubSidebarComponent,
    StubWebPlayerViewComponent,
} from './video-player.spec-stubs';

jest.unstable_mockModule('video.js', () => ({ default: jest.fn() }));
jest.unstable_mockModule('@yangkghjh/videojs-aspect-ratio-panel', () => ({}));
jest.unstable_mockModule('videojs-contrib-quality-levels', () => ({}));
jest.unstable_mockModule('videojs-quality-selector-hls', () => ({}));

/**
 * Live failover belongs to the M3U host: the player only reports that a
 * stream failed. These cases cover the untried-stream chain, including the
 * "nothing left" case where the diagnostic must stay visible.
 */
describe('VideoPlayerComponent live stream failover', () => {
    let VideoPlayerComponent: typeof import('./video-player.component').VideoPlayerComponent;
    let fixture: ComponentFixture<VideoPlayerComponentInstance>;
    let component: VideoPlayerComponentInstance;
    const failoverEnabled = signal(true);
    const originalElectron = window.electron;

    const second = {
        ...sampleChannel,
        id: 'channel-2',
        url: 'http://localhost/live-alt.m3u8',
    } as Channel;
    const third = {
        ...sampleChannel,
        id: 'channel-3',
        url: 'http://localhost/live-third.m3u8',
    } as Channel;
    const other = {
        ...sampleChannel,
        id: 'other',
        name: 'Other TV',
        url: 'http://localhost/other.m3u8',
    } as Channel;

    beforeAll(async () => {
        ({ VideoPlayerComponent } = await import('./video-player.component'));
    });

    beforeEach(async () => {
        window.electron = {
            updateRemoteControlStatus: jest.fn(),
            onChannelChange: jest.fn(() => jest.fn()),
            onRemoteControlCommand: jest.fn(() => jest.fn()),
        } as unknown as typeof window.electron;
        syncStoreState(null);
        activePlaybackUrl.set(null);
        channelsLoading.set(false);
        currentEpgProgram.set(null);
        activeEpgProgram.set(null);
        externalSession.set(null);
        epgPrograms$.next([]);
        failoverEnabled.set(true);
        storeMock.dispatch.mockClear();

        await TestBed.configureTestingModule({
            imports: [VideoPlayerComponent],
            schemas: [NO_ERRORS_SCHEMA],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        params: of({ id: 'playlist-1', view: 'all' }),
                        queryParams: of({}),
                        snapshot: { queryParams: {} },
                    },
                },
                { provide: Router, useValue: routerMock },
                { provide: Store, useValue: storeMock },
                translateServiceProvider,
                { provide: DataService, useValue: dataServiceMock },
                {
                    provide: RuntimeCapabilitiesService,
                    useValue: {
                        supportsEpg: false,
                        isElectron: false,
                        supportsRemoteControl: false,
                    },
                },
                { provide: PlaylistsService, useValue: playlistsServiceMock },
                { provide: EpgService, useValue: epgServiceMock },
                {
                    provide: PlaylistContextFacade,
                    useValue: { resolvedPlaylistId: signal('playlist-1') },
                },
                {
                    provide: SettingsStore,
                    useValue: {
                        player: signal(VideoPlayer.VideoJs),
                        stripCountryPrefix,
                        liveStreamAutoFailover: failoverEnabled,
                    },
                },
                {
                    provide: NotificationService,
                    useValue: { info: jest.fn() },
                },
                {
                    provide: StorageMap,
                    useValue: { get: jest.fn(() => of({})) },
                },
                {
                    provide: PORTAL_EXTERNAL_PLAYBACK,
                    useValue: { activeSession: externalSession },
                },
            ],
        })
            .overrideComponent(VideoPlayerComponent, {
                set: {
                    imports: [
                        AsyncPipe,
                        StubAudioPlayerComponent,
                        StubChannelListLoadingStateComponent,
                        StubEpgGuideComponent,
                        StubEpgGuideNowPlayingComponent,
                        StubEpgTimelineComponent,
                        StubPortalEmptyStateComponent,
                        StubResizableDirective,
                        StubSidebarComponent,
                        StubWebPlayerViewComponent,
                        MockPipe(
                            TranslatePipe,
                            (value: string | null | undefined) => value ?? ''
                        ),
                    ],
                },
            })
            .compileComponents();

        fixture = TestBed.createComponent(VideoPlayerComponent);
        component = fixture.componentInstance;
    });

    afterEach(() => {
        fixture?.destroy();
        localStorage.removeItem(LIVE_EPG_PANEL_STATE_STORAGE_KEY);
        window.electron = originalElectron;
    });

    it('switches to the next untried stream of the same channel', () => {
        activeChannel.set(sampleChannel);
        channels.set([sampleChannel, second, third, other]);
        fixture.detectChanges();
        storeMock.dispatch.mockClear();

        component.onLivePlaybackFailed();

        expect(storeMock.dispatch).toHaveBeenCalledWith(
            ChannelActions.setActiveChannel({
                channel: second,
                startPlayback: true,
            })
        );

        activeChannel.set(second);
        expect(component.alternativeStreams()).toEqual([third]);

        component.onLivePlaybackFailed();
        expect(storeMock.dispatch).toHaveBeenLastCalledWith(
            ChannelActions.setActiveChannel({
                channel: third,
                startPlayback: true,
            })
        );

        // Every stream failed: keep the diagnostic, never loop back.
        activeChannel.set(third);
        storeMock.dispatch.mockClear();
        component.onLivePlaybackFailed();
        expect(storeMock.dispatch).not.toHaveBeenCalled();
        expect(component.alternativeStreams()).toEqual([]);
    });

    it('does nothing when the setting is off', () => {
        failoverEnabled.set(false);
        activeChannel.set(sampleChannel);
        channels.set([sampleChannel, second]);
        fixture.detectChanges();
        storeMock.dispatch.mockClear();

        component.onLivePlaybackFailed();

        expect(storeMock.dispatch).not.toHaveBeenCalled();
        expect(component.alternativeStreams()).toEqual([]);
    });
});
