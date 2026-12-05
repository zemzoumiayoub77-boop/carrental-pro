/** Zones of the top-view car diagram (contract damage marking). */
export const DAMAGE_ZONES = [
  "front_bumper",
  "hood",
  "windshield",
  "roof",
  "rear_window",
  "trunk",
  "rear_bumper",
  "front_left_wing",
  "front_left_door",
  "rear_left_door",
  "rear_left_wing",
  "front_right_wing",
  "front_right_door",
  "rear_right_door",
  "rear_right_wing",
  "wheel_front_left",
  "wheel_front_right",
  "wheel_rear_left",
  "wheel_rear_right",
] as const;
export type DamageZone = (typeof DAMAGE_ZONES)[number];

export const MAX_CONTRACT_PHOTOS = 8;
