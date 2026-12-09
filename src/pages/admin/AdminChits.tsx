import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
    FaArrowLeft,
    FaCalendarAlt,
    FaChevronLeft,
    FaChevronRight,
    FaCoins,
    FaSearch,
    FaTrash,
    FaUsers,
} from "react-icons/fa";
import { useAlert } from "../../store/alert.store";
import { createChit, deleteChit } from "../../services/chit.api";
import type { ChitScheme } from "../../types/chit";
import { useChitStore } from "../../store/chit.store";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { getChitPerkDisplayLabel } from "../../utils/chitPerks";

const fieldClass = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
const currency = (amount: number) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-IN");
const PAGE_SIZE = 9;

function getSchemeStatus(scheme: ChitScheme, today: string) {
    if (scheme.endDate < today) return "Completed";
    if (scheme.startDate <= today) return "Active";
    return "Upcoming";
}

function SchemeCardSkeleton() {
    return (
        <div className="animate-pulse rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="h-5 w-36 rounded bg-gray-200" />
                <div className="h-6 w-20 rounded-full bg-gray-200" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="h-16 rounded-xl bg-gray-100" />
                <div className="h-16 rounded-xl bg-gray-100" />
                <div className="h-16 rounded-xl bg-gray-100" />
                <div className="h-16 rounded-xl bg-gray-100" />
            </div>
            <div className="mt-5 h-10 rounded-lg bg-gray-100" />
        </div>
    );
}

interface FormState {
    name: string;
    description: string;
    packageAmount: string;
    perks: PerkDraft[];
    maxSelectablePerks: string;
    tenureMonths: string;
    startDate: string;
}

interface PerkDraft {
    key: string;
    kind: "benefit" | "discount";
    label: string;
    discountType: "flat" | "percentage";
    discountValue: string;
}

const emptyForm: FormState = {
    name: "",
    description: "",
    packageAmount: "",
    perks: [],
    maxSelectablePerks: "1",
    tenureMonths: "1",
    startDate: "",
};

