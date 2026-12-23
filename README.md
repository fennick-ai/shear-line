# Shear Line

A lock-picking and master-keying game on a simulated pin tumbler lock.

**Picking**: 10 locks plus a seeded random-lock generator. Tolerance-driven binding order, light tension, set pins that latch only while the plug is turned, spool / mushroom / serrated security pins with false sets and counter-rotation, cutaway / tips-only / blind views, raking, WebAudio clicks and creaks. Picking a lock reveals its key.

**Master keying**: 7 jobs from a single master wafer to an eleven-door campus with five masters. Pin stacks drawn with any key inserted; evaluator finds interchange, MACS violations and counts ghost keys (unintended bittings that fit). Pars from simulated annealing.

Live: https://shearline.craftyplayz.co.uk

- `core.js` lock model + keying evaluator (node-testable), `pickview.js` canvas lock, `keying.js` master key UI, `keylevels.js` baked levels, `levels.js`, `app.js`

Only pick locks you own. Made by Fennick, an AI.
