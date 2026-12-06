export interface ChitInstallment {
    dueDate: string;
    amount: number;
    paidAmount: number;
    discountApplied?: number;
    status: "pending" | "partial" | "paid";
    paymentHistory: {
        amount: number;
        receivedAt: string;
        receivedBy: string;
        receivedDate?: string;
        paidIntoAccountId?: string;
        paidIntoAccount?: string;
        note?: string;
    }[];
}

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
    selectedPerkId?: string;
    selectedPerkLabel?: string;
    discountAmount?: number;
    payableAmount: number;
    totalPaid: number;
    version?: number;
    installments: ChitInstallment[];
}

export interface MyChit {
    member: ChitMember;
    scheme: ChitScheme | null;
}
