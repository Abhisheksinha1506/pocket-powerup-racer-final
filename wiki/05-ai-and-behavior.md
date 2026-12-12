# AI & Behavior

## AI (invented, simplified)

- `aiSkill` in [0.75, 1.0) per car at spawn.
- Steering: proportional control toward a lookahead point
  ~14 track samples ahead; demand clamped to [-1, 1].
- Speed: class max x skill, reduced to 55%/80% for sharp or
  medium upcoming curvature; brakes when overspeed.
- Power-ups: collects pads like the player; fires with
  probability ~0.25 x skill per second.
- No rubber-banding, pack logic, or taunts.

Wrecked cars spin and are excluded from ranking.
