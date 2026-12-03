import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { StreamFormat, VideoPlayer } from '@iptvnator/shared/interfaces';
import { TranslateModule } from '@ngx-translate/core';
import { SettingsPlaybackSectionComponent } from './settings-playback-section.component';

/**
 * Live failover is driven by the web player's playback diagnostic. The same
 * diagnostic powers VOD failover, so the row follows the same player gate —
 * but it works in the PWA too, where duplicate M3U streams are available.
 */
describe('SettingsPlaybackSectionComponent — live stream auto-failover', () => {
    let fixture: ComponentFixture<SettingsPlaybackSectionComponent>;

    const settingRow = (): Element | null =>
        fixture.nativeElement.querySelector(
            '[data-test-id="live-stream-auto-failover-setting"]'
        );

    function render(player: VideoPlayer): void {
        fixture.componentRef.setInput('form', createForm(player));
        fixture.componentRef.setInput('supportsVodMultiSource', false);
        fixture.detectChanges();
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                SettingsPlaybackSectionComponent,
                NoopAnimationsModule,
                ReactiveFormsModule,
                TranslateModule.forRoot(),
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(SettingsPlaybackSectionComponent);
        fixture.componentRef.setInput('players', []);
        fixture.componentRef.setInput('streamFormatEnum', StreamFormat);
    });

    it.each([
        VideoPlayer.Html5Player,
        VideoPlayer.VideoJs,
        VideoPlayer.ArtPlayer,
    ])('offers the toggle on %s, even without VOD multi-source', (player) => {
        render(player);

        expect(settingRow()).not.toBeNull();
    });

    it.each([VideoPlayer.MPV, VideoPlayer.VLC, VideoPlayer.EmbeddedMpv])(
        'hides the toggle on %s, which never reports a playback failure',
        (player) => {
            render(player);

            expect(settingRow()).toBeNull();
        }
    );
});

function createForm(player: VideoPlayer): FormGroup {
    return new FormGroup({
        player: new FormControl(player),
        webPlayerSharedControls: new FormControl(false),
        playerAmbientMode: new FormControl(false),
        detailTrailerBackdrop: new FormControl(false),
        showCaptions: new FormControl(false),
        playerUpNextRail: new FormControl(true),
        seriesAutoplay: new FormControl(true),
        playerUpNextCard: new FormControl(true),
        fullscreenChannelPanel: new FormControl(true),
        streamFormat: new FormControl(StreamFormat.AutoStreamFormat),
        openStreamOnDoubleClick: new FormControl(false),
        showExternalPlaybackBar: new FormControl(true),
        embeddedMpvFrameCopy: new FormControl(false),
        mpvPlayerPath: new FormControl(''),
        mpvPlayerArguments: new FormControl(''),
        mpvReuseInstance: new FormControl(false),
        vlcPlayerPath: new FormControl(''),
        vlcPlayerArguments: new FormControl(''),
        vlcReuseInstance: new FormControl(false),
        recordingFolder: new FormControl(''),
        vodAutoFailover: new FormControl(false),
        liveStreamAutoFailover: new FormControl(true),
    });
}
