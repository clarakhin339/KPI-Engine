import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './lib/store';
import type { Capability } from './lib/types';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { ScoreTeamPage } from './pages/ScoreTeam';
import { MyResultsPage } from './pages/MyResults';
import { NotificationsPage } from './pages/Notifications';
import { CyclesPage } from './pages/Cycles';
import { ApprovalsPage } from './pages/Approvals';
import { ReportsPage } from './pages/Reports';
import { AuditPage } from './pages/Audit';
import { ProfilePage } from './pages/Profile';
import { AdminPage } from './pages/Admin';
import { DepartmentManagementPage, EmployeeManagementPage, PositionManagementPage, TeamManagementPage } from './pages/People';

function Home() {
  const { me, can, myKpiEvaluations } = useApp();
  if (me.external) return <Navigate to="/score" replace />;
  if (can('manage') || can('approve') || can('view_reports') || myKpiEvaluations.length > 0) return <DashboardPage />;
  return <Navigate to="/my-results" replace />;
}

function Require({ capability, children }: {capability: Capability | Capability[];children: React.ReactElement;}) {
  const { can } = useApp();
  const allowed = (Array.isArray(capability) ? capability : [capability]).some((cap) => can(cap));
  return allowed ? children : <Navigate to="/" replace />;
}

function StaffOnly({ children }: {children: React.ReactElement;}) {
  const { me } = useApp();
  return me.external ? <Navigate to="/" replace /> : children;
}

function ScoreOnly({ children }: {children: React.ReactElement;}) {
  const { me, can, myKpiEvaluations, activeCycle } = useApp();
  const approver = !me.external && can('approve');
  const hasScoringWork = myKpiEvaluations.some((evaluation) => evaluation.cycleId === activeCycle?.id);
  const allowed = me.external || (!approver && (can('manage') || can('view_reports') || hasScoringWork));
  return allowed ? children : <Navigate to="/" replace />;
}

function Routed() {
  const { authenticated } = useApp();

  if (!authenticated) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>);

  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/score" element={<ScoreOnly><ScoreTeamPage /></ScoreOnly>} />
        <Route path="/my-results" element={<StaffOnly><MyResultsPage /></StaffOnly>} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/employees" element={<Require capability="manage"><EmployeeManagementPage /></Require>} />
        <Route path="/teams" element={<Require capability="manage"><TeamManagementPage /></Require>} />
        <Route path="/departments" element={<Require capability="manage"><DepartmentManagementPage /></Require>} />
        <Route path="/positions" element={<Require capability="manage"><PositionManagementPage /></Require>} />
        <Route path="/cycles" element={<Require capability="manage"><CyclesPage /></Require>} />
        <Route path="/approvals" element={<Require capability={['approve', 'view_reports', 'manage']}><ApprovalsPage /></Require>} />
        <Route path="/reports" element={<Require capability="view_reports"><ReportsPage /></Require>} />
        <Route path="/audit" element={<Require capability="manage"><AuditPage /></Require>} />
        <Route path="/admin" element={<Require capability="manage"><AdminPage /></Require>} />
        <Route path="/admin/:tab" element={<Require capability="manage"><AdminPage /></Require>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>);

}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routed />
      </BrowserRouter>
    </AppProvider>);

}
