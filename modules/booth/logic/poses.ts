import { translate } from "@/core/i18n/translate";

/** For rooms without a theme. */
const POSES = [
  translate("booth.poses.p1"),
  translate("booth.poses.p2"),
  translate("booth.poses.p3"),
  translate("booth.poses.p4"),
  translate("booth.poses.p5"),
  translate("booth.poses.p6"),
  translate("booth.poses.p7"),
  translate("booth.poses.p8"),
];

/** `poses` are the theme's. */
export function poseOf(round: number, poses: readonly string[] = []): string {
  const list = poses.length > 0 ? poses : POSES;
  return list[(round - 1) % list.length]!;
}
