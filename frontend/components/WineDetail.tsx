"use client";

import { useState } from "react";
import {
  getPhotoUrl,
  getTotalStock,
  getVintageLabel,
  getWineTypeColor,
  GLASS_BADGE_CLASS,
  PHOTO_LABELS,
  PhotoKind,
  sortVintages,
  Wine,
} from "@/lib/wine";

type WineDetailProps = {
  wine: Wine;
  // お客さま表示（在庫・スタッフ用メモを隠す）
  isCustomerMode: boolean;
  canEdit: boolean;
  onBack: () => void;
  onEdit: () => void;
  onAdjustStock: (vintageId: number, delta: number) => void;
};

export default function WineDetail({
  wine,
  isCustomerMode,
  canEdit,
  onBack,
  onEdit,
  onAdjustStock,
}: WineDetailProps) {
  const photos = (
    [
      ["front", wine.photo_front],
      ["back", wine.photo_back],
      ["top", wine.photo_top],
    ] as [PhotoKind, string | null][]
  )
    .map(([kind, path]) => ({
      kind,
      url: getPhotoUrl(path),
    }))
    .filter(
      (photo): photo is { kind: PhotoKind; url: string } =>
        photo.url !== null
    );

  const [selectedPhotoIndex, setSelectedPhotoIndex] =
    useState(0);

  const selectedPhoto =
    photos[Math.min(selectedPhotoIndex, photos.length - 1)];

  const vintages = sortVintages(wine.wine_vintages);

  // お客さま表示では在庫のある年度だけ出す
  const visibleVintages = isCustomerMode
    ? vintages.filter((item) => item.stock > 0)
    : vintages;

  const showStaffTools = canEdit && !isCustomerMode;

  return (
    <div className="rounded-lg bg-white p-6 shadow">
      <div className="mb-4 flex justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg bg-gray-600 px-4 py-2 text-white hover:bg-gray-700"
        >
          ← 一覧に戻る
        </button>

        {showStaffTools && (
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            編集
          </button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* ==========================
            写真
        ========================== */}

        <div>
          <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-gray-100">
            {selectedPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedPhoto.url}
                alt={`${wine.name_kana}（${PHOTO_LABELS[selectedPhoto.kind]}）`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-gray-400">
                写真なし
              </span>
            )}
          </div>

          {photos.length > 1 && (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {photos.map((photo, index) => (
                <button
                  key={photo.kind}
                  type="button"
                  onClick={() =>
                    setSelectedPhotoIndex(index)
                  }
                  className={`overflow-hidden rounded-lg border-2 ${
                    selectedPhoto?.kind === photo.kind
                      ? "border-blue-600"
                      : "border-transparent"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={PHOTO_LABELS[photo.kind]}
                    className="aspect-square w-full bg-gray-100 object-contain"
                  />
                  <div className="text-xs text-gray-600">
                    {PHOTO_LABELS[photo.kind]}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ==========================
            基本情報
        ========================== */}

        <div>
          <span
            className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${getWineTypeColor(
              wine.wine_type
            )}`}
          >
            {wine.wine_type}
          </span>

          {wine.by_the_glass && (
            <span
              className={`ml-2 inline-block rounded-full px-3 py-1 text-sm font-semibold ${GLASS_BADGE_CLASS}`}
            >
              🥂 グラス可
            </span>
          )}

          <h2 className="mt-2 text-3xl font-bold">
            {wine.name_kana}
          </h2>

          {wine.name_fr && (
            <p className="text-xl text-gray-600 italic">
              {wine.name_fr}
            </p>
          )}

          {!isCustomerMode && (
            <div className="my-4 rounded-lg bg-gray-100 p-4">
              <div className="text-sm text-gray-600">
                在庫合計
              </div>
              <div className="text-5xl font-bold">
                {getTotalStock(wine)}
                <span className="ml-1 text-xl">本</span>
              </div>
            </div>
          )}

          <dl className="mt-4 space-y-2">
            {[
              ["生産者", wine.producer],
              [
                "産地",
                [wine.country, wine.region]
                  .filter(Boolean)
                  .join(" / "),
              ],
              ["品種", wine.grape],
            ].map(
              ([label, value]) =>
                value && (
                  <div key={label} className="flex gap-2">
                    <dt className="w-16 shrink-0 font-semibold">
                      {label}
                    </dt>
                    <dd>{value}</dd>
                  </div>
                )
            )}
          </dl>

          {wine.note && (
            <p className="mt-4 whitespace-pre-wrap text-gray-700">
              {wine.note}
            </p>
          )}

          {/* ==========================
              年度別
          ========================== */}

          <h3 className="mt-6 mb-2 text-lg font-bold">
            {isCustomerMode ? "ご用意できる年" : "年度別の在庫"}
          </h3>

          {visibleVintages.length === 0 ? (
            <p className="text-gray-500">
              {isCustomerMode
                ? "ただいま在庫がありません"
                : "年度が登録されていません"}
            </p>
          ) : isCustomerMode ? (
            <div className="flex flex-wrap gap-2">
              {visibleVintages.map((item) => (
                <span
                  key={item.id}
                  className="rounded-lg bg-gray-100 px-4 py-2 text-xl"
                >
                  {getVintageLabel(item.vintage)}
                  {item.price !== null && (
                    <span className="ml-2 text-lg text-gray-700">
                      ¥{item.price.toLocaleString()}
                    </span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <div className="divide-y rounded-lg border">
              {visibleVintages.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3"
                >
                  <div className="w-14 text-lg font-bold">
                    {getVintageLabel(item.vintage)}
                  </div>

                  <div className="flex-1 text-sm text-gray-600">
                    {item.price !== null &&
                      `¥${item.price.toLocaleString()}`}
                    {item.note && (
                      <div>{item.note}</div>
                    )}
                  </div>

                  {showStaffTools && (
                    <button
                      type="button"
                      onClick={() =>
                        onAdjustStock(item.id, -1)
                      }
                      disabled={item.stock === 0}
                      className="h-10 w-10 rounded-lg bg-gray-200 text-xl disabled:opacity-30"
                    >
                      −
                    </button>
                  )}

                  <div
                    className={`w-12 text-center text-2xl font-bold ${
                      item.stock === 0 ? "text-red-600" : ""
                    }`}
                  >
                    {item.stock}
                  </div>

                  {showStaffTools && (
                    <button
                      type="button"
                      onClick={() =>
                        onAdjustStock(item.id, 1)
                      }
                      className="h-10 w-10 rounded-lg bg-gray-200 text-xl"
                    >
                      ＋
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
