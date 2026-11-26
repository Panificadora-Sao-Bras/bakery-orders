/**
 * Reads a WhatsApp "export conversation" text file, entirely in the browser: the chat content
 * never goes to the server. Only what the admin classifies and confirms is sent (as a regular
 * import commit).
 *
 * Supported line formats:
 *   Android: `25/11/2026 14:30 - Name: text`
 *   iOS:     `[25/11/2026 14:30:05] Name: text`
 */

export type MediaKind = 'image' | 'sticker' | 'audio' | 'video' | 'document';

export interface ChatMedia {
  fileName: string;
  kind: MediaKind;
}

export interface ChatMessage {
  id: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  time: string;
  sender: string;
  text: string;
  media: ChatMedia | null;
}

const STAMP = String.raw`\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s(\d{1,2}:\d{2})(?::\d{2})?\]?\s(?:-\s)?`;
const MESSAGE_LINE = new RegExp(`^${STAMP}([^:]+?):\\s(.*)$`);
const SYSTEM_LINE = new RegExp(`^${STAMP}(.*)$`);

const INVISIBLE = /[‎‏‪-‮]/g;

const EXTENSION_KIND: Record<string, MediaKind> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'sticker',
  opus: 'audio',
  mp3: 'audio',
  m4a: 'audio',
  mp4: 'video',
  pdf: 'document',
};

// "IMG-2026-WA0001.jpg (arquivo anexado)" (Android) or "<anexado: 0001-PHOTO.jpg>" (iOS).
const ATTACHMENT = [
  /([^\s()<>:]+\.(?:jpg|jpeg|png|webp|opus|mp3|m4a|mp4|pdf))\s*\(arquivo anexado\)/i,
  /<anexado:\s*([^>]+\.(?:jpg|jpeg|png|webp|opus|mp3|m4a|mp4|pdf))>/i,
];

export function detectMedia(text: string): ChatMedia | null {
  for (const pattern of ATTACHMENT) {
    const match = text.match(pattern);
    if (match) {
      const fileName = match[1].trim();
      const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
      return { fileName, kind: EXTENSION_KIND[ext] ?? 'document' };
    }
  }
  return null;
}

function toIso(day: string, month: string, year: string): string {
  const y = year.length === 2 ? `20${year}` : year;
  return `${y}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

export function parseChat(raw: string): ChatMessage[] {
  const messages: ChatMessage[] = [];
  let current: ChatMessage | null = null;

  const flush = () => {
    if (current && current.text.trim()) messages.push(current);
    current = null;
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.replace(INVISIBLE, '');
    const m = line.match(MESSAGE_LINE);
    if (m) {
      flush();
      const text = m[6].trim();
      current = {
        id: `msg-${messages.length}`,
        date: toIso(m[1], m[2], m[3]),
        time: m[4],
        sender: m[5].trim(),
        text,
        media: detectMedia(text),
      };
      continue;
    }
    if (SYSTEM_LINE.test(line)) {
      // "Messages are end-to-end encrypted", someone joined... not a message.
      flush();
      continue;
    }
    if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
      current.media ??= detectMedia(current.text);
    }
  }
  flush();

  // Stable ids after dropping empty messages.
  return messages.map((msg, i) => ({ ...msg, id: `msg-${i}` }));
}

const MEDIA_EXTENSIONS = new Set(Object.keys(EXTENSION_KIND));

/** From the picked folder: the chat .txt and the attached media by file name. */
export function readChatFolder(files: FileList): { chat: File | null; media: Map<string, File> } {
  let chat: File | null = null;
  const media = new Map<string, File>();
  for (const file of Array.from(files)) {
    const base = file.name.split('/').pop() ?? file.name;
    const ext = base.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'txt' && !chat) chat = file;
    else if (MEDIA_EXTENSIONS.has(ext)) media.set(base, file);
  }
  return { chat, media };
}
