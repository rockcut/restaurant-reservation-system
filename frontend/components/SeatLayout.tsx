"use client";

import {
  COUNTER_SEATS,
  hasSameSeats as hasSameSeatList,
  isTableFullyBooked,
} from "@/lib/seatCombinations";

type Reservation = {
  id: number;
  seat: number;
  seats?: number[];
  name: string;
  people: number;
  time: string;
  plate: string | null;
  calendar_written: boolean;
};

type SeatLayoutProps = {
  seats: number[];
  reservations: Reservation[];
  selectedSeat: number | null;
  selectedSeats: number[];
  onSelectSeat: (seat: number) => void;

  // 席交換モード用
  isSwapMode: boolean;
  swapSeatA: number | null;
  swapSeatB: number | null;

  // カウンター表示
  showCounter?: boolean;
};

export default function SeatLayout({
  seats,
  reservations,
  selectedSeat,
  selectedSeats,
  onSelectSeat,
  isSwapMode,
  swapSeatA,
  swapSeatB,
  showCounter = true,
}: SeatLayoutProps) {
  const counterSeats = COUNTER_SEATS;

  const isCombinedReservation = (
    reservation: Reservation
  ) => {
    return (
      reservation.seats &&
      reservation.seats.length >= 2
    );
  };

  // 画面に表示する席番号（カウンター席は C1〜C3）
  const getSeatDisplayLabel = (seat: number) =>
    seat >= 101 ? `C${seat - 100}` : `${seat}`;

  const getCombinedSeatLabel = (
    reservation: Reservation
  ) => {
    if (!reservation.seats) return "";

    return reservation.seats
      .slice()
      .sort((a, b) => a - b)
      .map(getSeatDisplayLabel)
      .join(" + ");
  };

  const hasSameSeats = (
    reservation: Reservation,
    targetSeats: number[]
  ) => hasSameSeatList(reservation.seats, targetSeats);

  const findReservationForSeat = (
    seat: number
  ) => {
    return reservations.find((reservation) => {
      if (
        reservation.seats &&
        reservation.seats.length > 0
      ) {
        return reservation.seats.includes(seat);
      }

      return reservation.seat === seat;
    });
  };

  // 店内カレンダー未記入の予約に付ける注意マーク
  // positionClass: マークの位置（はみ出しを隠すブロックでは内側に置く）
  const renderCalendarWarning = (
    reservation: Reservation | undefined,
    positionClass = "-right-2 -top-2"
  ) => {
    if (!reservation || reservation.calendar_written) {
      return null;
    }

    return (
      <span
        title="店内カレンダー未記入"
        className={`absolute ${positionClass} flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-yellow-400 text-sm text-black shadow`}
      >
        ⚠
      </span>
    );
  };

  const isSwapSelected = (seat: number) => {
    return (
      seat === swapSeatA ||
      seat === swapSeatB
    );
  };

  const renderSingleSeat = (seat: number) => {
    const reservation =
      findReservationForSeat(seat);

    const isPlateReservation =
      reservation?.plate === "希望する";

    const isSelected = isSwapMode
      ? isSwapSelected(seat)
      : selectedSeats.includes(seat);

    return (
      <div
        key={seat}
        onClick={() => onSelectSeat(seat)}
        className={`relative flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg text-white ${
          isSelected
            ? "bg-blue-500"
            : reservation
              ? "bg-orange-500"
              : "bg-green-500"
        } ${
          isPlateReservation
            ? "border-4 border-red-500"
            : ""
        }`}
      >
        {renderCalendarWarning(reservation)}

        <div className="text-lg font-bold">
          {seat}
        </div>

        {reservation && (
          <>
            <div className="text-xs">
              {reservation.name}
            </div>

            <div className="text-xs">
              {reservation.time}・
              {reservation.people}名
            </div>
          </>
        )}
      </div>
    );
  };

  // displaySeats:
  // 画面上でこのブロックに表示する席
  // （4席・5席予約は1つの予約を2つのブロックに分けて表示する）
  // roundedClass:
  // ブロックの角の形（カウンター席は丸みのある横長ブロック）
  const renderCombinedReservation = (
    reservation: Reservation,
    widthClass: string,
    displaySeats?: number[],
    roundedClass = "rounded-lg"
  ) => {
    const reservationSeats = (
      reservation.seats ?? []
    )
      .slice()
      .sort((a, b) => a - b);

    const combinedSeats = (
      displaySeats ?? reservationSeats
    )
      .slice()
      .sort((a, b) => a - b);

    // 1つの予約が複数ブロックに分かれて表示されているか
    const isSplitReservation =
      combinedSeats.length !==
      reservationSeats.length;

    const blockKey = `${reservation.id}-${combinedSeats.join("-")}`;

    const isPlateReservation =
      reservation.plate === "希望する";
      
    // ==========================
    // 席交換モード
    // ==========================
    if (isSwapMode) {
      return (
        <div
          key={blockKey}
          className={`relative flex h-24 ${widthClass} overflow-hidden ${roundedClass}`}
        >
          {renderCalendarWarning(
            reservation,
            roundedClass === "rounded-full"
              ? "right-4 top-1"
              : "right-1 top-1"
          )}

          {combinedSeats.map(
            (seat, index) => {
              const selected =
                isSwapSelected(seat);

              return (
                <div
                  key={seat}
                  onClick={() =>
                    onSelectSeat(seat)
                  }
                  className={`flex flex-1 cursor-pointer flex-col items-center justify-center text-white ${
                    selected
                      ? "bg-blue-500"
                      : "bg-orange-500"
                  } ${
                    index !==
                    combinedSeats.length - 1
                      ? "border-r border-orange-300"
                      : ""
                  }`}
                >
                  <div className="text-lg font-bold">
                    {getSeatDisplayLabel(seat)}
                  </div>

                  <div className="text-xs">
                    {reservation.name}
                  </div>
                </div>
              );
            }
          )}
        </div>
      );
    }

    // ==========================
    // 通常モード
    // ==========================

    // 4席・5席予約は、どちらのブロックを押しても
    // 予約全体を選択中として表示する
    const isSelected =
      selectedSeat !== null &&
      reservationSeats.includes(
        selectedSeat
      );

    return (
      <div
        key={blockKey}
        onClick={() => {
          if (combinedSeats.length > 0) {
            onSelectSeat(
              combinedSeats[0]
            );
          }
        }}

        className={`relative flex h-24 ${widthClass} cursor-pointer flex-col items-center justify-center ${roundedClass} text-white ${
          isSelected
            ? "bg-blue-500"
            : "bg-orange-500"
        } ${
          isPlateReservation
            ? "border-4 border-red-500"
            : ""
        }`}
      >
        {renderCalendarWarning(reservation)}

        <div className="text-lg font-bold">
          {combinedSeats
            .map(getSeatDisplayLabel)
            .join(" + ")}
        </div>

        {isSplitReservation && (
          <div className="text-xs">
            （{getCombinedSeatLabel(
              reservation
            )}で1予約）
          </div>
        )}

        <div className="text-sm font-semibold">
          {reservation.name}
        </div>

        <div className="text-xs">
          {reservation.time}・
          {reservation.people}名
        </div>
      </div>
    );
  };

  const findCombinedReservation = (
    targetSeats: number[]
  ) =>
    reservations.find(
      (reservation) =>
        isCombinedReservation(reservation) &&
        hasSameSeats(reservation, targetSeats)
    );

  const combined12 = findCombinedReservation([1, 2]);
  const combined23 = findCombinedReservation([2, 3]);
  const combined123 = findCombinedReservation([1, 2, 3]);
  const combined56 = findCombinedReservation([5, 6]);

  // 4席予約（2・3番 + 5・6番）
  const combined2356 = findCombinedReservation([
    2, 3, 5, 6,
  ]);

  // 5席予約（1・2・3番 + 5・6番）
  const combined12356 = findCombinedReservation([
    1, 2, 3, 5, 6,
  ]);

  // カウンター席の連結予約
  const combinedCounter12 = findCombinedReservation([
    101, 102,
  ]);
  const combinedCounter23 = findCombinedReservation([
    102, 103,
  ]);
  const combinedCounter123 = findCombinedReservation([
    101, 102, 103,
  ]);

  const renderCounterSeat = (seat: number) => {
    const reservation =
      findReservationForSeat(seat);

    const selected = isSwapMode
      ? isSwapSelected(seat)
      : selectedSeats.includes(seat);

    return (
      <div
        key={seat}
        onClick={() => onSelectSeat(seat)}
        className={`relative flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-full text-white ${
          selected
            ? "bg-blue-500"
            : reservation
              ? "bg-orange-500"
              : "bg-green-500"
        }`}
      >
        {renderCalendarWarning(reservation)}

        <div className="text-sm font-bold">
          {getSeatDisplayLabel(seat)}
        </div>

        {reservation && (
          <div className="text-xs">
            {reservation.name}
          </div>
        )}
      </div>
    );
  };

  // テーブル席がすべて埋まっていれば満席
  // （カウンター席は判定に含めない）
  const isFullyBooked =
    isTableFullyBooked(reservations);

  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-2xl font-semibold">
          テーブル席
        </h2>

        {isFullyBooked && (
          <span className="rounded-full bg-red-600 px-4 py-1 text-lg font-bold text-white">
            満席
          </span>
        )}
      </div>

      <div className="flex gap-4">
        {(() => {
          // 5席予約：1・2・3番席の3席連結として表示
          if (combined12356) {
            return renderCombinedReservation(
              combined12356,
              "w-80",
              [1, 2, 3]
            );
          }

          // 4席予約：1番席 + 2・3番席の2席連結として表示
          if (combined2356) {
            return (
              <>
                {renderSingleSeat(1)}

                {renderCombinedReservation(
                  combined2356,
                  "w-52",
                  [2, 3]
                )}
              </>
            );
          }

          if (combined123) {
            return renderCombinedReservation(
              combined123,
              "w-80"
            );
          }

          if (combined12) {
            return (
              <>
                {renderCombinedReservation(
                  combined12,
                  "w-52"
                )}

                {renderSingleSeat(3)}
              </>
            );
          }

          if (combined23) {
            return (
              <>
                {renderSingleSeat(1)}

                {renderCombinedReservation(
                  combined23,
                  "w-52"
                )}
              </>
            );
          }

          return (
            <>
              {renderSingleSeat(1)}
              {renderSingleSeat(2)}
              {renderSingleSeat(3)}
            </>
          );
        })()}
      </div>

      <div className="mt-6 flex gap-4">
        <div className="h-24 w-24"></div>

        {(() => {
          // 4席・5席予約：5・6番席の2席連結として表示
          const largeReservation =
            combined12356 ?? combined2356;

          if (largeReservation) {
            return renderCombinedReservation(
              largeReservation,
              "w-52",
              [5, 6]
            );
          }

          if (combined56) {
            return renderCombinedReservation(
              combined56,
              "w-52"
            );
          }

          return (
            <>
              {renderSingleSeat(5)}
              {renderSingleSeat(6)}
            </>
          );
        })()}
      </div>

      {showCounter && (
        <>
          <h2 className="mt-10 mb-4 text-2xl font-semibold">
            カウンター
          </h2>

          <div className="mb-10 flex items-center gap-4">
            {(() => {
              // 3席連結：C1 + C2 + C3
              if (combinedCounter123) {
                return renderCombinedReservation(
                  combinedCounter123,
                  "w-56",
                  undefined,
                  "rounded-full"
                );
              }

              // 2席連結：C1 + C2
              if (combinedCounter12) {
                return (
                  <>
                    {renderCombinedReservation(
                      combinedCounter12,
                      "w-36",
                      undefined,
                      "rounded-full"
                    )}

                    {renderCounterSeat(103)}
                  </>
                );
              }

              // 2席連結：C2 + C3
              if (combinedCounter23) {
                return (
                  <>
                    {renderCounterSeat(101)}

                    {renderCombinedReservation(
                      combinedCounter23,
                      "w-36",
                      undefined,
                      "rounded-full"
                    )}
                  </>
                );
              }

              return counterSeats.map((seat) =>
                renderCounterSeat(seat)
              );
            })()}
          </div>
        </>
      )}
    </>
  );
}