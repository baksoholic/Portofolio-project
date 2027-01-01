import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider, { Show } from "@/components/auth/ClerkAuthProvider";
import AdminLayout, { Guard } from "@/components/admin/AdminLayout";
import Landing from "@/pages/Landing";
import { SignInPage, SignUpPage } from "@/pages/AuthPages";
import Dashboard from "@/pages/admin/Dashboard";
import Expenses from "@/pages/admin/Expenses";
import Deliveries from "@/pages/admin/Deliveries";
import Customers from "@/pages/admin/Customers";
import Invoices from "@/pages/admin/Invoices";
import InvoiceDetail from "@/pages/admin/InvoiceDetail";
import Recap from "@/pages/admin/Recap";
import Payments from "@/pages/admin/Payments";
import CashBook from "@/pages/admin/CashBook";
import Receivables from "@/pages/admin/Receivables";
import ProfitLoss from "@/pages/admin/ProfitLoss";
import Items from "@/pages/admin/Items";
import StockMoves from "@/pages/admin/StockMoves";
import StockRecap from "@/pages/admin/StockRecap";
import Opname from "@/pages/admin/Opname";
import Categories from "@/pages/admin/Categories";
import SettingsPage from "@/pages/admin/SettingsPage";
import UsersPage from "@/pages/admin/UsersPage";
import Messages from "@/pages/admin/Messages";

const G = (perm, el) => <Guard perm={perm}>{el}</Guard>;

function AdminGate() {
  return (
    <>
      <Show when="signed-in"><AdminLayout /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <ClerkAuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route path="/admin" element={<AdminGate />}>
              <Route index element={<Dashboard />} />
              <Route path="pengeluaran" element={G("expenses", <Expenses />)} />
              <Route path="pengiriman" element={G("deliveries", <Deliveries />)} />
              <Route path="customer" element={G("master", <Customers />)} />
              <Route path="invoice" element={G("invoices", <Invoices />)} />
              <Route path="invoice/:id" element={G(["invoices", "payments"], <InvoiceDetail />)} />
              <Route path="rekap" element={G(["reports", "invoices"], <Recap />)} />
              <Route path="pembayaran" element={G("payments", <Payments />)} />
              <Route path="kas" element={G("cash", <CashBook />)} />
              <Route path="piutang" element={G(["payments", "cash"], <Receivables />)} />
              <Route path="laba-rugi" element={G("reports", <ProfitLoss />)} />
              <Route path="logistik/barang" element={G("stock_read", <Items />)} />
              <Route path="logistik/mutasi" element={G("stock_read", <StockMoves />)} />
              <Route path="logistik/rekap" element={G("stock_read", <StockRecap />)} />
              <Route path="logistik/opname" element={G("stock_read", <Opname />)} />
              <Route path="kategori" element={G("master", <Categories />)} />
              <Route path="pengaturan" element={G(["admin_only", "readonly"], <SettingsPage />)} />
              <Route path="pengguna" element={G("users_read", <UsersPage />)} />
              <Route path="pesan" element={G("messages_read", <Messages />)} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ClerkAuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
