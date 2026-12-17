import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Convert paise (integer) to formatted Rupees (e.g. ₹450 or ₹450.50)
export function formatCurrency(paise: number | null | undefined): string {
  if (paise == null || isNaN(paise)) return '₹0';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

// Convert rupees input to paise integer
export function toPaise(rupees: number | string): number {
  const val = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(val)) return 0;
  return Math.round(val * 100);
}

// Convert paise to rupees number
export function fromPaise(paise: number | null | undefined): number {
  if (paise == null || isNaN(paise)) return 0;
  return paise / 100;
}

// Clean and standardize phone number for WhatsApp direct link
// Handles Indian 10-digit numbers (adds 91), strips spaces, dashes, +
export function cleanWhatsAppPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digitsOnly = phone.replace(/\D/g, '');
  if (!digitsOnly) return '';

  // 10 digits standard mobile (e.g. India 9876543210 -> 919876543210)
  if (digitsOnly.length === 10) {
    return `91${digitsOnly}`;
  }
  // 11 digits starting with 0 (e.g. 09876543210 -> 919876543210)
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return `91${digitsOnly.slice(1)}`;
  }
  // Already has country code
  return digitsOnly;
}

// Generate direct WhatsApp chat URL
export function generateWhatsAppUrl({
  phone,
  message,
}: {
  phone?: string | null;
  message: string;
}): string {
  const cleanPhone = cleanWhatsAppPhone(phone);
  const encodedMsg = encodeURIComponent(message);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
  }
  return `https://api.whatsapp.com/send?text=${encodedMsg}`;
}

// Bare UPI app launcher URL (opens installed UPI apps without deep-link payment params)
export const UPI_APP_OPEN_URL = 'upi://pay';

// Get QR Code Image URL for sharing web links (not for UPI payments)
export function getQrCodeImageUrl(data: string, size = 250): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

// Resize and compress an uploaded QR code image into a DB-safe data URL
export async function compressQrImageToDataUrl(file: File, maxDim = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize canvas.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // WebP/JPEG at 0.88 quality keeps QR edges razor sharp and size small (~20-60KB)
        const dataUrl = canvas.toDataURL('image/webp', 0.88);
        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// Download a QR image (data URL or remote URL) cleanly
export async function downloadQrImage(
  imageUrl: string,
  filename = 'splitbill-upi-qr.png'
): Promise<void> {
  if (!imageUrl) return;

  if (imageUrl.startsWith('data:')) {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  } catch {
    window.open(imageUrl, '_blank');
  }
}
