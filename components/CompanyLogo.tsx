import Image from "next/image";
import { Building2, Wallet } from "lucide-react";

interface CompanyLogoProps {
  name: string;
  className?: string;
  width?: number;
  height?: number;
  image?: string;
}

const LOCAL_LOGOS: Record<string, string> = {
  // Digital Wallets / Gateways
  // Banks & Utilities
  
  // Commercial Banks
  'agricultural development bank limited (adbl)': '/logos/adbl.png',
  'adbl': '/logos/adbl.png',
  'citizens bank international limited (czbil)': '/logos/citizensbank.png',
  'citizens bank': '/logos/citizensbank.png',
  'czbil': '/logos/citizensbank.png',
  'everest bank limited (ebl)': '/logos/ebl.png',
  'everest bank': '/logos/ebl.png',
  'ebl': '/logos/ebl.png',
  'global ime bank limited (gbime)': '/logos/globalime.png',
  'global ime bank': '/logos/globalime.png',
  'gbime': '/logos/globalime.png',
  'himalayan bank limited (hbl)': '/logos/hbl.png',
  'himalayan bank': '/logos/hbl.png',
  'hbl': '/logos/hbl.png',
  'kumari bank limited (kbl)': '/logos/kumaribank.png',
  'kumari bank': '/logos/kumaribank.png',
  'kbl': '/logos/kumaribank.png',
  'laxmi sunrise bank limited (lsl)': '/logos/laxmisunrise.png',
  'laxmi sunrise bank': '/logos/laxmisunrise.png',
  'lsl': '/logos/laxmisunrise.png',
  'machhapuchchhre bank limited (mbl)': '/logos/machhapuchhrebank.png',
  'machhapuchhre bank': '/logos/machhapuchhrebank.png',
  'machhapuchchhre bank': '/logos/machhapuchhrebank.png',
  'mbl': '/logos/machhapuchhrebank.png',
  'nabil bank limited (nabil)': '/logos/nabilbank.png',
  'nabil bank': '/logos/nabilbank.png',
  'nabil': '/logos/nabilbank.png',
  'nepal bank limited (nbl)': '/logos/nbl.png',
  'nepal bank': '/logos/nbl.png',
  'nbl': '/logos/nbl.png',
  'nepal investment mega bank limited (nimb)': '/logos/nibl.png',
  'nepal investment mega bank': '/logos/nibl.png',
  'nimb': '/logos/nibl.png',
  'nibl': '/logos/nibl.png',
  'nepal sbi bank limited (sbi)': '/logos/nsbi.webp',
  'nepal sbi bank': '/logos/nsbi.webp',
  'sbi': '/logos/nsbi.webp',
  'nsbi': '/logos/nsbi.webp',
  'nic asia bank limited (nica)': '/logos/nicasia.png',
  'nic asia bank': '/logos/nicasia.png',
  'nica': '/logos/nicasia.png',
  'nmb bank limited (nmb)': '/logos/nmb.png',
  'nmb bank': '/logos/nmb.png',
  'nmb': '/logos/nmb.png',
  'prabhu bank limited (prvu)': '/logos/prabhubank.png',
  'prabhu bank': '/logos/prabhubank.png',
  'prvu': '/logos/prabhubank.png',
  'prime commercial bank limited (pcbl)': '/logos/primebank.png',
  'prime commercial bank': '/logos/primebank.png',
  'pcbl': '/logos/primebank.png',
  'rastriya banijya bank limited (rbbl)': '/logos/rbb.png',
  'rastriya banijya bank': '/logos/rbb.png',
  'rbbl': '/logos/rbb.png',
  'rbb': '/logos/rbb.png',
  'sanima bank limited (sanima)': '/logos/sanimabank.png',
  'sanima bank': '/logos/sanimabank.png',
  'sanima': '/logos/sanimabank.png',
  'siddhartha bank limited (sbl)': '/logos/siddharthabank.png',
  'siddhartha bank': '/logos/siddharthabank.png',
  'sbl': '/logos/siddharthabank.png',
  'standard chartered bank nepal limited (scb)': '/logos/scb.png',
  'standard chartered bank': '/logos/scb.png',
  'scb': '/logos/scb.png',
};

export function CompanyLogo({ name, className, width = 128, height = 128, image }: CompanyLogoProps) {
  const lowerName = name.toLowerCase().trim();
  const resolvedImage = image || LOCAL_LOGOS[lowerName];

  if (resolvedImage) {
    return (
      <Image
        src={resolvedImage}
        alt={`${name} logo`}
        width={width}
        height={height}
        className={className}
        unoptimized
      />
    );
  }

  return (
    <div 
      style={{ width, height }} 
      className={`flex items-center justify-center bg-zinc-100 dark:bg-zinc-800 rounded-lg text-zinc-400 dark:text-zinc-500 ${className ?? ""}`}
    >
      {lowerName === 'cash' ? (
        <Wallet className="w-1/2 h-1/2" />
      ) : (
        <Building2 className="w-1/2 h-1/2" />
      )}
    </div>
  );
}
