/** The "--- HẾT ---" line that closes the questions (also where new AI questions stop being appended). */
export const END_LINE = /^[-–—_.*\s]*hết[-–—_.*\s]*$/iu
/** An answer key / marking scheme heading: like the end line, nothing after it belongs to the questions. */
export const TAIL_HEADING = /^(?:bảng\s+)?(?:đáp án|thang điểm|hướng dẫn chấm|lời giải|hướng dẫn giải)/iu
/** The lead the sheet writes over a passage that has none of its own ("… trả lời câu 1–3", "… các câu hỏi sau"). */
export const DEFAULT_LEAD = /^Dựa vào thông tin dưới đây để trả lời (?:câu \d{1,3}(?:–\d{1,3})?|các câu hỏi sau)$/u
/** A question's first line, "Câu 12." or "Câu 12:", with its number. */
export const QUESTION_LINE = /^\s*Câu\s+(\d{1,3})\s*[.:]/u
