"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WineDetail from "@/components/WineDetail";
import WineForm from "@/components/WineForm";
import {
  getPhotoUrl,
  getTotalStock,
  getVintageLabel,
  getWineTypeColor,
  GLASS_BADGE_CLASS,
  matchesWine,
  sortVintages,
  Wine,
  WINE_TYPES,
  WineType,
} from "@/lib/wine";

const CUSTOMER_MODE_KEY = "wineCustomerMode";

export default function WinesPage() {
  const router = useRouter();

  const [userRole, setUserRole] = useState<
    "editor" | "viewer" | null
  >(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  const [wines, setWines] = useState<Wine[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [keyword, setKeyword] = useState("");
  const [typeFilter, setTypeFilter] = useState<
    WineType | "すべて"
  >("すべて");
  // グラス可の銘柄だけ表示
  const [glassOnly, setGlassOnly] = useState(false);

  // お客さま表示（在庫・スタッフ用メモを隠す）。端末ごとに覚えておく
  const [isCustomerMode, setIsCustomerMode] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem(CUSTOMER_MODE_KEY) === "true"
  );

  const [selectedWineId, setSelectedWineId] = useState<
    number | null
  >(null);

  // null: 編集していない / "new": 新規登録 / number: 編集中のワインid
  const [editingWineId, setEditingWineId] = useState<
    number | "new" | null
  >(null);

  // editorだけ編集可能
  const canEdit = userRole === "editor";

  // ==========================
  // ログイン確認・権限取得
  // ==========================

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.push("/login");
        return;
      }

      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("user_id", user.id)
          .single();

      if (profileError) {
        console.error(
          "Profile fetch error:",
          profileError.message
        );

        // 権限取得に失敗した場合は
        // 安全のためviewerとして扱う
        setUserRole("viewer");
      } else {
        setUserRole(
          profile.role === "editor" ? "editor" : "viewer"
        );
      }

      setIsAuthChecked(true);
    };

    checkUser();
  }, [router]);

  const toggleCustomerMode = () => {
    const next = !isCustomerMode;
    setIsCustomerMode(next);
    localStorage.setItem(CUSTOMER_MODE_KEY, String(next));
  };

  // ==========================
  // ワイン取得
  // ==========================

  const loadWines = async () => {
    const { data, error } = await supabase
      .from("wines")
      .select(
        `
        *,
        wine_vintages (*)
      `
      )
      .order("name_kana");

    if (error) {
      console.error("Wine fetch error:", error.message);
      return null;
    }

    return data as Wine[];
  };

  const fetchWines = async () => {
    const data = await loadWines();
    if (data) setWines(data);
  };

  useEffect(() => {
    if (!isAuthChecked) return;

    loadWines().then((data) => {
      if (data) setWines(data);
      setIsLoading(false);
    });
  }, [isAuthChecked]);

  // ==========================
  // 在庫の増減
  // ==========================

  const handleAdjustStock = async (
    vintageId: number,
    delta: number
  ) => {
    if (!canEdit) return;

    const { data, error } = await supabase.rpc(
      "adjust_wine_stock",
      {
        p_vintage_id: vintageId,
        p_delta: delta,
      }
    );

    if (error) {
      console.error("Stock adjust error:", error.message);
      alert("在庫を更新できませんでした");
      return;
    }

    // 他の端末で変わっていても、DBの最新の値で表示する
    setWines((prev) =>
      prev.map((wine) => ({
        ...wine,
        wine_vintages: wine.wine_vintages.map((item) =>
          item.id === vintageId
            ? { ...item, stock: data as number }
            : item
        ),
      }))
    );
  };

  // ==========================
  // 表示
  // ==========================

  if (!isAuthChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p>ログイン状態を確認中...</p>
      </main>
    );
  }

  const selectedWine =
    wines.find((wine) => wine.id === selectedWineId) ?? null;

  const editingWine =
    typeof editingWineId === "number"
      ? wines.find((wine) => wine.id === editingWineId)
      : undefined;

  const filteredWines = wines.filter(
    (wine) =>
      (typeFilter === "すべて" ||
        wine.wine_type === typeFilter) &&
      (!glassOnly || wine.by_the_glass) &&
      matchesWine(wine, keyword)
  );

  return (
    <main className="min-h-screen bg-gray-100 p-8">
      {/* ==========================
          ヘッダー
      ========================== */}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-lg bg-gray-600 px-4 py-2 text-white hover:bg-gray-700"
        >
          ← 予約管理に戻る
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleCustomerMode}
            className={`rounded-lg px-4 py-2 ${
              isCustomerMode
                ? "bg-amber-500 text-white"
                : "bg-white text-gray-800 shadow"
            }`}
          >
            {isCustomerMode
              ? "お客さま表示中"
              : "お客さま表示にする"}
          </button>

          {canEdit &&
            !isCustomerMode &&
            editingWineId === null && (
              <button
                type="button"
                onClick={() => {
                  setSelectedWineId(null);
                  setEditingWineId("new");
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
              >
                ＋ ワインを登録
              </button>
            )}
        </div>
      </div>

      <h1 className="mb-6 text-3xl font-bold">ワイン</h1>

      {/* ==========================
          登録・編集
      ========================== */}

      {canEdit && editingWineId !== null ? (
        <WineForm
          key={editingWineId}
          initialWine={editingWine}
          onCancel={() => setEditingWineId(null)}
          onSaved={async (wineId) => {
            await fetchWines();
            setEditingWineId(null);
            setSelectedWineId(wineId);
          }}
          onDeleted={async () => {
            await fetchWines();
            setEditingWineId(null);
            setSelectedWineId(null);
          }}
        />
      ) : selectedWine ? (
        /* ==========================
            詳細
        ========================== */
        <WineDetail
          key={selectedWine.id}
          wine={selectedWine}
          isCustomerMode={isCustomerMode}
          canEdit={canEdit}
          onBack={() => setSelectedWineId(null)}
          onEdit={() => setEditingWineId(selectedWine.id)}
          onAdjustStock={handleAdjustStock}
        />
      ) : (
        /* ==========================
            一覧
        ========================== */
        <>
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="ワイン名（カナ・フランス語）、生産者、産地で検索"
            className="mb-3 w-full max-w-xl rounded-lg border bg-white px-4 py-3"
          />

          <div className="mb-6 flex flex-wrap gap-2">
            {(["すべて", ...WINE_TYPES] as const).map(
              (type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-full px-4 py-2 ${
                    typeFilter === type
                      ? "bg-blue-600 text-white"
                      : "bg-white shadow"
                  }`}
                >
                  {type}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setGlassOnly(!glassOnly)}
              className={`rounded-full px-4 py-2 ${
                glassOnly
                  ? GLASS_BADGE_CLASS
                  : "bg-white shadow"
              }`}
            >
              🥂 グラス可
            </button>
          </div>

          {isLoading ? (
            <p className="text-gray-600">読み込み中...</p>
          ) : filteredWines.length === 0 ? (
            <p className="text-gray-600">
              {wines.length === 0
                ? "ワインがまだ登録されていません"
                : "該当するワインはありません"}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredWines.map((wine) => {
                const photoUrl = getPhotoUrl(
                  wine.photo_front
                );
                const totalStock = getTotalStock(wine);
                const vintages = sortVintages(
                  wine.wine_vintages
                ).filter(
                  (item) =>
                    !isCustomerMode || item.stock > 0
                );

                return (
                  <button
                    key={wine.id}
                    type="button"
                    onClick={() =>
                      setSelectedWineId(wine.id)
                    }
                    className="flex gap-3 rounded-lg bg-white p-3 text-left shadow hover:bg-gray-50"
                  >
                    <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-gray-100">
                      {photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photoUrl}
                          alt={wine.name_kana}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-2xl">🍷</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${getWineTypeColor(
                          wine.wine_type
                        )}`}
                      >
                        {wine.wine_type}
                      </span>

                      {wine.by_the_glass && (
                        <span
                          className={`ml-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${GLASS_BADGE_CLASS}`}
                        >
                          🥂 グラス可
                        </span>
                      )}

                      <div className="mt-1 text-lg leading-tight font-bold">
                        {wine.name_kana}
                      </div>

                      {wine.name_fr && (
                        <div className="truncate text-sm text-gray-600 italic">
                          {wine.name_fr}
                        </div>
                      )}

                      <div className="mt-1 truncate text-sm text-gray-600">
                        {[wine.country, wine.region]
                          .filter(Boolean)
                          .join(" / ")}
                      </div>

                      <div className="mt-1 text-sm text-gray-600">
                        {vintages
                          .map((item) =>
                            getVintageLabel(item.vintage)
                          )
                          .join("・")}
                      </div>
                    </div>

                    {!isCustomerMode && (
                      <div className="shrink-0 text-right">
                        <div
                          className={`text-4xl font-bold ${
                            totalStock === 0
                              ? "text-red-600"
                              : ""
                          }`}
                        >
                          {totalStock}
                        </div>
                        <div className="text-sm text-gray-600">
                          本
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}
