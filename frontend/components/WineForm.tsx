"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  getPhotoUrl,
  PHOTO_LABELS,
  PhotoKind,
  removeWinePhotos,
  sortVintages,
  uploadWinePhoto,
  Wine,
  WINE_TYPES,
  WineType,
} from "@/lib/wine";

type WineFormProps = {
  // 未指定なら新規登録
  initialWine?: Wine;
  onCancel: () => void;
  onSaved: (wineId: number) => void;
  onDeleted: () => void;
};

type VintageRow = {
  // 既存の行はDBのid、新しく追加した行は null
  id: number | null;
  vintage: string;
  stock: string;
  price: string;
  note: string;
};

const PHOTO_KINDS: PhotoKind[] = ["front", "back", "top"];

const PHOTO_COLUMNS = {
  front: "photo_front",
  back: "photo_back",
  top: "photo_top",
} as const;

const toNullable = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

const toNumberOrNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
};

export default function WineForm({
  initialWine,
  onCancel,
  onSaved,
  onDeleted,
}: WineFormProps) {
  const [nameKana, setNameKana] = useState(
    initialWine?.name_kana ?? ""
  );
  const [nameFr, setNameFr] = useState(
    initialWine?.name_fr ?? ""
  );
  const [wineType, setWineType] = useState<WineType>(
    initialWine?.wine_type ?? "赤"
  );
  const [producer, setProducer] = useState(
    initialWine?.producer ?? ""
  );
  const [country, setCountry] = useState(
    initialWine?.country ?? "フランス"
  );
  const [region, setRegion] = useState(
    initialWine?.region ?? ""
  );
  const [grape, setGrape] = useState(
    initialWine?.grape ?? ""
  );
  const [note, setNote] = useState(initialWine?.note ?? "");
  const [byTheGlass, setByTheGlass] = useState(
    initialWine?.by_the_glass ?? false
  );

  const [vintageRows, setVintageRows] = useState<VintageRow[]>(
    () => {
      const rows = sortVintages(
        initialWine?.wine_vintages ?? []
      ).map((item) => ({
        id: item.id,
        vintage:
          item.vintage === null ? "" : String(item.vintage),
        stock: String(item.stock),
        price: item.price === null ? "" : String(item.price),
        note: item.note ?? "",
      }));

      return rows.length > 0
        ? rows
        : [
            {
              id: null,
              vintage: "",
              stock: "0",
              price: "",
              note: "",
            },
          ];
    }
  );

  // 新しく選んだ写真（保存時にアップロード）
  const [newPhotos, setNewPhotos] = useState<
    Partial<Record<PhotoKind, File>>
  >({});

  // 削除する既存写真
  const [removedPhotos, setRemovedPhotos] = useState<
    Partial<Record<PhotoKind, boolean>>
  >({});

  const [previewUrls, setPreviewUrls] = useState<
    Partial<Record<PhotoKind, string>>
  >({});

  const [isSaving, setIsSaving] = useState(false);

  // 作ったプレビューURLは画面を閉じたときにまとめて片付ける
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const createdUrls = createdUrlsRef.current;

    return () => {
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const getCurrentPhotoPath = (kind: PhotoKind) =>
    initialWine?.[PHOTO_COLUMNS[kind]] ?? null;

  const getDisplayPhotoUrl = (kind: PhotoKind) => {
    if (previewUrls[kind]) return previewUrls[kind];
    if (removedPhotos[kind]) return null;
    return getPhotoUrl(getCurrentPhotoPath(kind));
  };

  const handleSelectPhoto = (
    kind: PhotoKind,
    file: File | undefined
  ) => {
    if (!file) return;

    const url = URL.createObjectURL(file);
    createdUrlsRef.current.push(url);

    setNewPhotos((prev) => ({ ...prev, [kind]: file }));
    setPreviewUrls((prev) => ({ ...prev, [kind]: url }));
    setRemovedPhotos((prev) => ({ ...prev, [kind]: false }));
  };

  const handleRemovePhoto = (kind: PhotoKind) => {
    setNewPhotos((prev) => {
      const next = { ...prev };
      delete next[kind];
      return next;
    });
    setPreviewUrls((prev) => {
      const next = { ...prev };
      delete next[kind];
      return next;
    });
    setRemovedPhotos((prev) => ({ ...prev, [kind]: true }));
  };

  const updateVintageRow = (
    index: number,
    key: keyof Omit<VintageRow, "id">,
    value: string
  ) => {
    setVintageRows((prev) =>
      prev.map((row, i) =>
        i === index ? { ...row, [key]: value } : row
      )
    );
  };

  const addVintageRow = () => {
    setVintageRows((prev) => [
      ...prev,
      {
        id: null,
        vintage: "",
        stock: "0",
        price: "",
        note: "",
      },
    ]);
  };

  const removeVintageRow = (index: number) => {
    setVintageRows((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  const validate = () => {
    if (!nameKana.trim()) {
      return "カタカナ名を入力してください";
    }

    const seen = new Set<string>();

    for (const row of vintageRows) {
      const vintage = row.vintage.trim();

      if (
        vintage !== "" &&
        !/^(19|20)\d{2}$/.test(vintage)
      ) {
        return `年度「${vintage}」は西暦4桁で入力してください（ノンヴィンテージは空欄）`;
      }

      const key = vintage || "NV";
      if (seen.has(key)) {
        return `年度「${key}」が重複しています`;
      }
      seen.add(key);

      if (!/^\d+$/.test(row.stock.trim())) {
        return "在庫は0以上の数字で入力してください";
      }

      if (
        row.price.trim() !== "" &&
        !/^\d+$/.test(row.price.trim())
      ) {
        return "価格は数字で入力してください";
      }
    }

    return null;
  };

  const handleSave = async () => {
    const errorMessage = validate();

    if (errorMessage) {
      alert(errorMessage);
      return;
    }

    setIsSaving(true);

    try {
      const wineData = {
        name_kana: nameKana.trim(),
        name_fr: toNullable(nameFr),
        wine_type: wineType,
        producer: toNullable(producer),
        country: toNullable(country),
        region: toNullable(region),
        grape: toNullable(grape),
        note: toNullable(note),
        by_the_glass: byTheGlass,
        updated_at: new Date().toISOString(),
      };

      // 1. 銘柄を保存
      let wineId = initialWine?.id;

      if (wineId) {
        const { error } = await supabase
          .from("wines")
          .update(wineData)
          .eq("id", wineId);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("wines")
          .insert(wineData)
          .select("id")
          .single();

        if (error) throw error;
        wineId = data.id as number;
      }

      // 2. 年度別の在庫を保存
      const keptIds = vintageRows
        .map((row) => row.id)
        .filter((id): id is number => id !== null);

      const deletedIds = (initialWine?.wine_vintages ?? [])
        .map((item) => item.id)
        .filter((id) => !keptIds.includes(id));

      if (deletedIds.length > 0) {
        const { error } = await supabase
          .from("wine_vintages")
          .delete()
          .in("id", deletedIds);

        if (error) throw error;
      }

      for (const row of vintageRows) {
        const vintageData = {
          wine_id: wineId,
          vintage: toNumberOrNull(row.vintage),
          stock: Number(row.stock.trim()),
          price: toNumberOrNull(row.price),
          note: toNullable(row.note),
        };

        const { error } = row.id
          ? await supabase
              .from("wine_vintages")
              .update(vintageData)
              .eq("id", row.id)
          : await supabase
              .from("wine_vintages")
              .insert(vintageData);

        if (error) throw error;
      }

      // 3. 写真をアップロード
      const photoUpdates: Record<string, string | null> = {};
      const oldPhotoPaths: string[] = [];

      for (const kind of PHOTO_KINDS) {
        const file = newPhotos[kind];
        const currentPath = getCurrentPhotoPath(kind);

        if (file) {
          photoUpdates[PHOTO_COLUMNS[kind]] =
            await uploadWinePhoto(wineId, kind, file);
        } else if (removedPhotos[kind]) {
          photoUpdates[PHOTO_COLUMNS[kind]] = null;
        } else {
          continue;
        }

        if (currentPath) {
          oldPhotoPaths.push(currentPath);
        }
      }

      if (Object.keys(photoUpdates).length > 0) {
        const { error } = await supabase
          .from("wines")
          .update(photoUpdates)
          .eq("id", wineId);

        if (error) throw error;

        await removeWinePhotos(oldPhotoPaths);
      }

      onSaved(wineId);
    } catch (error) {
      console.error("Wine save error:", error);
      alert(
        "保存できませんでした。通信状態を確認してもう一度お試しください。"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialWine) return;

    const confirmed = window.confirm(
      `「${initialWine.name_kana}」を削除しますか？\n年度別の在庫と写真もすべて消えます。`
    );

    if (!confirmed) return;

    setIsSaving(true);

    const { error } = await supabase
      .from("wines")
      .delete()
      .eq("id", initialWine.id);

    setIsSaving(false);

    if (error) {
      console.error("Wine delete error:", error.message);
      alert("削除できませんでした");
      return;
    }

    await removeWinePhotos(
      PHOTO_KINDS.map(getCurrentPhotoPath).filter(
        (path): path is string => path !== null
      )
    );

    onDeleted();
  };

  const inputClass =
    "w-full rounded-lg border bg-white px-3 py-2";

  return (
    <div className="rounded-lg bg-white p-6 shadow">
      <h2 className="mb-4 text-2xl font-bold">
        {initialWine ? "ワインを編集" : "ワインを登録"}
      </h2>

      {/* ==========================
          写真
      ========================== */}

      <h3 className="mb-2 font-semibold">写真</h3>

      <div className="mb-6 grid max-w-xl grid-cols-3 gap-3">
        {PHOTO_KINDS.map((kind) => {
          const url = getDisplayPhotoUrl(kind);

          return (
            <div key={kind} className="text-center">
              <div className="mb-1 text-sm text-gray-600">
                {PHOTO_LABELS[kind]}
              </div>

              <label className="flex aspect-[3/4] cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={url}
                    alt={PHOTO_LABELS[kind]}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-sm text-gray-500">
                    📷 撮影・選択
                  </span>
                )}

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleSelectPhoto(
                      kind,
                      e.target.files?.[0]
                    );
                    e.target.value = "";
                  }}
                />
              </label>

              {url && (
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(kind)}
                  className="mt-1 text-sm text-red-600"
                >
                  写真を外す
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ==========================
          基本情報
      ========================== */}

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold">
            カタカナ名（必須）
          </span>
          <input
            value={nameKana}
            onChange={(e) => setNameKana(e.target.value)}
            placeholder="シャトー・マルゴー"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold">
            フランス語表記
          </span>
          <input
            value={nameFr}
            onChange={(e) => setNameFr(e.target.value)}
            placeholder="Château Margaux"
            className={inputClass}
          />
        </label>

        <div className="block">
          <span className="text-sm font-semibold">種類</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {WINE_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setWineType(type)}
                className={`rounded-lg px-4 py-2 ${
                  wineType === type
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="block">
          <span className="text-sm font-semibold">グラス</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {(
              [
                [true, "グラス可"],
                [false, "ボトルのみ"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setByTheGlass(value)}
                className={`rounded-lg px-4 py-2 ${
                  byTheGlass === value
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="text-sm font-semibold">生産者</span>
          <input
            value={producer}
            onChange={(e) => setProducer(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold">国</span>
          <input
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold">産地</span>
          <input
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="ボルドー / マルゴー"
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold">品種</span>
          <input
            value={grape}
            onChange={(e) => setGrape(e.target.value)}
            placeholder="カベルネ・ソーヴィニヨン、メルロー"
            className={inputClass}
          />
        </label>

        <label className="block md:col-span-2">
          <span className="text-sm font-semibold">
            説明（お客さま表示にも出ます）
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className={inputClass}
          />
        </label>
      </div>

      {/* ==========================
          年度別の在庫
      ========================== */}

      <h3 className="mb-2 font-semibold">年度別の在庫</h3>

      <div className="mb-2 space-y-2">
        {vintageRows.map((row, index) => (
          <div
            key={row.id ?? `new-${index}`}
            className="grid grid-cols-[1fr_1fr_1fr_2fr_auto] items-end gap-2"
          >
            <label className="block">
              <span className="text-xs text-gray-600">
                年度（NVは空欄）
              </span>
              <input
                inputMode="numeric"
                value={row.vintage}
                onChange={(e) =>
                  updateVintageRow(
                    index,
                    "vintage",
                    e.target.value
                  )
                }
                placeholder="NV"
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-xs text-gray-600">
                在庫（本）
              </span>
              <input
                inputMode="numeric"
                value={row.stock}
                onChange={(e) =>
                  updateVintageRow(
                    index,
                    "stock",
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-xs text-gray-600">
                価格（円）
              </span>
              <input
                inputMode="numeric"
                value={row.price}
                onChange={(e) =>
                  updateVintageRow(
                    index,
                    "price",
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="text-xs text-gray-600">
                メモ（スタッフ用）
              </span>
              <input
                value={row.note}
                onChange={(e) =>
                  updateVintageRow(
                    index,
                    "note",
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </label>

            <button
              type="button"
              onClick={() => removeVintageRow(index)}
              className="rounded-lg bg-gray-200 px-3 py-2 text-red-600"
            >
              削除
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addVintageRow}
        className="mb-6 rounded-lg bg-gray-200 px-4 py-2"
      >
        ＋ 年度を追加
      </button>

      {/* ==========================
          ボタン
      ========================== */}

      <div className="flex flex-wrap justify-between gap-2">
        <div>
          {initialWine && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isSaving}
              className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
            >
              このワインを削除
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="rounded-lg bg-gray-600 px-4 py-2 text-white hover:bg-gray-700 disabled:opacity-50"
          >
            キャンセル
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="rounded-lg bg-blue-600 px-6 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSaving ? "保存中..." : "保存"}
          </button>
        </div>
      </div>
    </div>
  );
}
