import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SeriesProvider } from "@/context/SeriesContext";
import { AuthProvider } from "@/context/AuthContext";
import Index from "./pages/Index.tsx";
import AllSeries from "./pages/AllSeries.tsx";
import Genres from "./pages/Genres.tsx";
import Premium from "./pages/Premium.tsx";
import SeriesDetail from "./pages/SeriesDetail.tsx";
import NotFound from "./pages/NotFound.tsx";
import Auth from "./pages/Auth.tsx";
import Profile from "./pages/Profile.tsx";
import Watchlist from "./pages/Watchlist.tsx";
import AdminLogin from "./pages/admin/AdminLogin.tsx";
import AdminDashboard from "./pages/admin/AdminDashboard.tsx";
import AdminSeries from "./pages/admin/AdminSeries.tsx";
import AdminSeriesAdd from "./pages/admin/AdminSeriesAdd.tsx";
import AdminSeriesEdit from "./pages/admin/AdminSeriesEdit.tsx";
import AdminUsers from "./pages/admin/AdminUsers.tsx";
import AdminFeedback from "./pages/admin/AdminFeedback.tsx";
import AdminNotifications from "./pages/admin/AdminNotifications.tsx";
import AdminEarnings from "./pages/admin/AdminEarnings.tsx";
import AdminAds from "./pages/admin/AdminAds.tsx";
import AdminWatchAds from "./pages/admin/AdminWatchAds.tsx";
import AdminPayments from "./pages/admin/AdminPayments.tsx";
import AdminPaymentSettings from "./pages/admin/AdminPaymentSettings.tsx";
import AdminPackages from "./pages/admin/AdminPackages.tsx";
import AdminPremiumMembers from "./pages/admin/AdminPremiumMembers.tsx";
import AdminSettings from "./pages/admin/AdminSettings.tsx";
import AdminR2Storage from "./pages/admin/AdminR2Storage.tsx";
import WatchAdInterstitial from "./pages/WatchAdInterstitial.tsx";
import Movies from "./pages/Movies.tsx";
import MovieWatch from "./pages/MovieWatch.tsx";
import AdminB2Storage from "./pages/admin/AdminB2Storage";
import AdminTeraBoxStorage from "./pages/admin/AdminTeraBoxStorage";
import AdminProjectTransfers from "./pages/admin/AdminProjectTransfers";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <SeriesProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/series" element={<AllSeries />} />
              <Route path="/genres" element={<Genres />} />
              <Route path="/pricing" element={<Premium />} />
              <Route path="/series/:id" element={<SeriesDetail />} />
              <Route path="/movies" element={<Movies />} />
              <Route path="/movies/:id" element={<MovieWatch />} />
              <Route path="/movies/b2/:id" element={<MovieWatch />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/watchlist" element={<Watchlist />} />
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/series" element={<AdminSeries />} />
              <Route path="/admin/series/add" element={<AdminSeriesAdd />} />
              <Route path="/admin/movies/add" element={<AdminSeriesAdd defaultType="movie" />} />
              <Route path="/admin/series/edit/:id" element={<AdminSeriesEdit />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/feedback" element={<AdminFeedback />} />
              <Route path="/admin/notifications" element={<AdminNotifications />} />
              <Route path="/admin/earnings" element={<AdminEarnings />} />
              <Route path="/admin/ads" element={<AdminAds />} />
              <Route path="/admin/watch-ads" element={<AdminWatchAds />} />
              <Route path="/admin/payments" element={<AdminPayments />} />
              <Route path="/admin/payment-settings" element={<AdminPaymentSettings />} />
              <Route path="/admin/premium-members" element={<AdminPremiumMembers />} />
              <Route path="/admin/packages" element={<AdminPackages />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
              <Route path="/admin/storage/:connectionId?" element={<AdminR2Storage />} />
              <Route path="/admin/b2-storage" element={<AdminB2Storage />} />
              <Route path="/admin/terabox-storage" element={<AdminTeraBoxStorage />} />
              <Route path="/admin/project-transfers" element={<AdminProjectTransfers />} />
              <Route path="/watch" element={<WatchAdInterstitial />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </SeriesProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
