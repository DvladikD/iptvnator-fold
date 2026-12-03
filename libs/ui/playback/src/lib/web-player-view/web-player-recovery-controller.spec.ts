import { signal } from '@angular/core';
import {
    PlaybackDiagnosticCode,
    type PlaybackDiagnostic,
} from '@iptvnator/playback/util';
import { VideoPlayer } from '@iptvnator/shared/interfaces';
import {
    WebPlayerRecoveryController,
    type WebPlayerRecoveryControllerDeps,
} from './web-player-recovery-controller';

/**
 * A live host may already be switching streams when the player reports a
 * failure. The controller must still emit `playbackFailed` (that is the
 * switch trigger) but must not leave the error overlay visible while a
 * replacement stream is pending.
 */
describe('WebPlayerRecoveryController live failover handoff', () => {
    const issue = {
        code: PlaybackDiagnosticCode.NetworkError,
    } as PlaybackDiagnostic;
    const binding = {} as Parameters<
        WebPlayerRecoveryController['handlePlaybackIssue']
    >[1];

    function setup(hasPendingStreamFailover: boolean) {
        const emitPlaybackFailed = jest.fn();
        const deps = {
            recoverySession: {
                accepts: () => true,
                syncSession: () => false,
                recordFailure: () => true,
                clearPlaybackBinding: jest.fn(),
            },
            externalRecovery: { syncSession: jest.fn(), states: signal([]) },
            applicationHandoff: { owns: () => true, invalidate: jest.fn() },
            playbackSessionKey: signal('session'),
            playback: signal(null),
            streamUrl: signal('https://example.test/live.m3u8'),
            startTime: signal(0),
            selectedPlayer: signal(VideoPlayer.VideoJs),
            reloadToken: signal(0),
            playbackApplicationToken: signal(Symbol('application')),
            embeddedSession: () => null,
            resolvedPlayback: signal(null),
            resolvedIsLive: signal(true),
            playbackExternallyTransferable: signal(false),
            alternativeSourceCount: () => 0,
            hasPendingStreamFailover: () => hasPendingStreamFailover,
            managedExternalPlayersAvailable: () => false,
            emitPlaybackFailed,
            emitExternalFallbackRequested: jest.fn(),
        };
        return {
            emitPlaybackFailed,
            controller: new WebPlayerRecoveryController(
                deps as unknown as WebPlayerRecoveryControllerDeps
            ),
        };
    }

    it('reports the failure without showing an error while a stream switch is pending', () => {
        const { controller, emitPlaybackFailed } = setup(true);

        controller.handlePlaybackIssue(issue, binding);

        expect(emitPlaybackFailed).toHaveBeenCalledWith(issue.code);
        expect(controller.playbackDiagnostic()).toBeNull();
        expect(controller.visiblePlaybackDiagnostic()).toBeNull();
    });

    it('keeps the diagnostic when there is no stream left to try', () => {
        const { controller, emitPlaybackFailed } = setup(false);

        controller.handlePlaybackIssue(issue, binding);

        expect(emitPlaybackFailed).toHaveBeenCalledWith(issue.code);
        expect(controller.playbackDiagnostic()).toBe(issue);
        expect(controller.visiblePlaybackDiagnostic()).toBe(issue);
    });
});
