import { UserLayout } from "@/components/layouts/UserLayout";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { AdminGate } from "@/components/AdminGate";
import { UserGate } from "@/components/UserGate";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/user/Dashboard";
import BuyOrder from "@/pages/user/BuyOrder";
import SellOrder from "@/pages/user/SellOrder";
import MyOrders from "@/pages/user/MyOrders";
import Support from "@/pages/user/Support";
import Terms from "@/pages/user/Terms";
import Feedback from "@/pages/user/Feedback";

import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminOrders from "@/pages/admin/AdminOrders";
import Users from "@/pages/admin/Users";
import Settings from "@/pages/admin/Settings";
import PaymentMethods from "@/pages/admin/PaymentMethods";
import ActivityLog from "@/pages/admin/ActivityLog";
import AdminFeedback from "@/pages/admin/AdminFeedback";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/admin" nest>
        <AdminGate>
          <AdminLayout>
            <Switch>
              <Route path="/" component={AdminDashboard} />
              <Route path="/orders" component={AdminOrders} />
              <Route path="/users" component={Users} />
              <Route path="/payment-methods" component={PaymentMethods} />
              <Route path="/settings" component={Settings} />
              <Route path="/activity-log" component={ActivityLog} />
              <Route path="/feedback" component={AdminFeedback} />
              <Route component={NotFound} />
            </Switch>
          </AdminLayout>
        </AdminGate>
      </Route>
      <Route path="/terms">
        <div className="min-h-screen bg-background p-4 md:p-8">
          <Terms />
        </div>
      </Route>
      <Route path="/" nest>
        <UserGate>
          <UserLayout>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/buy" component={BuyOrder} />
              <Route path="/sell" component={SellOrder} />
              <Route path="/orders" component={MyOrders} />
              <Route path="/support" component={Support} />
              <Route path="/feedback" component={Feedback} />
              <Route path="/terms" component={Terms} />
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
