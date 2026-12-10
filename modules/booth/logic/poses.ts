/** For rooms without a theme. */
const POSES = [
  "Cười thật tươi nào!",
  "Giơ tay chữ V",
  "Làm mặt xấu nhất có thể",
  "Chống cằm, nhìn mơ màng",
  "Bắn tim cho cả nhóm",
  "Há hốc mồm ngạc nhiên",
  "Nháy một mắt",
  "Tạo dáng thật ngầu",
];

/** `poses` are the theme's. */
export function poseOf(round: number, poses: readonly string[] = []): string {
  const list = poses.length > 0 ? poses : POSES;
  return list[(round - 1) % list.length]!;
}
