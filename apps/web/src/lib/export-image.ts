import { toBlob } from 'html-to-image';

/** Renders a DOM node as a crisp PNG (2x) on a white background, ready for WhatsApp. */
export async function nodeToPng(node: HTMLElement): Promise<Blob> {
  // Make sure web fonts are loaded, or the image falls back to a default font.
  await document.fonts?.ready;
  const blob = await toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true });
  if (!blob) throw new Error('Não foi possível gerar a imagem');
  return blob;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** "Mercadinho Bom Preço" -> "mercadinho-bom-preco" */
export const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
