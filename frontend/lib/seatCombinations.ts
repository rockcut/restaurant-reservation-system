// ==========================
// 席構成ルール
// ==========================

// テーブル席（テーブル4は存在しない）
export const TABLE_SEATS = [1, 2, 3, 5, 6];

// カウンター席
export const COUNTER_SEATS = [101, 102, 103];

// テーブル席で予約可能な組み合わせ
export const TABLE_SEAT_COMBINATIONS: number[][] = [
  [1],
  [2],
  [3],
  [5],
  [6],

  // 2席連結
  [1, 2],
  [2, 3],
  [5, 6],

  // 3席連結
  [1, 2, 3],

  // 4席予約（2・3番席 + 5・6番席）
  [2, 3, 5, 6],

  // 5席予約（1・2・3番席 + 5・6番席）
  [1, 2, 3, 5, 6],
];

// カウンター席で予約可能な組み合わせ
// （隣どうしのみ連結できる。C1 + C3 は不可）
export const COUNTER_SEAT_COMBINATIONS: number[][] = [
  ...COUNTER_SEATS.map((seat) => [seat]),

  // 2席連結
  [101, 102],
  [102, 103],

  // 3席連結
  [101, 102, 103],
];

// 予約可能なすべての組み合わせ
export const ALLOWED_SEAT_COMBINATIONS: number[][] = [
  ...TABLE_SEAT_COMBINATIONS,
  ...COUNTER_SEAT_COMBINATIONS,
];

const sortSeats = (seats: number[]) =>
  [...seats].sort((a, b) => a - b);

const isSameSeats = (a: number[], b: number[]) => {
  const sortedA = sortSeats(a);
  const sortedB = sortSeats(b);

  return (
    sortedA.length === sortedB.length &&
    sortedA.every((seat, index) => seat === sortedB[index])
  );
};

// 予約として確定できる席構成か
export const isValidSeatCombination = (seats: number[]) =>
  ALLOWED_SEAT_COMBINATIONS.some((combination) =>
    isSameSeats(combination, seats)
  );

// 選択途中の席構成として許可できるか
// （いずれかの予約可能な組み合わせに含まれていればOK）
// 例：4席予約のために 2 → 3 → 5 → 6 と順に選ぶ途中の [2, 3, 5]
export const isPartialSeatCombination = (seats: number[]) =>
  seats.length > 0 &&
  ALLOWED_SEAT_COMBINATIONS.some((combination) =>
    seats.every((seat) => combination.includes(seat))
  );

// 予約の席構成が指定した席と一致するか
export const hasSameSeats = (
  reservationSeats: number[] | undefined,
  targetSeats: number[]
) => {
  if (!reservationSeats) return false;

  return isSameSeats(reservationSeats, targetSeats);
};

// テーブル席（1・2・3・5・6番）がすべて予約済みか
// カウンター席は満席判定に含めない
export const isTableFullyBooked = (
  reservations: { seat: number; seats?: number[] }[]
) => {
  const reservedSeats = new Set<number>();

  reservations.forEach((reservation) => {
    const seats =
      reservation.seats && reservation.seats.length > 0
        ? reservation.seats
        : [reservation.seat];

    seats.forEach((seat) => reservedSeats.add(seat));
  });

  return TABLE_SEATS.every((seat) => reservedSeats.has(seat));
};
