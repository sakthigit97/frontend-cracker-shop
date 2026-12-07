import { apiFetch } from "./api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL_V1;

export interface ChitCreditReportAccount {
    paymentAccountId: string;
    paymentAccountName: string;
    paymentCount: number;
    totalAmount: number;
}

export interface ChitCreditReportPayment {
    paymentId?: string;
    chitId: string;
    schemeName: string;
    memberName: string;
    memberPhone: string;
    dueDate: string;
    receivedDate: string;
    receivedBy?: string;
    paymentAccountId: string;
    paymentAccountName: string;
    amount: number;
    note?: string;
}

export interface ChitCreditReport {
    accounts: ChitCreditReportAccount[];
    payments: ChitCreditReportPayment[];
    totals: {
        paymentCount: number;
        totalAmount: number;
        accountCount: number;
    };
}

export function getChitCreditReport(params: {
    fromDate: string;
    toDate: string;
    paymentAccountId?: string;
}): Promise<ChitCreditReport> {
    const query = new URLSearchParams({
        fromDate: params.fromDate,
        toDate: params.toDate,
    });
    if (params.paymentAccountId) {
        query.set("paymentAccountId", params.paymentAccountId);
    }

    return apiFetch(
        `/admin/reports/chit-credits?${query.toString()}`,
        { method: "GET" },
        API_BASE_URL
    );
}
