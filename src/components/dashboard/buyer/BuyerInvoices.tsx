
import { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Printer, FileText, Receipt } from 'lucide-react';
import { SERVER_URL } from '@/lib/api';
import { escapeHtml } from '@/utils/sanitizeHtml';

interface InvoicesProps {
    data: any;
    settings: any;
    cur: string;
    total: number;
    paid: number;
    balance: number;
    paidPct: number;
    regDate: string;
}

function toWords(n: number): string {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    if (n === 0) return 'Zero';
    const convert = (num: number): string => {
        if (num < 20) return ones[num];
        if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '');
        if (num < 1000) return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + convert(num % 100) : '');
        if (num < 100000) return convert(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 ? ' ' + convert(num % 1000) : '');
        if (num < 10000000) return convert(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 ? ' ' + convert(num % 100000) : '');
        return convert(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 ? ' ' + convert(num % 10000000) : '');
    };
    const intPart = Math.floor(n);
    return convert(intPart) + ' Rupees Only.';
}

function DownloadBtn({ url, label, icon: Icon }: any) {
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" download
            className="flex items-center gap-2 px-3 py-1.5 bg-[#23471d] text-white text-[10px] font-bold rounded no-print">
            <Icon size={12} /> {label}
        </a>
    );
}

export default function BuyerInvoices({ data, settings, cur, total, paid, balance, paidPct, regDate }: InvoicesProps) {
    const printRef = useRef<HTMLDivElement>(null);
    const [headerImageUrl, setHeaderImageUrl] = useState<string | null>(null);
    const history = data.paymentHistory || [];
    const [selectedInvoiceIdx, setSelectedInvoiceIdx] = useState<number>(history.length > 0 ? 0 : -1);
    const [config, setConfig] = useState<any>(null);

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const isIntl = data.isInternational || cur === 'USD' || data.country?.toLowerCase() !== 'india';
                const endpoint = isIntl ? '/api/international-buyer/config' : '/api/buyer-registration/config';
                const res = await fetch(`${SERVER_URL}${endpoint}`);
                const json = await res.json();
                if (json.success) setConfig(json.data);
            } catch (err) {
                console.error("Error fetching config:", err);
            }
        };
        fetchConfig();
    }, [data, cur]);

    useEffect(() => {
        const token = localStorage.getItem('buyerToken');
        if (!token) return;
        fetch(`${SERVER_URL}/api/message-templates/exhibitor-registration`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(r => r.json())
            .then(res => {
                const img = res?.data?.headerImage || res?.headerImage;
                if (img) setHeaderImageUrl(img.startsWith('http') ? img : `${SERVER_URL}/${img.replace(/^\//, '')}`);
            })
            .catch(() => { });
    }, []);
    const parseAmt = (val: any) => {
        if (typeof val === 'number') return val;
        if (typeof val === 'string') return Number(val.replace(/[^0-9.]/g, '')) || 0;
        return 0;
    };

    const actualTotal = (() => {
        if (total && total > 0) return total;
        if (data.totalAmount) return parseAmt(data.totalAmount);
        if (data.amount) return parseAmt(data.amount);
        if (data.registrationFee) return parseAmt(data.registrationFee);
        if (data.financeBreakdown?.netPayable) return parseAmt(data.financeBreakdown.netPayable);
        if (data.participation?.amount) return parseAmt(data.participation.amount);
        if (data.paymentDetails?.amount) return parseAmt(data.paymentDetails.amount);
        return 0;
    })();

    const exhibitorCategory = (() => {
        if (data.registrationCategory) return data.registrationCategory;
        if (data.category) return data.category;
        if (data.passType) return data.passType;
        return 'Buyer Registration';
    })();

    const pkg = config?.packages?.find((p: any) => p.name === exhibitorCategory);
    const hsnCode = pkg?.hsnSacCode || '998596';
    const gstPct = pkg?.gstPercentage || 18;

    const buyerState = (data.state || data.stateProvince || '').toLowerCase();
    const isUP = buyerState.includes('uttar pradesh') || buyerState === 'up';

    const taxableVal = actualTotal > 0 ? Math.round(actualTotal / (1 + gstPct / 100)) : 0;
    const gstAmt = actualTotal - taxableVal;
    const cgst = isUP ? Math.round(gstAmt / 2) : 0;
    const sgst = isUP ? Math.round(gstAmt / 2) : 0;
    const igst = isUP ? 0 : gstAmt;

    const fmtNum = (n: number) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

    const selectedPayment = history.length > 0 && selectedInvoiceIdx >= 0 ? history[selectedInvoiceIdx] : null;
    const latestPayment = selectedPayment || (history.length > 0 ? history[history.length - 1] : null);


    const latestTxId =
        latestPayment?.transactionId ||
        latestPayment?.razorpayPaymentId ||
        latestPayment?.txnId ||
        latestPayment?.paymentId ||
        data.paymentId ||
        data.transactionId ||
        data.razorpayPaymentId ||
        (data.manualPaymentDetails?.transactionId) ||
        (data.manualPaymentDetails?.paymentId) ||
        '—';


    const latestMethod =
        latestPayment?.method ||
        latestPayment?.paymentMethod ||
        latestPayment?.mode ||
        (data.manualPaymentDetails?.method) ||
        (data.manualPaymentDetails?.paymentMode) ||
        data.paymentMode ||
        data.paymentMethod ||
        '—';


    const thisPaymentAmt = (() => {
        if (selectedPayment?.amount) return parseAmt(selectedPayment.amount);
        if (selectedPayment?.paidAmount) return parseAmt(selectedPayment.paidAmount);
        if (selectedPayment?.paymentAmount) return parseAmt(selectedPayment.paymentAmount);
        if (paid && paid > 0) return paid;
        if (data.paidAmount) return parseAmt(data.paidAmount);
        if (data.amountPaid) return parseAmt(data.amountPaid);
        if (actualTotal > 0) return actualTotal;
        return 0;
    })();


    const exhibitorPhone =
        data.phone ||
        data.phoneNumber ||
        data.mobile ||
        data.mobileNumber ||
        data.contact1?.phone ||
        data.contact1?.mobile ||
        data.contactNumber ||
        '—';

    const companyName = settings?.companyName || 'Namo Gange Wellness Pvt. Ltd.';
    const companyAddress = settings?.companyAddress || '12/29, Site-II, Loni Road, Industrial Area, Mohan Nagar, Ghaziabad, India';
    const companyGst = settings?.companyGst || '';
    const companyCin = settings?.companyCin || '';
    const sigUrl = settings?.authorizedSignature ? (settings.authorizedSignature.startsWith('http') ? settings.authorizedSignature : `${SERVER_URL}${settings.authorizedSignature}`) : null;
    const stampUrl = settings?.companyStamp ? (settings.companyStamp.startsWith('http') ? settings.companyStamp : `${SERVER_URL}${settings.companyStamp}`) : null;


    const seqNum = data.registrationId ? data.registrationId.split('-').pop()?.padStart(3, '0') : '001';
    const invoiceYear = new Date().getFullYear();
    const paymentSuffix = selectedInvoiceIdx >= 0 ? `/P${selectedInvoiceIdx + 1}` : '';
    const invoiceNo = `9IHWE/EX/INV/${invoiceYear}/${seqNum}${paymentSuffix}`;
    const formatDate = (dateInput: any) => {
        if (!dateInput) return '—';
        let d = new Date(dateInput);
        if (isNaN(d.getTime()) && typeof dateInput === 'string' && dateInput.includes('/')) {
            const parts = dateInput.split('/');
            if (parts.length === 3) d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        if (isNaN(d.getTime())) return String(dateInput);
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    };

    const invoiceDate = formatDate(latestPayment?.paidAt || regDate);

    const handlePrint = () => {
        const content = printRef.current;
        if (!content) return;
        const win = window.open('', '_blank', 'width=900,height=700');
        if (!win) return;
        win.document.write(`<!DOCTYPE html><html><head><title>Invoice ${escapeHtml(invoiceNo)} - ${escapeHtml(data.registrationId)}</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body { font-family: Arial, sans-serif; font-size: 11px; color: #000; background: #fff; }
            table { width: 100%; border-collapse: collapse; }
            td, th { border: 1px solid #000; padding: 4px 6px; vertical-align: top; }
            .bold { font-weight: bold; }
            .right { text-align: right; }
            .center { text-align: center; }
            .no-print { display: none !important; }
            img { max-width: 100%; }
            @page { size: A4; margin: 8mm; }
        </style></head><body>`);
        win.document.write(content.innerHTML);
        win.document.write('</body></html>');
        win.document.close();
        win.focus();
        setTimeout(() => { win.print(); win.close(); }, 600);
    };


    const toTitleCase = (str: any) => {
        if (typeof str !== 'string' || !str) return str;
        return str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
    };

    const buyerStateName = (data.state || data.stateProvince || '').trim();
    const buyerStateCode = config?.stateCodes?.find((s: any) => s.name.trim().toLowerCase() === buyerStateName.toLowerCase())?.code || '';

    const exhibitorInfo = {
        name: (data.fullName || data.exhibitorName || data.companyName || data.businessName || '—').toUpperCase(),
        address: toTitleCase(data.address || data.registeredAddress || data.businessAddress || ''),
        city: toTitleCase(data.city || ''),
        state: toTitleCase(buyerStateName),
        country: toTitleCase(data.country || ''),
        pincode: data.pincode || data.pinCode || '',
        contactPerson: toTitleCase(data.contactPersonName || data.fullName || data.representativeName || '—'),
        email: (data.email || data.emailAddress || data.contactEmail || '—').toLowerCase(),
        phone: exhibitorPhone,
        gstNo: data.gstNo || data.gstNumber || '',
        panNo: data.panNo || data.panNumber || '',
        stateCode: buyerStateCode
    };


    return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>

            <div className="flex items-center justify-between gap-3 mb-4 no-print flex-wrap">
                <div className="flex gap-2 flex-wrap items-center">
                    <button onClick={handlePrint}
                        className="flex items-center gap-2 px-4 py-2 bg-[#1a3a6b] text-white text-[11px] font-bold rounded hover:bg-[#152d54] transition">
                        <Printer size={14} /> Print Tax Invoice
                    </button>
                    {data.registrationPdfUrl && <DownloadBtn url={data.registrationPdfUrl} label="Registration PDF" icon={FileText} />}
                    {selectedPayment?.receiptPdfUrl && (
                        <DownloadBtn url={selectedPayment.receiptPdfUrl} label={`Receipt #${selectedInvoiceIdx + 1} PDF`} icon={Receipt} />
                    )}
                </div>

                {history.length > 0 && (
                    <div className="flex items-center gap-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Payment:</label>
                        <select
                            value={selectedInvoiceIdx}
                            onChange={(e) => setSelectedInvoiceIdx(Number(e.target.value))}
                            className="px-3 py-2 border border-slate-300 rounded text-[11px] font-bold bg-white focus:border-[#1a3a6b] focus:ring-1 focus:ring-[#1a3a6b] outline-none"
                        >
                            {history.map((h: any, i: number) => (
                                <option key={i} value={i}>
                                    #{i + 1} — {cur} {Number(h.amount || h.paidAmount || h.paymentAmount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })} — {new Date(h.paidAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <div ref={printRef} className="bg-white border border-slate-300 p-4 text-[11px] font-sans text-black" style={{ fontFamily: 'Arial, sans-serif' }}>
                {headerImageUrl && (
                    <div style={{ marginBottom: 8, textAlign: 'center' }}>
                        <img loading="lazy" decoding="async" src={headerImageUrl} alt="Header" style={{ width: '100%', maxWidth: '100%', display: 'block' }} />
                    </div>
                )}
                <div style={{ fontWeight: 'normal', textAlign: 'center', fontSize: '18px', padding: '10px 0' }}>Tax Invoice</div>


                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
                    <thead>
                        <tr>
                            <th style={{ background: '#1a3a6b', color: '#fff', border: '1px solid #1a3a6b', padding: '4px 8px', width: '33%', textAlign: 'center' }}>Buyer's Name &amp; Address</th>
                            <th style={{ background: '#1a3a6b', color: '#fff', border: '1px solid #1a3a6b', padding: '4px 8px', width: '34%', textAlign: 'center' }}>Shipment Details</th>
                            <th style={{ background: '#1a3a6b', color: '#fff', border: '1px solid #1a3a6b', padding: '4px 8px', width: '33%', textAlign: 'center' }}> Invoice Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style={{ border: '1px solid #ccc', padding: '6px 8px', verticalAlign: 'top', fontSize: 11 }}>
                                <div style={{ fontWeight: 700 }}>{exhibitorInfo.name}</div>
                                <div style={{ marginTop: 4 }}>{exhibitorInfo.address}</div>
                                <div>{exhibitorInfo.city}{exhibitorInfo.city ? ', ' : ''}{exhibitorInfo.state}{exhibitorInfo.country ? `, ${exhibitorInfo.country}` : ''}{exhibitorInfo.pincode ? ` - ${exhibitorInfo.pincode}` : ''}</div>
                                <div style={{ marginTop: 4 }}>Contact Person: {exhibitorInfo.contactPerson}</div>
                                <div>Email: {exhibitorInfo.email}</div>
                                <div>Phone: {exhibitorInfo.phone}</div>
                                <div style={{ marginTop: 4 }}>
                                    {exhibitorInfo.gstNo ? (
                                        <><b>GSTIN/PAN</b> {exhibitorInfo.gstNo}</>
                                    ) : (
                                        <><b>PAN:</b> {exhibitorInfo.panNo || '—'}</>
                                    )}
                                </div>
                                <div style={{ marginTop: 4 }}>State: {exhibitorInfo.state}{exhibitorInfo.stateCode ? `, Code-${exhibitorInfo.stateCode}` : ''}</div>
                            </td>
                            <td style={{ border: '1px solid #ccc', padding: '6px 8px', verticalAlign: 'top', fontSize: 11 }}>
                                <div style={{ fontWeight: 700 }}>9TH INTERNATIONAL HEALTH & WELLNESS EXPO 2026</div>

                                <div style={{ marginTop: 4 }}>Place of Supply: Hall No. 8, 9, 10, Pragati Maidan, New Delhi - 110001, Bharat</div>
                                <div style={{ marginTop: 4 }}>GSTIN: {exhibitorInfo.gstNo || '—'}</div>
                                <div style={{ marginTop: 4 }}>State: {exhibitorInfo.state}{exhibitorInfo.stateCode ? `, Code-${exhibitorInfo.stateCode}` : ''}</div>
                            </td>
                            <td style={{ border: '1px solid #ccc', padding: 0, verticalAlign: 'top', fontSize: 11 }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                    <tbody>
                                        {[
                                            ['Invoice No.', invoiceNo],
                                            ['Invoice Date', invoiceDate],
                                            ['e-Way Bill No.', data.ewayBillNo || 'NA'],
                                            ['Buyer Order No.', data.buyerOrderNo || 'NA'],
                                            ['Dispatch No.', data.dispatchNo || 'NA'],
                                            ['Created By', data.adminName || data.addedByName || data.createdByAdminName || (data.addedByAdmin || data.createdByAdmin ? 'Admin' : 'Self')],
                                            ['Created Date & Time', data.createdAt ? `${new Date(data.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })} | ${new Date(data.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}` : 'NA'],
                                        ].map(([label, value]) => (
                                            <tr key={label as string}>
                                                <td style={{ border: '1px solid #eee', padding: '3px 6px', fontWeight: 700, background: '#f8fafc', width: '45%', fontSize: 10 }}>{label}</td>
                                                <td style={{ border: '1px solid #eee', padding: '3px 6px', fontSize: 10 }}>{value}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
                    <thead>
                        <tr style={{ background: '#1a3a6b', color: '#fff' }}>
                            {['S.No.', 'Item Description', 'SAC Code', 'Qty.', 'Rate', 'Amount', 'Discount', 'Total'].map(h => (
                                <th key={h} style={{ border: '1px solid #1a3a6b', padding: '4px 6px', textAlign: 'center', fontSize: 10 }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'center' }}>1</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px' }}>
                                <div style={{ fontWeight: 700 }}>Buyer Registration Fee</div>
                                <div style={{ fontSize: 10, color: '#555' }}>{data.eventId?.name || '9th International Health & Wellness Expo 2026'} | {exhibitorCategory}</div>
                            </td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'center' }}>{hsnCode}</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'center' }}>1</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'right' }}>{fmtNum(taxableVal)}</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'right' }}>{fmtNum(taxableVal)}</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'right' }}>0.00 %</td>
                            <td style={{ border: '1px solid #ccc', padding: '6px', textAlign: 'right', fontWeight: 700 }}>{fmtNum(taxableVal)}</td>
                        </tr>
                        {[1, 2, 3].map(i => (
                            <tr key={i} style={{ height: 24 }}>
                                {Array(8).fill(0).map((_, j) => <td key={j} style={{ border: '1px solid #ccc' }}> </td>)}
                            </tr>
                        ))}
                        <tr>
                            <td colSpan={6} style={{ border: '1px solid #ccc', padding: '4px 6px' }}> </td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700, textAlign: 'right', background: '#f8fafc' }}>Taxable Value</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700, textAlign: 'right' }}>{fmtNum(taxableVal)}</td>
                        </tr>
                    </tbody>
                </table>


                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
                    <thead>
                        <tr style={{ background: '#1a3a6b', color: '#fff' }}>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10 }}>S.No.</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10 }}>HSN/SAC No.</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10 }}>Item Value</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10 }}>Qty.</th>
                            <th colSpan={2} style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10, textAlign: 'center' }}>CGST</th>
                            <th colSpan={2} style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10, textAlign: 'center' }}>SGST</th>
                            <th colSpan={2} style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10, textAlign: 'center' }}>IGST</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', fontSize: 10 }}>Total Tax</th>
                        </tr>
                        <tr style={{ background: '#e8edf5' }}>
                            <th colSpan={4} style={{ border: '1px solid #ccc', padding: '2px 6px' }}></th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>CGST(%)</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>Amount</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>SGST(%)</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>Amount</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>IGST(%)</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px', fontSize: 10 }}>Amount</th>
                            <th style={{ border: '1px solid #ccc', padding: '2px 6px' }}></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>1</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{hsnCode}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{fmtNum(taxableVal)}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>1</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{isUP ? `${gstPct / 2}%` : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{isUP ? fmtNum(cgst) : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{isUP ? `${gstPct / 2}%` : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{isUP ? fmtNum(sgst) : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{!isUP ? `${gstPct}%` : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center' }}>{!isUP ? fmtNum(igst) : '—'}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', textAlign: 'center', fontWeight: 700 }}>{fmtNum(gstAmt)}</td>
                        </tr>
                        <tr style={{ background: '#f8fafc' }}>
                            <td colSpan={9} style={{ border: '1px solid #ccc', padding: '4px 6px' }}></td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700 }}>Total GST Amount</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700, textAlign: 'center' }}>{fmtNum(gstAmt)}</td>
                        </tr>
                    </tbody>
                </table>


                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
                    <tbody>
                        <tr style={{ background: '#f8fafc' }}>
                            <td colSpan={2} style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700 }}>Amount in Words</td>
                            <td colSpan={7} style={{ border: '1px solid #ccc', padding: '4px 6px' }}>{thisPaymentAmt === 0 ? 'Zero' : toWords(Math.round(thisPaymentAmt))}</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700 }}>Grand Total</td>
                            <td style={{ border: '1px solid #ccc', padding: '4px 6px', fontWeight: 700, textAlign: 'center' }}>{fmtNum(thisPaymentAmt)}</td>
                        </tr>
                    </tbody>
                </table>


                <div style={{ fontSize: 10, marginBottom: 8, padding: '6px 8px', border: '1px solid #ccc', background: '#fafafa' }}>
                    <div style={{ fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' }}>PAYMENT TERMS & CONDITIONS:</div>
                    <div>1. Payment must be made in favor of Namo Gange Wellness Pvt. Ltd. via Cheque / DD / RTGS / NEFT / UPI only.</div>
                    <div>2. Full payment is due within the stipulated invoice period.</div>
                    <div>3. Delay in payment shall attract interest @24% per annum.</div>
                    <div>4. Booking / services shall be confirmed only after receipt of payment.</div>
                    <div>5. Cancellation or amendments shall be subject to company policy and management approval.</div>
                    <div>6. All disputes are subject to Delhi Jurisdiction only.</div>
                </div>


                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
                    <thead>
                        <tr style={{ background: '#1a3a6b', color: '#fff' }}>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', width: '33%' }}>Bank Details</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', width: '33%' }}>Client Signature</th>
                            <th style={{ border: '1px solid #1a3a6b', padding: '4px 6px', width: '34%' }}>For {companyName}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style={{ border: '1px solid #ccc', padding: '6px 8px', verticalAlign: 'top', fontSize: 10 }}>
                                <table style={{ borderCollapse: 'collapse' }}>
                                    <tbody>
                                        <tr>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 0 4px 0', whiteSpace: 'nowrap' }}>Bank Name</td>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 4px 4px 4px' }}>:</td>
                                            <td style={{ border: 'none', padding: '0 0 4px 0' }}>Kotak Mahindra Bank</td>
                                        </tr>
                                        <tr>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 0 4px 0', whiteSpace: 'nowrap' }}>Account No.</td>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 4px 4px 4px' }}>:</td>
                                            <td style={{ border: 'none', padding: '0 0 4px 0' }}>6812013962</td>
                                        </tr>
                                        <tr>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 0 4px 0', whiteSpace: 'nowrap' }}>IFSC Code</td>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 4px 4px 4px' }}>:</td>
                                            <td style={{ border: 'none', padding: '0 0 4px 0' }}>KKBK0004584</td>
                                        </tr>
                                        <tr>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0', whiteSpace: 'nowrap', verticalAlign: 'top' }}>Branch Name</td>
                                            <td style={{ fontWeight: 700, border: 'none', padding: '0 4px', verticalAlign: 'top' }}>:</td>
                                            <td style={{ border: 'none', padding: '0', verticalAlign: 'top' }}>Jagriti Enclave, Anand Vihar, Delhi</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </td>
                            <td style={{ border: '1px solid #ccc', padding: '6px 8px', textAlign: 'center', verticalAlign: 'bottom' }}>
                                <div style={{ height: 60 }}></div>
                                <div style={{ borderTop: '1px solid #e5e7eb', width: '120px', margin: '0 auto', paddingTop: 4, fontWeight: 700 }}>Auth Signatory</div>
                            </td>
                            <td style={{ border: '1px solid #ccc', padding: '6px 8px', textAlign: 'center', verticalAlign: 'bottom' }}>
                                <div style={{ height: 60, display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
                                    {sigUrl && <img loading="lazy" decoding="async" src={sigUrl} alt="Signature" style={{ maxHeight: 50, maxWidth: 130 }} />}
                                    {stampUrl && <img loading="lazy" decoding="async" src={stampUrl} alt="Stamp" style={{ maxHeight: 50, maxWidth: 60 }} />}
                                </div>
                                <div style={{ borderTop: '1px solid #e5e7eb', width: '120px', margin: '0 auto', paddingTop: 4, fontWeight: 700 }}>Auth Signatory</div>
                            </td>
                        </tr>
                    </tbody>
                </table>


                <div style={{ fontSize: 13, textAlign: 'center', color: '#666', marginTop: 8, paddingTop: 6, borderTop: '1px solid #ddd' }}>
                    <b>Register Address:</b> First Floor, E-1, Opposite KFC, Kalkaji Main Market, South Delhi-110019, Delhi, India
                </div>
                <div style={{ fontSize: 13, textAlign: 'center', color: '#999', marginTop: 4, }}>
                    This is a computer generated document and does not require a physical signature.
                </div>
            </div>
        </motion.div>
    );
}