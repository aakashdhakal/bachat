import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth-helpers";
import { NextResponse } from 'next/server';
import { fetchNeaBilling } from '@/lib/neaClient';
import { containsInsensitive } from "@/lib/db-provider";

export const preferredRegion = 'bom1'; // AWS Mumbai (closest region to Nepal)

export async function POST(request: Request) {
  try {
    let { location, sc_no, consumer_id, fromDate, toDate, billId } = await request.json().catch(() => ({}));

    if (!location || !sc_no || !consumer_id) {
      const session = await getAuthSession(request);
      if (session?.user?.id) {
        const neaBill = await prisma.bill.findFirst({
          where: {
            userId: session.user.id,
            ...(billId ? { id: billId } : {}),
            OR: [
              { type: "nea" },
              { provider: containsInsensitive("nea") },
              { name: containsInsensitive("nea") },
            ],
          },
        });
        if (neaBill?.credentials) {
          const creds = neaBill.credentials as any;
          location = location || creds.location || creds.counter;
          sc_no = sc_no || creds.sc_no || creds.scNo;
          consumer_id = consumer_id || creds.consumer_id || creds.consumerId;
        }
      }
    }

    if (!location || !sc_no || !consumer_id) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const today = new Date();
    // Use current date for To
    const defaultToDate = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;
    // Use Jan 1st of current year for From
    const defaultFromDate = `01/01/${today.getFullYear()}`;

    const finalFromDate = fromDate || defaultFromDate;
    const finalToDate = toDate || defaultToDate;

    const formData = new URLSearchParams();
    formData.append('NEA_location', location);
    formData.append('sc_no', sc_no);
    formData.append('consumer_id', consumer_id);
    formData.append('Fromdatepicker', finalFromDate);
    formData.append('Todatepicker', finalToDate);

    const response = await fetchNeaBilling(formData);

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch bill history from NEA' }, { status: response.status });
    }

    const html = await response.text();

    if (html.includes('No Record Found') || html.includes('Invalid Consumer')) {
      return NextResponse.json({ error: 'Invalid Consumer Details or No Record Found' }, { status: 404 });
    }

    // Extract table rows using regex
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let match;
    const history = [];

    while ((match = rowRegex.exec(html)) !== null) {
      const rowHtml = match[1];
      
      // Extract all <td> from the row
      const tdRegex = /<td[^>]*>(.*?)<\/td>/gi;
      const cells = [];
      let tdMatch;
      
      while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
        // Strip out HTML tags inside the cell (like strong, span, etc)
        const cellText = tdMatch[1].replace(/<[^>]*>?/gm, '').trim();
        cells.push(cellText);
      }

      // Check if this row is a valid data row (SNo is a number) and not an advance payment record
      if (cells.length >= 13 && /^\d+$/.test(cells[0])) {
        if (cells[1].trim() === 'PAY ADVANCE') {
          continue;
        }

        history.push({
          sno: cells[0],
          status: cells[1],
          billOf: cells[2],
          billDate: cells[3],
          consumedUnits: cells[4],
          billAmt: parseFloat(cells[5]) || 0,
          rebateOrPenalty: cells[6],
          rate: cells[7],
          payableAmount: parseFloat(cells[8]) || 0,
          paidAmount: parseFloat(cells[9]) || 0,
          merchant: cells[10],
          merchantTxnId: cells[11],
          paidDate: cells[12]
        });
      }
    }

    // Group PAID receipt rows and bill rows by transaction
    const finalHistory: any[] = [];
    const paidGroups = new Map();

    for (const row of history) {
      if (row.status === 'PAID' && (row.merchantTxnId || row.paidDate)) {
        const key = row.merchantTxnId || row.paidDate;
        if (!paidGroups.has(key)) {
          paidGroups.set(key, []);
        }
        paidGroups.get(key).push(row);
      } else {
        // UN-PAID rows (or rows without valid identifiers)
        finalHistory.push({ ...row, details: [row] });
      }
    }

    for (const [key, group] of paidGroups.entries()) {
      let combined: any = {
        sno: group[0].sno, // inherit the sno of the first row
        status: 'PAID',
        billOf: [],
        billDate: '',
        billAmt: 0,
        vatAmount: 0,
        payableAmount: 0,
        paidAmount: 0,
        merchant: '',
        merchantTxnId: '',
        paidDate: '',
        details: group
      };
      
      for (const row of group) {
        if (row.billAmt > 0) {
          combined.billAmt += row.billAmt;
          if (row.billOf === 'VAT' || row.billOf?.includes('VAT')) {
            combined.vatAmount += row.billAmt;
          }
        }
        if (row.payableAmount > 0) combined.payableAmount += row.payableAmount;
        if (row.paidAmount > 0) combined.paidAmount += row.paidAmount;
        
        if (row.billOf && row.billOf !== '-' && row.billOf.trim() !== '') {
          combined.billOf.push(row.billOf);
        }
        if (row.billDate && row.billDate !== '-' && row.billDate.trim() !== '' && !combined.billDate) {
          combined.billDate = row.billDate; // Pick the first valid billDate
        }
        if (row.merchant && row.merchant !== '-') combined.merchant = row.merchant;
        if (row.merchantTxnId && row.merchantTxnId !== '-') combined.merchantTxnId = row.merchantTxnId;
        if (row.paidDate && row.paidDate !== '-') combined.paidDate = row.paidDate;
      }
      
      // Combine bill titles, making sure VAT is appended at the end
      combined.billOf = combined.billOf.filter((b: string) => b !== 'VAT').join(', ') + 
                        (combined.billOf.includes('VAT') ? ' + VAT' : '');
      
      // Round to 2 decimals to prevent floating point errors
      combined.billAmt = Math.round(combined.billAmt * 100) / 100;
      combined.vatAmount = Math.round(combined.vatAmount * 100) / 100;
      combined.payableAmount = Math.round(combined.payableAmount * 100) / 100;
      combined.paidAmount = Math.round(combined.paidAmount * 100) / 100;

      finalHistory.push(combined);
    }

    // Robust multi-strategy Customer Name extractor
    let customerName = 'Unknown';
    const cleanTag = (str: string) => str.replace(/<[^>]*>?/gm, '').replace(/&nbsp;/gi, ' ').replace(/:/g, '').trim();

    const cellMatch = html.match(/(?:Customer|Consumer)\s*Name\s*:?[\s\S]*?<\/(?:td|th|span|div|b|strong)>\s*<(?:td|th|span|div|b|strong)[^>]*>([\s\S]*?)<\/(?:td|th|span|div|b|strong)>/i);
    if (cellMatch && cellMatch[1]) {
      const parsed = cleanTag(cellMatch[1]);
      if (parsed && !parsed.toLowerCase().includes('customer name') && !parsed.toLowerCase().includes('consumer name') && parsed.length > 1) {
        customerName = parsed;
      }
    }

    if (customerName === 'Unknown') {
      const inlineMatch = html.match(/(?:Customer|Consumer)\s*Name\s*:?\s*<\/[^>]+>\s*([^<\n\r]+)/i);
      if (inlineMatch && inlineMatch[1]) {
        const parsed = cleanTag(inlineMatch[1]);
        if (parsed && parsed.length > 1) customerName = parsed;
      }
    }

    return NextResponse.json({
      success: true,
      customerName,
      history: finalHistory.reverse(),
      fromDate: finalFromDate,
      toDate: finalToDate
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

