/** Saves a file made on the page. Gives false when the person cancelled. */
export async function saveFile(name: string, data: Blob): Promise<boolean> {
  if (import.meta.env.MODE === 'claude') {
    const downloads = await window.claude?.use?.('downloads');
    if (!downloads) throw new Error('unavailable');
    try { await downloads.save({ filename: name, data }); return true; } catch (e) { if ((e as { code?: string }).code === 'declined') return false; throw e; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
const asFile = (name: string, data: Blob) => new File([data], name, { type: data.type });
export const canShare = () => { try { return import.meta.env.MODE !== 'claude' && /Android|iPhone|iPad/.test(navigator.userAgent) && !!navigator.canShare?.({ files: [asFile('a.pdf', new Blob(['a'], { type: 'application/pdf' }))] }); } catch { return false; } };
/** Opens the phone's share sheet. Gives false when the person closed it. */
export async function shareFile(name: string, data: Blob) {
  try { await navigator.share({ files: [asFile(name, data)] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; throw e; }
}
