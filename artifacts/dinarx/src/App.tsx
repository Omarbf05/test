import { UserLayout } from "@/components/layouts/UserLayout";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminGate } from "@/components/AdminGate";
import { UserGate } from "@/components/UserGate";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

// User Pages
import Dashboard from "@/pages/user/Dashboard";
import Buy from "@/pages/user/Buy";
import Sell from "@/pages/user/Sell";
import Transactions from "@/pages/user/Transactions";
import Deposit from "@/pages/user/Deposit";
import Withdraw from "@/pages/user/Withdraw";

// Admin Pages
import AdminDashboard from "@/pages/admin/AdminDashboard";
import PriceEngine from "@/pages/admin/PriceEngine";
import Users from "@/pages/admin/Users";
import AdminTransactions from "@/pages/admin/AdminTransactions";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/admin" nest>
        <AdminGate>
          <AdminLayout>
            <Switch>
              <Route path="/" component={AdminDashboard} />
              <Route path="/price-engine" component={PriceEngine} />
              <Route path="/users" component={Users} />
              <Route path="/transactions" component={AdminTransactions} />
              <Route component={NotFound} />
            </Switch>
          </AdminLayout>
        </AdminGate>
      </Route>
      <Route path="/" nest>
        <UserGate>
        <UserLayout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/buy" component={Buy} />
            <Route path="/sell" component={Sell} />
            <Route path="/transactions" component={Transactions} />
            <Route path="/deposit" component={Deposit} />
            <Route path="/withdraw" component={Withdraw} />
            <Route component={NotFound} />
          </Switch>
        </UserLayout>
        </UserGate>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
