# REBUILD FROM ZERO — Best Flight Game (Lyso tap 2026-11-26 18:59 WIB)

Old entry (~/workspace/makefun/best-flight-game-20261126-0057/entry/, commit ca9a228)
was judged by Lyso STILL UGLY / STILL FAR from the refs. Do NOT polish it.
Do NOT copy its game/src files. Write a fresh game from scratch in
~/workspace/makefun/best-flight-game-20261126-0057/rebuild/.

## Concept kept (only this)
Ember Archipelago, golden-hour volcanic archipelago, twin-prop STOL
"Cendrawasih-7", pilot Arun "Ember", 6 sorties (ring run / landing /
supply drop / rescue / night / storm). Measure sheet checklist C1-C5 + C0
still applies (see ../MEASURE-SHEET.md).

## Why the old build lost (diagnosis from viewing refs side-by-side)
- Solstice cover: plane LOW over SEA (sea ~50% of frame), sun-glitter path
  on the water, LOW GREEN island hills, small trees/houses/turbine, gold
  ring large ahead, plane banked 3/4 rear, slim HUD. Sky pink-orange.
- Old build: ONE GIANT BROWN CONE fills the frame, camera too close/low,
  plane foreshortened to a wing, no sea glitter, sun = white wash blob,
  smoke column = dark blob, debrief card over black void.
- Fix is WORLD LAYOUT + CAMERA, not more HUD: LOW islands (max ~120 m),
  volcano FAR away and hazy in the background, SEA dominant in the cover,
  chase camera FURTHER BACK and HIGHER (plane 1/4 frame height, 3/4 rear).

## Fresh visual core (write from scratch, own words, in-session)
- World: heightfield 256x256 over ~4000 m, 5-6 low gaussian islands,
  beach sand ring, grass low slopes, rock only on steep, trees instanced
  ~1500 clustered in valleys, village (instanced houses, varied roofs),
  turbines on a ridge, lighthouse on a point, river, far hazy islands.
  Volcano is a DISTANT background island, not the frame.
- Water: analytic waves, sun glitter path aligned with sun dir, Fresnel,
  foam ring at shoreline. Deep teal + orange-pink glitter, never flat blue.
- Light: DirectionalLight warm 0xffb36b intensity 2.5, low sun 8-15 deg;
  HemisphereLight sky cool / ground warm 0.8; RoomEnvironment PMREM,
  environmentIntensity 0.6; ACES exposure 1.05; FogExp2 colour == horizon
  #ff9e46-ish, density 0.0015-0.0035. Sun disc + halo visible in cover.
  Sky dome 3-stop gradient (violet zenith / pink mid / orange horizon),
  6-12 billboard cloud groups, pink-orange undersides.
- Aircraft: built machine — tapered fuselage sections, dihedral wings +
  rounded tips, tailplane + fin, nacelles, gear, translucent prop-blur
  DISCS (never grey circles), nav lights, teal/amber/white livery stripes.
  NO text decal on fuselage. Chase: 3/4 rear, banked 10-20 deg.
- HUD (slim, Solstice-like): mission card top-left, heading tape top-centre,
  wind/view top-right, slim speed tape left, slim alt tape right, fuel/hull
  bars + attitude mini bottom-left, radar minimap bottom-right. Legible at
  768 px wide.
- Cockpit: curved canopy arch, panel bottom <=30%, 4 lit gauges with bezels
  + yoke silhouette, runway + guidance centred, sun disc visible through
  glass, NO white-wash (small disc, clouds, controlled exposure).
- Storm: rain = LineSegments streaks; dark cloud masses at 2 heights;
  terrain still readable via cool fill; gold beam BRIGHT (emissive + glow
  sprite, narrow, high opacity); village lights visible.
- Debrief: card max 55% frame width, placed so the parked plane + strip +
  sunset are FULLY VISIBLE beside/below it — never behind the card, never
  a black void.

## Shots (deterministic ?shot=<name>&seed=1, window.__shotReady)
1. chase-ring — plane over SEA toward island, sun + glitter left, ring large
   ahead NOT occluded by wing, green hills + far islands.
2. cockpit-landing — runway centred, gauges lit, sun + terrain in glass.
3. storm-drop — bright gold beam + village, rain streaks, layered clouds.
4. map-debrief — grade S card + live dusk scene, parked plane fully visible.

## Gates
- game/ plain files, <=993 files, <=48 MiB, index.html <=1 MiB, no symlinks,
  ZERO network refs (import map only to game/), Three.js vendored under
  game/vendor/ (copy from kit starter vendor, do not re-download).
- main.ts = kit starter pattern (copy game/ + screenshots/, buildDossier);
  vendor/makefun-game.ts copied UNCHANGED from kit starter.
- 4 screenshots 1280x720, each <=256 KiB, real renders via headless CDP
  shoot tool (reuse the pattern from ../entry/tools/shoot.mjs — rewrite it
  in your own words for the rebuild paths, or copy that tool file as-is;
  tooling is not game code).
- 6 sorties playable: keyboard + mouse, throttle/turn discipline scoring,
  fuel + hull + G-limit, storm timer on at least one, landing scoring,
  crash reason shown. Zero console errors. Frame time p50/p95 reported.
- Authorship: write code in-session in >=2 passes (build, then a second
  edit pass on the entrypoint/main files). NEVER copy old entry game code
  or ref code. README from kit template, LICENSE MIT.
- NO submit, NO kit-check final here — coordinator verifies + parent runs
  kit check only after Lyso taps the rebuild visuals.
