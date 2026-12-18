// Demonstration content: openly published player test streams (Shaka Player
// demo assets). They let the app be tried before adding a real source.

const G = 'https://storage.googleapis.com/';
const ICON = G + 'shaka-asset-icons/';

export function demoContent(t) {
  const live = t('demo.cat.live');
  const films = t('demo.cat.films');
  return {
    live: [
      { id: 'd-live', name: t('demo.live'), logo: ICON + 'tears_of_steel.png', cid: live, url: G + 'shaka-live-assets/player-source.m3u8' },
      { id: 'd-pattern', name: t('demo.pattern'), logo: ICON + 'apple_test_pattern.png', cid: live, url: G + 'shaka-demo-assets/apple-advanced-stream-fmp4/master.m3u8' },
    ],
    vod: [
      { id: 'd-sintel', name: 'Sintel', logo: ICON + 'sintel.png', cid: films, url: G + 'shaka-demo-assets/sintel-fmp4-aes/master.m3u8', year: '2010' },
      { id: 'd-bbb', name: 'Big Buck Bunny: The Dark Truths', logo: ICON + 'dark_truth.png', cid: films, url: G + 'shaka-demo-assets/bbb-dark-truths-hls/hls.m3u8', year: '2013' },
      { id: 'd-angel', name: 'Angel One', logo: ICON + 'angel_one.png', cid: films, url: G + 'shaka-demo-assets/angel-one-hls/hls.m3u8', year: '2016' },
    ],
    series: [],
    cats: { live: [{ id: live, name: live }], vod: [{ id: films, name: films }], series: [] },
  };
}
