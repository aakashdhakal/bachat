import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth-helpers";
import { NextResponse } from 'next/server';
import { fetchNeaBilling } from '@/lib/neaClient';
import { containsInsensitive } from "@/lib/db-provider";

export const preferredRegion = 'bom1'; // AWS Mumbai (closest region to Nepal)

export async function POST(request: Request) {
  try {
    let { location, sc_no, consumer_id, billId } = await request.json().catch(() => ({}));

    if (!location || !sc_no || !consumer_id) {
      const session = await getAuthSession(request);
      if (session?.user?.id) {
        const neaBill = billId
          ? await prisma.bill.findFirst({ where: { id: billId, userId: session.user.id } })
          : await prisma.bill.findFirst({
              where: {
                userId: session.user.id,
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
    // Use current date for To and From
    const formattedDate = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;

    const formData = new URLSearchParams();
    formData.append('NEA_location', location);
    formData.append('sc_no', sc_no);
    formData.append('consumer_id', consumer_id);
    formData.append('Fromdatepicker', formattedDate);
    formData.append('Todatepicker', formattedDate);

    const response = await fetchNeaBilling(formData);

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch bill from NEA' }, { status: response.status });
    }

    const html = await response.text();

    // Robust multi-strategy Customer Name extractor
    let customerName = 'Unknown';
    const cleanTag = (str: string) => str.replace(/<[^>]*>?/gm, '').replace(/&nbsp;/gi, ' ').replace(/:/g, '').trim();

    // Strategy 1: Table cell or container following Customer/Consumer Name
    const cellMatch = html.match(/(?:Customer|Consumer)\s*Name\s*:?[\s\S]*?<\/(?:td|th|span|div|b|strong)>\s*<(?:td|th|span|div|b|strong)[^>]*>([\s\S]*?)<\/(?:td|th|span|div|b|strong)>/i);
    if (cellMatch && cellMatch[1]) {
      const parsed = cleanTag(cellMatch[1]);
      if (parsed && !parsed.toLowerCase().includes('customer name') && !parsed.toLowerCase().includes('consumer name') && parsed.length > 1) {
        customerName = parsed;
      }
    }

    // Strategy 2: Direct text following "Customer Name :"
    if (customerName === 'Unknown') {
      const inlineMatch = html.match(/(?:Customer|Consumer)\s*Name\s*:?\s*<\/[^>]+>\s*([^<\n\r]+)/i);
      if (inlineMatch && inlineMatch[1]) {
        const parsed = cleanTag(inlineMatch[1]);
        if (parsed && parsed.length > 1) customerName = parsed;
      }
    }

    // Strategy 3: Loose text pattern "Customer Name: <VALUE>"
    if (customerName === 'Unknown') {
      const looseMatch = html.match(/(?:Customer|Consumer)\s*Name[\s\S]{0,50}?:?\s*([A-Za-z0-9\s\.\-_]{3,60})/i);
      if (looseMatch && looseMatch[1]) {
        const parsed = cleanTag(looseMatch[1]);
        if (parsed && parsed.length > 1 && !parsed.toLowerCase().includes('sc no') && !parsed.toLowerCase().includes('consumer id')) {
          customerName = parsed;
        }
      }
    }

    let totalBillAmount = 0;
    let payableAmount = 0;
    let lastPaidAmount = 0;

    const rows = html.split('<tr');
    let foundUnpaidTotal = false;

    // The table lists transactions top-to-bottom, so the latest state is at the bottom.
    for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i].includes('TOTAL') && !rows[i].includes('PAY ADVANCE')) {
            const isUnpaid = rows[i].includes('UN-PAID') || rows[i].includes('UNPAID');
            const cells = rows[i].match(/<td[^>]*>(.*?)<\/td>/gi);
            
            if (cells && cells.length >= 10) {
                const billAmtStr = cells[5].replace(/<[^>]*>?/gm, '').trim();
                const payableAmtStr = cells[8].replace(/<[^>]*>?/gm, '').trim();
                const paidAmtStr = cells[9].replace(/<[^>]*>?/gm, '').trim();
                
                totalBillAmount = parseFloat(billAmtStr) || 0;
                
                if (isUnpaid) {
                    payableAmount = parseFloat(payableAmtStr) || 0;
                    lastPaidAmount = 0;
                } else {
                    payableAmount = 0;
                    lastPaidAmount = parseFloat(paidAmtStr) || parseFloat(payableAmtStr) || 0;
                }
                
                break; // The bottom-most TOTAL is the latest state. Stop immediately.
            }
        }
    }

    // Checking if there is a "No record found" or similar error in HTML
    if (html.includes('No Record Found') || html.includes('Invalid Consumer')) {
      return NextResponse.json({ error: 'Invalid Consumer Details or No Record Found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      customerName,
      totalBillAmount,
      payableAmount,
      lastPaidAmount,
      date: formattedDate,
      sc_no,
      consumer_id
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

