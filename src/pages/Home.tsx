import { useEffect, useState } from "react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowUp,
  FaWhatsapp,
  FaBoxOpen,
  FaFire,
  FaClock,
  FaChevronRight,
  FaShoppingCart,
  FaCoins,
} from "react-icons/fa";

import ProductCard from "../components/product/ProductCard";
import HeroSlider from "../components/ui/HeroSlider";
import EmptyState from "../components/ui/EmptyState";
import { useHomeProducts } from "../store/homeProduct.store";
import { cartStore } from "../store/cart.store";
import ProductSkeleton from "../components/product/ProductSkeleton";
import { useAuth } from "../store/auth.store";
import { usePackageStore } from "../store/package.store";
import { sortProductsByCategoryAndSequence } from "../utils/sequncerUtil";
import { useCategoryProducts } from "../store/categoryProduct.store";
import { useBrandProducts } from "../store/brandProduct.store";
import { useCatalog } from "../store/catalog.store";
import WhatsAppSupport from "../components/whatsapp/WhatsAppSupport";
import { useFlashSaleStore } from "../store/flashSale.store";

export default function Home() {
  const {
    products,
    popularProducts,
    fetchPopular,
    loading,
    fetchAll,
    fetchMore,
    nextCursor,
  } = useHomeProducts();
  const [flashSaleNow, setFlashSaleNow] = useState(Date.now());
  const {
    flashSales,
    fetchActive: fetchActiveFlashSales,
  } = useFlashSaleStore();

  const {
    bestSellingPackage,
    newArrivalPackage,
    partyPackage,
    packageProducts,
    fetchPackages,
    fetchPackageProducts,
  } = usePackageStore();

  const {
    categories,
    brands,
    fetchCategories,
    fetchBrands,
  } = useCatalog();

  const items = cartStore((s) => s.items);
  const addItem = cartStore((s) => s.addItem);
  const removeItem = cartStore((s) => s.removeItem);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [showCartAlert, setShowCartAlert] = useState(false);
  const [prevAuth, setPrevAuth] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    if (flashSales.length === 0) return;

    const timer = window.setInterval(() => {
      setFlashSaleNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [flashSales.length]);

  type HomeTab =
    | "products"
    | "popular"
    | "bestSelling"
    | "newArrival"
    | "Party/Functions"
    | "categories"
    | "brands";

  const [activeTab, setActiveTab] = useState<HomeTab>("products");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const categoryProducts = useCategoryProducts(selectedCategoryId);
  const brandProducts = useBrandProducts(selectedBrandId);
  useEffect(() => {
    fetchAll();
    fetchPopular();
    fetchPackages();
    fetchCategories();
    fetchBrands();
    fetchActiveFlashSales();
  }, []);

  useEffect(() => {
    if (
      activeTab === "categories" &&
      selectedCategoryId
    ) {
      categoryProducts.fetchInitial();
    }
  }, [
    activeTab,
    selectedCategoryId,
  ]);

  useEffect(() => {
    if (
      activeTab === "brands" &&
      selectedBrandId
    ) {
      brandProducts.fetchInitial();
    }
  }, [
    activeTab,
    selectedBrandId,
  ]);

  useEffect(() => {
    if (bestSellingPackage) {
      fetchPackageProducts(bestSellingPackage.id);
    }

    if (newArrivalPackage) {
      fetchPackageProducts(newArrivalPackage.id);
    }

    if (partyPackage) {
      fetchPackageProducts(partyPackage.id);
    }


  }, [
    bestSellingPackage,
    newArrivalPackage,
    partyPackage,
    fetchPackageProducts,
  ]);

  useEffect(() => {
    const hasItems = Object.keys(items).length > 0;
    const alreadyShown = sessionStorage.getItem("cartAlertShown");

    if (!prevAuth && isAuthenticated && hasItems && !alreadyShown) {
      setShowCartAlert(true);
      sessionStorage.setItem("cartAlertShown", "true");
    }

    setPrevAuth(isAuthenticated);
  }, [isAuthenticated]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 350);
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);


  const bestSellingProducts =
    bestSellingPackage
      ? packageProducts[
        bestSellingPackage.id
      ]?.products ?? []
      : [];

  const newArrivalProducts =
    newArrivalPackage
      ? packageProducts[
        newArrivalPackage.id
      ]?.products ?? []
      : [];

  const partyProducts =
    partyPackage
      ? packageProducts[
        partyPackage.id
      ]?.products ?? []
      : [];

  const isSearching = search.trim().length > 0;
  const currentProducts =
    activeTab === "products"
      ? products
      : activeTab === "popular"
        ? popularProducts
        : activeTab === "bestSelling"
          ? bestSellingProducts
          : activeTab === "newArrival"
            ? newArrivalProducts
            : activeTab === "Party/Functions"
              ? partyProducts
              : activeTab === "categories"
                ? selectedCategoryId
                  ? categoryProducts.items
                  : products
                : activeTab === "brands"
                  ? selectedBrandId
                    ? brandProducts.items
                    : products
                  : [];

  const query = search.trim().toLowerCase();
  let displayProducts = isSearching
    ? currentProducts.filter((p) =>
      (`${p.name}`)
        .toLowerCase()
        .includes(query)
    )
    : currentProducts;

  displayProducts = sortProductsByCategoryAndSequence(
    displayProducts,
    categories,
    true
  );

  const tabs = useMemo(() => {
    const items: {
      key: HomeTab;
      label: string;
    }[] = [];

    if (products.length > 0) {
      items.push({
        key: "products",
        label: "All Products",
      });
    }

    if (popularProducts.length > 0) {
      items.push({
        key: "popular",
        label: "🔥 Popular",
      });
    }

    if (bestSellingProducts && bestSellingProducts.length > 0) {
      items.push({
        key: "bestSelling",
        label: "⭐ Best Selling",
      });
    }

    if (newArrivalProducts && newArrivalProducts.length > 0) {
      items.push({
        key: "newArrival",
        label: "🆕 New Arrivals",
      });
    }

    if (partyProducts && partyProducts.length > 0) {
      items.push({
        key: "Party/Functions",
        label: "🎉 Party / Functions",
      });
    }

    items.push({
      key: "categories",
      label: "📂 Categories By Product",
    });

    items.push({
      key: "brands",
      label: "🏷 Brands By Product",
    });

    return items;
  }, [
    products.length,
    popularProducts.length,
    bestSellingProducts,
    newArrivalProducts,
    partyProducts,
  ]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const currentLoading =
    activeTab === "products"
      ? loading
      : activeTab === "categories"
        ? categoryProducts.loading
        : activeTab === "brands"
          ? brandProducts.loading
          : loading;

  const currentItems =
    activeTab === "products"
      ? products
      : activeTab === "categories"
        ? categoryProducts.items
        : activeTab === "brands"
          ? brandProducts.items
          : currentProducts;

  const currentNextCursor =
    activeTab === "products"
      ? nextCursor
      : activeTab === "categories"
        ? categoryProducts.nextCursor
        : activeTab === "brands"
          ? brandProducts.nextCursor
          : null;

  const loadMoreCurrent =
    activeTab === "products"
      ? fetchMore
      : activeTab === "categories"
        ? categoryProducts.fetchMore
        : activeTab === "brands"
          ? brandProducts.fetchMore
          : undefined;

  const flashSaleProducts = useMemo(() => {
    if (
      flashSales.length === 0 ||
      products.length === 0
    ) {
      return [];
    }

    const now = flashSaleNow;

    const productMap = new Map(
      products.map((product) => [
        product.id,
        product,
      ])
    );

    return flashSales
      .filter((sale) => {
        const startAt = new Date(
          sale.startAt
        ).getTime();

        const endAt = new Date(
          sale.endAt
        ).getTime();

        /*
         * Show ONLY currently active sales.
         *
         * startAt <= now < endAt
         */
        return (
          Number.isFinite(startAt) &&
          Number.isFinite(endAt) &&
          startAt <= now &&
          now < endAt
        );
      })
      .map((sale) => {
        const product = productMap.get(
          sale.productId
        );

        if (!product) {
          return null;
        }

        return product;
      })
      .filter(
        (
          product
        ): product is NonNullable<typeof product> =>
          product !== null
      );
  }, [flashSales, products, flashSaleNow]);

  return (
    <div className="space-y-6">

      {showCartAlert && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-[90%] max-w-sm shadow-lg text-center space-y-4">
            <h3 className="text-lg font-semibold text-[var(--color-primary)]">
              🛒 Items in your cart
            </h3>
            <p className="text-sm text-gray-600">
              You already have items in your cart.
              Please proceed to checkout before they go out of stock.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => setShowCartAlert(false)}
                className="px-4 py-2 text-sm rounded-md border"
              >
                Later
              </button>
              <button
                data-enter-submit="true"
                onClick={() => {
                  setShowCartAlert(false);
                  navigate("/cart");
                }}
                className="px-4 py-2 text-sm rounded-md bg-[var(--color-primary)] text-white"
              >
                Go to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 pt-2">
        <HeroSlider />
      </div>


      {flashSaleProducts.length > 0 && (
        <section className="px-3 sm:px-4 mt-5 sm:mt-6">
          <div
            className="
        relative
        overflow-hidden
        rounded-2xl
        border
        border-orange-100
        bg-gradient-to-br
        from-[#fffaf3]
        via-white
        to-[#fff7ed]
        shadow-[0_4px_20px_rgba(0,0,0,0.05)]
      "
          >
            {/* Soft decorative glow */}
            <div
              className="
          pointer-events-none
          absolute
          -right-16
          -top-16
          h-40
          w-40
          rounded-full
          bg-orange-100/50
          blur-3xl
        "
            />

            <div
              className="
          pointer-events-none
          absolute
          -bottom-20
          -left-16
          h-40
          w-40
          rounded-full
          bg-amber-100/40
          blur-3xl
        "
            />

            <div
              className="
          relative
          flex
          items-center
          justify-between
          gap-3
          border-b
          border-orange-100
          px-4
          py-3.5
          sm:px-5
          sm:py-4
        "
            >
              <div className="flex min-w-0 items-center gap-3">
                {/* Icon */}
                <div
                  className="
              flex
              h-9
              w-9
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-orange-100
              text-[var(--color-primary)]
              shadow-sm
              sm:h-10
              sm:w-10
            "
                >
                  <FaFire className="text-base sm:text-lg" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2
                      className="
                  text-lg
                  font-bold
                  tracking-tight
                  text-gray-900
                  sm:text-xl
                "
                    >
                      Flash Deals
                    </h2>

                    <span
                      className="
                  hidden
                  rounded-full
                  border
                  border-orange-200
                  bg-white
                  px-2
                  py-0.5
                  text-[9px]
                  font-bold
                  uppercase
                  tracking-wide
                  text-orange-600
                  sm:inline-flex
                "
                    >
                      Limited Time
                    </span>
                  </div>

                  <p
                    className="
                mt-0.5
                text-xs
                text-gray-500
                sm:text-sm
              "
                  >
                    Special prices for a limited time
                  </p>
                </div>
              </div>

              {/* View All */}
              <button
                type="button"
                onClick={() => navigate("/flash-sales")}
                className="
            group
            flex
            shrink-0
            items-center
            gap-1.5
            rounded-lg
            px-2
            py-2
            text-xs
            font-semibold
            text-gray-700
            transition
            hover:bg-white
            hover:text-[var(--color-primary)]
            sm:px-3
            sm:text-sm
          "
              >
                <span>View All</span>

                <FaChevronRight
                  className="
              text-[9px]
              transition-transform
              group-hover:translate-x-0.5
              sm:text-[10px]
            "
                />
              </button>
            </div>

            <div
              className={`
  relative
  grid
  gap-3
  p-3
  sm:gap-4
  sm:p-4
  ${flashSaleProducts.length === 1
                  ? "grid-cols-1"
                  : flashSaleProducts.length === 2
                    ? "grid-cols-1 sm:grid-cols-2"
                    : flashSaleProducts.length === 3
                      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                }
`}
            >
              {flashSaleProducts.slice(0, 4).map((product) => {
                const sale = flashSales.find(
                  (item) => item.productId === product.id
                );

                if (!sale) return null;

                const qty = items[product.id] || 0;

                const originalPrice =
                  Number(sale.originalPrice) ||
                  Number(product.price);

                const salePrice =
                  Number(sale.salePrice) ||
                  Number(product.price);

                const savings = Math.max(
                  0,
                  originalPrice - salePrice
                );

                const discountPercent =
                  originalPrice > 0
                    ? Math.round(
                      ((originalPrice - salePrice) /
                        originalPrice) *
                      100
                    )
                    : 0;

                const remainingMs =
                  new Date(sale.endAt).getTime() -
                  flashSaleNow;

                const expired = remainingMs <= 0;

                const totalSeconds = Math.max(
                  0,
                  Math.floor(remainingMs / 1000)
                );

                const days = Math.floor(
                  totalSeconds / 86400
                );

                const hours = Math.floor(
                  (totalSeconds % 86400) / 3600
                );

                const minutes = Math.floor(
                  (totalSeconds % 3600) / 60
                );

                const seconds = totalSeconds % 60;

                const countdown =
                  days > 0
                    ? `${days}d ${String(hours).padStart(
                      2,
                      "0"
                    )}h`
                    : `${String(hours).padStart(
                      2,
                      "0"
                    )}:${String(minutes).padStart(
                      2,
                      "0"
                    )}:${String(seconds).padStart(
                      2,
                      "0"
                    )}`;

                return (
                  <article
                    key={sale.flashSaleId}
                    className={`
    group
    overflow-hidden
    rounded-xl
    border
    border-orange-100
    bg-white
    shadow-[0_2px_10px_rgba(0,0,0,0.04)]
    transition-all
    duration-200
    hover:-translate-y-0.5
    hover:border-orange-200
    hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)]
    ${flashSaleProducts.length === 1
                        ? "mx-auto w-full max-w-5xl lg:grid lg:grid-cols-[38%_62%]"
                        : ""
                      }
  `}
                  >


                    <div
                      className={`
    relative
    flex
    items-center
    justify-center
    overflow-hidden
    bg-gradient-to-br
    from-[#fffaf4]
    to-[#fff3df]
    ${flashSaleProducts.length === 1
                          ? "h-[145px] sm:h-[170px] lg:h-[210px]"
                          : "h-[140px] sm:h-[155px] lg:h-[170px]"
                        }
  `}
                    >


                      <img
                        src={sale.imageUrl}
                        alt={product.name}
                        className="
    h-full
    w-full
    object-contain
    object-center
    p-3
    mix-blend-multiply
    transition-transform
    duration-300
    group-hover:scale-[1.03]
  "
                      />

                      {/* Discount badge */}
                      {discountPercent > 0 && (
                        <span
                          className="
                              absolute
                              left-2.5
                              top-2.5
                              inline-flex
                              items-center
                              gap-1
                              rounded-full
                              bg-[var(--color-primary)]
                              px-2
                              py-1
                              text-[9px]
                              font-bold
                              text-white
                              shadow-sm
                              sm:text-[10px]
                          "
                        >
                          <FaFire className="text-[8px]" />
                          Flash Sale
                        </span>
                      )}
                    </div>

                    <div className="p-3 sm:p-3.5">

                      {/* Sale title */}
                      <h3
                        className="
                    line-clamp-1
                    text-sm
                    font-bold
                    leading-tight
                    text-gray-900
                    sm:text-[15px]
                  "
                      >
                        {sale.header}
                      </h3>

                      {/* Product */}
                      <p
                        className="
                    mt-1
                    line-clamp-1
                    text-[11px]
                    font-medium
                    text-gray-500
                    sm:text-xs
                  "
                      >
                        {product.name}
                      </p>

                      {/* Optional description */}
                      {(sale as any).description && (
                        <p
                          className="
                      mt-1
                      line-clamp-1
                      text-[10px]
                      leading-relaxed
                      text-gray-400
                    "
                        >
                          {(sale as any).description}
                        </p>
                      )}

                      {/* =====================================
                    PRICE
                   ===================================== */}

                      <div className="mt-2.5">
                        <div className="flex items-baseline gap-2">
                          <span
                            className="
                        text-xl
                        font-extrabold
                        leading-none
                        text-[var(--color-primary)]
                      "
                          >
                            ₹{salePrice}
                          </span>

                          {originalPrice > salePrice && (
                            <span
                              className="
                          text-[10px]
                          text-gray-400
                          line-through
                        "
                            >
                              ₹{originalPrice}
                            </span>
                          )}
                        </div>

                        {savings > 0 && (
                          <span
                            className="
                        mt-0.5
                        inline-block
                        text-[10px]
                        font-semibold
                        text-green-600
                      "
                          >
                            Save ₹{savings}
                          </span>
                        )}
                      </div>

                      {/* =====================================
                    COUNTDOWN
                   ===================================== */}

                      <div
                        className="
                    mt-2.5
                    flex
                    items-center
                    justify-between
                    rounded-lg
                    bg-orange-50
                    px-2.5
                    py-1.5
                  "
                      >
                        <div
                          className="
                      flex
                      items-center
                      gap-1.5
                      text-[9px]
                      font-medium
                      text-gray-500
                    "
                        >
                          <FaClock
                            className="
                        text-[var(--color-primary)]
                        text-[9px]
                      "
                          />

                          <span>
                            {expired
                              ? "Sale ended"
                              : "Ends in"}
                          </span>
                        </div>

                        {!expired && (
                          <span
                            className="
                        font-mono
                        text-[10px]
                        font-bold
                        tracking-tight
                        text-gray-800
                      "
                          >
                            {countdown}
                          </span>
                        )}
                      </div>

                      {/* =====================================
                    CART
                   ===================================== */}

                      <div className="mt-2.5">
                        {qty === 0 ? (
                          <button
                            type="button"
                            disabled={expired}
                            onClick={() =>
                              addItem(
                                product.id,
                                1
                              )
                            }
                            className="
                        flex
                        w-full
                        items-center
                        justify-center
                        gap-1.5
                        rounded-lg
                        bg-[var(--color-primary)]
                        px-3
                        py-2
                        text-[11px]
                        font-semibold
                        text-white
                        shadow-sm
                        transition
                        hover:brightness-105
                        active:scale-[0.99]
                        disabled:cursor-not-allowed
                        disabled:opacity-50
                        sm:text-xs
                      "
                          >
                            <FaShoppingCart className="text-[10px]" />

                            {expired
                              ? "Sale Ended"
                              : "Add to Cart"}
                          </button>
                        ) : (
                          <div
                            className="
                        flex
                        h-8
                        items-center
                        justify-between
                        rounded-lg
                        border
                        border-gray-200
                        bg-gray-50
                        px-1
                      "
                          >
                            {/* Minus */}
                            <button
                              type="button"
                              onClick={() => {
                                if (qty === 1) {
                                  removeItem(
                                    product.id
                                  );
                                } else {
                                  addItem(
                                    product.id,
                                    -1
                                  );
                                }
                              }}
                              className="
                          flex
                          h-6
                          w-7
                          items-center
                          justify-center
                          rounded-md
                          bg-white
                          text-sm
                          font-semibold
                          text-gray-600
                          shadow-sm
                          transition
                          hover:bg-gray-100
                        "
                            >
                              −
                            </button>

                            {/* Quantity */}
                            <span
                              className="
                          text-[10px]
                          font-semibold
                          text-gray-700
                        "
                            >
                              {qty} in cart
                            </span>

                            {/* Plus */}
                            <button
                              type="button"
                              disabled={expired}
                              onClick={() =>
                                addItem(
                                  product.id,
                                  1
                                )
                              }
                              className="
                          flex
                          h-6
                          w-7
                          items-center
                          justify-center
                          rounded-md
                          bg-[var(--color-primary)]
                          text-sm
                          font-semibold
                          text-white
                          transition
                          hover:brightness-105
                          disabled:cursor-not-allowed
                          disabled:opacity-50
                        "
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <div className="px-4">
        <div
          className="
            mt-4
            mb-2
            flex
            flex-col
            gap-3
            rounded-2xl
            border
            border-green-200
            bg-green-50
            p-4
            shadow-sm

            sm:flex-row
            sm:items-center
            sm:justify-between
        "
        >
          <div>
            <h3 className="flex items-center gap-2 text-xl font-semibold text-green-800">
              <FaWhatsapp className="text-[#25D366] text-2xl flex-shrink-0" />
              <span>Join Our WhatsApp Community</span>
            </h3>

            <p className="mt-1 text-sm text-green-700">
              Get festival offers, new arrivals, stock updates and exclusive deals.
            </p>

            <p className="mt-1 text-sm text-green-700">
              🔒 Your personal details are kept private — other community members won't see your information.
            </p>
          </div>

          <a
            href="https://chat.whatsapp.com/DLIqbz48mGNGKasf9XycgU"
            target="_blank"
            rel="noopener noreferrer"
            className="
                inline-flex
                items-center
                justify-center
                rounded-xl
                bg-[#25D366]
                px-5
                py-2.5
                text-sm
                font-semibold
                text-white
                transition
                hover:scale-105
                active:scale-95
            "
          >
            Join Now →
          </a>
        </div>
      </div>

      {/* Explore combo packages and chit schemes */}
      <section className="px-4 py-3">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 p-4 shadow-sm sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600"><FaBoxOpen className="text-lg" /></div>
              <div className="min-w-0"><h3 className="font-semibold text-gray-900">Explore Combo Packages</h3><p className="mt-1 hidden text-sm text-gray-600 sm:block">Curated cracker collections for every celebration</p></div>
            </div>
            <button onClick={() => navigate("/combo-packages")} className="shrink-0 rounded-xl bg-[var(--color-primary)] px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 sm:px-4 sm:text-sm">View Packages <span aria-hidden="true">&rarr;</span></button>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 shadow-sm sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><FaCoins className="text-lg" /></div>
              <div className="min-w-0"><h3 className="font-semibold text-gray-900">Explore Chit Schemes</h3><p className="mt-1 hidden text-sm text-gray-600 sm:block">Browse monthly plans and choose a perk that suits you</p></div>
            </div>
            <button onClick={() => navigate("/chits")} className="shrink-0 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4 sm:text-sm">Explore Chits <span aria-hidden="true">&rarr;</span></button>
          </div>
        </div>
      </section>

      <div className="px-4">
        <input
          type="text"
          placeholder="Search crackers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border focus:ring-2 focus:ring-[var(--color-primary)]"
        />
      </div>

      <div className="px-4">

        {tabs.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  setSearch("");
                }}
                className={`
            whitespace-nowrap
            px-4
            py-2
            rounded-full
            text-sm
            font-medium
            transition-all
            border
            ${activeTab === tab.key
                    ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                    : "bg-white border-gray-200 hover:border-[var(--color-primary)]"
                  }
          `}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {activeTab === "categories" && (
          <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide">
            {categories.map((category: any) => (
              <button
                key={category.id}
                onClick={() => {
                  setSelectedCategoryId(category.id);
                  setSearch("");
                }}
                className={`px-3 py-1.5 text-sm gap-1.5 rounded-full border whitespace-nowrap transition
          ${selectedCategoryId === category.id
                    ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                    : "bg-white border-gray-300"
                  }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        )}

        {activeTab === "brands" && (
          <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide">
            {brands.map((brand: any) => (
              <button
                key={brand.id}
                onClick={() => {
                  setSelectedBrandId(brand.id);
                  setSearch("");
                }}
                className={`px-3 py-1.5 text-sm gap-1.5 rounded-full border whitespace-nowrap transition
          ${selectedBrandId === brand.id
                    ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                    : "bg-white border-gray-300"
                  }`}
              >
                {brand.name}
              </button>
            ))}
          </div>
        )}

        <h2 className="text-lg font-semibold mb-4">
          {isSearching
            ? `Search Results (${displayProducts.length})`
            : tabs.find((t) => t.key === activeTab)?.label ??
            "All Products"}
        </h2>

        {currentLoading &&
          currentItems.length === 0 &&
          !isSearching && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductSkeleton key={i} />
              ))}
            </div>
          )}

        {!currentLoading &&
          displayProducts.length === 0 && (
            <EmptyState
              title="No products found"
              description="Try another category or brand."
            />
          )}

        {(activeTab === "products" ||
          activeTab === "popular" ||
          activeTab === "bestSelling" ||
          activeTab === "newArrival" ||
          activeTab === "Party/Functions" ||
          activeTab === "categories" ||
          activeTab === "brands") && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 lg:gap-6">
              {
                displayProducts.map((product) => {
                  const qty = items[product.id] || 0;
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantityInCart={qty}
                      onAddToCart={() =>
                        addItem(product.id, 1)
                      }
                      onIncrease={() =>
                        addItem(product.id, 1)
                      }
                      onDecrease={() => {
                        if (qty === 1)
                          removeItem(product.id);
                        else
                          addItem(product.id, -1);
                      }}
                    />
                  );
                })

              }
            </div>
          )}

        {!isSearching &&
          currentNextCursor && (
            <div className="flex justify-center py-6">
              <button
                onClick={() => loadMoreCurrent?.()}
                disabled={currentLoading}
                className="px-6 py-2 rounded-lg bg-[var(--color-primary)] text-white text-sm disabled:opacity-60"
              >
                {currentLoading ? "Loading..." : "Load More"}
              </button>
            </div>
          )}
      </div>

      <WhatsAppSupport />

      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="
            fixed
            bottom-6
            right-6
            z-50
            flex
            h-11 
            w-11 
            md:h-12
            md:w-12
            items-center
            justify-center
            rounded-full
            bg-[var(--color-primary)]
            text-white
            shadow-lg
            transition-all
            duration-300
            hover:-translate-y-1
            hover:scale-110
            hover:shadow-2xl
            active:scale-95
          "
          aria-label="Back to Top"
        >
          <FaArrowUp size={16} />
        </button>
      )}
    </div>
  );
}