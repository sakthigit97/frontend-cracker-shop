import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Icon from "../../assets/icon-new.png";
import type { ChitCreditReport } from "../../services/chitCreditReport.api";

interface GenerateChitCreditPdfOptions {
    report: ChitCreditReport;
    fromDate: string;
    toDate: string;
    selectedAccount?: string;
}

const PAGE_MARGIN = 10;

const formatMoney = (amount: number) =>
    `Rs. ${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatDate = (value: string) => {
    if (!value) return "-";
    const [year, month, day] = value.split("-");
    return year && month && day ? `${day}/${month}/${year}` : value;
};

export function generateChitCreditPdf({
    report,
    fromDate,
    toDate,
    selectedAccount,
}: GenerateChitCreditPdfOptions) {
    const doc = new jsPDF({ orientation: "landscape" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - PAGE_MARGIN * 2;

    doc.addImage(Icon, "PNG", PAGE_MARGIN, 8, 12, 12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("Chit Credit Report", PAGE_MARGIN + 17, 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text(
        `Period: ${formatDate(fromDate)} - ${formatDate(toDate)}${selectedAccount ? ` | Account: ${selectedAccount}` : " | All Accounts"}`,
        PAGE_MARGIN + 17,
        21
    );
    doc.text(
        `Payments: ${report.totals.paymentCount}    Total: ${formatMoney(report.totals.totalAmount)}    Accounts: ${report.totals.accountCount}`,
        PAGE_MARGIN,
        30
    );

    autoTable(doc, {
        startY: 35,
        head: [["Account", "Payments", "Amount Credited", "%"]],
        body: report.accounts.map((account) => [
            account.paymentAccountName,
            String(account.paymentCount),
            formatMoney(account.totalAmount),
            report.totals.totalAmount > 0
                ? `${((account.totalAmount / report.totals.totalAmount) * 100).toFixed(1)}%`
                : "0.0%",
        ]),
        theme: "grid",
        margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [30, 64, 175] },
        columnStyles: {
            1: { halign: "right", cellWidth: 28 },
            2: { halign: "right", cellWidth: 40 },
            3: { halign: "right", cellWidth: 22 },
        },
    });

    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Chit Payment Details", PAGE_MARGIN, 18);

    autoTable(doc, {
        startY: 23,
        head: [[
            "Scheme",
            "Member",
            "Mobile",
            "Installment Due",
            "Received On",
            "Account",
            "Amount",
        ]],
        body: report.payments.map((payment) => [
            payment.schemeName,
            payment.memberName,
            payment.memberPhone || "-",
            formatDate(payment.dueDate),
            formatDate(payment.receivedDate),
            payment.paymentAccountName,
            formatMoney(payment.amount),
        ]),
        theme: "grid",
        margin: { left: PAGE_MARGIN, right: PAGE_MARGIN },
        styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
        headStyles: { fillColor: [30, 64, 175] },
        columnStyles: {
            0: { cellWidth: contentWidth * 0.19 },
            1: { cellWidth: contentWidth * 0.16 },
            2: { cellWidth: contentWidth * 0.12 },
            3: { cellWidth: contentWidth * 0.12 },
            4: { cellWidth: contentWidth * 0.12 },
            5: { cellWidth: contentWidth * 0.17 },
            6: { halign: "right", cellWidth: contentWidth * 0.12 },
        },
        didDrawPage: () => {
            const pageHeight = doc.internal.pageSize.getHeight();
            doc.setFontSize(8);
            doc.setTextColor(100);
            doc.text(
                `Page ${doc.getNumberOfPages()}`,
                pageWidth - PAGE_MARGIN,
                pageHeight - 6,
                { align: "right" }
            );
        },
    });

    doc.save(`chit-credit-report-${fromDate}-to-${toDate}.pdf`);
}
