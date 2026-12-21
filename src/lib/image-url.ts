export interface NormalizedImageResult {
  url: string;
  isGoogleDrive: boolean;
  convertedFromDrive: boolean;
  fileId: string | null;
  error?: string;
}

export function extractGoogleDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/open\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/thumbnail\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i,
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/i,
  ];

  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Converts Google Drive sharing / view URLs into direct `lh3.googleusercontent.com/d/<ID>=w1200` CDN format
 * so aspect ratios stay intact and images render reliably with `referrerPolicy="no-referrer"`.
 */
export function normalizeProductImageUrl(raw: string): NormalizedImageResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      url: '',
      isGoogleDrive: false,
      convertedFromDrive: false,
      fileId: null,
      error: 'URL gambar kosong.',
    };
  }

  if (trimmed.startsWith('/')) {
    return {
      url: trimmed,
      isGoogleDrive: false,
      convertedFromDrive: false,
      fileId: null,
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return {
      url: '',
      isGoogleDrive: false,
      convertedFromDrive: false,
      fileId: null,
      error: 'Format protokol URL gambar tidak diizinkan.',
    };
  }

  const fileId = extractGoogleDriveFileId(trimmed);
  if (fileId) {
    const alreadyLh3 = /^https?:\/\/lh3\.googleusercontent\.com\/d\//i.test(trimmed);
    const sizeMatch = trimmed.match(/(=[ws]\d+[^&#\s]*)$/i);
    const suffix = sizeMatch?.[1] ?? '=w1200';
    return {
      url: `https://lh3.googleusercontent.com/d/${fileId}${suffix}`,
      isGoogleDrive: true,
      convertedFromDrive: !alreadyLh3,
      fileId,
    };
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return {
      url: '',
      isGoogleDrive: false,
      convertedFromDrive: false,
      fileId: null,
      error: 'URL harus diawali https://, http://, atau /images/...',
    };
  }

  return {
    url: trimmed,
    isGoogleDrive: false,
    convertedFromDrive: false,
    fileId: null,
  };
}
