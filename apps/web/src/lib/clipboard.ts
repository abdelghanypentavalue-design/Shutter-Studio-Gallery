import { toast } from '@/stores/toast';

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy method
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function copyLinkWithFeedback(url?: string): Promise<void> {
  const link = url || window.location.href;
  const ok = await copyToClipboard(link);
  if (ok) {
    toast.success('Link copied!', link);
  } else {
    toast.error('Copy failed', 'Please copy the link manually.');
  }
}
