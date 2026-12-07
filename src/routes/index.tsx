import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import AuthLayout from "../layouts/AuthLayout";
import AdminLayout from "../layouts/AdminLayout";
import Login from "../pages/Login";
import Products from "../pages/Products";
import CategoryProducts from "../pages/CategoryProducts";
import ProductDetails from "../pages/ProductDetails";
import AdminDashboard from "../pages/admin/AdminDashboard";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./AdminRoute";
import Cart from "../pages/Cart";
import Checkout from "../pages/Checkout";
import OrderSuccess from "../pages/OrderSuccess";
import MyOrders from "../pages/MyOrders";
import OrderDetails from "../pages/OrderDetails";
import Register from "../pages/Register";
import About from "../pages/About";
import Contact from "../pages/Contact";
import PrivacyPolicy from "../pages/PrivacyPolicy";
import Profile from "../pages/Profile";
import BrandProducts from "../pages/BrandProducts";
import AdjustOrder from "../pages/AdjustOrder";
import AdminOrders from "../pages/admin/AdminOrders";
import AdminOrderDetails from "../pages/admin/AdminOrderDetails";
import AdminProducts from "../pages/admin/AdminProducts";
import AdminCreateProduct from "../pages/admin/AdminCreateProduct";
import AdminEditProduct from "../pages/admin/AdminEditProduct";
import BulkImportPage from "../pages/admin/bulk-import/BulkImportPage";
import AdminCategories from "../pages/admin/AdminCategories";
import AdminCreateCategory from "../pages/admin/AdminCreateCategory";
import AdminEditCategory from "../pages/admin/AdminEditCategory";
import AdminBrands from "../pages/admin/AdminBrands";
import AdminCreateBrand from "../pages/admin/AdminCreateBrand";
import AdminEditBrand from "../pages/admin/AdminEditBrand";
import AdminUsers from "../pages/admin/AdminUsers";
import AdminConfigPage from "../pages/admin/AdminConfigPage";
import AdminDiscountsPage from "../pages/admin/AdminDiscountsPage";
import AdminEditDiscount from "../pages/admin/AdminEditDiscount";
import RevenueReport from "../pages/admin/reports/RevenueReport";
import ProductReport from "../pages/admin/reports/ProductReport";
import AdminContacts from "../pages/admin/AdminContacts";
import ComboPackages from "../pages/ComboPackages";
import ComboPackageDetails from "../pages/ComboPackageDetails";
import AiAssistant from "../pages/AiAssistant";
import QuickEstimate from "../pages/QuickEstimate";
import ScrollToTop from "../components/ui/ScrollToTop";
import AdminCoupons from "../pages/admin/AdminCoupons";
import BulkOrder from "../pages/BulkOrder";
import BulkOrderDetails from "../pages/BulkOrderDetails";
import BulkOrderSuccess from "../pages/BulkOrderSuccess";
import ListBulkOrders from "../pages/ListBulkOrders";
import AdminBulkOrders from "../pages/admin/AdminBulkOrders";
import AdminBulkOrderDetails from "../pages/admin/AdminBulkOrderDetails";
import AdminCodes from "../pages/admin/AdminCodes";
import AdjustBulkOrder from "../pages/BulkAdjustOrder";
import StaffRoute from "./StaffRoute";
import StaffLayout from "../layouts/StaffLayout";
import RootPage from "./RootPage";
import HowToUse from "../pages/HowToUse";
import AdminComboPackagePage from "../pages/admin/AdminComboPackagePage";
import AdminComboPackagesPage from "../pages/admin/AdminComboPackagesPage";
import AdminEditComboPackagePage from "../pages/admin/AdminEditComboPackagePage";
import AdminAccountCreditReportPage from "../pages/admin/reports/AdminAccountCreditReportPage";
import AdminChitCreditReportPage from "../pages/admin/reports/AdminChitCreditReportPage";
import AdminFlashSale from "../pages/admin/AdminFlashSale";
import FlashSales from "../pages/FlashSales";
import Chits from "../pages/Chits";
import MyChits from "../pages/MyChits";
import AdminChits from "../pages/admin/AdminChits";
import AdminChitDetails from "../pages/admin/AdminChitDetails";
import GoogleReviews from "../pages/GoogleReviews";

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>

        <Route element={<MainLayout />}>
          <Route path="/" element={<RootPage />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/category/:categoryId" element={<CategoryProducts />} />
          <Route path="/products/brand/:brandId" element={<BrandProducts />} />
          <Route path="/product/:productId" element={<ProductDetails />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/reviews" element={<GoogleReviews />} />
          <Route path="/combo-packages" element={<ComboPackages />} />
          <Route path="/combo-packages/:packageId" element={<ComboPackageDetails />} />
          <Route path="/chits" element={<Chits />} />
          <Route path="/ai-assistant" element={<AiAssistant />} />
          <Route path="/quick-estimate" element={<QuickEstimate />} />
          <Route path="/how-to-use" element={<HowToUse />} /><Route
            path="/flash-sales"
            element={<FlashSales />}
          />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order-success" element={<OrderSuccess />} />
            <Route path="/orders" element={<MyOrders />} />
            <Route path="/orders/:orderId" element={<OrderDetails />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/my-chits" element={<MyChits />} />
            <Route path="/orders/:orderId/adjust" element={<AdjustOrder />} />
            <Route path="/bulk-order" element={<BulkOrder />} />
            <Route path="/bulk-order/success/:orderId" element={<BulkOrderSuccess />} />
            <Route path="/bulk-orders" element={<ListBulkOrders />} />
            <Route path="/bulk-orders/:orderId" element={<BulkOrderDetails />} />
            <Route path="/bulk-orders/:orderId/adjust" element={<AdjustBulkOrder />} />
          </Route>
        </Route>

        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/orders" element={<AdminOrders />} />
            <Route path="/admin/orders/:orderId" element={<AdminOrderDetails />} />
            <Route path="/admin/orders/:orderId/adjust" element={<AdjustOrder />} />
            <Route path="/admin/products" element={<AdminProducts />} />
            <Route path="/admin/products/create" element={<AdminCreateProduct />} />
            <Route path="/admin/products/:productId/edit" element={<AdminEditProduct />} />
            <Route path="/admin/products/bulk-import" element={<BulkImportPage />} />
            <Route path="/admin/categories" element={<AdminCategories />} />
            <Route path="/admin/categories/create" element={<AdminCreateCategory />} />
            <Route path="/admin/categories/:categoryId/edit" element={<AdminEditCategory />} />
            <Route path="/admin/brands" element={<AdminBrands />} />
            <Route path="/admin/brands/create" element={<AdminCreateBrand />} />
            <Route path="/admin/brands/:brandId/edit" element={<AdminEditBrand />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/configs" element={<AdminConfigPage />} />
            <Route path="/admin/discounts" element={<AdminDiscountsPage />} />
            <Route path="/admin/discounts/:discountId/edit" element={<AdminEditDiscount />} />
            <Route path="/admin/reports/revenue" element={<RevenueReport />} />
            <Route path="/admin/reports/products" element={<ProductReport />} />
            <Route path="/admin/queries" element={<AdminContacts />} />
            <Route path="/admin/coupons" element={<AdminCoupons />} />
            <Route path="/admin/admin-codes" element={<AdminCodes />} />
            <Route path="/admin/bulk-orders" element={<AdminBulkOrders />} />
            <Route path="/admin/bulk-orders/:orderId" element={<AdminBulkOrderDetails />} />
            <Route path="/admin/bulk-orders/:orderId/adjust" element={<AdjustBulkOrder />} />
            <Route path="/admin/combo-packages/create" element={<AdminComboPackagePage />} />
            <Route path="/admin/combo-packages" element={<AdminComboPackagesPage />} />
            <Route path="/admin/combo-packages/edit/:comboId" element={<AdminEditComboPackagePage />} />
            <Route path="/admin/reports/account-credits" element={<AdminAccountCreditReportPage />} />
            <Route path="/admin/reports/chit-credits" element={<AdminChitCreditReportPage />} />
            <Route path="/admin/flash-sales" element={<AdminFlashSale />} />
            <Route path="/admin/chits" element={<AdminChits />} />
            <Route path="/admin/chits/:chitId" element={<AdminChitDetails />} />

          </Route>
        </Route>

        <Route element={<StaffRoute />}>
          <Route element={<StaffLayout />}>
            <Route path="/staff/orders" element={<AdminOrders />} />
            <Route path="/staff/orders/:orderId" element={<AdminOrderDetails />} />
            <Route path="/staff/orders/:orderId/adjust" element={<AdjustOrder />} />
            <Route path="/staff/bulk-orders" element={<AdminBulkOrders />} />
            <Route path="/staff/bulk-orders/:orderId" element={<AdminBulkOrderDetails />} />
            <Route path="/staff/bulk-orders/:orderId/adjust" element={<AdjustBulkOrder />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
