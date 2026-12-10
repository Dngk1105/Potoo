/** Suggestions until themes bring their own (E4). */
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

export const poseOf = (round: number): string => POSES[(round - 1) % POSES.length]!;
