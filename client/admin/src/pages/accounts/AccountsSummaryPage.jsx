import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Scale,
  Calendar,
  Layers,
  Briefcase,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Select from '../../components/common/Select.jsx';
import ForbiddenPage from '../ForbiddenPage.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../services/api.js';
import { formatCurrency, formatDerivedCurrency } from '../../utils/formatters.js';

export const AccountsSummaryPage = () => {
  const { user, hasPermission } = useAuth();

  const isProjectManager =
    user?.roleName === 'Project Manager' ||
    (hasPermission('project_expense_create') && !hasPermission('accounts:manage'));

  // Project Managers and users without accounts:read receive 403 Forbidden
  if (isProjectManager || !hasPermission('accounts:read')) {
    return <ForbiddenPage requiredPermission="accounts:read" />;
  }

  const [datePreset, setDatePreset] = useState('current_fy');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Calculate effective query parameters from preset
  const getQueryParams = () => {
    if (datePreset === 'current_fy') {
      return {}; // Backend automatically computes current fiscal year
    }
    if (datePreset === 'this_month') {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
      return {
        from: `${y}-${m}-01`,
        to: `${y}-${m}-${String(lastDay).padStart(2, '0')}`
      };
    }
    if (datePreset === 'last_30_days') {
      const now = new Date();
      const past = new Date();
      past.setDate(past.getDate() - 30);
      return {
        from: past.toISOString().slice(0, 10),
        to: now.toISOString().slice(0, 10)
      };
    }
    if (datePreset === 'custom') {
      const params = {};
      if (customFrom) params.from = customFrom;
      if (customTo) params.to = customTo;
      return params;
    }
    return {};
  };

  const queryParams = getQueryParams();

  const {
    data: summaryData,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: ['accounts-summary', datePreset, customFrom, customTo],
    queryFn: async () => {
      const response = await api.get('/accounts/summary', { params: queryParams });
      return response.data?.data || null;
    }
  });

  const totalIncome = summaryData?.totalIncome || 0;
  const totalExpenses = summaryData?.totalExpenses || 0;
  const netBalance = summaryData?.netBalance || 0;
  const isSurplus = netBalance >= 0;

  const incomeByCategory = summaryData?.incomeByCategory || {};
  const expensesByCategory = summaryData?.expensesByCategory || {};
  const projectWise = summaryData?.projectWise || [];

  const incomeEntries = Object.entries(incomeByCategory).sort((a, b) => b[1] - a[1]);
  const expenseEntries = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Financial Summary & Analytics"
        subtitle={
          summaryData
            ? `Net ${isSurplus ? 'Surplus' : 'Deficit'} of ${formatDerivedCurrency(netBalance)} across all ledger entries in selected period`
            : 'Aggregated income, expenditure, and net balance net of all ledger reversals'
        }
        actions={
          <Link to="/admin/accounts">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
            >
              Back to Ledger
            </Button>
          </Link>
        }
      />

      {/* Date Range Selector Toolbar */}
      <div className="p-3 bg-white rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-semibold text-slate-700">Reporting Period:</span>
          <div className="w-48">
            <Select
              name="datePreset"
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              aria-label="Select reporting period"
            >
              <option value="current_fy">Current Fiscal Year</option>
              <option value="this_month">This Month</option>
              <option value="last_30_days">Last 30 Days</option>
              <option value="custom">Custom Date Range</option>
            </Select>
          </div>
        </div>

        {datePreset === 'custom' && (
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <div className="w-36">
              <Input
                type="date"
                name="customFrom"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                placeholder="From Date"
                aria-label="Custom from date"
              />
            </div>
            <span className="text-slate-400">to</span>
            <div className="w-36">
              <Input
                type="date"
                name="customTo"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                placeholder="To Date"
                aria-label="Custom to date"
              />
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-28 bg-slate-200 rounded-xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-64 bg-slate-200 rounded-xl" />
            <div className="h-64 bg-slate-200 rounded-xl" />
          </div>
        </div>
      ) : isError ? (
        <div className="p-6 bg-white rounded-xl border border-red-200 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            Failed to load financial summary
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {error?.message || 'An error occurred while fetching aggregated ledger metrics.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Total Income */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Income
                </p>
                <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
                  {formatCurrency(totalIncome)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Net of all reversal entries
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>

            {/* Total Expenses */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Expenses
                </p>
                <p className="text-2xl font-bold font-mono text-red-700 mt-1">
                  {formatCurrency(totalExpenses)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Net of all reversal entries
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center">
                <TrendingDown className="w-6 h-6" />
              </div>
            </div>

            {/* Net Balance */}
            <div
              className={`p-5 bg-white rounded-xl border flex items-center justify-between ${
                isSurplus ? 'border-emerald-200 bg-emerald-50/20' : 'border-red-200 bg-red-50/20'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {isSurplus ? 'Net Surplus' : 'Net Deficit'}
                </p>
                <p
                  className={`text-2xl font-bold font-mono mt-1 ${
                    isSurplus ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  {formatDerivedCurrency(netBalance)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isSurplus ? 'Revenues exceed expenditure' : 'Expenditure exceeds revenues'}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  isSurplus
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                <Scale className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Category Breakdowns: Income & Expense side-by-side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Income by Category */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-900">Income by Category</h3>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-700">
                  {formatCurrency(totalIncome)}
                </span>
              </div>

              {incomeEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No income transactions in this reporting period.
                </p>
              ) : (
                <div className="space-y-3">
                  {incomeEntries.map(([category, amount]) => {
                    const pct = totalIncome > 0 ? ((amount / totalIncome) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={category} className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-medium text-slate-800">{category}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-medium text-slate-900">
                              {formatCurrency(amount)}
                            </span>
                            <span className="text-[11px] text-slate-400 w-12 text-right">
                              {pct}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(2, parseFloat(pct)))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Expenses by Category */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-red-600" />
                  <h3 className="text-sm font-bold text-slate-900">Expenses by Category</h3>
                </div>
                <span className="text-xs font-mono font-semibold text-red-700">
                  {formatCurrency(totalExpenses)}
                </span>
              </div>

              {expenseEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No expense transactions in this reporting period.
                </p>
              ) : (
                <div className="space-y-3">
                  {expenseEntries.map(([category, amount]) => {
                    const pct = totalExpenses > 0 ? ((amount / totalExpenses) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={category} className="space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-medium text-slate-800">{category}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-medium text-slate-900">
                              {formatCurrency(amount)}
                            </span>
                            <span className="text-[11px] text-slate-400 w-12 text-right">
                              {pct}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-500 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(2, parseFloat(pct)))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Project-Wise Financial Performance Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-sky-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Project-Wise Financial Performance
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Direct income, expenditures, and net surplus/deficit by service project
                  </p>
                </div>
              </div>
            </div>

            {projectWise.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No project-linked transactions found for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-3">Project Title</th>
                      <th className="py-2 px-3 text-right">Income</th>
                      <th className="py-2 px-3 text-right">Expenses</th>
                      <th className="py-2 px-3 text-right">Net</th>
                      <th className="py-2 px-3 text-center">Result</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projectWise.map((p) => {
                      const pNetSurplus = p.net >= 0;
                      return (
                        <tr key={p.projectId} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {p.projectTitle || 'Untitled Project'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-700">
                            {formatCurrency(p.income || 0)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-red-700">
                            {formatCurrency(p.expense || 0)}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono font-semibold ${
                              pNetSurplus ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {formatDerivedCurrency(p.net || 0)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                p.net > 0
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : p.net < 0
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {p.net > 0 ? 'Surplus' : p.net < 0 ? 'Deficit' : 'Balanced'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <Link
                              to={`/admin/accounts?relatedProjectId=${p.projectId}`}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-900 underline hover:text-slate-700"
                            >
                              <span>View Ledger</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountsSummaryPage;
