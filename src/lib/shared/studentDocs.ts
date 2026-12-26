// Which papers a student needs, and which files we accept. Shared by the student portal's function, page and tests.

export const STUDENT_DOCS = [
  "passport", "personal_photo", "high_school_certificate", "high_school_transcript", "bachelor_certificate", "bachelor_transcript",
  "master_certificate", "master_transcript", "language_certificate", "payment_receipt", "other",
] as const;
export type StudentDoc = typeof STUDENT_DOCS[number];

export const DOC_CATEGORY: Record<StudentDoc, string> = {
  passport: "identity", personal_photo: "identity", high_school_certificate: "academic", high_school_transcript: "academic", bachelor_certificate: "academic",
  bachelor_transcript: "academic", master_certificate: "academic", master_transcript: "academic", language_certificate: "language", payment_receipt: "financial", other: "other",
};

/** The papers a degree asks for. The team can add others to one student's file. */
export function neededDocs(degrees: Array<string | null | undefined>): StudentDoc[] {
  const text = degrees.join(" "), out: StudentDoc[] = ["passport", "personal_photo"];
  if (/دكتوراه|phd|doctor/i.test(text)) return [...out, "bachelor_certificate", "bachelor_transcript", "master_certificate", "master_transcript"];
  if (/ماجستير|master/i.test(text)) return [...out, "bachelor_certificate", "bachelor_transcript"];
  return [...out, "high_school_certificate", "high_school_transcript"];
}

export const MAX_FILE = 15 * 1024 * 1024;
/** The kind of a file by its first bytes, not by its name. Null = not a picture or a PDF. */
export function fileKind(b: Uint8Array): { ext: string; mime: string } | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46)) return { ext: "pdf", mime: "application/pdf" };
  if (at(0, 0xff, 0xd8, 0xff)) return { ext: "jpg", mime: "image/jpeg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return { ext: "png", mime: "image/png" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { ext: "webp", mime: "image/webp" };
  if (at(4, 0x66, 0x74, 0x79, 0x70) && /^(?:heic|heix|heif|mif1|msf1|hevc)$/.test(String.fromCharCode(...b.slice(8, 12)))) return { ext: "heic", mime: "image/heic" };
  return null;
}
