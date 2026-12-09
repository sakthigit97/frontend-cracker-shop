import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaCheckCircle, FaChevronDown, FaCoins } from "react-icons/fa";
import { useAlert } from "../store/alert.store";
import { cancelChitMembership, updateChitMembership } from "../services/chit.api";
import type { MyChit } from "../types/chit";
import { useChitStore } from "../store/chit.store";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import ChitTermsPanel from "../components/chit/ChitTermsPanel";
import { getChitPerkDisplayLabel, getSelectedChitPerkLabels } from "../utils/chitPerks";

const currency = (amount: number) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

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

const membershipKey = (member: MyChit["member"]) =>
    member.recordId ?? member.membershipId ?? member.userId;

function installmentPaymentDate(installment: MyChit["member"]["installments"][number]) {
    const dates = (installment.paymentHistory ?? [])
        .map((payment) => payment.receivedDate || payment.receivedAt?.slice(0, 10))
        .filter((date): date is string => Boolean(date))
        .sort();
    return dates[dates.length - 1];
}

function isLateInstallment(installment: MyChit["member"]["installments"][number], asOf: string) {
    if (installment.status === "paid") {
        const receivedDate = installmentPaymentDate(installment);
        return Boolean(receivedDate && receivedDate > installment.dueDate);
    }
    return installment.dueDate < asOf;
}

function countOverdueMonths(member: MyChit["member"], asOf: string) {
    return member.installments.slice(1).filter((installment) => isLateInstallment(installment, asOf)).length;
}