export default function AdminChits() {
    const navigate = useNavigate();
    const { showAlert } = useAlert();
    const schemes = useChitStore((state) => state.adminChits);
    const memberStatusCounts = useChitStore((state) => state.adminMemberStatusCounts);
    const fetchAdminChits = useChitStore((state) => state.fetchAdminChits);
    const [form, setForm] = useState<FormState>(emptyForm);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [pendingDelete, setPendingDelete] = useState<ChitScheme | null>(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [page, setPage] = useState(1);
    const hasLoadedSchemes = useRef(false);

    const loadSchemes = useCallback(async (force = false) => {
        try {
            if (!hasLoadedSchemes.current) setLoading(true);
            await fetchAdminChits(force);
        } catch (error) {
            console.error("Unable to load chit schemes:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to load chit schemes.",
            });
        } finally {
            hasLoadedSchemes.current = true;
            setLoading(false);
        }
    }, [fetchAdminChits, showAlert]);

    useEffect(() => {
        void loadSchemes();
    }, [loadSchemes]);

    const payableAmount = Math.max(0, Number(form.packageAmount) || 0);
    const tenureMonths = Number(form.tenureMonths);
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
    const joinDeadline = form.startDate
        ? new Date(Date.UTC(Number(form.startDate.slice(0, 4)), Number(form.startDate.slice(5, 7)), 0)).toISOString().slice(0, 10)
        : "";
    const monthlyAmount = tenureMonths > 0
        ? Math.floor((payableAmount / tenureMonths + Number.EPSILON) * 100) / 100
        : 0;
    const endDate = form.startDate && tenureMonths > 0
        ? tenureMonths === 1
            ? joinDeadline
            : new Date(Date.UTC(Number(form.startDate.slice(0, 4)), Number(form.startDate.slice(5, 7)) - 1 + tenureMonths - 1, 5)).toISOString().slice(0, 10)
        : "";
    const filteredSchemes = useMemo(() => {
        const query = search.trim().toLowerCase();
        return schemes.filter((scheme) => {
            const matchesSearch =
                !query ||
                `${scheme.name} ${scheme.description ?? ""} ${scheme.addOn ?? ""} ${(scheme.perks ?? []).map((perk) => perk.label).join(" ")}`.toLowerCase().includes(query);
            const matchesStatus =
                statusFilter === "All" ||
                getSchemeStatus(scheme, today) === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [schemes, search, statusFilter, today]);
    const totalPages = Math.max(1, Math.ceil(filteredSchemes.length / PAGE_SIZE));
    const pagedSchemes = filteredSchemes.slice(
        (page - 1) * PAGE_SIZE,
        page * PAGE_SIZE
    );
    const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((current) => ({ ...current, [key]: value }));
    };

    const addPerk = () => {
        setForm((current) => ({
            ...current,
            maxSelectablePerks: current.perks.length === 0 ? "1" : current.maxSelectablePerks,
            perks: [...current.perks, {
                key: `perk-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                kind: "benefit",
                label: "",
                discountType: "flat",
                discountValue: "",
            }],
        }));
    };

    const updatePerk = (key: string, patch: Partial<PerkDraft>) => {
        setForm((current) => ({
            ...current,
            perks: current.perks.map((perk) => perk.key === key ? { ...perk, ...patch } : perk),
        }));
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        try {
            setSubmitting(true);
            const perks: NonNullable<Parameters<typeof createChit>[0]["perks"]> = [];
            form.perks.forEach((perk) => {
                if (perk.kind === "benefit") {
                    const label = perk.label.trim();
                    if (label) perks.push({ kind: "benefit", label });
                    return;
                }
                const value = Number(perk.discountValue);
                if (Number.isFinite(value) && value > 0) {
                    perks.push({ kind: "discount", discountType: perk.discountType, discountValue: value });
                }
            });
            await createChit({
                name: form.name,
                description: form.description,
                perks,
                maxSelectablePerks: perks.length > 0 ? Number(form.maxSelectablePerks) : 0,
                packageAmount: Number(form.packageAmount),
                tenureMonths,
                startDate: form.startDate,
            });
            setForm(emptyForm);
            showAlert({ type: "success", message: "Chit scheme created successfully." });
            await loadSchemes(true);
        } catch (error) {
            console.error("Unable to create chit scheme:", error);
            showAlert({
                type: "error",
                message: error instanceof Error ? error.message : "Unable to create chit scheme.",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (scheme: ChitScheme) => {
        if ((scheme.memberCount ?? 0) > 0) return;
        setPendingDelete(scheme);
    };

    const confirmDelete = async () => {
        if (!pendingDelete) return;
        const scheme = pendingDelete;
        try {
            setDeletingId(scheme.chitId);
            await deleteChit(scheme.chitId);
            showAlert({ type: "success", message: "Scheme deleted." });
            setPendingDelete(null);
            await loadSchemes(true);
        } catch (error) {
            showAlert({ type: "error", message: error instanceof Error ? error.message : "Unable to delete this scheme." });
            await loadSchemes(true);
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="mx-auto w-full max-w-7xl space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    aria-label="Go back"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-sm transition hover:scale-105 active:scale-95"
                >
                    <FaArrowLeft />
                </button>
                <div>
                    <h1 className="text-2xl font-semibold text-[var(--color-primary)] sm:text-3xl">Chit schemes</h1>
                    <p className="mt-1 text-sm text-gray-500">Create payment plans and manage members and installments.</p>
                </div>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold">Create a scheme</h2>
                <div className="grid gap-4 md:grid-cols-2">
                    <label className="text-sm font-medium">Scheme name
                        <input className={fieldClass} required maxLength={100} value={form.name} onChange={(event) => updateField("name", event.target.value)} />
                    </label>
                    <label className="text-sm font-medium">Package amount (₹)
                        <input className={fieldClass} required type="number" min="0.01" step="0.01" value={form.packageAmount} onChange={(event) => updateField("packageAmount", event.target.value)} />
                    </label>
                    <label className="text-sm font-medium">Description
                        <input className={fieldClass} maxLength={300} value={form.description} onChange={(event) => updateField("description", event.target.value)} />
                    </label>
                    <div className="space-y-3 rounded-xl border border-gray-200 p-4 md:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="font-semibold text-gray-900">Scheme perks</h3>
                                <p className="text-xs font-normal text-gray-500">Add benefit text or a flat/percentage extra bonus. Customers pay the full package amount; chosen perks are available after all installments are paid.</p>
                            </div>
                            <button type="button" onClick={addPerk} disabled={form.perks.length >= 10} className="rounded-lg border border-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] disabled:opacity-40">+ Add perk</button>
                        </div>
                        {form.perks.length === 0 ? <p className="text-sm text-gray-500">No perks added. Click “Add perk” to offer optional benefits.</p> : form.perks.map((perk, index) => (
                            <div key={perk.key} className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end">
                                <label className="text-sm font-medium">Perk type
                                    <select className={fieldClass} value={perk.kind} onChange={(event) => updatePerk(perk.key, { kind: event.target.value as PerkDraft["kind"] })}>
                                        <option value="benefit">Benefit text</option>
                                        <option value="discount">Extra bonus</option>
                                    </select>
                                </label>
                                {perk.kind === "benefit" ? <label className="text-sm font-medium">Benefit
                                    <input className={fieldClass} required maxLength={160} placeholder="Free delivery within Tamil Nadu" value={perk.label} onChange={(event) => updatePerk(perk.key, { label: event.target.value })} />
                                </label> : <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
                                    <label className="text-sm font-medium">Bonus type
                                        <select className={fieldClass} value={perk.discountType} onChange={(event) => updatePerk(perk.key, { discountType: event.target.value as PerkDraft["discountType"] })}>
                                            <option value="flat">Flat amount</option>
                                            <option value="percentage">Percentage</option>
                                        </select>
                                    </label>
                                    <label className="text-sm font-medium">Bonus value
                                        <input className={fieldClass} required type="number" min="0.01" step="0.01" max={perk.discountType === "percentage" ? 99.99 : undefined} value={perk.discountValue} onChange={(event) => updatePerk(perk.key, { discountValue: event.target.value })} />
                                    </label>
                                </div>}
                                <button type="button" onClick={() => setForm((current) => {
                                    const perks = current.perks.filter((item) => item.key !== perk.key);
                                    return {
                                        ...current,
                                        perks,
                                        maxSelectablePerks: String(perks.length
                                            ? Math.min(Number(current.maxSelectablePerks) || 1, perks.length)
                                            : 1),
                                    };
                                })} aria-label={`Remove perk ${index + 1}`} className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Remove</button>
                            </div>
                        ))}
                        {form.perks.length > 0 && <label className="block max-w-xs text-sm font-medium">Maximum perks per enrollment
                            <select className={fieldClass} required value={form.maxSelectablePerks} onChange={(event) => updateField("maxSelectablePerks", event.target.value)}>
                                {Array.from({ length: form.perks.length }, (_, index) => index + 1).map((count) => (
                                    <option key={count} value={count}>{count} {count === 1 ? "perk" : "perks"}</option>
                                ))}
                            </select>
                            <span className="mt-1 block text-xs font-normal text-gray-500">Customers can select up to this number of perks when joining.</span>
                        </label>}
                    </div>
                    <label className="text-sm font-medium">Tenure (months)
                        <select className={fieldClass} required value={form.tenureMonths} onChange={(event) => updateField("tenureMonths", event.target.value)}>
                            {Array.from({ length: 12 }, (_, index) => index + 1).map((months) => (
                                <option key={months} value={months}>{months} {months === 1 ? "month" : "months"}</option>
                            ))}
                        </select>
                    </label>
                    <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                        Base payable amount: <strong>{currency(payableAmount)}</strong>.
                        <span className="mt-1 block">Monthly installment: <strong>{currency(monthlyAmount)}</strong> for {tenureMonths} months. The final installment is adjusted for rounding.</span>
                        <span className="mt-1 block">Customers pay the full package amount in installments. Any selected extra bonus is a future benefit and is not deducted from these payments.</span>
                    </div>
                </div>

                <div>
                    <h3 className="mb-3 font-semibold">Scheme dates</h3>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="text-sm font-medium">Start date
                            <input className={fieldClass} required type="date" value={form.startDate} onChange={(event) => updateField("startDate", event.target.value)} />
                        </label>
                        <label className="text-sm font-medium">Plan end date (automatic)
                            <input className={`${fieldClass} bg-gray-50`} type="date" value={endDate} readOnly />
                        </label>
                        <label className="text-sm font-medium">Join deadline (automatic)
                            <input className={`${fieldClass} bg-gray-50`} type="date" value={joinDeadline} readOnly />
                        </label>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                        Members can join through the last day of the start month. The first payment is due at month end; later payments are due on the 5th, with reminders from the second payment month.
                    </p>
                </div>

                <button type="submit" disabled={submitting || !form.startDate} className="rounded-lg bg-[var(--color-primary)] px-5 py-2.5 font-semibold text-white disabled:opacity-50">
                    {submitting ? "Creating..." : "Create scheme"}
                </button>
            </form>

            <section className="space-y-5">
                <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Overall chit status</h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Enrollment totals across all chit schemes.
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[500px]">
                        {[
                            ["In progress", memberStatusCounts.inProgress, "text-blue-700 bg-blue-50"],
                            ["Cancelled", memberStatusCounts.cancelled, "text-rose-700 bg-rose-50"],
                            ["Ready for redemption", memberStatusCounts.readyForRedemption, "text-emerald-700 bg-emerald-50"],
                            ["Redeemed", memberStatusCounts.redeemed, "text-sky-700 bg-sky-50"],
                        ].map(([label, count, color]) => (
                            <div key={label} className={`rounded-xl px-3 py-2 text-center ${color}`}>
                                <p className="text-lg font-bold">{count}</p>
                                <p className="text-xs">{label}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
                    <label className="relative block">
                        <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Search schemes"
                            aria-label="Search chit schemes"
                            className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                        />
                    </label>
                    <select
                        value={statusFilter}
                        onChange={(event) => {
                            setStatusFilter(event.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter schemes by status"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
                    >
                        <option>All</option>
                        <option>Upcoming</option>
                        <option>Active</option>
                        <option>Completed</option>
                    </select>
                </div>

                {loading ? (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <SchemeCardSkeleton key={index} />
                        ))}
                    </div>
                ) : schemes.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                            <FaCoins size={22} />
                        </span>
                        <h3 className="mt-4 text-lg font-semibold text-gray-900">No schemes created yet</h3>
                        <p className="mt-1 text-sm text-gray-500">Create your first chit scheme using the form above.</p>
                    </div>
                ) : filteredSchemes.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
                        <h3 className="font-semibold text-gray-900">No matching schemes</h3>
                        <p className="mt-1 text-sm text-gray-500">Try a different search term or status filter.</p>
                    </div>
                ) : (
                    <>
                        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {pagedSchemes.map((scheme) => {
                                const status = getSchemeStatus(scheme, today);
                                const tenure = scheme.tenureMonths ?? Math.ceil(scheme.payableAmount / scheme.monthlyAmount);
                                const statusClass = status === "Active"
                                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/10"
                                    : status === "Upcoming"
                                        ? "bg-blue-50 text-blue-700 ring-blue-600/10"
                                        : "bg-gray-100 text-gray-600 ring-gray-500/10";
                                const joinOpen = scheme.joinDeadline >= today && scheme.endDate >= today;
                                return (
                                    <article key={scheme.chitId} className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                                    <FaCoins />
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="truncate font-semibold text-gray-900" title={scheme.name}>{scheme.name}</h3>
                                                    <p className="mt-0.5 text-xs text-gray-500">
                                        {scheme.perks?.length
                                            ? `${scheme.perks.length} customer perk${scheme.perks.length === 1 ? "" : "s"} · up to ${scheme.maxSelectablePerks ?? 1} selectable`
                                            : "No customer perks"}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusClass}`}>
                                                {status}
                                            </span>
                                        </div>

                                        {scheme.description && (
                                            <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-gray-500">{scheme.description}</p>
                                        )}
                                        {(scheme.perks?.length ?? 0) > 0 ? <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><p className="font-semibold">Customer perk options</p><ul className="mt-1 list-inside list-disc">{scheme.perks?.map((perk) => <li key={perk.id}>{getChitPerkDisplayLabel(perk)}</li>)}</ul></div> : scheme.addOn && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Perk: {scheme.addOn}</p>}

                                        <div className="mt-4 grid grid-cols-2 gap-2">
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-500">Package</p>
                                                <p className="mt-1 truncate font-semibold text-gray-900">{currency(scheme.packageAmount)}</p>
                                            </div>
                                            <div className="rounded-xl bg-amber-50 p-3">
                                                <p className="text-xs text-amber-800">Payable</p>
                                                <p className="mt-1 truncate font-semibold text-amber-950">{currency(scheme.payableAmount)}</p>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-500">Monthly up to</p>
                                                <p className="mt-1 truncate font-semibold text-gray-900">{currency(scheme.monthlyAmount)}</p>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-500">Tenure</p>
                                                <p className="mt-1 truncate font-semibold text-gray-900">{tenure} {tenure === 1 ? "month" : "months"}</p>
                                            </div>
                                            <div className="rounded-xl bg-gray-50 p-3">
                                                <p className="text-xs text-gray-500">Join deadline</p>
                                                <p className="mt-1 truncate font-semibold text-gray-900">{formatDate(scheme.joinDeadline)}</p>
                                            </div>
                                        </div>

                                        <div className="mt-4 flex items-center gap-2 text-xs text-gray-500">
                                            <FaCalendarAlt className="shrink-0" />
                                            <span className="truncate">{formatDate(scheme.startDate)} – {formatDate(scheme.endDate)}</span>
                                        </div>

                                        <div className="mt-auto pt-5">
                                            <span className={`mb-3 inline-flex items-center gap-1.5 text-xs font-medium ${joinOpen ? "text-emerald-700" : "text-gray-500"}`}>
                                                <FaUsers />
                                                {joinOpen ? "Joining open" : "Joining closed"}
                                            </span>
                                            <Link
                                                className="flex w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                                                to={`/admin/chits/${scheme.chitId}`}
                                            >
                                                Manage members & payments
                                                <FaChevronRight className="ml-2 text-xs" />
                                            </Link>
                                            {scheme.memberCount === 0 && <button type="button" disabled={deletingId === scheme.chitId} onClick={() => void handleDelete(scheme)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 disabled:opacity-50">
                                                <FaTrash /> {deletingId === scheme.chitId ? "Deleting..." : "Delete empty scheme"}
                                            </button>}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between">
                            <span>
                                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredSchemes.length)} of {filteredSchemes.length} schemes
                            </span>
                            <div className="flex items-center justify-between gap-2 sm:justify-end">
                                <button
                                    type="button"
                                    disabled={page === 1}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                    className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <FaChevronLeft /> Previous
                                </button>
                                <span className="px-2 font-medium text-gray-900">{page} / {totalPages}</span>
                                <button
                                    type="button"
                                    disabled={page >= totalPages}
                                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                                    className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Next <FaChevronRight />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>
            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Delete chit scheme?"
                description={pendingDelete
                    ? `Delete "${pendingDelete.name}"? This can only be done when the scheme has no enrollments.`
                    : undefined}
                confirmText="Delete scheme"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
            />
        </div>
    );
}
