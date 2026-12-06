import { apiFetch } from "./api";
import type { ChitScheme, MyChit } from "../types/chit";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL_V1;

export function listAvailableChits(): Promise<ChitScheme[]> {
    return apiFetch("/chits/available", {}, API_BASE_URL, false);
}

export function listMyChits(): Promise<MyChit[]> {
    return apiFetch("/chits/mine", {}, API_BASE_URL);
}

export function joinChit(chitId: string, quantity = 1, perkId?: string) {
    return apiFetch(`/chits/${encodeURIComponent(chitId)}/join`, {
        method: "POST",
        body: JSON.stringify({ quantity, ...(perkId ? { perkId } : {}) }),
    }, API_BASE_URL);
}

export function updateChitMembership(chitId: string, membershipId: string, quantity: number, perkId?: string) {
    return apiFetch(`/chits/${encodeURIComponent(chitId)}/members/${encodeURIComponent(membershipId)}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity, ...(perkId ? { perkId } : {}) }),
    }, API_BASE_URL);
}

export function cancelChitMembership(chitId: string, membershipId: string) {
    return apiFetch(`/chits/${encodeURIComponent(chitId)}/members/${encodeURIComponent(membershipId)}`, {
        method: "DELETE",
    }, API_BASE_URL);
}

export function listAdminChits(): Promise<ChitScheme[]> {
    return apiFetch("/admin/chits", {}, API_BASE_URL);
}

export function createChit(payload: {
    name: string;
    description: string;
    packageAmount: number;
    discountType?: "flat" | "percentage";
    discountValue?: number;
    tenureMonths: number;
    startDate: string;
    addOn?: string;
    perks?: {
        kind: "benefit" | "discount";
        label?: string;
        discountType?: "flat" | "percentage";
        discountValue?: number;
    }[];
}): Promise<ChitScheme> {
    return apiFetch("/admin/chits", {
        method: "POST",
        body: JSON.stringify(payload),
    }, API_BASE_URL);
}

export function deleteChit(chitId: string) {
    return apiFetch(`/admin/chits/${encodeURIComponent(chitId)}`, { method: "DELETE" }, API_BASE_URL);
}

export function listChitMembers(chitId: string): Promise<{
    scheme: ChitScheme;
    members: MyChit["member"][];
}> {
    return apiFetch(`/admin/chits/${encodeURIComponent(chitId)}/members`, {}, API_BASE_URL);
}

export function recordChitPayment(
    chitId: string,
    membershipId: string,
    payload: { dueDate: string; amount: number; note?: string; receivedDate: string; paidIntoAccountId: string }
) {
    return apiFetch(
        `/admin/chits/${encodeURIComponent(chitId)}/members/${encodeURIComponent(membershipId)}/payments`,
        {
            method: "POST",
            body: JSON.stringify(payload),
        },
        API_BASE_URL
    );
}
