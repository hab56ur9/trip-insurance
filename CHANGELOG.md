# Changelog

## [0.9.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.8.3...trip-insurance-v0.9.0) (2026-12-18)


### Features

* **contracts:** accept only oracles that the deployer approved ([90492da](https://github.com/hab56ur9/trip-insurance/commit/90492da7b3fae51be4b9b91de90c26e544cbb7cf))
* **contracts:** read policies and bookings in one call each ([a14d4b6](https://github.com/hab56ur9/trip-insurance/commit/a14d4b62dc273a4261598c81634b54b07577631f))
* **deck:** pin the join QR to every slide and fold joining into the send step ([af4303e](https://github.com/hab56ur9/trip-insurance/commit/af4303e683f8cf7de18827ddf4d5301e1db72063))
* **deck:** rebuild the final deck around the grading form ([69f23fb](https://github.com/hab56ur9/trip-insurance/commit/69f23fb55c5eb20dba9124540976f83e3e3ae599))
* final release — oracle allowlist, one-call reads, heap ranking, deck by grading form ([521e322](https://github.com/hab56ur9/trip-insurance/commit/521e32234b1d388bb63698dc4a72018b74f55dd3))
* **ui:** restyle the buyer and investor screens with cards, a guide and a progress track ([f7976a2](https://github.com/hab56ur9/trip-insurance/commit/f7976a2de5d070377ea5a45bf7332aabf160c864))
* **ui:** split roles from the demo, key sheet, stacked carousel, home split ([9327356](https://github.com/hab56ur9/trip-insurance/commit/9327356579bf53bdc2faa50b4f7c4c777ec5a1b3))


### Bug Fixes

* **scripts:** run the local chain on 1-second blocks and export the deployed oracle ([f39c4d8](https://github.com/hab56ur9/trip-insurance/commit/f39c4d8637a248e69e389165527210f05d7a8525))
* **services:** recover the oracle after a failed send and pipeline booking mints ([1188478](https://github.com/hab56ur9/trip-insurance/commit/118847821ed0d3059635733865d02ae64b85e0e2))


### Performance Improvements

* **contracts:** rank bids with a heap when binding ([7c405fd](https://github.com/hab56ur9/trip-insurance/commit/7c405fd9101d32ad55ad7b259d1d63916fbf3991))
* **ui:** read the chain in one call per refresh and confirm writes sooner ([4fa19cf](https://github.com/hab56ur9/trip-insurance/commit/4fa19cfaa0f7a9ee689d3a3bd3b2ca020b2a4d7b))

## [0.8.3](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.8.2...trip-insurance-v0.8.3) (2026-11-21)


### Bug Fixes

* **ui:** mint fresh bookings when the old ones are half spent ([3916992](https://github.com/hab56ur9/trip-insurance/commit/39169925202ca99b3258cb390e734912655061bd))

## [0.8.2](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.8.1...trip-insurance-v0.8.2) (2026-11-21)


### Bug Fixes

* **ci:** split the Pages build and deploy into two jobs ([b003434](https://github.com/hab56ur9/trip-insurance/commit/b0034344fddbce371dd4032687e0ab88e706cf51))
* **ci:** split the Pages build and deploy into two jobs ([158bbc9](https://github.com/hab56ur9/trip-insurance/commit/158bbc90d18b86028c224e9228f10eb6171e61a4))

## [0.8.1](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.8.0...trip-insurance-v0.8.1) (2026-11-21)


### Bug Fixes

* **deck:** show the embedded screens before the presenter key is set ([5c53124](https://github.com/hab56ur9/trip-insurance/commit/5c531247090dd3af7dc99261b47c19d914f08ae3))
* **deck:** show the embedded screens before the presenter key is set ([90376fc](https://github.com/hab56ur9/trip-insurance/commit/90376fcc97a01c12626de64111b8cb3d484c0f61))

## [0.8.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.7.0...trip-insurance-v0.8.0) (2026-11-21)


### Features

* **deck:** join QR and participant sheet link on the fund slide ([4494187](https://github.com/hab56ur9/trip-insurance/commit/44941871eebc506bc51f3f7e6a9ab68b4e9b3bfb))
* **deck:** put the participant sheet link next to the participant count ([469f86e](https://github.com/hab56ur9/trip-insurance/commit/469f86ec1081abc8d3fef9ef7dc001aec1f1d5e9))
* **deck:** show a small join QR on the fund slide ([05fed0d](https://github.com/hab56ur9/trip-insurance/commit/05fed0d17ffd333dc4cd2f19582431388400b7e5))


### Bug Fixes

* **deck:** drop the stale judging-start jump that crashed the local deck ([632935f](https://github.com/hab56ur9/trip-insurance/commit/632935f0ec42c4f99faf4e687d78aa55a07adb7d))
* **demo:** keep both demo policies open until slide 8 ([ebad341](https://github.com/hab56ur9/trip-insurance/commit/ebad341f796236e142840279525cce2731c45f85))
* **demo:** keep both demo policies open until slide 8 ([31f5e4c](https://github.com/hab56ur9/trip-insurance/commit/31f5e4ca6048baf768ba695650cc043c4e48e73a))

## [0.7.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.6.1...trip-insurance-v0.7.0) (2026-11-21)


### Features

* judge as soon as the oracle reports after binding ([9889942](https://github.com/hab56ur9/trip-insurance/commit/9889942bc8ad900caaee15c166f6fd7a55f98374))
* judge as soon as the oracle reports after binding ([c3b299e](https://github.com/hab56ur9/trip-insurance/commit/c3b299e22cc9f57f1a303685112e81cb9552834b))

## [0.6.1](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.6.0...trip-insurance-v0.6.1) (2026-11-21)


### Bug Fixes

* **ci:** let the Pages deploy read workflow artifacts ([635758d](https://github.com/hab56ur9/trip-insurance/commit/635758d79f0cf6c070a1dc9f4e4dbc706e74f64e))
* **ci:** let the Pages deploy read workflow artifacts ([e924e27](https://github.com/hab56ur9/trip-insurance/commit/e924e27a76f29a1b1ee9dfb1fc9384361346d8ed))

## [0.6.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.5.1...trip-insurance-v0.6.0) (2026-11-21)


### Features

* **demo:** finish a demo policy in about five minutes ([1f2502e](https://github.com/hab56ur9/trip-insurance/commit/1f2502e3531e64d90c977a1239876092e9c2ce1c))
* **demo:** finish a demo policy in about five minutes ([080fbd8](https://github.com/hab56ur9/trip-insurance/commit/080fbd866ea89d1c25485550a1e84110191ea815))
* let the buyer close bidding early ([64b4702](https://github.com/hab56ur9/trip-insurance/commit/64b470254e6bfa9c1c2dbeee568ee90464129ebd))
* let the buyer close bidding early ([9a95d61](https://github.com/hab56ur9/trip-insurance/commit/9a95d61e63c73e819bc57c35996e1192e78f871d))
* **ui:** show the wallet balance on the investor screen ([341d986](https://github.com/hab56ur9/trip-insurance/commit/341d986950a871a0ea90ed5b391ecdefcb65ed61))
* **ui:** show the wallet balance on the investor screen ([d91e37d](https://github.com/hab56ur9/trip-insurance/commit/d91e37daced208e2c85e27562043778b6b02875f))


### Reverts

* restore the 5-minute bidding gap and 15-minute booking start ([d971610](https://github.com/hab56ur9/trip-insurance/commit/d9716109984f3fd9f183223f6b3f55a4c4966ac9))

## [0.5.1](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.5.0...trip-insurance-v0.5.1) (2026-11-21)


### Bug Fixes

* **ui:** mint demo bookings from the presenter wallet on public networks ([11a1d00](https://github.com/hab56ur9/trip-insurance/commit/11a1d0091bd77dff3587cf42cc6010d9674d8645))
* **ui:** show booking import progress and start demo bookings in 15 minutes ([0224cfe](https://github.com/hab56ur9/trip-insurance/commit/0224cfee2a7817c7f0c38d5c8ebb2c26e18b469f))
* **ui:** survive the public RPC rate limit ([a0c5b0d](https://github.com/hab56ur9/trip-insurance/commit/a0c5b0d6fb61e85308d2dea44365e79a24938517))

## [0.5.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.4.0...trip-insurance-v0.5.0) (2026-11-21)


### Features

* **ui:** run the demo deck on native screens with a presenter wallet ([7e44443](https://github.com/hab56ur9/trip-insurance/commit/7e44443dc3975fa73336d0b06f5ef40978cf1952))

## [0.4.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.3.0...trip-insurance-v0.4.0) (2026-11-21)


### Features

* **plugin:** add demo and dev skills and a review agent ([3281eda](https://github.com/hab56ur9/trip-insurance/commit/3281eda8dc4588e3ab53713d4e64278c190047e6))
* **plugin:** add simplify agent ([28e2995](https://github.com/hab56ur9/trip-insurance/commit/28e29951eb7160ec65a26ee6d072298de7a067ca))

## [0.3.0](https://github.com/hab56ur9/trip-insurance/compare/trip-insurance-v0.2.0...trip-insurance-v0.3.0) (2026-11-21)


### Features

* public demo on Base Sepolia with release-driven deploys ([bf5a5ac](https://github.com/hab56ur9/trip-insurance/commit/bf5a5ac6afa72c21039400704385c70c53904fd7))
