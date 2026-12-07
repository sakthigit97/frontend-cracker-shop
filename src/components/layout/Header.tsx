import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { calculateOrderPricingBreakdown } from "../../utils/orderPricing";
import { calculateOrderAmounts } from "../../utils/pricing";
import logo from '../../assets/icon-new.png'
import {
  FaShoppingCart,
  FaBoxOpen,
  FaRobot,
  FaCalculator,
  FaPhoneAlt,
  FaUserCircle,
  FaClipboardList,
  FaShieldAlt,
  FaSignOutAlt,
  FaHome,
  FaBars,
  FaTimes,
  FaPalette,
  FaCoins,
} from "react-icons/fa";

import HeaderDropdown from "./HeaderDropdown";
import MobileAccordion from "./MobileAccordion";
import type { HeaderDropdownItem } from "./HeaderDropdown";
import type { MobileAccordionItem } from "./MobileAccordion";
import { useAuth } from "../../store/auth.store";
import { cartStore } from "../../store/cart.store";
import { useHomeProducts } from "../../store/homeProduct.store";
import { useConfigStore } from "../../store/config.store";
import { useProfileStore } from "../../store/profile.store";

function formatCartAmount(amount: number) {
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }

  return `₹${amount}`;
}

export default function Header() {
  const navigate = useNavigate();
  const config = useConfigStore((s) => s.config);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, logout, user } = useAuth();
  const items = cartStore((s) => s.items);
  const deliveryState = cartStore((s) => s.deliveryState);
  const packagingPercent = Number(config?.packagingPercent || 0);
  const gstPercent = Number(config?.gstPercent || 0);
  const isEnableBulkOrder = config?.isEnableBulkOrder || false;
  const profile = useProfileStore((s) => s.profile);

  const {
    products,
    fetchAll,
  } = useHomeProducts();

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate("/");
  };

  const closeMobile = () => setMobileOpen(false);
  const cartCount = useMemo(() => {
    return Object.values(items).reduce((sum, qty) => {
      const quantity = typeof qty === "number"
        ? qty
        : Number((qty as any)?.qty ?? 0);

      return sum + quantity;
    }, 0);
  }, [items]);

  const cartPricing = useMemo(() => {
    if (!products.length) return null;

    const cartProducts = Object.entries(items)
      .map(([id, qty]) => {
        if (!id || id === "undefined") return null;

        const product = products.find((p) => p.id === id);
        if (!product) return null;

        const quantity =
          typeof qty === "number"
            ? qty
            : (qty as any)?.qty ?? 0;

        return {
          ...product,
          quantity,
        };
      })
      .filter(
        (p): p is NonNullable<typeof p> => p !== null
      );

    const pricingBreakdown = calculateOrderPricingBreakdown(cartProducts);
    return calculateOrderAmounts({
      nonComboProductTotal: pricingBreakdown.nonComboProductTotal,
      comboPackageTotal: pricingBreakdown.comboPackageTotal,
      couponDiscount: 0,
      packagingPercent,
      gstPercent,
      state: deliveryState || profile?.state || "Tamil Nadu",
      config,
    });
  }, [
    items,
    products,
    packagingPercent,
    gstPercent,
    config,
    deliveryState,
    profile?.state,
  ]);

  const productMenu: HeaderDropdownItem[] = [
    {
      label: "All Products",
      to: "/products",
      icon: <FaBoxOpen />,
    },
    {
      label: "Combo Packages",
      to: "/combo-packages",
      icon: <FaBoxOpen />,
    },

    ...(isEnableBulkOrder
      ? [
        {
          label: "Bulk Order",
          to: "/bulk-order",
          icon: <FaBoxOpen />,
        }
      ]
      : []),
  ];

  const supportMenu: HeaderDropdownItem[] = [
    {
      label: "Contact Us",
      to: "/contact",
      icon: <FaPhoneAlt />,
    },
    {
      label: "Privacy Policy",
      to: "/privacy-policy",
      icon: <FaShieldAlt />,
    },
    {
      label: "How to Order",
      to: "/how-to-use",
      icon: <FaBoxOpen />,
    },
  ];

  const lifestyleMenu: HeaderDropdownItem[] = [
    {
      label: "Arts & Crafts",
      icon: <FaPalette />,
      onClick: () => {
        window.open(
          "https://knotwhatnot.com/",
          "_blank",
          "noopener,noreferrer"
        );
      },
    },
  ];

  const accountMenu = [
    {
      label: "My Orders",
      to: "/orders",
      icon: <FaClipboardList />,
    },
    ...(user?.role === "USER"
      ? [{
        label: "My Chit Schemes",
        to: "/my-chits",
        icon: <FaCoins />,
      }]
      : []),
    ...(isEnableBulkOrder && profile?.isBulkUser
      ? [
        {
          label: "Bulk Orders",
          to: "/bulk-orders",
          icon: <FaBoxOpen />,
        },
      ]
      : []),

    {
      label: "My Profile",
      to: "/profile",
      icon: <FaUserCircle />,
    },
    {
      label: "Logout",
      icon: <FaSignOutAlt />,
      onClick: handleLogout,
      danger: true,
    },
  ];

  const mobileProducts: MobileAccordionItem[] = [
    {
      label: "All Products",
      to: "/products",
      icon: <FaBoxOpen />,
    },
    {
      label: "Combo Packages",
      to: "/combo-packages",
      icon: <FaBoxOpen />,
    },

    ...(isEnableBulkOrder
      ? [
        {
          label: "Bulk Order",
          to: "/bulk-order",
          icon: <FaBoxOpen />,
        }
      ]
      : []),
  ];

  const mobileSupport: MobileAccordionItem[] = [
    {
      label: "Contact Us",
      to: "/contact",
      icon: <FaPhoneAlt />,
    },
    {
      label: "Privacy Policy",
      to: "/privacy-policy",
      icon: <FaShieldAlt />,
    }, {
      label: "How to Order",
      to: "/how-to-use",
      icon: <FaBoxOpen />,
    },
  ];

  const mobileLifestyle: MobileAccordionItem[] = [
    {
      label: "Arts & Crafts",
      icon: <FaPalette />,
      onClick: () => {
        window.open(
          "https://knotwhatnot.com/",
          "_blank",
          "noopener,noreferrer"
        );
        closeMobile();
      },
    },
  ];

  const mobileAccount: MobileAccordionItem[] = [
    {
      label: "Orders",
      to: "/orders",
      icon: <FaClipboardList />,
    },
    ...(user?.role === "USER"
      ? [{
        label: "My Chit Schemes",
        to: "/my-chits",
        icon: <FaCoins />,
      }]
      : []),
    ...(isEnableBulkOrder && profile?.isBulkUser
      ? [
        {
          label: "Bulk Orders",
          to: "/bulk-orders",
          icon: <FaBoxOpen />,
        },
      ]
      : []),
    {
      label: "Profile",
      to: "/profile",
      icon: <FaUserCircle />,
    },
    {
      label: "Logout",
      icon: <FaSignOutAlt />,
      danger: true,
      onClick: handleLogout,
    },
  ];

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    // <header className="bg-[var(--color-primary)] text-white">
    <header
      className="
    fixed
    top-0
    left-0
    right-0
    z-50
    bg-[var(--color-primary)]
    text-white
    shadow-md
  "
    >
      <div className="h-16 w-full px-3 sm:px-4 lg:px-5 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2 flex-shrink-0"
        >
          <img
            src={logo}
            alt="Sivakasi Pyro Park"
            className="h-8 w-8"
          />

          <div className="leading-tight">
            <div className="text-sm sm:text-base font-bold">
              Sivakasi Pyro Park
            </div>
          </div>
        </Link>

        <nav className="hidden lg:flex flex-1 items-center gap-2 ml-6">
          <Link
            to="/"
            className="
              rounded-xl
              px-4
              py-2
              text-sm
              font-medium
              transition-all
              duration-200
              hover:bg-white/10
            "
          >
            Home
          </Link>

          <Link
            to="/quick-estimate"
            className="
              rounded-xl
              px-4
              py-2
              text-sm
              font-medium
              transition-all
              duration-200
              hover:bg-white/10
            "
          >
            Quick Estimate
          </Link>

          {(!isAuthenticated || user?.role === "USER") && (
            <Link
              to="/chits"
              className="
                rounded-xl
                px-4
                py-2
                text-sm
                font-medium
                transition-all
                duration-200
                hover:bg-white/10
              "
            >
              Chit Schemes
            </Link>
          )}

          <Link
            to="/ai-assistant"
            className="
            rounded-xl
            px-4
            py-2
            text-sm
            font-medium
            transition-all
            duration-200
            hover:bg-white/10
          "
          >
            AI Assistant
          </Link>


          <HeaderDropdown
            title="Products"
            items={productMenu}
          />


          <HeaderDropdown
            title="Support"
            items={supportMenu}
          />

          <HeaderDropdown
            title="Lifestyle"
            items={lifestyleMenu}
          />

        </nav>

        <div className="flex items-center gap-3 flex-shrink-0 ml-auto">

          <Link
            to="/cart"
            className="
              group
              relative
              flex
              items-center
              gap-2
              rounded-full
              bg-white/10
              hover:bg-white/20
              px-3
              py-1.5
              transition-all
            "
          >
            <div className="relative">

              <FaShoppingCart className="text-xl" />

              {cartCount > 0 && (
                <span
                  className="
                    absolute
                    -right-2
                    -top-2
                    flex
                    h-5
                    min-w-[20px]
                    items-center
                    justify-center
                    rounded-full
                    bg-red-500
                    px-1
                    text-[11px]
                    font-bold
                    text-white
                  "
                >
                  {cartCount}
                </span>
              )}

            </div>

            <div className="hidden md:block leading-tight">
              <div className="text-sm font-semibold">
                {cartPricing === null
                  ? "..."
                  : `₹${cartPricing.grandTotal.toLocaleString()}`}
              </div>
            </div>

            <div className="block md:hidden text-xs font-semibold">
              {cartPricing === null
                ? "..."
                : formatCartAmount(cartPricing.grandTotal)}
            </div>

            {cartCount > 0 && (
              <div
                className="
                  absolute
                  top-full
                  right-0
                  mt-2
                  w-64
                  rounded-xl
                  border
                  border-gray-200
                  bg-white
                  p-3
                  shadow-xl
                  text-gray-700
                  text-sm
                  opacity-0
                  invisible
                  transition-all
                  duration-200
                  group-hover:opacity-100
                  group-hover:visible
                  z-50
                "
              >
                <p className="font-semibold text-gray-900">
                  Estimated Total
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  Inclusive of all applicable charges.
                </p>
              </div>
            )}
          </Link>

          {isAuthenticated && (
            <div className="hidden lg:block">
              <HeaderDropdown
                title={`Hi, ${user?.name?.split(" ")[0] ?? "User"}`}
                items={accountMenu}
              />
            </div>
          )}

          {!isAuthenticated ? (
            <Link
              to="/login"
              className="
                hidden
                lg:inline-flex
                items-center
                rounded-xl
                bg-[var(--color-accent)]
                px-5
                py-2.5
                text-sm
                font-semibold
                text-[var(--color-primary)]
                transition-all
                duration-200
                hover:scale-[1.03]
              "
            >
              Login
            </Link>
          ) : (
            <></>
          )}


          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="
              rounded-xl
              p-2
              transition-all
              duration-200
              hover:bg-white/10
              lg:hidden
            "
          >
            {mobileOpen ? (
              <FaTimes className="text-xl" />
            ) : (
              <FaBars className="text-xl" />
            )}
          </button>

        </div>

      </div>

      {mobileOpen && (
        <div
          className="
      fixed
      top-16
      left-0
      right-0
      bottom-0
      lg:hidden
      bg-[var(--color-primary)]/95
      backdrop-blur-xl
      overflow-y-auto
      z-40
    "
        >
          <div className="space-y-4 p-4 pb-8">

            <Link
              to="/"
              onClick={closeMobile}
              className="
                flex
                items-center
                gap-3
                rounded-2xl
                bg-white/5
                px-4
                py-3
                text-sm
                font-medium
                transition-all
                duration-200
                hover:bg-white/10
              "
            >
              <FaHome />

              Home
            </Link>

            <Link
              to="/quick-estimate"
              onClick={closeMobile}
              className="
                flex
                items-center
                gap-3
                rounded-2xl
                bg-white/5
                px-4
                py-3
                text-sm
                font-medium
                hover:bg-white/10
              "
            >
              <FaCalculator />
              Quick Estimate
            </Link>

            {(!isAuthenticated || user?.role === "USER") && (
              <Link
                to="/chits"
                onClick={closeMobile}
                className="
                  flex
                  items-center
                  gap-3
                  rounded-2xl
                  bg-white/5
                  px-4
                  py-3
                  text-sm
                  font-medium
                  hover:bg-white/10
                "
              >
                <FaCoins />
                Chit Schemes
              </Link>
            )}

            <Link
              to="/ai-assistant"
              onClick={closeMobile}
              className="
                flex
                items-center
                gap-3
                rounded-2xl
                bg-white/5
                px-4
                py-3
                text-sm
                font-medium
                hover:bg-white/10
              "
            >
              <FaRobot />
              AI Assistant
            </Link>

            <MobileAccordion
              title="Products"
              items={mobileProducts}
              onNavigate={closeMobile}
            />

            <MobileAccordion
              title="Support"
              items={mobileSupport}
              onNavigate={closeMobile}
            />

            <MobileAccordion
              title="Lifestyle"
              items={mobileLifestyle}
              onNavigate={closeMobile}
            />

            {isAuthenticated && (
              <MobileAccordion
                title="My Account"
                items={mobileAccount}
                onNavigate={closeMobile}
              />
            )}

            {!isAuthenticated && (
              <Link
                to="/login"
                onClick={closeMobile}
                className="
                  flex
                  items-center
                  justify-center
                  rounded-2xl
                  bg-[var(--color-accent)]
                  px-4
                  py-3
                  font-semibold
                  text-[var(--color-primary)]
                  transition-all
                  duration-200
                "
              >
                Login
              </Link>
            )}

            <Link
              to="/cart"
              onClick={closeMobile}
              className="
                flex
                items-center
                justify-between
                rounded-2xl
                border
                border-white/10
                bg-white/5
                px-4
                py-4
                transition-all
                duration-200
                hover:bg-white/10
              "
            >
              <div className="flex items-center gap-3">

                <div className="relative">

                  <FaShoppingCart className="text-lg" />

                  {cartCount > 0 && (
                    <span
                      className="
                        absolute
                        -right-2
                        -top-2
                        flex
                        h-5
                        min-w-[20px]
                        items-center
                        justify-center
                        rounded-full
                        bg-red-500
                        px-1
                        text-[11px]
                        font-bold
                        text-white
                      "
                    >
                      {cartCount}
                    </span>
                  )}

                </div>

                <div>

                  <div className="text-xs text-white/60">
                    Shopping Cart
                  </div>

                  <div className="font-semibold">
                    {cartCount} Item{cartCount !== 1 ? "s" : ""}
                  </div>

                </div>

              </div>

              <div className="text-right">
                <div className="text-xs text-white/60">
                  Total (Inclusive of GST & Packaging Charges)
                </div>

                <div className="text-xs font-semibold md:hidden">
                  {cartPricing
                    ? formatCartAmount(cartPricing.grandTotal)
                    : "..."}
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