export default function MyChits() {
    const navigate = useNavigate();
    const { showAlert } = useAlert();
    const myChits = useChitStore((state) => state.myChits);
    const fetchCustomerData = useChitStore((state) => state.fetchCustomerData);
    const [loading, setLoading] = useState(true);
    const [openHistory, setOpenHistory] = useState<string | null>(null);
    const [editingMembershipId, setEditingMembershipId] = useState<string | null>(null);
    const [editQuantities, setEditQuantities] = useState<Record<string, number>>({});
    const [editPerks, setEditPerks] = useState<Record<string, string[]>>({});
    const [pendingCancel, setPendingCancel] = useState<MyChit["member"] | null>(null);

    const load = useCallback(async (force = false) => {
        try {
            setLoading(true);
            await fetchCustomerData(force);
        } catch (error) {
            console.error("Unable to load joined chit schemes:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to load your chit schemes.",
            });
        } finally {
            setLoading(false);
        }
    }, [fetchCustomerData, showAlert]);

    useEffect(() => {
        void load(true);
    }, [load]);

    const saveMembership = async (member: MyChit["member"]) => {
        const id = membershipKey(member);
        try {
            await updateChitMembership(
                member.chitId,
                id,
                editQuantities[id] ?? member.quantity ?? 1,
                editPerks[id] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : [])
            );
            setEditingMembershipId(null);
            showAlert({ type: "success", message: "Scheme enrollment updated." });
            await load(true);
        } catch (error) {
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to update the enrollment." });
        }
    };

    const confirmCancelMembership = async () => {
        if (!pendingCancel) return;
        try {
            await cancelChitMembership(pendingCancel.chitId, membershipKey(pendingCancel));
            showAlert({ type: "success", message: "Scheme enrollment cancelled." });
            setPendingCancel(null);
            await load(true);
        } catch (error) {
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to cancel the enrollment." });
        }
    };

    const currentDay = today();

    return (
        <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <header className="overflow-hidden rounded-2xl bg-[var(--color-primary)] text-white shadow-md">
                <div className="flex items-center gap-4 p-5 sm:p-7">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        aria-label="Go back"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
                    >
                        <FaArrowLeft />
                    </button>
                    <div>
                        <div className="flex items-center gap-2 text-sm text-white/70">
                            <FaCoins className="text-amber-300" />
                            Account
                        </div>
                        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">My chit schemes</h1>
                        <p className="mt-1 text-sm leading-6 text-white/70">
                            Track your joined plans, balances, installments, and payment history.
                        </p>
                    </div>
                </div>
            </header>

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0">
                    {loading ? (
                        <div className="grid gap-4 xl:grid-cols-2" aria-label="Loading joined chit schemes">
                            {[0, 1].map((item) => <div key={item} className="h-56 animate-pulse rounded-2xl border bg-white" />)}
                        </div>
                    ) : myChits.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
                            <h2 className="font-semibold text-gray-900">You haven’t joined a scheme yet</h2>
                            <p className="mt-1 text-sm text-gray-500">Explore available plans and join one before its deadline.</p>
                            <button
                                type="button"
                                onClick={() => navigate("/chits")}
                                className="mt-4 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white"
                            >
                                Browse available schemes
                            </button>
                        </div>
                    ) : (
                    <div className="grid items-start gap-4 xl:grid-cols-2">
                    {myChits.map(({ member, scheme }) => {
                        const id = membershipKey(member);
                        const canManage = member.membershipStatus !== "cancelled" && member.totalPaid === 0 &&
                            member.installments.every((item) => item.status === "pending" && item.paidAmount === 0 && item.paymentHistory.length === 0);
                        const isEditing = editingMembershipId === id;
                        const nextInstallment = member.installments.find((installment) => installment.status !== "paid");
                        const eligibleDueDate = member.installments.find((item) =>
                            item.status !== "paid" && item.dueDate.slice(0, 7) <= currentDay.slice(0, 7)
                        )?.dueDate;
                        const remaining = member.membershipStatus === "cancelled"
                            ? 0
                            : Math.max(0, member.payableAmount - member.totalPaid);
                        const completedCount = member.installments.filter((item) => item.status === "paid").length;
                        const progress = member.installments.length ? completedCount / member.installments.length * 100 : 0;
                        const overdueMonths = countOverdueMonths(member, currentDay);
                        const chosenPerks = getSelectedChitPerkLabels(member, scheme?.perks);
                        const maxSelectablePerks = Math.min(
                            scheme?.maxSelectablePerks ?? (scheme?.perks?.length ? 1 : 0),
                            scheme?.perks?.length ?? 0
                        );
                        const historyEntries = member.installments.flatMap((installment) =>
                            installment.paymentHistory.map((payment, index) => ({ installment, payment, index }))
                        ).sort((a, b) => b.payment.receivedAt.localeCompare(a.payment.receivedAt));
                        const historyOpen = openHistory === id;

                        return (
                            <article key={id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                                <div className="h-1.5 bg-gradient-to-r from-[var(--color-primary)] to-slate-500" />
                                <div className="p-5 sm:p-6">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Joined plan</p>
                                            <h2 className="mt-1 truncate text-lg font-semibold text-gray-900">{scheme?.name ?? "Chit scheme"}</h2>
                                            <p className="mt-1 text-xs text-gray-500">
                                                Joined {new Date(member.joinedAt).toLocaleDateString("en-IN")} · Quantity {member.quantity ?? 1}
                                            </p>
                                            {chosenPerks.length > 0 && <p className="mt-1 text-xs font-medium text-emerald-700">Selected perks: {chosenPerks.join(", ")}</p>}
                                        </div>
                                        {member.membershipStatus === "cancelled" ? (
                                            <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800">Cancelled</span>
                                        ) : member.payoutStatus === "redeemed" || member.redeemedAt ? (
                                            <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-800">Redeemed</span>
                                        ) : member.payoutStatus === "ready" ? (
                                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Ready for redemption</span>
                                        ) : remaining === 0 ? (
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"><FaCheckCircle /> Complete</span>
                                        ) : overdueMonths > 0 ? (
                                            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                                {overdueMonths} overdue {overdueMonths === 1 ? "installment" : "installments"}
                                            </span>
                                        ) : (
                                            <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">In progress</span>
                                        )}
                                    </div>

                                    {canManage && <div className="mt-4 rounded-xl border border-gray-200 p-3">
                                        {isEditing ? <div className="grid gap-3 sm:grid-cols-2">
                                            <label className="text-xs font-medium text-gray-600">Quantity
                                                <input
                                                    type="number"
                                                    min="1"
                                                    step="1"
                                                    value={editQuantities[id] ?? member.quantity ?? 1}
                                                    onChange={(event) => setEditQuantities((state) => ({ ...state, [id]: Math.max(1, Number(event.target.value) || 1) }))}
                                                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                                />
                                            </label>
                                            {(scheme?.perks?.length ?? 0) > 0 && <fieldset className="text-xs font-medium text-gray-600">
                                                <legend>Selected perks (up to {maxSelectablePerks})</legend>
                                                <div className="mt-2 space-y-2">
                                                    {scheme?.perks?.map((perk) => {
                                                        const selected = editPerks[id] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []);
                                                        const checked = selected.includes(perk.id);
                                                        return <label key={perk.id} className="flex items-start gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                disabled={!checked && selected.length >= maxSelectablePerks}
                                                                onChange={(event) => setEditPerks((state) => {
                                                                    const current = state[id] ?? member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []);
                                                                    return { ...state, [id]: event.target.checked ? [...current, perk.id] : current.filter((value) => value !== perk.id) };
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
                                            <p className="text-xs text-gray-600">You can update or cancel this enrollment until its first payment is recorded.</p>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingMembershipId(id);
                                                        setEditQuantities((state) => ({ ...state, [id]: member.quantity ?? 1 }));
                                                        setEditPerks((state) => ({ ...state, [id]: member.selectedPerkIds ?? (member.selectedPerkId ? [member.selectedPerkId] : []) }));
                                                    }}
                                                    className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700"
                                                >
                                                    Edit
                                                </button>
                                                <button type="button" onClick={() => setPendingCancel(member)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">Cancel enrollment</button>
                                            </div>
                                        </div>}
                                    </div>}

                                    <div className="mt-5 grid grid-cols-3 gap-2">
                                        <div className="rounded-xl bg-gray-50 p-3"><p className="text-[11px] text-gray-500">Total</p><p className="mt-1 truncate text-sm font-bold text-gray-900">{currency(member.payableAmount)}</p></div>
                                        <div className="rounded-xl bg-emerald-50 p-3"><p className="text-[11px] text-emerald-700">Paid</p><p className="mt-1 truncate text-sm font-bold text-emerald-900">{currency(member.totalPaid)}</p></div>
                                        <div className="rounded-xl bg-amber-50 p-3"><p className="text-[11px] text-amber-700">Remaining</p><p className="mt-1 truncate text-sm font-bold text-amber-950">{currency(remaining)}</p></div>
                                    </div>
                                    {member.membershipStatus === "cancelled" && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                                        Enrollment cancelled. Offline cracker settlement recorded for completed installments: <strong>{currency(member.settlementAmount ?? 0)}</strong>.
                                    </div>}
                                    <div className="mt-4">
                                        <div className="mb-2 flex justify-between text-xs text-gray-500">
                                            <span>Payment progress</span><span>{completedCount} out of {member.installments.length} completed</span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                            <div className={`h-full rounded-full ${progress === 100 ? "bg-emerald-500" : "bg-[var(--color-accent)]"}`} style={{ width: `${progress}%` }} />
                                        </div>
                                    </div>
                                    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Monthly installment status">
                                        {member.installments.map((item) => {
                                            const paid = item.status === "paid";
                                            const eligible = item.dueDate === eligibleDueDate;
                                            const late = isLateInstallment(item, currentDay);
                                            const color = late ? "bg-amber-100 text-amber-900" : paid ? "bg-emerald-100 text-emerald-800" : eligible ? "bg-orange-100 text-orange-800" : "bg-gray-100 text-gray-600";
                                            const status = late ? "Overdue" : paid ? "Paid" : eligible ? "Due" : "Upcoming";
                                            return <span key={item.dueDate} title={`${formatDate(item.dueDate)}: ${status}`} className={`rounded-full px-2 py-1 text-xs font-semibold ${color}`}>{new Date(`${item.dueDate}T00:00:00`).toLocaleDateString("en-IN", { month: "short" })}</span>;
                                        })}
                                    </div>
                                    {nextInstallment && member.membershipStatus !== "cancelled" && <div className={`mt-4 rounded-xl border p-4 ${isLateInstallment(nextInstallment, currentDay) ? "border-amber-200 bg-amber-50/60" : "border-orange-200 bg-orange-50/60"}`}>
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-gray-500">{isLateInstallment(nextInstallment, currentDay) ? "Overdue installment" : "Next installment"}</span>
                                            <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${isLateInstallment(nextInstallment, currentDay) ? "bg-amber-200 text-amber-950" : "bg-orange-100 text-orange-900 ring-1 ring-orange-200"}`}>Due on or before {formatDate(nextInstallment.dueDate)}</span>
                                        </div>
                                        <p className="mt-2 text-lg font-bold text-gray-900">{currency(nextInstallment.amount - nextInstallment.paidAmount)}</p>
                                    </div>}
                                    <button
                                        type="button"
                                        onClick={() => setOpenHistory(historyOpen ? null : id)}
                                        aria-expanded={historyOpen}
                                        className="mt-4 flex w-full items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                                    >
                                        <span>Payment audit history ({historyEntries.length} payments)</span>
                                        <FaChevronDown className={`transition ${historyOpen ? "rotate-180" : ""}`} />
                                    </button>
                                    {historyOpen && <div className="mt-2 max-h-96 overflow-y-auto pr-1">
                                        {historyEntries.length === 0 ? (
                                            <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-500">No payment events yet. Recorded installment payments will appear here.</p>
                                        ) : (
                                            <ol className="divide-y divide-gray-100">
                                                {historyEntries.map(({ installment, payment, index }) => {
                                                    const receivedDate = payment.receivedDate ?? payment.receivedAt.slice(0, 10);
                                                    const paidLate = receivedDate > installment.dueDate;
                                                    return (
                                                        <li key={`${installment.dueDate}-${payment.paymentId ?? index}`} className="relative flex gap-3 py-4 first:pt-3 last:pb-3">
                                                            <span className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${paidLate ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}>
                                                                <FaCheckCircle className="text-xs" />
                                                            </span>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                                                                    <div>
                                                                        <p className="text-sm font-semibold text-gray-900">Payment received · {currency(payment.amount)}</p>
                                                                        <p className="mt-0.5 text-xs text-gray-500">
                                                                            Installment due {formatDate(installment.dueDate)} · Received {formatDate(receivedDate)}
                                                                        </p>
                                                                    </div>
                                                                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${paidLate ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-700"}`}>
                                                                        {paidLate ? "Paid late" : "Paid on time"}
                                                                    </span>
                                                                </div>
                                                                {(payment.paidIntoAccount || payment.note) && (
                                                                    <p className="mt-2 text-xs leading-5 text-gray-600">
                                                                        {payment.paidIntoAccount ? `Paid into ${payment.paidIntoAccount}` : ""}
                                                                        {payment.paidIntoAccount && payment.note ? " · " : ""}
                                                                        {payment.note ?? ""}
                                                                    </p>
                                                                )}
                                                                {(payment.editHistory ?? []).map((edit, editIndex) => (
                                                                    <div key={`${edit.editedAt}-${editIndex}`} className="mt-2 rounded-lg border border-amber-100 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-900">
                                                                        <strong>Payment corrected</strong> · {new Date(edit.editedAt).toLocaleDateString("en-IN")}: {currency(edit.previous.amount)} → {currency(edit.updated.amount)}; received date {edit.previous.receivedDate ? formatDate(edit.previous.receivedDate) : "not recorded"} → {edit.updated.receivedDate ? formatDate(edit.updated.receivedDate) : "not recorded"}.
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </li>
                                                    );
                                                })}
                                            </ol>
                                        )}
                                    </div>}
                                </div>
                            </article>
                        );
                    })}
                    </div>
                    )}
                </div>
                <ChitTermsPanel />
            </div>

            <ConfirmDialog
                open={Boolean(pendingCancel)}
                title="Cancel enrollment?"
                description="You can cancel this enrollment only before its first payment is recorded. This action cannot be undone."
                confirmText="Cancel enrollment"
                onConfirm={confirmCancelMembership}
                onCancel={() => setPendingCancel(null)}
            />
        </div>
    );
}
