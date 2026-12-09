import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    FaArrowLeft,
    FaCalendarAlt,
    FaCheckCircle,
    FaChevronDown,
    FaClock,
    FaSearch,
    FaUsers,
} from "react-icons/fa";
import { useAlert } from "../../store/alert.store";
import { cancelChitMembership, editChitPayment, markChitRedeemed, recordChitPayment, revertChitRedemption, updateChitMembership } from "../../services/chit.api";
import type { ChitMember, ChitPayment } from "../../types/chit";
import { useChitStore } from "../../store/chit.store";
import { useConfigStore } from "../../store/config.store";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getChitPerkDisplayLabel, getSelectedChitPerkLabels } from "../../utils/chitPerks";

const EMPTY_MEMBERS: ChitMember[] = [];
// recordId is the actual DynamoDB key. Prefer it so legacy memberships whose
// membershipId differs from their stored key still target only their own row.
const membershipKey = (member: ChitMember) => member.recordId ?? member.membershipId ?? member.userId;

const currency = (amount: number) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dateLabel = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString("en-IN");
const today = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());
    const datePart = (type: string) =>
        parts.find((part) => part.type === type)?.value ?? "";
    return `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
};

function countOverdueMonths(member: ChitMember, asOf: string) {
    return member.installments.slice(1).filter((installment) => {
        if (installment.status === "paid") {
            const dates = (installment.paymentHistory ?? [])
                .map((payment) => payment.receivedDate || payment.receivedAt?.slice(0, 10))
                .filter((date): date is string => Boolean(date))
                .sort();
            return dates.length > 0 && dates[dates.length - 1] > installment.dueDate;
        }
        return installment.dueDate < asOf;
    }).length;
}

function isLateInstallment(installment: ChitMember["installments"][number], asOf: string) {
    if (installment.status === "paid") {
        const dates = (installment.paymentHistory ?? [])
            .map((payment) => payment.receivedDate || payment.receivedAt?.slice(0, 10))
            .filter((date): date is string => Boolean(date))
            .sort();
        return dates.length > 0 && dates[dates.length - 1] > installment.dueDate;
    }
    return installment.dueDate < asOf;
}

interface PaymentEditForm {
    amount: string;
    receivedDate: string;
    paidIntoAccountId: string;
    note: string;
}

interface PaymentAccountOption {
    id: string;
    isActive?: boolean;
    name?: string;
    bankName?: string;
    upiId?: string;
    accountNumber?: string;
}

function isPaymentAccountOption(value: unknown): value is PaymentAccountOption {
    if (typeof value !== "object" || value === null || !("id" in value) || typeof value.id !== "string") {
        return false;
    }
    const account = value as Record<string, unknown>;
    return ["isActive", "name", "bankName", "upiId", "accountNumber"].every((key) => {
        if (!(key in account)) return true;
        const field = account[key];
        return key === "isActive" ? typeof field === "boolean" : typeof field === "string";
    });
}

export default function AdminChitDetails() {
    const { chitId = "" } = useParams();
    const navigate = useNavigate();
    const { showAlert } = useAlert();
    const cachedDetails = useChitStore((state) => state.membersByChitId[chitId]);
    const scheme = cachedDetails?.scheme ?? null;
    const members = cachedDetails?.members ?? EMPTY_MEMBERS;
    const fetchChitMembers = useChitStore((state) => state.fetchChitMembers);
    const [loading, setLoading] = useState(true);
    const [savingKey, setSavingKey] = useState<string | null>(null);
    const [notes, setNotes] = useState<Record<string, string>>({});
    const [receivedDates, setReceivedDates] = useState<Record<string, string>>({});
    const [accountIds, setAccountIds] = useState<Record<string, string>>({});
    const [editingMembershipId, setEditingMembershipId] = useState<string | null>(null);
    const [editQuantities, setEditQuantities] = useState<Record<string, number>>({});
    const [editPerks, setEditPerks] = useState<Record<string, string[]>>({});
    const [pendingCancellation, setPendingCancellation] = useState<ChitMember | null>(null);
    const [pendingRedemption, setPendingRedemption] = useState<ChitMember | null>(null);
    const [redemptionComment, setRedemptionComment] = useState("");
    const [redemptionCommentError, setRedemptionCommentError] = useState("");
    const [pendingRedemptionReversal, setPendingRedemptionReversal] = useState<ChitMember | null>(null);
    const [redemptionReversalReason, setRedemptionReversalReason] = useState("");
    const [redemptionReversalReasonError, setRedemptionReversalReasonError] = useState("");
    const [editingPayment, setEditingPayment] = useState<{ member: ChitMember; dueDate: string; index: number; key: string } | null>(null);
    const [paymentEditForm, setPaymentEditForm] = useState<PaymentEditForm | null>(null);
    const config = useConfigStore((state) => state.config);
    const loadConfig = useConfigStore((state) => state.loadConfig);
    const paymentAccounts = Array.isArray(config?.paymentAccounts)
        ? config.paymentAccounts.filter(isPaymentAccountOption).filter((account) => account.isActive !== false)
        : [];
    const [search, setSearch] = useState("");
    const hasLoadedScheme = useRef(false);

    const load = useCallback(async (force = false) => {
        try {
            if (!hasLoadedScheme.current) setLoading(true);
            await fetchChitMembers(chitId, force);
        } catch (error) {
            console.error("Unable to load chit members:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to load scheme members.",
            });
        } finally {
            hasLoadedScheme.current = true;
            setLoading(false);
        }
    }, [chitId, fetchChitMembers, showAlert]);

    useEffect(() => {
        void load();
    }, [load]);
    useEffect(() => { void loadConfig(); }, [loadConfig]);

    const filteredMembers = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return members;
        return members.filter((member) =>
            `${member.name} ${member.phone}`.toLowerCase().includes(query)
        );
    }, [members, search]);

    const handlePayment = async (
        member: ChitMember,
        installment: ChitMember["installments"][number],
        key: string
    ) => {
        const amount = installment.amount - installment.paidAmount;
        try {
            setSavingKey(key);
            const updatedMember: ChitMember = await recordChitPayment(chitId, membershipKey(member), {
                dueDate: installment.dueDate,
                amount,
                note: notes[key],
                receivedDate: receivedDates[key] || today(),
                paidIntoAccountId: accountIds[key] || "",
            });
            const readyForPayout = updatedMember.payoutStatus === "ready" || updatedMember.installments.every(
                (item) => item.status === "paid" && item.paidAmount >= item.amount
            );
            showAlert({
                type: "success",
                message: readyForPayout
                    ? "Final payment recorded. This enrollment is ready for redemption."
                    : "Payment recorded.",
            });
            await load(true);
        } catch (error) {
            console.error("Unable to record chit payment:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to record payment.",
            });
        } finally {
            setSavingKey(null);
        }
    };

    const saveMembership = async (member: ChitMember) => {
        const id = membershipKey(member);
        try {
            await updateChitMembership(chitId, id, editQuantities[id] ?? member.quantity ?? 1, editPerks[id] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []));
            setEditingMembershipId(null);
            showAlert({ type: "success", message: "Scheme enrollment updated." });
            await load(true);
        } catch (error) {
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to update the enrollment." });
        }
    };

    const cancelMembership = async (member: ChitMember) => {
        setPendingCancellation(member);
    };

    const confirmCancelMembership = async () => {
        if (!pendingCancellation) return;
        try {
            const result = await cancelChitMembership(chitId, membershipKey(pendingCancellation));
            const settlementAmount = Number(result?.settlementAmount ?? pendingCancellation.settlementAmount ?? 0);
            showAlert({
                type: "success",
                message: settlementAmount > 0
                    ? `Enrollment cancelled. ${currency(settlementAmount)} recorded for offline cracker settlement.`
                    : "Scheme enrollment cancelled.",
            });
            setPendingCancellation(null);
            await load(true);
        } catch (error) {
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to cancel the enrollment." });
        }
    };

    const confirmRedeemMembership = async () => {
        if (!pendingRedemption) return;
        const comment = redemptionComment.trim();
        if (!comment) {
            setRedemptionCommentError("Enter the redeemed order ID or a short comment.");
            return;
        }
        try {
            setSavingKey(membershipKey(pendingRedemption));
            await markChitRedeemed(chitId, membershipKey(pendingRedemption), comment);
            setPendingRedemption(null);
            setRedemptionComment("");
            setRedemptionCommentError("");
            showAlert({ type: "success", message: "Enrollment marked as redeemed." });
            await load(true);
        } catch (error) {
            console.error("Unable to mark chit enrollment as redeemed:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to mark the enrollment as redeemed.",
            });
        } finally {
            setSavingKey(null);
        }
    };

    const confirmRevertRedemption = async () => {
        if (!pendingRedemptionReversal) return;
        const reason = redemptionReversalReason.trim();
        if (!reason) {
            setRedemptionReversalReasonError("Enter a reason for reverting redemption.");
            return;
        }
        try {
            setSavingKey(membershipKey(pendingRedemptionReversal));
            await revertChitRedemption(chitId, membershipKey(pendingRedemptionReversal), reason);
            setPendingRedemptionReversal(null);
            setRedemptionReversalReason("");
            setRedemptionReversalReasonError("");
            showAlert({ type: "success", message: "Redemption reverted. Enrollment is ready for redemption; audit history is preserved." });
            await load(true);
        } catch (error) {
            console.error("Unable to revert chit redemption:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to revert the redemption.",
            });
        } finally {
            setSavingKey(null);
        }
    };

    const beginEditPayment = (member: ChitMember, dueDate: string, payment: ChitPayment, index: number) => {
        const key = `${membershipKey(member)}:${dueDate}:${index}`;
        setEditingPayment({ member, dueDate, index, key });
        setPaymentEditForm({
            amount: String(payment.amount),
            receivedDate: payment.receivedDate ?? payment.receivedAt.slice(0, 10),
            paidIntoAccountId: payment.paidIntoAccountId ?? "",
            note: payment.note ?? "",
        });
    };

    const savePaymentEdit = async () => {
        if (!editingPayment || !paymentEditForm) return;
        try {
            setSavingKey(editingPayment.key);
            await editChitPayment(chitId, membershipKey(editingPayment.member), {
                dueDate: editingPayment.dueDate,
                paymentIndex: editingPayment.index,
                amount: Number(paymentEditForm.amount),
                receivedDate: paymentEditForm.receivedDate,
                paidIntoAccountId: paymentEditForm.paidIntoAccountId,
                note: paymentEditForm.note,
            });
            setEditingPayment(null);
            setPaymentEditForm(null);
            showAlert({ type: "success", message: "Payment record corrected. The original values remain in the audit history." });
            await load(true);
        } catch (error) {
            console.error("Unable to correct chit payment:", error);
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to correct the payment record." });
        } finally {
            setSavingKey(null);
        }
    };

    const accountLabel = (id?: string) => {
        if (!id) return "";
        const account = paymentAccounts.find((item) => item.id === id);
        return account ? (account.name || account.bankName || account.upiId || account.accountNumber || account.id) : id;
    };

    return (
        <div className="mx-auto w-full max-w-7xl space-y-6">
            {loading ? (
                <div className="space-y-5" aria-label="Loading chit scheme">
                    <div className="h-10 w-40 animate-pulse rounded-lg bg-gray-200" />
                    <div className="animate-pulse rounded-2xl border bg-white p-6">
                        <div className="h-7 w-56 rounded bg-gray-200" />
                        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {Array.from({ length: 4 }).map((_, index) => (
                                <div key={index} className="h-20 rounded-xl bg-gray-100" />
                            ))}
                        </div>
                    </div>
                    {Array.from({ length: 2 }).map((_, index) => (
                        <div key={index} className="animate-pulse rounded-2xl border bg-white p-6">
                            <div className="h-5 w-40 rounded bg-gray-200" />
                            <div className="mt-4 h-14 rounded-xl bg-gray-100" />
                            <div className="mt-3 h-24 rounded-xl bg-gray-100" />
                        </div>
                    ))}
                </div>
            ) : !scheme ? (
                <div className="rounded-2xl border border-dashed bg-white px-6 py-14 text-center">
                    <h1 className="text-xl font-semibold text-gray-900">Scheme not found</h1>
                    <p className="mt-2 text-sm text-gray-500">This scheme may have been removed or is unavailable.</p>
                    <button
                        type="button"
                        onClick={() => navigate("/admin/chits")}
                        className="mt-5 rounded-lg bg-[var(--color-primary)] px-4 py-2 font-semibold text-white"
                    >
                        Back to chit schemes
                    </button>
                </div>
            ) : (
                <>
                    <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={() => navigate("/admin/chits")}
                            aria-label="Back to chit schemes"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-sm transition hover:scale-105 active:scale-95"
                        >
                            <FaArrowLeft />
                        </button>
                        <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Scheme member management</p>
                            <h1 className="truncate text-2xl font-semibold text-[var(--color-primary)] sm:text-3xl">{scheme.name}</h1>
                        </div>
                    </header>

                    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                            {[
                                ["Total payable", currency(scheme.payableAmount), "bg-amber-50 text-amber-900"],
                                ["Monthly installment", currency(scheme.monthlyAmount), "bg-blue-50 text-blue-900"],
                                ["Tenure", `${scheme.tenureMonths ?? Math.ceil(scheme.payableAmount / scheme.monthlyAmount)} months`, "bg-emerald-50 text-emerald-900"],
                                ["Payment starts", dateLabel(scheme.startDate), "bg-gray-50 text-gray-900"],
                                ["Payment ends", dateLabel(scheme.endDate), "bg-gray-50 text-gray-900"],
                            ].map(([label, value, color]) => (
                                <div key={label} className={`rounded-xl p-4 ${color}`}>
                                    <p className="text-xs opacity-75">{label}</p>
                                    <p className="mt-1 truncate text-lg font-bold">{value}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-4">
                        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="min-w-0 flex-1">
                                <h2 className="text-xl font-semibold text-gray-900">Joined members</h2>
                                <p className="mt-1 text-sm text-gray-500">Review installment progress and record payments. Overdue months exclude the first-month exception; later dues count if unpaid after the 5th or received after the 5th.</p>
                            </div>
                            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                                <label className="relative block w-full sm:w-72 sm:shrink-0">
                                    <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="search"
                                        value={search}
                                        onChange={(event) => setSearch(event.target.value)}
                                        placeholder="Search name or mobile"
                                        aria-label="Search chit members"
                                        className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[var(--color-primary)]"
                                    />
                                </label>
                                <span className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-gray-200">
                                    <FaUsers className="text-gray-400" />
                                    {members.length} {members.length === 1 ? "member" : "members"}
                                </span>
                            </div>
                        </div>
                        {members.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
                                <FaUsers className="mx-auto text-2xl text-gray-300" />
                                <h3 className="mt-3 font-semibold text-gray-900">No members yet</h3>
                                <p className="mt-1 text-sm text-gray-500">Members will appear here after they join this scheme.</p>
                            </div>
                        ) : filteredMembers.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center text-sm text-gray-500">
                                No members match that search.
                            </div>
                        ) : filteredMembers.map((member) => {
                            const memberId = membershipKey(member);
                            const isRedeemed = member.payoutStatus === "redeemed" || Boolean(member.redeemedAt);
                            const canManage = member.membershipStatus !== "cancelled" && member.totalPaid === 0 && member.installments.every((item) => item.status === "pending" && item.paidAmount === 0 && item.paymentHistory.length === 0);
                            const isEditing = editingMembershipId === memberId;
                            const nextInstallment = member.installments.find(
                                (installment) => installment.status !== "paid"
                            );
                            const effectivePayableAmount = member.payableAmount;
                            const remaining = member.membershipStatus === "cancelled"
                                ? 0
                                : Math.max(0, effectivePayableAmount - member.totalPaid);
                            const nextOutstanding = nextInstallment
                                ? nextInstallment.amount - nextInstallment.paidAmount
                                : 0;
                            const completedCount = member.installments.filter((item) => item.status === "paid").length;
                            const progress = member.installments.length ? completedCount / member.installments.length * 100 : 0;
                            const nextKey = nextInstallment
                                ? `${memberId}:${nextInstallment.dueDate}`
                                : "";
                            const isOverdue = Boolean(
                                nextInstallment && isLateInstallment(nextInstallment, today())
                            );
                            const overdueMonths = countOverdueMonths(member, today());
                            const eligibleMonth = member.installments.find((item) => item.status !== "paid" && item.dueDate.slice(0, 7) <= today().slice(0, 7))?.dueDate;
                            const chosenPerks = getSelectedChitPerkLabels(member, scheme.perks);
                            const memberMaxSelectablePerks = Math.min(scheme.maxSelectablePerks ?? ((scheme.perks?.length ?? 0) ? 1 : 0), scheme.perks?.length ?? 0);
                            const historyEntries = member.installments.flatMap((installment) =>
                                installment.paymentHistory.map((payment, index) => ({ installment, payment, index }))
                            ).sort((a, b) => b.payment.receivedAt.localeCompare(a.payment.receivedAt));
                            return (
                                <article key={memberId} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                                    <div className="p-5 sm:p-6">
                                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-white">
                                                    {(member.name || "C").trim().charAt(0).toUpperCase()}
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="truncate font-semibold text-gray-900">{member.name || "Customer"}</h3>
                                                    <p className="mt-0.5 text-sm text-gray-500">{member.phone}</p>
                                                    {chosenPerks.length > 0 && <p className="mt-1 text-xs font-medium text-emerald-700">Selected perks: {chosenPerks.join(", ")}</p>}
                                                    <p className="mt-1 text-xs text-gray-400">
                                                        Joined {new Date(member.joinedAt).toLocaleDateString("en-IN")} · Quantity {member.quantity ?? 1}
                                                    </p>
                                                    {member.membershipStatus === "cancelled" ? <span className="mt-2 inline-flex rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800">Cancelled</span> : isRedeemed ? <span className="mt-2 inline-flex rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-800">Redeemed</span> : member.payoutStatus === "ready" && <span className="mt-2 inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Ready for redemption</span>}
                                                    {isRedeemed && member.redemptionComment && <p className="mt-2 text-xs text-gray-600">Redemption comment: {member.redemptionComment}</p>}
                                                    {member.redemptionHistory && member.redemptionHistory.length > 0 && <details className="mt-2 text-xs text-gray-600">
                                                        <summary className="cursor-pointer font-semibold">Redemption audit history ({member.redemptionHistory.length})</summary>
                                                        <ul className="mt-1 space-y-1">
                                                            {member.redemptionHistory.map((entry, index) => (
                                                                <li key={`${entry.at}-${index}`}>
                                                                    {entry.action === "redeemed"
                                                                        ? `Marked redeemed on ${new Date(entry.at).toLocaleString("en-IN")} by ${entry.by}: ${entry.comment}`
                                                                        : `Reverted on ${new Date(entry.at).toLocaleString("en-IN")} by ${entry.by}: ${entry.reason}`}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </details>}
                                                </div>
                                            </div>
                                            <div className={`grid grid-cols-2 gap-2 sm:min-w-80 ${overdueMonths > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                                                <div className="rounded-xl bg-emerald-50 px-3 py-2">
                                                    <p className="text-xs text-emerald-700">Paid</p>
                                                    <p className="mt-0.5 font-semibold text-emerald-900">{currency(member.totalPaid)}</p>
                                                </div>
                                                <div className={`rounded-xl px-3 py-2 ${remaining > 0 ? "bg-amber-50" : "bg-gray-100"}`}>
                                                    <p className={`text-xs ${remaining > 0 ? "text-amber-700" : "text-gray-500"}`}>Remaining</p>
                                                    <p className={`mt-0.5 font-semibold ${remaining > 0 ? "text-amber-950" : "text-gray-700"}`}>{currency(remaining)}</p>
                                                </div>
                                                {overdueMonths > 0 && <div className="rounded-xl bg-amber-100 px-3 py-2">
                                                    <p className="text-xs text-amber-800">Overdue months</p>
                                                    <p className="mt-0.5 font-semibold text-amber-950">{overdueMonths}</p>
                                                </div>}
                                            </div>
                                        </div>

                                        {member.membershipStatus === "cancelled" && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                                            Enrollment cancelled. Offline cracker settlement recorded for completed installments: <strong>{currency(member.settlementAmount ?? 0)}</strong>. Payment records are retained.
                                        </div>}

                                        {canManage && <div className="mt-4 rounded-xl border border-gray-200 p-3">
                                            {isEditing ? <div className="grid gap-3 sm:grid-cols-2">
                                                <label className="text-xs font-medium text-gray-600">Quantity
                                                    <input type="number" min="1" step="1" value={editQuantities[memberId] ?? member.quantity ?? 1} onChange={(event) => setEditQuantities((state) => ({ ...state, [memberId]: Math.max(1, Number(event.target.value) || 1) }))} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                                                </label>
                                                {(scheme.perks?.length ?? 0) > 0 && <fieldset className="text-xs font-medium text-gray-600">
                                                    <legend>Selected perks (up to {memberMaxSelectablePerks})</legend>
                                                    <div className="mt-2 space-y-2">
                                                        {scheme.perks?.map((perk) => {
                                                            const selected = editPerks[memberId] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []);
                                                            const checked = selected.includes(perk.id);
                                                            return <label key={perk.id} className="flex items-start gap-2">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    disabled={!checked && selected.length >= memberMaxSelectablePerks}
                                                                    onChange={(event) => setEditPerks((state) => {
                                                                        const current = state[memberId] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []);
                                                                        return {
                                                                            ...state,
                                                                            [memberId]: event.target.checked
                                                                                ? [...current, perk.id]
                                                                                : current.filter((value) => value !== perk.id),
                                                                        };
                                                                    })}
                                                                />
                                                                <span>{getChitPerkDisplayLabel(perk)}</span>
                                                            </label>;
                                                        })}
                                                    </div>
                                                </fieldset>}
                                                <div className="flex flex-wrap gap-2 sm:col-span-2">
                                                    <button type="button" onClick={() => void saveMembership(member)} className="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-white">Save changes</button>
                                                    <button type="button" onClick={() => setEditingMembershipId(null)} className="rounded-lg border px-3 py-2 text-sm font-medium">Keep as is</button>
                                                </div>
                                            </div> : <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-xs text-gray-600">This enrollment can be edited until its first payment.</p>
                                                <div className="flex gap-2">
                                                    <button type="button" onClick={() => { setEditingMembershipId(memberId); setEditQuantities((state) => ({ ...state, [memberId]: member.quantity ?? 1 })); setEditPerks((state) => ({ ...state, [memberId]: member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []) })); }} className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700">Edit enrollment</button>
                                                </div>
                                            </div>}
                                        </div>}
                                        {member.payoutStatus === "ready" && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
                                            <p className="text-xs text-sky-900">All installments are paid. Mark this enrollment as redeemed when settlement is complete.</p>
                                            <button type="button" onClick={() => { setRedemptionComment(""); setRedemptionCommentError(""); setPendingRedemption(member); }} disabled={savingKey === memberId} className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-sky-800 disabled:opacity-50">Mark as redeemed</button>
                                        </div>}
                                        {member.membershipStatus !== "cancelled" && isRedeemed && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                                            <p className="text-xs text-amber-900">Use this only to correct a mistaken redemption. The enrollment will return to ready for redemption, and the audit history will be retained.</p>
                                            <button type="button" onClick={() => { setRedemptionReversalReason(""); setRedemptionReversalReasonError(""); setPendingRedemptionReversal(member); }} disabled={savingKey === memberId} className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50">Revert redeemed status</button>
                                        </div>}
                                        {member.membershipStatus !== "cancelled" && !isRedeemed && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                                            <p className="text-xs text-gray-600">Admin cancellation preserves payment history and records completed installments for offline cracker settlement.</p>
                                            <button type="button" onClick={() => void cancelMembership(member)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">Cancel enrollment</button>
                                        </div>}

                                        <div className="mt-5">
                                            <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
                                                <span>Payment progress</span>
                                                <span className="font-semibold text-gray-700">{completedCount} out of {member.installments.length} completed</span>
                                            </div>
                                            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                                <div
                                                    className={`h-full rounded-full transition-all ${progress === 100 ? "bg-emerald-500" : "bg-[var(--color-accent)]"}`}
                                                    style={{ width: `${progress}%` }}
                                                />
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Monthly installment status">
                                                {member.installments.map((item) => {
                                                    const late = isLateInstallment(item, today());
                                                    const status = late ? "Overdue" : item.status === "paid" ? "Paid" : item.dueDate === eligibleMonth ? "Due" : "Upcoming";
                                                    const color = late ? "bg-amber-100 text-amber-900" : status === "Paid" ? "bg-emerald-100 text-emerald-800" : status === "Due" ? "bg-orange-100 text-orange-800" : "bg-gray-100 text-gray-600";
                                                    return <span key={item.dueDate} title={`${dateLabel(item.dueDate)}: ${status}`} className={`rounded-full px-2 py-1 text-xs font-semibold ${color}`}>{new Date(`${item.dueDate}T00:00:00`).toLocaleDateString("en-IN", { month: "short" })}</span>;
                                                })}
                                            </div>
                                        </div>

                                        {member.membershipStatus !== "cancelled" && (nextInstallment ? (
                                            <div className={`mt-5 rounded-xl border p-4 ${isOverdue ? "border-amber-200 bg-amber-50/60" : "border-gray-200 bg-gray-50/70"}`}>
                                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="text-sm font-semibold text-gray-900">
                                                                {isOverdue ? "Overdue installment" : "Next installment"}
                                                            </p>
                                                            <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${isOverdue ? "bg-amber-200 text-amber-950" : "bg-orange-100 text-orange-900 ring-1 ring-orange-200"}`}>
                                                                <FaCalendarAlt className="mr-1 inline" />
                                                                Due on or before {dateLabel(nextInstallment.dueDate)}
                                                            </span>
                                                        </div>
                                                        <p className="mt-1 text-sm text-gray-600">
                                                            {currency(nextOutstanding)} remaining of {currency(nextInstallment.amount)}
                                                        </p>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                                                        <FaClock className="text-gray-400" />
                                                        {completedCount} out of {member.installments.length} completed
                                                    </span>
                                                </div>
                                                <form
                                                    className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(180px,1fr)_auto]"
                                                    onSubmit={(event) => {
                                                        event.preventDefault();
                                                        void handlePayment(member, nextInstallment, nextKey);
                                                    }}
                                                >
                                                    <label className="text-xs text-gray-500">Received on
                                                        <input aria-label={`Payment received date for ${member.name}`} type="date" max={today()} required value={receivedDates[nextKey] ?? today()} onChange={(event) => setReceivedDates((state) => ({ ...state, [nextKey]: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm" />
                                                    </label>
                                                    <label className="text-xs text-gray-500">Paid into
                                                        <select aria-label={`Paid into account for ${member.name}`} required value={accountIds[nextKey] ?? ""} onChange={(event) => setAccountIds((state) => ({ ...state, [nextKey]: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm">
                                                            <option value="">Select active account</option>
                                                            {paymentAccounts.map((account) => <option key={account.id} value={account.id}>{account.name || account.bankName || account.upiId || account.accountNumber || account.id}</option>)}
                                                        </select>
                                                    </label>
                                                    <label className="text-xs text-gray-500">Payment note
                                                        <input
                                                            aria-label={`Payment note for ${dateLabel(nextInstallment.dueDate)}`}
                                                            maxLength={120}
                                                            placeholder="Optional payment note"
                                                            value={notes[nextKey] ?? ""}
                                                            onChange={(event) => setNotes((current) => ({ ...current, [nextKey]: event.target.value }))}
                                                            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
                                                        />
                                                    </label>
                                                    <button
                                                        type="submit"
                                                        disabled={savingKey === nextKey || paymentAccounts.length === 0 || nextInstallment.dueDate.slice(0, 7) > today().slice(0, 7)}
                                                        className="self-end rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-50"
                                                    >
                                                        {savingKey === nextKey ? "Saving..." : paymentAccounts.length ? `Record ${currency(nextOutstanding)}` : "Add an active payment account"}
                                                    </button>
                                                </form>
                                            </div>
                                        ) : (
                                            <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                                                <FaCheckCircle />
                                                {isRedeemed ? "This enrollment has been redeemed." : member.payoutStatus === "ready" ? "This enrollment is ready for redemption." : "All installments are complete."}
                                            </div>
                                        ))}

                                        <details className="group mt-4 rounded-xl border border-gray-200">
                                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-semibold text-gray-800">
                                                <span>Payment audit history</span>
                                                <span className="flex items-center gap-2 text-xs font-normal text-gray-500">
                                                    {historyEntries.length} payments
                                                    <FaChevronDown className="transition group-open:rotate-180" />
                                                </span>
                                            </summary>
                                            <div className="space-y-0 border-t border-gray-100 p-3 sm:p-4">
                                                {historyEntries.length === 0 ? <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-500">No payments have been recorded yet.</p> : historyEntries.map(({ installment, payment, index }) => {
                                                    const key = `${memberId}:${installment.dueDate}:${index}`;
                                                    const late = (payment.receivedDate ?? payment.receivedAt.slice(0, 10)) > installment.dueDate;
                                                    const isEditingThisPayment = editingPayment?.key === key;
                                                    return (
                                                        <div key={`${installment.dueDate}-${payment.paymentId ?? index}`} className="relative ml-2 border-l-2 border-emerald-100 py-2 pl-5 last:border-transparent">
                                                            <span className={`absolute -left-[9px] top-5 h-4 w-4 rounded-full border-2 bg-white ${late ? "border-amber-500" : "border-emerald-500"}`} aria-hidden="true" />
                                                            <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                                <div>
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="text-sm font-semibold text-gray-800">Installment due {dateLabel(installment.dueDate)}</span>
                                                                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${late ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-700"}`}>{late ? "Paid late" : "Paid on time"}</span>
                                                                </div>
                                                                <p className="mt-1 text-sm text-gray-700">
                                                                    Received {currency(payment.amount)} on {payment.receivedDate ? dateLabel(payment.receivedDate) : new Date(payment.receivedAt).toLocaleDateString("en-IN")} · Collected by {payment.receivedBy}{payment.paidIntoAccount ? ` · Paid into ${payment.paidIntoAccount}` : payment.paidIntoAccountId ? ` · Paid into ${accountLabel(payment.paidIntoAccountId)}` : ""}{payment.note ? ` · ${payment.note}` : ""}
                                                                </p>
                                                                </div>
                                                                {member.membershipStatus !== "cancelled" && !isRedeemed && !isEditingThisPayment && <button type="button" onClick={() => beginEditPayment(member, installment.dueDate, payment, index)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700">Edit payment</button>}
                                                            </div>
                                                            {isEditingThisPayment && paymentEditForm && <form className="mt-3 grid gap-2 border-t border-gray-200 pt-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void savePaymentEdit(); }}>
                                                                <label className="text-xs text-gray-500">Amount received
                                                                    <input type="number" min="0.01" step="0.01" required value={paymentEditForm.amount} onChange={(event) => setPaymentEditForm((current) => current ? { ...current, amount: event.target.value } : current)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" />
                                                                </label>
                                                                <label className="text-xs text-gray-500">Received on
                                                                    <input type="date" max={today()} required value={paymentEditForm.receivedDate} onChange={(event) => setPaymentEditForm((current) => current ? { ...current, receivedDate: event.target.value } : current)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" />
                                                                </label>
                                                                <label className="text-xs text-gray-500">Paid into
                                                                    <select required value={paymentEditForm.paidIntoAccountId} onChange={(event) => setPaymentEditForm((current) => current ? { ...current, paidIntoAccountId: event.target.value } : current)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                                                                        <option value="">Select active account</option>
                                                                        {payment.paidIntoAccountId && !paymentAccounts.some((account) => account.id === payment.paidIntoAccountId) && <option value={payment.paidIntoAccountId} disabled>{payment.paidIntoAccount || accountLabel(payment.paidIntoAccountId)} (inactive)</option>}
                                                                        {paymentAccounts.map((account) => <option key={account.id} value={account.id}>{account.name || account.bankName || account.upiId || account.accountNumber || account.id}</option>)}
                                                                    </select>
                                                                </label>
                                                                <label className="text-xs text-gray-500">Note
                                                                    <input maxLength={120} value={paymentEditForm.note} onChange={(event) => setPaymentEditForm((current) => current ? { ...current, note: event.target.value } : current)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" />
                                                                </label>
                                                                <div className="flex gap-2 sm:col-span-2">
                                                                    <button type="submit" disabled={savingKey === editingPayment?.key || !paymentEditForm.paidIntoAccountId} className="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{savingKey === editingPayment?.key ? "Saving..." : "Save correction"}</button>
                                                                    <button type="button" onClick={() => { setEditingPayment(null); setPaymentEditForm(null); }} className="rounded-lg border px-3 py-2 text-xs font-medium">Cancel</button>
                                                                </div>
                                                            </form>}
                                                            {(payment.editHistory ?? []).map((edit, editIndex) => (
                                                                <p key={`${edit.editedAt}-${editIndex}`} className="mt-3 border-t border-gray-200 pt-2 text-xs leading-5 text-amber-900">
                                                                    Corrected on {new Date(edit.editedAt).toLocaleDateString("en-IN")} by {edit.editedBy}: {currency(edit.previous.amount)} → {currency(edit.updated.amount)}; received date {edit.previous.receivedDate ? dateLabel(edit.previous.receivedDate) : "not recorded"} → {edit.updated.receivedDate ? dateLabel(edit.updated.receivedDate) : "not recorded"}; account {edit.previous.paidIntoAccount || "not recorded"} → {edit.updated.paidIntoAccount || "not recorded"}; note “{edit.previous.note || "none"}” → “{edit.updated.note || "none"}”.
                                                                </p>
                                                            ))}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </details>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                </>
            )}
            <ConfirmDialog
                open={Boolean(pendingCancellation)}
                title="Cancel chit enrollment?"
                description={pendingCancellation
                    ? `Cancel ${pendingCancellation.name}'s enrollment? Existing payments and history will be preserved. ${currency(pendingCancellation.installments.filter((item) => item.status === "paid").reduce((total, item) => total + item.paidAmount, 0))} from completed installments will be recorded for offline cracker settlement. No cash refund or wallet credit will be issued.`
                    : undefined}
                confirmText="Cancel enrollment"
                onConfirm={confirmCancelMembership}
                onCancel={() => setPendingCancellation(null)}
            />
            <ConfirmDialog
                open={Boolean(pendingRedemption)}
                title="Mark enrollment as redeemed?"
                description={pendingRedemption
                    ? `Mark ${pendingRedemption.name}'s fully paid chit enrollment as redeemed? Record the related order ID or redemption note below. This only updates its status; it will not link or allocate an order.`
                    : undefined}
                message={
                    <label className="block text-sm font-medium text-gray-700">
                        Redemption comment
                        <textarea
                            value={redemptionComment}
                            onChange={(event) => {
                                setRedemptionComment(event.target.value);
                                setRedemptionCommentError("");
                            }}
                            maxLength={200}
                            rows={3}
                            placeholder="Enter order ID or redemption note"
                            aria-invalid={Boolean(redemptionCommentError)}
                            aria-describedby={redemptionCommentError ? "redemption-comment-error" : undefined}
                            className="mt-1 w-full resize-y rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                        />
                        {redemptionCommentError && <span id="redemption-comment-error" role="alert" className="mt-1 block text-xs text-red-600">{redemptionCommentError}</span>}
                    </label>
                }
                confirmText="Mark redeemed"
                onConfirm={confirmRedeemMembership}
                onCancel={() => setPendingRedemption(null)}
            />
            <ConfirmDialog
                open={Boolean(pendingRedemptionReversal)}
                title="Revert redeemed status?"
                description={pendingRedemptionReversal
                    ? `Revert ${pendingRedemptionReversal.name}'s redeemed status? The enrollment will return to ready for redemption, and this action will be saved in the audit history. This does not cancel or alter any order or payment.`
                    : undefined}
                message={
                    <label className="block text-sm font-medium text-gray-700">
                        Reason for reversal
                        <textarea
                            value={redemptionReversalReason}
                            onChange={(event) => {
                                setRedemptionReversalReason(event.target.value);
                                setRedemptionReversalReasonError("");
                            }}
                            maxLength={200}
                            rows={3}
                            placeholder="Explain why this redemption is being reverted"
                            aria-invalid={Boolean(redemptionReversalReasonError)}
                            aria-describedby={redemptionReversalReasonError ? "redemption-reversal-reason-error" : undefined}
                            className="mt-1 w-full resize-y rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                        />
                        {redemptionReversalReasonError && <span id="redemption-reversal-reason-error" role="alert" className="mt-1 block text-xs text-red-600">{redemptionReversalReasonError}</span>}
                    </label>
                }
                confirmText="Revert to ready"
                onConfirm={confirmRevertRedemption}
                onCancel={() => {
                    setPendingRedemptionReversal(null);
                    setRedemptionReversalReason("");
                    setRedemptionReversalReasonError("");
                }}
            />
        </div>
    );
}
