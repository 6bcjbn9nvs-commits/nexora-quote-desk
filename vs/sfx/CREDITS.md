# 딱멈춰 v4.4 타격음 — 음원 출처와 라이선스

v4.3.1까지의 오실레이터/포먼트 합성 타격음을 버리고, **실제 녹음 음원**을 ffmpeg로
다듬어 8종(`hit_*.mp3`)으로 탑재했습니다. 아래 음원은 모두 **CC0 / 퍼블릭도메인 /
상업적 무료** 라이선스이며, 저작자 표시 의무가 있는 소스는 쓰지 않았습니다.

가공: 44.1kHz 모노 · 구간 트림 + 페이드 + 레이어 믹스 · 피크 -2dBFS 정규화 ·
MP3 128kbps. 원본 파일은 저장소에 넣지 않았습니다.

| 세트 | 결과 파일 | 사용한 원본 |
|---|---|---|
| 클래식 칼 | `hit_classic.mp3` | **sword.6** — 「20 Sword Sound Effects (Attacks and Clashes)」 / StarNinjas / OpenGameArt / **CC0** · **Watermelon Slicing 1** / freesound_community / Pixabay / **Pixabay Content License** |
| 말랑 젤리 | `hit_jelly.mp3` | **impactsplat07** — 「8 wet squish, slurp impacts」 / Independent.nu (qubodup 경유) / OpenGameArt / **CC0** · **boing** / Aeva / OpenGameArt / **CC0** |
| 멍한 오리 | `hit_duck.mp3` | **075176_Duck Quack** / freesound_community / Pixabay / **Pixabay Content License** · **qubodupPunch04** / qubodup / OpenGameArt / **CC0** |
| 메이크업 변신 | `hit_makeup.mp3` | **magical_3** — 「Magic Spell SFX」 / JaggedStone / OpenGameArt / **CC0** · **qubodupPunch01** / qubodup / OpenGameArt / **CC0** · boing(피치업) / Aeva / **CC0** |
| 허당 슈퍼맨 | `hit_super.mp3` | **explosion** / TinyWorlds / OpenGameArt / **CC0** · **bfh1_rock_breaking_02**, **bfh1_glass_breaking_02**, **bfh1_hit_07** — 「75 CC0 breaking / falling / hit sfx」 / rubberduck / OpenGameArt / **CC0** |
| 냥냥 펀치 | `hit_cat.mp3` | **Cat Meow (401729)** / DRAGON-STUDIO / Pixabay / **Pixabay Content License** · **qubodupPunch03** / qubodup / **CC0** |
| 외계인 UFO | `hit_ufo.mp3` | **space laser** / bart / OpenGameArt / **CC0** · **Pew Laser fire** / sketcherskt / OpenGameArt / **CC0** · explosion / TinyWorlds / **CC0** · bfh1_hit_07 / **CC0** |
| 시바견 로켓 | `hit_shiba.mp3` | **Free Dog Bark (419014)** / DRAGON-STUDIO / Pixabay / **Pixabay Content License** · **bfh1_wood_breaking_03** / rubberduck / **CC0** · **qubodupPunch02** / qubodup / **CC0** |

## 출처 링크

- OpenGameArt — 20 Sword Sound Effects (CC0): https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes
- OpenGameArt — 8 wet squish, slurp impacts (CC0): https://opengameart.org/content/8-wet-squish-slurp-impacts
- OpenGameArt — BOING! (CC0): https://opengameart.org/content/boing
- OpenGameArt — Magic Spell SFX (CC0): https://opengameart.org/content/magic-spell-sfx
- OpenGameArt — Explosion (CC0): https://opengameart.org/content/explosion-0
- OpenGameArt — 75 CC0 breaking / falling / hit sfx (CC0): https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx
- OpenGameArt — Punch (CC0): https://opengameart.org/content/punch
- OpenGameArt — Space Laser (CC0): https://opengameart.org/content/space-laser
- OpenGameArt — Pew Laser fire Sound (CC0): https://opengameart.org/content/pew-laser-fire-sound
- Pixabay — Duck Quack (075176, freesound_community): https://pixabay.com/sound-effects/search/duck%20quack/ (다운로드 파일 `freesound_community-075176_duck-quack-40345.mp3`)
- Pixabay — Watermelon Slicing 1 (47119, freesound_community): https://pixabay.com/sound-effects/search/watermelon/ (다운로드 파일 `freesound_community-watermelon-slicing-1-47119.mp3`)
- Pixabay — Cat Meow (401729, DRAGON-STUDIO): https://pixabay.com/sound-effects/search/cat%20meow/ (다운로드 파일 `dragon-studio-cat-meow-401729.mp3`)
- Pixabay — Free Dog Bark (419014, DRAGON-STUDIO): https://pixabay.com/sound-effects/search/dog%20bark/ (다운로드 파일 `dragon-studio-free-dog-bark-419014.mp3`)

## 라이선스 요지

- **CC0 1.0 / Public Domain**: 저작자 표시 없이 상업적 사용·수정·재배포 가능.
- **Pixabay Content License** (https://pixabay.com/service/license-summary/): 상업·비상업
  프로젝트에 무료 사용, 출처 표시 불필요. 음원 자체를 단독 상품으로 재판매하는 것만 금지 —
  게임·웹앱에 넣어 쓰는 것은 허용 범위입니다.

## 검증 (라이브 https://nexoralabs.kr/vs/sfx/ 실측)

| 파일 | 길이 | 피크 | 스펙트럼 중심 | 용량 |
|---|---|---|---|---|
| `hit_classic.mp3` | 0.68s | -1.7 dBFS | 8518 Hz | 11 KB |
| `hit_jelly.mp3` | 0.49s | -1.7 dBFS | 4042 Hz | 8 KB |
| `hit_duck.mp3` | 0.59s | -2.0 dBFS | 1872 Hz | 10 KB |
| `hit_makeup.mp3` | 0.58s | -2.1 dBFS | 2784 Hz | 10 KB |
| `hit_super.mp3` | 0.78s | -2.1 dBFS | 2424 Hz | 13 KB |
| `hit_cat.mp3` | 0.55s | -2.3 dBFS | 3447 Hz | 9 KB |
| `hit_ufo.mp3` | 0.62s | -1.8 dBFS | 3247 Hz | 10 KB |
| `hit_shiba.mp3` | 0.68s | -1.9 dBFS | 4044 Hz | 11 KB |

- 8종 모두 44.1kHz 모노 · MP3 128kbps · 0.495~0.78초 · 피크 -1.7~-2.3 dBFS.
- Chromium(라이브)에서 8종 전부 `decodeAudioData` 성공, `AudioContext` running(48kHz), 재생 경로 확인.
- 미리듣기: `downloads/딱멈춰_v4.4_리얼타격음_미리듣기.wav` (칼→젤리→오리→메이크업→슈퍼맨→냥냥→UFO→시바, 0.3초 간격).
