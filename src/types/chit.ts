export interface ChitInstallment {
    dueDate: string;
    amount: number;
    paidAmount: number;
    /** Legacy discount metadata retained for existing payment records. */
    discountApplied?: number;
    status: "pending" | "partial" | "paid";
    paymentHistory: ChitPayment[];
}

export interface ChitPaymentValues {
    amount: number;
    receivedDate?: string;
    paidIntoAccountId?: string;
    paidIntoAccount?: string;
    note?: string;
}

export interface ChitPaymentEdit {
    editedAt: string;
    editedBy: string;
    previous: ChitPaymentValues;
    updated: ChitPaymentValues;
}

export interface ChitPayment extends ChitPaymentValues {
    paymentId?: string;
    receivedAt: string;
    receivedBy: string;
    editHistory?: ChitPaymentEdit[];
}

export type ChitRedemptionHistoryEntry =
    | { action: "redeemed"; at: string; by: string; comment: string }
    | { action: "reverted"; at: string; by: string; reason: string };

export interface ChitPerk {
    id: string;
    label: string;
    kind: "benefit" | "discount";
    discountType?: "flat" | "percentage";
    discountValue?: number;
}

export interface ChitScheme {
    chitId: string;
    name: string;
    description?: string;
    addOn?: string;
    perks?: ChitPerk[];
    maxSelectablePerks?: number;
    packageAmount: number;
    discountType: "flat" | "percentage";
    discountValue: number;
    payableAmount: number;
    tenureMonths?: number;
    monthlyAmount: number;
    joinDeadline: string;
    startDate: string;
    endDate: string;
    reminderDate: string;
    createdAt: string;
    memberCount?: number;
}

export interface ChitMemberStatusCounts {
    inProgress: number;
    cancelled: number;
    readyForRedemption: number;
    redeemed: number;
}

export interface AdminChitList {
    schemes: ChitScheme[];
    statusCounts: ChitMemberStatusCounts;
}

export interface ChitMember {
    membershipId?: string;
    recordId?: string;
    chitId: string;
    userId: string;
    name: string;
    phone: string;
    email?: string;
    joinedAt: string;
    quantity?: number;
    membershipStatus?: "active" | "cancelled";
    selectedPerkIds?: string[];
    selectedPerkLabels?: string[];
    selectedPerkId?: string;
    selectedPerkLabel?: string;
    /** Legacy discount metadata retained for existing enrollment records. */
    discountAmount?: number;
    payableAmount: number;
    totalPaid: number;
    version?: number;
    settlementAmount?: number;
    cancelledAt?: string;
    cancelledBy?: string;
    payoutStatus?: "ready" | "redeemed";
    readyForPayoutAt?: string;
    redeemedAt?: string;
    redeemedBy?: string;
    redemptionComment?: string;
    redemptionHistory?: ChitRedemptionHistoryEntry[];
    installments: ChitInstallment[];
}

export interface MyChit {
    member: ChitMember;
    scheme: ChitScheme | null;
}
