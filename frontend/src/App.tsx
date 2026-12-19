import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { AppProviders } from "./providers";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage";
import PolicyPage from "./pages/PolicyPage";
import MenuPage from "@app/menu/page";
import FoodDetailPage from "@app/menu/[slug]/page";
import OffersPage from "@app/offers/page";
import ContactPage from "@app/contact/page";
import CartPage from "@app/cart/page";
import CheckoutPage from "@app/checkout/page";
import OrderConfirmationPage from "@app/order-confirmation/[orderNumber]/page";
import TrackLookupPage from "@app/track/page";
import TrackDetailPage from "@app/track/[orderNumber]/page";
import LoginPage from "@app/login/page";
import AccountPage from "@app/account/page";
import AdminPage from "@app/admin/page";
import AdminLoginPage from "@app/admin/login/page";
import KitchenPage from "@app/kitchen/page";
import KitchenLoginPage from "@app/kitchen/login/page";
import DeliveryPage from "@app/delivery/page";
import DeliveryLoginPage from "@app/delivery/login/page";

export default function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/menu/:slug" element={<FoodDetailPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="/track" element={<TrackLookupPage />} />
          <Route path="/track/:orderNumber" element={<TrackDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/policies/:slug" element={<PolicyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/kitchen" element={<KitchenPage />} />
          <Route path="/kitchen/login" element={<KitchenLoginPage />} />
          <Route path="/delivery" element={<DeliveryPage />} />
          <Route path="/delivery/login" element={<DeliveryLoginPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProviders>
    </BrowserRouter>
  );
}
