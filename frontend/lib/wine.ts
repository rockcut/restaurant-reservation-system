import { supabase } from "@/lib/supabase";

// ==========================
// 型
// ==========================

export const WINE_TYPES = [
  "赤",
  "白",
  "ロゼ",
  "泡",
  "その他",
] as const;

export type WineType = (typeof WINE_TYPES)[number];

export type WineVintage = {
  id: number;
  wine_id: number;
  // null はノンヴィンテージ（NV）
  vintage: number | null;
  stock: number;
  price: number | null;
  note: string | null;
};

export type Wine = {
  id: number;
  name_kana: string;
  name_fr: string | null;
  wine_type: WineType;
  producer: string | null;
  country: string | null;
  region: string | null;
  grape: string | null;
  photo_front: string | null;
  photo_back: string | null;
  photo_top: string | null;
  note: string | null;
  // グラスで出せる銘柄
  by_the_glass: boolean;
  wine_vintages: WineVintage[];
};

export type PhotoKind = "front" | "back" | "top";

export const PHOTO_LABELS: Record<PhotoKind, string> = {
  front: "正面",
  back: "背面",
  top: "上から",
};

export const WINE_PHOTO_BUCKET = "wine-photos";

// ==========================
// 表示用
// ==========================

export const getVintageLabel = (vintage: number | null) =>
  vintage === null ? "NV" : String(vintage);

export const getTotalStock = (wine: Wine) =>
  wine.wine_vintages.reduce(
    (sum, item) => sum + item.stock,
    0
  );

// 年度の新しい順（NVは最後）
export const sortVintages = (vintages: WineVintage[]) =>
  vintages.slice().sort((a, b) => {
    if (a.vintage === null) return 1;
    if (b.vintage === null) return -1;
    return b.vintage - a.vintage;
  });

export const getPhotoUrl = (path: string | null) => {
  if (!path) return null;

  return supabase.storage
    .from(WINE_PHOTO_BUCKET)
    .getPublicUrl(path).data.publicUrl;
};

export const getWineTypeColor = (type: WineType) => {
  switch (type) {
    case "赤":
      return "bg-red-800 text-white";
    case "白":
      return "bg-yellow-100 text-yellow-900";
    case "ロゼ":
      return "bg-pink-200 text-pink-900";
    case "泡":
      return "bg-amber-200 text-amber-900";
    default:
      return "bg-gray-200 text-gray-800";
  }
};

export const GLASS_BADGE_CLASS =
  "bg-emerald-600 text-white";

// ==========================
// 検索用の正規化
//
// - アクセントを外す（Château → chateau）
// - 大文字小文字をそろえる
// - ひらがなをカタカナにそろえる
// - 空白・中黒・ハイフン・長音などの区切りを無視
// ==========================

export const normalizeWineText = (text: string) =>
  text
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) + 0x60)
    )
    .replace(/[\s・･\-‐ー－'’`.,]/g, "");

export const matchesWine = (wine: Wine, keyword: string) => {
  const normalizedKeyword = normalizeWineText(keyword);

  if (!normalizedKeyword) return true;

  return [
    wine.name_kana,
    wine.name_fr,
    wine.producer,
    wine.region,
    wine.country,
    wine.grape,
  ].some((value) =>
    normalizeWineText(value ?? "").includes(
      normalizedKeyword
    )
  );
};

// ==========================
// 写真の縮小（スマホ写真 → 長辺1200pxのJPEG）
// ==========================

const MAX_PHOTO_SIZE = 1200;

export const resizePhoto = async (file: File) => {
  const bitmap = await createImageBitmap(file);

  const scale = Math.min(
    1,
    MAX_PHOTO_SIZE / Math.max(bitmap.width, bitmap.height)
  );

  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("画像を処理できませんでした");
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("画像を処理できませんでした")),
      "image/jpeg",
      0.8
    );
  });
};

export const uploadWinePhoto = async (
  wineId: number,
  kind: PhotoKind,
  file: File
) => {
  const blob = await resizePhoto(file);

  // 同じ名前だと端末のキャッシュで古い写真が出るので毎回別名にする
  const path = `${wineId}/${kind}-${Date.now()}.jpg`;

  const { error } = await supabase.storage
    .from(WINE_PHOTO_BUCKET)
    .upload(path, blob, {
      contentType: "image/jpeg",
    });

  if (error) {
    throw error;
  }

  return path;
};

export const removeWinePhotos = async (paths: string[]) => {
  if (paths.length === 0) return;

  const { error } = await supabase.storage
    .from(WINE_PHOTO_BUCKET)
    .remove(paths);

  if (error) {
    console.error("Photo remove error:", error.message);
  }
};
