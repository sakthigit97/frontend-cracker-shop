import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    getChitCreditReport,
    type ChitCreditReport,
    type ChitCreditReportAccount,
} from "../../../services/chitCreditReport.api";
import { generateChitCreditPdf } from "../../../utils/pdf/chitCreditReportPdf";

const ITEMS_PER_PAGE = 10;

const formatAmount = (amount: number) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatDate = (value: string) => {
    if (!value) return "-";
    const [year, month, day] = value.split("-");
    return year && month && day ? `${day}/${month}/${year}` : value;
};

const getInputDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const AdminChitCreditReportPage: React.FC = () => {
    const initialRange = useMemo(() => {
        const today = new Date();
        return {
            from: getInputDate(new Date(today.getFullYear(), today.getMonth(), 1)),
            to: getInputDate(today),
        };
    }, []);
    const [fromDate, setFromDate] = useState(initialRange.from);
    const [toDate, setToDate] = useState(initialRange.to);
    const [selectedAccount, setSelectedAccount] = useState("");
    const [report, setReport] = useState<ChitCreditReport | null>(null);
    const [reportFilters, setReportFilters] = useState<{
        fromDate: string;
        toDate: string;
        paymentAccountId: string;
    } | null>(null);
    const [accountOptions, setAccountOptions] = useState<ChitCreditReportAccount[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [pdfDownloading, setPdfDownloading] = useState(false);
    const [pdfDownloaded, setPdfDownloaded] = useState(false);
    const [error, setError] = useState("");

    const loadReport = useCallback(async (
        accountOverride: string,
        dateRange: { from: string; to: string }
    ) => {
        if (!dateRange.from || !dateRange.to) {
            setError("Please select both dates.");
            setReport(null);
            setReportFilters(null);
            return;
        }
        if (dateRange.from > dateRange.to) {
            setError("From Date cannot be greater than To Date.");
            setReport(null);
            setReportFilters(null);
            return;
        }

        try {
            setLoading(true);
            setError("");
            const result = await getChitCreditReport({
                fromDate: dateRange.from,
                toDate: dateRange.to,
                paymentAccountId: accountOverride || undefined,
            });
            setReport(result);
            setReportFilters({
                fromDate: dateRange.from,
                toDate: dateRange.to,
                paymentAccountId: accountOverride,
            });
            if (!accountOverride) {
                setAccountOptions(
                    [...result.accounts].sort((a, b) =>
                        a.paymentAccountName.localeCompare(b.paymentAccountName)
                    )
                );
            }
            setCurrentPage(1);
        } catch (requestError) {
            console.error("Chit credit report error", requestError);
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : "Failed to load chit credit report."
            );
            setReport(null);
            setReportFilters(null);
            setCurrentPage(1);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadReport("", initialRange);
    }, [initialRange, loadReport]);

    const totalPages = Math.ceil(
        (report?.payments.length ?? 0) / ITEMS_PER_PAGE
    );
    const paginatedPayments = useMemo(() => {
        const payments = report?.payments ?? [];
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return payments.slice(start, start + ITEMS_PER_PAGE);
    }, [report, currentPage]);

    useEffect(() => {
        if (totalPages === 0) {
            setCurrentPage(1);
        } else if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const handleDownloadPdf = async () => {
        if (!report || !reportFilters || pdfDownloading) return;
        try {
            setPdfDownloading(true);
            setPdfDownloaded(false);
            await new Promise<void>((resolve) => window.setTimeout(resolve, 50));
            generateChitCreditPdf({
                report,
                fromDate: reportFilters.fromDate,
                toDate: reportFilters.toDate,
                selectedAccount: reportFilters.paymentAccountId || undefined,
            });
            setPdfDownloaded(true);
            window.setTimeout(() => setPdfDownloaded(false), 2500);
        } catch (pdfError) {
            console.error("Chit credit PDF generation failed", pdfError);
            setError("Unable to generate the chit credit report PDF.");
        } finally {
            setPdfDownloading(false);
        }
    };

    const handleApplyFilter = () => {
        void loadReport(selectedAccount, { from: fromDate, to: toDate });
    };

    return (
        <div className="p-4 md:p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Chit Credit Report</h1>
                <p className="text-sm text-gray-500 mt-1">
                    View chit payments credited account-wise for a selected date range.
                </p>
            </div>

            <section className="bg-white rounded-xl shadow-sm border p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div>
                        <label htmlFor="chit-report-from-date" className="block text-sm font-medium text-gray-700 mb-1">
                            From Date
                        </label>
                        <input
                            id="chit-report-from-date"
                            type="date"
                            value={fromDate}
                            onChange={(event) => setFromDate(event.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="chit-report-to-date" className="block text-sm font-medium text-gray-700 mb-1">
                            To Date
                        </label>
                        <input
                            id="chit-report-to-date"
                            type="date"
                            value={toDate}
                            onChange={(event) => setToDate(event.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="chit-report-account" className="block text-sm font-medium text-gray-700 mb-1">
                            Account
                        </label>
                        <select
                            id="chit-report-account"
                            value={selectedAccount}
                            onChange={(event) => setSelectedAccount(event.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                        >
                            <option value="">All Accounts</option>
                            {accountOptions.map((account) => (
                                <option key={account.paymentAccountId} value={account.paymentAccountId}>
                                    {account.paymentAccountName}
                                </option>
                            ))}
                        </select>
                    </div>
                    <button
                        type="button"
                        onClick={handleApplyFilter}
                        disabled={loading}
                        className="w-full bg-[var(--color-primary)] text-white rounded-lg px-4 py-2 font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? "Loading..." : "Apply Filter"}
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={!report || !reportFilters || pdfDownloading}
                        className="w-full rounded-lg px-4 py-2 font-medium text-white transition disabled:opacity-50 disabled:cursor-not-allowed bg-[var(--color-primary)] hover:opacity-90"
                    >
                        {pdfDownloading
                            ? "Generating PDF..."
                            : pdfDownloaded
                                ? "PDF Downloaded"
                                : "Download PDF"}
                    </button>
                </div>
                {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border rounded-xl p-5 shadow-sm">
                    <p className="text-sm text-gray-500">Total Payments</p>
                    <p className="text-2xl font-bold text-gray-800 mt-1">{report?.totals.paymentCount ?? 0}</p>
                </div>
                <div className="bg-white border rounded-xl p-5 shadow-sm">
                    <p className="text-sm text-gray-500">Total Amount</p>
                    <p className="text-2xl font-bold text-gray-800 mt-1">{formatAmount(report?.totals.totalAmount ?? 0)}</p>
                </div>
                <div className="bg-white border rounded-xl p-5 shadow-sm">
                    <p className="text-sm text-gray-500">Accounts</p>
                    <p className="text-2xl font-bold text-gray-800 mt-1">{report?.totals.accountCount ?? 0}</p>
                </div>
            </section>

            <section className="bg-white border rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b">
                    <h2 className="text-lg font-semibold text-gray-800">Account-wise Credit Summary</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left px-4 py-3">Account</th>
                                <th className="text-right px-4 py-3">Payments</th>
                                <th className="text-right px-4 py-3">Amount Credited</th>
                                <th className="text-right px-4 py-3">%</th>
                            </tr>
                        </thead>
                        <tbody>
                            {!report?.accounts.length ? (
                                <tr>
                                    <td colSpan={4} className="text-center py-8 text-gray-500">
                                        No account data found.
                                    </td>
                                </tr>
                            ) : report.accounts.map((account) => {
                                const percentage = report.totals.totalAmount > 0
                                    ? (account.totalAmount / report.totals.totalAmount) * 100
                                    : 0;
                                return (
                                    <tr key={account.paymentAccountId} className="border-t">
                                        <td className="px-4 py-3">{account.paymentAccountName}</td>
                                        <td className="px-4 py-3 text-right">{account.paymentCount}</td>
                                        <td className="px-4 py-3 text-right font-medium">{formatAmount(account.totalAmount)}</td>
                                        <td className="px-4 py-3 text-right">{percentage.toFixed(1)}%</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="bg-white border rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b">
                    <h2 className="text-lg font-semibold text-gray-800">Chit Payment Details</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left px-4 py-3">Scheme</th>
                                <th className="text-left px-4 py-3">Member</th>
                                <th className="text-left px-4 py-3">Mobile</th>
                                <th className="text-left px-4 py-3">Due Date</th>
                                <th className="text-left px-4 py-3">Received On</th>
                                <th className="text-left px-4 py-3">Account</th>
                                <th className="text-right px-4 py-3">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {!report?.payments.length ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-8 text-gray-500">
                                        No chit payments found for this date range.
                                    </td>
                                </tr>
                            ) : paginatedPayments.map((payment, index) => (
                                <tr key={payment.paymentId || `${payment.chitId}-${payment.memberPhone}-${payment.dueDate}-${payment.receivedDate}-${index}`} className="border-t">
                                    <td className="px-4 py-3">{payment.schemeName}</td>
                                    <td className="px-4 py-3">{payment.memberName}</td>
                                    <td className="px-4 py-3">{payment.memberPhone || "-"}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(payment.dueDate)}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(payment.receivedDate)}</td>
                                    <td className="px-4 py-3">{payment.paymentAccountName}</td>
                                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap">{formatAmount(payment.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
                        <span className="text-gray-500">
                            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
                            {Math.min(currentPage * ITEMS_PER_PAGE, report?.payments.length ?? 0)} of {report?.payments.length ?? 0}
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                                disabled={currentPage === 1}
                                className="rounded border px-3 py-1 disabled:opacity-50"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                                disabled={currentPage === totalPages}
                                className="rounded border px-3 py-1 disabled:opacity-50"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
};

export default AdminChitCreditReportPage;
