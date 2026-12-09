import { FaClipboardCheck } from "react-icons/fa";

const terms = [
    {
        title: "Monthly installment due dates",
        text: "Installments must be paid in full on or before the 5th of each month to remain eligible for scheme perks and benefits. The first installment may be paid on any date up to the last day of the start month. Payment reminders are sent on the 3rd.",
    },
    {
        title: "Partial payments",
        text: "Installments are due in full. A partial payment is treated as a missed or delayed payment and may make the enrollment ineligible for scheme perks.",
    },
    {
        title: "Perks and extra bonuses",
        text: "Pay the full package amount through the chit installments. Selected perks are available only after all installments are paid; value-based discounts are shown as extra bonuses and are never deducted from an installment.",
    },
    {
        title: "Online order timing",
        text: "Place your online order promptly after completing the final installment. Delays may lead to item unavailability, delivery delays, and changes to product pricing, transport costs, or additional perk value.",
    },
    {
        title: "Order limit",
        text: "Only one online order is permitted per completed chit enrollment. Each enrollment, including multiple enrollments in one scheme, is tracked separately and requires a separate order.",
    },
    {
        title: "Shipping and Transportation",
        text: "Standard Charges: All shipping and transportation fees are the sole responsibility of the customer, unless free delivery is explicitly offered as a promotional perk or scheme benefit.",
    },
    {
        title: "Chit Scheme Exemption",
        text: "Where free delivery is included as a benefit under a chit scheme, the shipping fee waiver applies strictly to the portion of the order covered by the total chit scheme value. If the total order value exceeds the chit scheme amount, the customer will be charged shipping and transportation fees on the excess order balance.",
    },
    {
        title: "Early exit",
        text: "An admin-approved withdrawal records only principal paid for completed months for offline cracker settlement. There is no cash refund or wallet credit, and all scheme perks and benefits are forfeited.",
    },
];

export default function ChitTermsPanel() {
    return (
        <aside
            aria-labelledby="chit-terms-title"
            className="h-fit rounded-2xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto"
        >
            <div className="flex items-start gap-3 border-b border-amber-200/80 pb-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <FaClipboardCheck aria-hidden="true" />
                </span>
                <div>
                    <h2 id="chit-terms-title" className="font-semibold text-gray-900">Chit terms & conditions</h2>
                    <p className="mt-1 text-xs leading-5 text-gray-600">Please review these terms before joining or managing a scheme.</p>
                </div>
            </div>
            <ol className="mt-3 space-y-3">
                {terms.map((term, index) => (
                    <li key={term.title} className="flex gap-2.5 rounded-xl border border-amber-100 bg-white/80 p-3">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-900">
                            {index + 1}
                        </span>
                        <p className="text-xs leading-5 text-gray-700">
                            <strong className="text-gray-900">{term.title}:</strong> {term.text}
                        </p>
                    </li>
                ))}
            </ol>
        </aside>
    );
}
