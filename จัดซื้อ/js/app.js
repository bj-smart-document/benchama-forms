/* =====================================================================
   แบบขออนุมัติจัดซื้อ-จ้าง ปีงบ 2569 / 2570  —  โรงเรียนเบญจมราชูทิศ จังหวัดจันทบุรี

   หลักการ: ไม่วาดแบบฟอร์มขึ้นใหม่ แต่เปิด "PDF เปล่าต้นฉบับ" (templates/purchase_blank.pdf)
   แล้วเขียนข้อความทับลงบนเส้นจุด ณ พิกัดที่วัดจากต้นฉบับ  ->  ฟอร์มตรงต้นฉบับ 100%
   พิกัด/กฎทั้งหมดย้ายมาจาก purchase_pdf.py (ระบบเดิม) ห้ามแก้ถ้ายังไม่ได้วัดใหม่

   ระบบพิกัด: หน่วย pt, จุดเริ่มซ้ายบน, y เพิ่มลงล่าง (= baseline ของตัวอักษรต้นฉบับ)
   pdf-lib ใช้จุดเริ่มซ้ายล่าง จึงแปลงด้วย  yPdf = PAGE_H - y  ในคลาส PageDrawer
   ===================================================================== */

const { PDFDocument, rgb } = PDFLib;

/* ---------------------------------------------------------------------
   ส่วนที่ 1 : ค่าคงที่ (วัดจาก PDF เปล่าต้นฉบับ)
   --------------------------------------------------------------------- */
const PAGE_H = 841.92;
const SIZE = 16.0; // ตัวอย่างจริงใช้ 16pt ทุกช่อง
const SMALL = 16.0;
const MIN_SIZE = 14.0; // ย่อได้ต่ำสุด 14pt ห้ามเล็กกว่านี้
const ASCENDER = 0.85; // TH SarabunPSK v1.1 (hhea)
const DESCENDER = -0.25;
const MAX_ITEMS = 29; // จำนวนแถวว่างในตารางหน้า 2

const MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];
const MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

// กล่องกาเครื่องหมาย: [x0, y0, x1, y1, ชนิด]  (กรอบหมึกจริงของสัญลักษณ์)
// "box" = สี่เหลี่ยม (กา √) , "circle" = วงกลม (ระบายจุดดำ)
const BOX_SUBJECT = {
  ซื้อ: [158.7, 124.5, 170.4, 136.2, "box"],
  วัสดุ: [212.2, 126.7, 221.0, 136.3, "circle"],
  ครุภัณฑ์: [266.0, 126.7, 274.8, 136.3, "circle"],
  จ้าง: [374.7, 124.5, 386.4, 136.2, "box"],
};
const BOX_SUBJECT2 = {
  // กา ซื้อ/จ้าง ซ้ำในบรรทัด "ด้วยฝ่าย..."
  ซื้อ: [494.1, 199.4, 505.9, 211.1, "box"],
  จ้าง: [531.3, 199.4, 543.1, 211.1, "box"],
};
const BOX_KIND = {
  กิจกรรม: [158.7, 145.5, 170.4, 157.2, "box"],
  ไปราชการ: [374.7, 145.5, 386.4, 157.2, "box"],
};
const KIND_DATE_DOTS = {
  กิจกรรม: [245.6, 157.1, 344.3],
  ไปราชการ: [459.8, 157.1, 563.1],
};
const BOX_FUND = {
  อุดหนุนฯ: [141.2, 283.3, 153.0, 295.0, "box"],
  กิจกรรมพัฒนาคุณภาพผู้เรียน: [206.0, 283.3, 217.7, 295.0, "box"],
  รายได้สถานศึกษา: [357.7, 283.3, 369.4, 295.0, "box"],
  รายได้ห้องเรียนพิเศษ: [459.4, 283.3, 471.2, 295.0, "box"],
};
const BOX_EXCEPTION = {
  เงินบริจาคฯ: [274.0, 346.2, 285.8, 357.9, "box"],
  เหลือจ่ายรายได้สถานศึกษา: [421.0, 346.2, 432.7, 357.9, "box"],
  อื่นๆ: [50.7, 367.1, 62.4, 378.8, "box"],
};
const EXCEPTION_OTHER_DOTS = [86.8, 378.65, 287.4];

// เส้นจุด: [x0, baseline, x1]
const DOTS = {
  memo_date: [240.0, 114.6, 565.9],
  dept: [120.4, 210.98, 217.1],
  subject_group: [278.6, 210.98, 367.8],
  item_count: [227.7, 231.98, 279.5],
  total_amount: [352.0, 231.98, 439.6],
  reason_1: [167.1, 252.89, 566.3],
  reason_2: [49.6, 273.89, 566.0],
  plan_no: [59.0, 315.77, 93.1],
  project_name_1: [359.3, 315.77, 566.7],
  project_name_2: [49.6, 336.77, 566.0],
  allocated: [121.6, 399.67, 240.5],
  remaining_prev: [392.4, 399.67, 490.0],
  withdraw_now: [88.5, 420.67, 241.6],
  remaining_after: [346.4, 420.67, 491.6],
  need_day: [388.5, 441.55, 424.8],
  need_month: [447.1, 441.55, 509.4],
  need_year: [525.4, 441.55, 567.0],
};

// ชื่อในวงเล็บใต้ "ลงชื่อ": [x วงเล็บซ้าย, baseline, x วงเล็บขวา]
const SIGN_NAMES = {
  requester_name: [76.98, 522.43, 188.38],
  supply_name: [257.0, 522.43, 367.89],
  head_name: [443.89, 522.43, 554.83],
};

// บรรทัด "ด้วยฝ่าย......งาน/กลุ่มสาระ......" — อนุญาตให้ขยับเฉพาะ 2 กลุ่มสาระที่ชื่อยาวเกินช่อง
const SHIFT_ALLOWED_GROUPS = new Set([
  "วิทยาศาสตร์และเทคโนโลยี",
  "สังคมศึกษา ศาสนาและวัฒนธรรม",
]);
const DEPT_LINE = {
  baseline: 210.98,
  size: 15.96,
  margin_x: 49.56,
  label1: "ด้วยฝ่าย",
  label1_x: 85.58,
  dept_dots: [120.38, 217.11],
  label2: "งาน/กลุ่มสาระ",
  label2_x: 217.25,
  group_dots: [278.58, 367.77],
};

// ตารางหน้า 2
const TABLE_V = [55.0, 76.3, 296.0, 366.9, 444.9, 501.6, 558.4];
const TABLE_ROW_TOP0 = 96.3;
const TABLE_ROW_H = 21.5;
const TABLE_TOTAL_DOTS = [447.9, 733.0, 496.6];

/* ---------------------------------------------------------------------
   ส่วนที่ 2 : ตัวช่วยข้อความ / ตัวเลข / วันที่
   --------------------------------------------------------------------- */
class FitError extends Error {}

const clean = (v) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
const thaiDigits = (s) =>
  String(s ?? "").replace(/[๐-๙]/g, (d) => "๐๑๒๓๔๕๖๗๘๙".indexOf(d));

// "3,500" / "๓,๕๐๐" / "3,500 บาท" -> 3500 ; ว่าง -> null ; ผิดรูปแบบ -> NaN
function parseMoney(text) {
  const t = thaiDigits(text).replace(/,/g, "").replace("บาท", "").trim();
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

// 90000 -> "90,000" ; 3740.5 -> "3,740.50"
function fmtMoney(v) {
  const s = Number(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return s.endsWith(".00") ? s.slice(0, -3) : s;
}

// ตัวเลขนำหน้าของช่องจำนวน เช่น "3 คัน" -> 3
function numPrefix(qty) {
  const m = thaiDigits(qty)
    .replace(/,/g, "")
    .match(/^\s*(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}

// "2026-03-06" -> {d, m, y(พ.ศ.)}
function parseDate(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  let y = +m[1];
  if (y < 2400) y += 543;
  return { d: +m[3], m: +m[2], y };
}
// วันนี้ตามเวลาเครื่อง (ไม่ใช้ toISOString เพราะเป็นเวลา UTC)
function todayIso() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const thaiFullDate = (p) => (p ? `${p.d} ${MONTHS[p.m - 1]} ${p.y}` : "");
const thaiShortDate = (p) =>
  p ? `${p.d} ${MONTHS_SHORT[p.m - 1]} ${p.y}` : "";

// ฟอร์มพิมพ์คำว่า "เพื่อ" ไว้แล้ว ถ้าผู้กรอกพิมพ์ "เพื่อ..." มาด้วยจะซ้ำ -> ตัดออก (แต่ไม่ตัด "เพื่อน...")
const REASON_PREFIX = /^\s*เพื่อ(?!น(?![ะาำิีึืุูั็่้๊๋]))\s*/;

/* ---------------------------------------------------------------------
   ส่วนที่ 3 : ตัดบรรทัดภาษาไทยไม่ให้ขาดกลางพยางค์
   --------------------------------------------------------------------- */
const LEAD_VOWELS = "เแโใไ";
const ATTACHED = "ะาำิีึืุูั็่้๊๋์ํฺๅ";

function breakRank(text, i) {
  const a = text[i - 1],
    b = text[i];
  if (ATTACHED.includes(b) || LEAD_VOWELS.includes(a)) return 0;
  if (a === " " || b === " ") return 3;
  if (LEAD_VOWELS.includes(b) || "ะำ์ๆ".includes(a) || b === "(") return 2;
  return 1;
}

function splitTwoLines(text, w1, font, size) {
  if (font.widthOfTextAtSize(text, size) <= w1) return [text, ""];
  const fit = [];
  for (let i = 1; i < text.length; i++) {
    if (font.widthOfTextAtSize(text.slice(0, i), size) <= w1) fit.push(i);
  }
  if (!fit.length) return ["", text];
  const maxI = fit[fit.length - 1];
  let best = null;
  for (const rank of [3, 2, 1]) {
    const cands = fit.filter(
      (i) => breakRank(text, i) === rank && i >= maxI * 0.6,
    );
    if (cands.length) {
      best = cands[cands.length - 1];
      break;
    }
  }
  if (best === null) best = maxI;
  return [text.slice(0, best).trimEnd(), text.slice(best).trimStart()];
}

/* ---------------------------------------------------------------------
   ส่วนที่ 4 : ตัววาดลงหน้า PDF (หรือ "ลองวาด" เพื่อตรวจความยาวข้อความ)
   --------------------------------------------------------------------- */
class PageDrawer {
  constructor(page, font) {
    this.page = page;
    this.font = font;
  }
  rectWhite(x0, top, x1, bottom) {
    this.page?.drawRectangle({
      x: x0,
      y: PAGE_H - bottom,
      width: x1 - x0,
      height: bottom - top,
      color: rgb(1, 1, 1),
    });
  }
  text(x, baseline, str, size) {
    this.page?.drawText(str, {
      x,
      y: PAGE_H - baseline,
      size,
      font: this.font,
      color: rgb(0, 0, 0),
    });
  }
  line(x0, y0, x1, y1, thickness) {
    this.page?.drawLine({
      start: { x: x0, y: PAGE_H - y0 },
      end: { x: x1, y: PAGE_H - y1 },
      thickness,
      color: rgb(0, 0, 0),
    });
  }
  dot(cx, cy, r) {
    this.page?.drawCircle({
      x: cx,
      y: PAGE_H - cy,
      size: r,
      color: rgb(0, 0, 0),
    });
  }
}

function fitSize(text, maxW, font, size, minSize) {
  if (!text || !maxW) return size;
  if (font.widthOfTextAtSize(text, size) <= maxW) return size;
  let s = size;
  while (s >= minSize && font.widthOfTextAtSize(text, s) > maxW) s -= 0.25;
  if (font.widthOfTextAtSize(text, s) <= maxW) return s;
  throw new FitError(text);
}

/** เขียนข้อความบนเส้นจุด x0..x1
 *  center: วางกลางเส้นจุด  |  lead: เว้นจุดนำหน้าเป็นสัดส่วนของที่ว่าง  |  ไม่ระบุ: ชิดซ้าย */
function drawOnDots(
  pd,
  text,
  x0,
  y,
  x1,
  { size = SIZE, center = false, lead = null, minSize = MIN_SIZE } = {},
) {
  text = clean(text);
  if (!text) return;
  const font = pd.font;
  const maxW = x1 - x0 - 2;
  const sz = fitSize(text, maxW, font, size, minSize);
  const w = font.widthOfTextAtSize(text, sz);
  const slack = maxW - w;
  let x, maskX0;
  if (center) {
    x = x0 + 2 + slack / 2;
    maskX0 = x - 1;
  } else if (lead !== null) {
    x = x0 + 2 + slack * lead;
    maskX0 = x - 1;
  } else {
    x = x0 + 2;
    maskX0 = x0 + 0.2;
  }
  const top = y - ASCENDER * sz - 1.0;
  const bottom = y - DESCENDER * sz + 1.0;
  pd.rectWhite(maskX0, top, x + w + 1, bottom); // บังจุดใต้ข้อความ
  pd.text(x, y, text, sz);
}

function drawDotsField(pd, text, key, opts) {
  const [x0, y, x1] = DOTS[key];
  drawOnDots(pd, text, x0, y, x1, opts);
}

function drawTwoLineField(pd, text, key1, key2) {
  text = clean(text);
  if (!text) return;
  const [x0, , x1] = DOTS[key1];
  const [l1, rest] = splitTwoLines(text, x1 - x0 - 2, pd.font, SIZE);
  drawDotsField(pd, l1, key1);
  if (rest) drawDotsField(pd, rest, key2);
}

function dotsString(font, width, size) {
  const n = Math.floor(width / font.widthOfTextAtSize(".", size));
  return ".".repeat(Math.max(n, 0));
}

function drawDeptLine(pd, dept, group) {
  const L = DEPT_LINE,
    font = pd.font;
  const y = L.baseline,
    fs = L.size;
  const [gx0, gx1] = L.group_dots;
  const normalW = gx1 - gx0 - 2;
  if (
    !group ||
    font.widthOfTextAtSize(group, MIN_SIZE) <= normalW ||
    !SHIFT_ALLOWED_GROUPS.has(group)
  ) {
    drawDotsField(pd, dept, "dept");
    drawDotsField(pd, group, "subject_group");
    return;
  }
  // เลื่อน "ด้วยฝ่าย......งาน/กลุ่มสาระ" ชิดซ้าย แล้วขยายช่องกลุ่มสาระ (ไม่แตะข้อความหลังช่อง)
  const shift = L.label1_x - L.margin_x;
  const gap = 3.0;
  const [dx0, dx1] = L.dept_dots;
  const need = font.widthOfTextAtSize(group, SIZE) + 2 + gap;
  let take = Math.max(0, need - (normalW + 2 + shift));
  const minTake = Math.max(
    0,
    font.widthOfTextAtSize(group, MIN_SIZE) + 2 + gap - (normalW + 2 + shift),
  );
  const deptRoom = dept
    ? dx1 - dx0 - 2 - gap - font.widthOfTextAtSize(dept, MIN_SIZE)
    : dx1 - dx0 - 2 - 30;
  take = Math.min(take, Math.max(deptRoom, minTake));
  if (take > deptRoom + 1e-6) throw new FitError(dept + group);

  const l1x = L.margin_x;
  const ndx0 = dx0 - shift;
  const ndx1 = dx1 - shift - take;
  const l2x = ndx1 + (L.label2_x - dx1);
  const ngx0 = l2x + (gx0 - L.label2_x);

  const top = y - ASCENDER * fs - 1.0;
  const bottom = y - DESCENDER * fs + 1.0;
  pd.rectWhite(L.label1_x - 0.5, top, gx1 + 0.1, bottom);
  for (const [x, t] of [
    [l1x, L.label1],
    [ndx0, dotsString(font, ndx1 - ndx0, fs)],
    [l2x, L.label2],
    [ngx0, dotsString(font, gx1 - ngx0, fs)],
  ]) {
    pd.text(x, y, t, fs);
  }
  drawOnDots(pd, dept, ndx0, y, ndx1 - gap);
  drawOnDots(pd, group, ngx0, y, gx1 - gap);
}

function markBox(pd, box) {
  const [x0, y0, x1, y1, kind] = box;
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  if (kind === "circle") {
    pd.dot(cx, cy, (Math.min(x1 - x0, y1 - y0) / 2) * 0.55);
  } else {
    const pad = (x1 - x0) * 0.22;
    pd.line(x0 + pad, cy, cx - 1, y1 - pad * 0.6, 1.4);
    pd.line(cx - 1, y1 - pad * 0.6, x1 - pad * 0.3, y0 + pad * 0.3, 1.4);
  }
}

function drawSignName(pd, text, x0, y, x1) {
  text = clean(text);
  if (!text) return;
  const sz = fitSize(text, x1 - x0 - 4, pd.font, SIZE, MIN_SIZE);
  const w = pd.font.widthOfTextAtSize(text, sz);
  const top = y - ASCENDER * SIZE - 1.0;
  const bottom = y - DESCENDER * SIZE + 1.0;
  pd.rectWhite(x0 + 0.3, top, x1 - 0.3, bottom); // ลบจุดในวงเล็บ
  pd.text(x0 + (x1 - x0 - w) / 2, y, text, sz);
}

function drawCell(
  pd,
  text,
  x0,
  x1,
  baseline,
  align = "left",
  size = SMALL,
  pad = 2.0,
) {
  text = clean(text);
  if (!text) return;
  const sz = fitSize(text, x1 - x0 - pad, pd.font, size, MIN_SIZE);
  const w = pd.font.widthOfTextAtSize(text, sz);
  const x =
    align === "center"
      ? x0 + (x1 - x0 - w) / 2
      : align === "right"
        ? x1 - w
        : x0;
  pd.text(x, baseline, text, sz);
}

/* ---------------------------------------------------------------------
   ส่วนที่ 5 : อ่านฟอร์ม + ตรวจข้อมูล 
   --------------------------------------------------------------------- */
const form = document.getElementById("form");
const itemsBox = document.getElementById("items");
const val = (name) => clean(form.elements[name]?.value);
const radio = (name) =>
  clean(form.querySelector(`input[name="${name}"]:checked`)?.value);

function readItems() {
  return [...itemsBox.querySelectorAll(".item")]
    .map((el) => {
      const g = (k) => clean(el.querySelector(`[data-k="${k}"]`).value);
      return {
        name: g("name"),
        qty: g("qty"),
        price: g("price"),
        total: g("total"),
        note: g("note"),
      };
    })
    .filter((r) => Object.values(r).some(Boolean));
}

function validate() {
  const errs = [];
  const data = {};

  data.memo_date = parseDate(val("memo_date")) || parseDate(todayIso());
  data.form_year = FORM_YEARS[val("form_year")] ? val("form_year") : "2570";

  data.subject = radio("subject");
  if (!["ซื้อ", "จ้าง"].includes(data.subject))
    errs.push("เลือกเรื่อง: ขอซื้อ หรือ ขอจ้าง");
  const material = radio("material");
  if (data.subject === "ซื้อ" && !["วัสดุ", "ครุภัณฑ์"].includes(material))
    errs.push("ขอซื้อ: เลือกว่าเป็น วัสดุ หรือ ครุภัณฑ์");
  data.material = data.subject === "ซื้อ" ? material : null;

  const kind = radio("activity_kind");
  data.activity_kind = ["กิจกรรม", "ไปราชการ"].includes(kind) ? kind : null;
  data.activity_date = data.activity_kind
    ? thaiShortDate(parseDate(val("activity_date")))
    : "";
  if (data.activity_kind && !data.activity_date)
    errs.push(
      `เลือก "${data.activity_kind}" แล้ว กรุณาระบุวันที่${data.activity_kind}`,
    );

  data.dept = val("dept") === "__other__" ? val("dept_other") : val("dept");
  data.subject_group =
    val("subject_group") === "__other__"
      ? val("group_other")
      : val("subject_group");
  if (!data.dept)
    errs.push('เลือกฝ่าย (ถ้าไม่มีในรายการ เลือก "อื่นๆ" แล้วพิมพ์)');
  if (!data.subject_group)
    errs.push('เลือกงาน/กลุ่มสาระ (ถ้าไม่มีในรายการ เลือก "อื่นๆ" แล้วพิมพ์)');

  data.reason = val("reason").replace(REASON_PREFIX, "");
  if (!data.reason) errs.push("กรอกเหตุผลความจำเป็น (เพื่อ...)");

  const exc = radio("exception");
  data.exception = BOX_EXCEPTION[exc] ? exc : null;
  data.exception_note = data.exception === "อื่นๆ" ? val("exception_note") : "";
  if (data.exception === "อื่นๆ" && !data.exception_note)
    errs.push('แหล่งเงิน "อื่นๆ": ระบุว่าเป็นเงินอะไร');
  const fund = radio("fund");
  data.fund = BOX_FUND[fund] ? fund : null;
  if (!data.fund && !data.exception) errs.push("เลือกแหล่งเงินที่เบิกจ่าย");
  data.plan_no = val("plan_no");
  data.project_name = val("project_name");
  if (!data.exception) {
    if (!data.plan_no) errs.push("กรอกเลขที่ (ข้อมูลตามแผนปฏิบัติการ)");
    if (!data.project_name) errs.push("กรอกชื่อกิจกรรม/โครงการ");
  }

  // รายการ / ยอดเงิน
  data.mode = radio("table_mode") || "table";
  const items = [];
  let total = 0,
    count = 0;
  if (data.mode === "quote") {
    if (!document.getElementById("quoteFiles").files.length)
      errs.push('แนบไฟล์ใบเสนอราคา (หรือเลือก "กรอกรายการเอง")');
    const qc = parseInt(thaiDigits(val("quote_count")) || "0", 10);
    if (!(qc >= 1)) errs.push("กรอกจำนวนรายการในใบเสนอราคา (ตัวเลข)");
    const qt = parseMoney(val("quote_total"));
    if (!qt) errs.push("กรอกยอดรวมตามใบเสนอราคา (ตัวเลข เช่น 3,740)");
    count = qc >= 1 ? qc : 0;
    total = qt > 0 ? qt : 0;
  } else {
    const rows = readItems();
    if (!rows.length)
      errs.push("เพิ่มรายการที่ขอซื้อ/ขอจ้างอย่างน้อย 1 รายการ");
    if (rows.length > MAX_ITEMS)
      errs.push(
        `รายการเกิน ${MAX_ITEMS} รายการ (ตารางในแบบฟอร์มมี ${MAX_ITEMS} แถว) — ให้แนบใบเสนอราคาแทน`,
      );
    rows.forEach((r, idx) => {
      const i = idx + 1;
      if (!r.name) errs.push(`รายการที่ ${i}: กรอกชื่อรายการ`);
      let price = parseMoney(r.price);
      if (Number.isNaN(price)) {
        errs.push(`รายการที่ ${i}: ราคาต่อหน่วยต้องเป็นตัวเลข`);
        price = null;
      }
      let tot = parseMoney(r.total);
      if (Number.isNaN(tot)) {
        errs.push(`รายการที่ ${i}: ราคารวมต้องเป็นตัวเลข`);
        tot = null;
      }
      const q = numPrefix(r.qty);
      if (tot === null && price !== null && q !== null)
        tot = Math.round(q * price * 100) / 100;
      if (!tot) {
        errs.push(`รายการที่ ${i}: กรอกราคารวม`);
        tot = 0;
      }
      items.push({
        name: r.name,
        qty: r.qty || null,
        unit_price: price,
        total: tot,
        note: r.note,
      });
      total += tot;
    });
    count = items.length;
  }
  data.item_count = count;
  data.total = Math.round(total * 100) / 100;

  // งบประมาณ
  let allocated = parseMoney(val("allocated"));
  if (Number.isNaN(allocated)) {
    errs.push("เงินที่ได้รับจัดสรร ต้องเป็นตัวเลข");
    allocated = null;
  }
  let remaining = parseMoney(val("remaining_prev"));
  if (Number.isNaN(remaining)) {
    errs.push("คงเหลือจากครั้งที่แล้ว ต้องเป็นตัวเลข");
    remaining = null;
  }
  if (!data.exception) {
    if (allocated === null && !errs.some((e) => e.includes("จัดสรร")))
      errs.push("กรอกเงินที่ได้รับจัดสรร");
    if (remaining === null && !errs.some((e) => e.includes("คงเหลือ")))
      errs.push(
        "กรอกเงินคงเหลือจากครั้งที่แล้ว (ครั้งแรกให้ใส่เท่ากับเงินที่ได้รับจัดสรร)",
      );
  }
  if (allocated !== null && remaining !== null && remaining > allocated)
    errs.push(
      "เงินคงเหลือจากครั้งที่แล้ว มากกว่าเงินที่ได้รับจัดสรร — ตรวจตัวเลขอีกครั้ง",
    );
  if (remaining !== null && data.total > remaining + 1e-9)
    errs.push(
      `ยอดเบิกครั้งนี้ (${fmtMoney(data.total)} บาท) มากกว่าเงินคงเหลือ (${fmtMoney(remaining)} บาท)`,
    );
  data.allocated = allocated;
  data.remaining_prev = remaining;

  const nd = parseDate(val("need_date"));
  data.need_date = nd
    ? { day: String(nd.d), month: MONTHS[nd.m - 1], year: String(nd.y) }
    : null;
  const dayNo = (p) => (p ? p.y * 10000 + p.m * 100 + p.d : null);
  if (nd && dayNo(nd) < dayNo(data.memo_date))
    errs.push(
      "วันที่ต้องการใช้ อยู่ก่อนวันที่เขียนบันทึก — ตรวจวันที่อีกครั้ง",
    );
  const md = data.memo_date;
  if (md && Math.abs(md.y - (new Date().getFullYear() + 543)) > 1)
    errs.push(`วันที่เขียนบันทึกเป็นปี พ.ศ. ${md.y} — ตรวจปีอีกครั้ง`);

  data.requester_name = val("requester_name");
  // ถ้าหน้าเว็บไม่มีช่องชื่อ (ให้เขียนชื่อด้วยมือ) ไม่ต้องบังคับกรอก
  if (form.elements.requester_name && !data.requester_name)
    errs.push("กรอกชื่อผู้ขอซื้อ/ขอจ้าง (พิมพ์ในวงเล็บใต้ช่องลงชื่อ)");
  data.supply_name = val("supply_name");
  data.head_name = val("head_name");

  return { errs, data, items };
}

/* ---------------------------------------------------------------------
   ส่วนที่ 6 : สร้าง PDF จากแบบฟอร์มเปล่าต้นฉบับ
   --------------------------------------------------------------------- */
const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

// แบบฟอร์มเปล่าแต่ละปีงบประมาณ
// ปี 2570 ตรวจแล้ว: เส้นจุด ช่องกาเครื่องหมาย และตาราง อยู่ตำแหน่งเดียวกับปี 2569 ทุกจุด
// ต่างกันแค่ข้อความที่พิมพ์มาในแบบฟอร์ม (2569 -> 2570, หน้า 103-130 -> 101-121) จึงใช้พิกัดชุดเดียวกัน
// เพิ่มปีใหม่: วาง PDF เปล่าใน templates/ แก้ make_assets.py แล้วเพิ่มบรรทัดในตารางนี้
const FORM_YEARS = {
  2570: { template: b64ToBytes(window.ASSETS.templatePdf2570), planPages: "101-121" },
  2569: { template: b64ToBytes(window.ASSETS.templatePdf), planPages: "103-130" },
};
const FONT_BYTES = b64ToBytes(window.ASSETS.font);

/** วาดทุกช่อง คืนรายการช่องที่ข้อความยาวเกิน (ว่าง = ผ่าน) */
function drawAll(p1, p2, data, items) {
  const fitErrs = [];
  const tryDraw = (label, fn) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof FitError) fitErrs.push(label);
      else throw e;
    }
  };

  // หน้า 1
  drawDotsField(p1, thaiFullDate(data.memo_date), "memo_date", { lead: 0.25 });
  if (BOX_SUBJECT[data.subject]) markBox(p1, BOX_SUBJECT[data.subject]);
  if (BOX_SUBJECT2[data.subject]) markBox(p1, BOX_SUBJECT2[data.subject]);
  if (data.subject === "ซื้อ" && BOX_SUBJECT[data.material])
    markBox(p1, BOX_SUBJECT[data.material]);

  if (BOX_KIND[data.activity_kind]) {
    markBox(p1, BOX_KIND[data.activity_kind]);
    const [xk, yk, x1k] = KIND_DATE_DOTS[data.activity_kind];
    tryDraw(`วันที่${data.activity_kind}ยาวเกินช่อง`, () =>
      drawOnDots(p1, data.activity_date, xk, yk, x1k, {
        size: SMALL,
        center: true,
      }),
    );
  }

  tryDraw(
    "ชื่อฝ่าย/งาน-กลุ่มสาระยาวเกินช่องในแบบฟอร์ม กรุณาย่อชื่อให้สั้นลง",
    () => drawDeptLine(p1, data.dept, data.subject_group),
  );
  drawDotsField(
    p1,
    data.item_count ? String(data.item_count) : "",
    "item_count",
    { size: SMALL, center: true },
  );
  drawDotsField(p1, fmtMoney(data.total), "total_amount", {
    size: SMALL,
    center: true,
  });

  if (BOX_FUND[data.fund]) markBox(p1, BOX_FUND[data.fund]);
  tryDraw(
    'เหตุผล ("เพื่อ...") ยาวเกิน 2 บรรทัดของแบบฟอร์ม กรุณาเขียนให้สั้นลง',
    () => drawTwoLineField(p1, data.reason, "reason_1", "reason_2"),
  );

  if (BOX_EXCEPTION[data.exception]) {
    markBox(p1, BOX_EXCEPTION[data.exception]);
    if (data.exception === "อื่นๆ" && data.exception_note) {
      const [x0, y, x1] = EXCEPTION_OTHER_DOTS;
      tryDraw('ข้อความ "อื่นๆ" (แหล่งเงิน) ยาวเกินช่อง', () =>
        drawOnDots(p1, data.exception_note, x0, y, x1),
      );
    }
  }

  tryDraw("เลขที่ในแผนปฏิบัติการยาวเกินช่อง", () =>
    drawDotsField(p1, data.plan_no, "plan_no", { size: SMALL, center: true }),
  );
  tryDraw(
    "ชื่อกิจกรรม/โครงการยาวเกิน 2 บรรทัดของแบบฟอร์ม กรุณาเขียนให้สั้นลง",
    () =>
      drawTwoLineField(
        p1,
        data.project_name,
        "project_name_1",
        "project_name_2",
      ),
  );

  if (data.allocated !== null)
    drawDotsField(p1, fmtMoney(data.allocated), "allocated", {
      size: SMALL,
      center: true,
    });
  if (data.remaining_prev !== null)
    drawDotsField(p1, fmtMoney(data.remaining_prev), "remaining_prev", {
      size: SMALL,
      center: true,
    });
  drawDotsField(p1, fmtMoney(data.total), "withdraw_now", {
    size: SMALL,
    center: true,
  });
  if (data.remaining_prev !== null) {
    drawDotsField(
      p1,
      fmtMoney(data.remaining_prev - data.total),
      "remaining_after",
      { size: SMALL, center: true },
    );
  }

  if (data.need_date) {
    drawDotsField(p1, data.need_date.day, "need_day", {
      size: SMALL,
      center: true,
    });
    drawDotsField(p1, data.need_date.month, "need_month", {
      size: SMALL,
      center: true,
    });
    drawDotsField(p1, data.need_date.year, "need_year", {
      size: SMALL,
      center: true,
    });
  }

  const signLabels = {
    requester_name: "ชื่อผู้ขอซื้อ/ขอจ้าง",
    supply_name: "ชื่อพัสดุหมวด/พัสดุฝ่าย",
    head_name: "ชื่อหัวหน้างาน/กลุ่มสาระ",
  };
  for (const [key, [sx0, sy, sx1]] of Object.entries(SIGN_NAMES)) {
    tryDraw(`${signLabels[key]}ยาวเกินช่องในวงเล็บ`, () =>
      drawSignName(p1, data[key], sx0, sy, sx1),
    );
  }

  // หน้า 2 : ตารางประมาณการ
  if (data.mode !== "quote") {
    items.slice(0, MAX_ITEMS).forEach((it, i) => {
      const base = TABLE_ROW_TOP0 + i * TABLE_ROW_H + TABLE_ROW_H * 0.72;
      drawCell(p2, `${i + 1}.`, TABLE_V[0], TABLE_V[1], base, "center");
      tryDraw(`รายการที่ ${i + 1}: ชื่อรายการยาวเกินช่องในตาราง กรุณาย่อ`, () =>
        drawCell(p2, it.name, TABLE_V[1] + 5, TABLE_V[2] - 3, base, "left"),
      );
      if (it.qty)
        tryDraw(`รายการที่ ${i + 1}: จำนวนหน่วยยาวเกินช่อง`, () =>
          drawCell(p2, it.qty, TABLE_V[2], TABLE_V[3], base, "center"),
        );
      if (it.unit_price !== null)
        drawCell(
          p2,
          fmtMoney(it.unit_price),
          TABLE_V[3] + 3,
          TABLE_V[4] - 5,
          base,
          "right",
        );
      drawCell(
        p2,
        fmtMoney(it.total),
        TABLE_V[4] + 3,
        TABLE_V[5] - 5,
        base,
        "right",
      );
      if (it.note)
        tryDraw(`รายการที่ ${i + 1}: หมายเหตุยาวเกินช่อง`, () =>
          drawCell(p2, it.note, TABLE_V[5] + 4, TABLE_V[6] - 3, base, "left"),
        );
    });
    const [x0, y, x1] = TABLE_TOTAL_DOTS;
    drawCell(p2, fmtMoney(data.total), x0, x1, y, "right");
  }
  return fitErrs;
}

// ต่อไฟล์ PDF/รูป ท้ายเอกสาร (รูปวางกลางหน้า A4 ไม่ยืดภาพ)
async function appendFiles(doc, files) {
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const name = file.name.toLowerCase();
    if (name.endsWith(".pdf")) {
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await doc.copyPages(src, src.getPageIndices());
      pages.forEach((p) => doc.addPage(p));
    } else if (/\.(png|jpe?g)$/.test(name)) {
      const img = name.endsWith(".png")
        ? await doc.embedPng(bytes)
        : await doc.embedJpg(bytes);
      const W = 595.28,
        H = 841.89;
      const page = doc.addPage([W, H]);
      const s = Math.min(W / img.width, H / img.height);
      const w = img.width * s,
        h = img.height * s;
      page.drawImage(img, {
        x: (W - w) / 2,
        y: (H - h) / 2,
        width: w,
        height: h,
      });
    } else {
      throw new Error(`ไม่รองรับไฟล์แนบ ${file.name}`);
    }
  }
}

async function buildPdf(data, items) {
  const doc = await PDFDocument.load(FORM_YEARS[data.form_year].template);
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(FONT_BYTES, { subset: true });
  const [page1, page2] = doc.getPages();
  const fitErrs = drawAll(
    new PageDrawer(page1, font),
    new PageDrawer(page2, font),
    data,
    items,
  );

  if (data.mode === "quote") {
    doc.removePage(1); // ตัดหน้าตารางเปล่าออก แล้วแนบใบเสนอราคาแทน
    await appendFiles(doc, document.getElementById("quoteFiles").files);
  }
  await appendFiles(doc, document.getElementById("attachFiles").files);

  doc.setTitle("แบบขออนุมัติจัดซื้อ-จ้าง");
  const bytes = await doc.save();
  return { bytes, fitErrs };
}

/* ---------------------------------------------------------------------
   ส่วนที่ 6.5 : ตรวจความถูกต้องรายช่อง
   - ช่องตัวเลข: พิมพ์ได้เฉพาะตัวเลข (ตัวอื่นถูกตัดทิ้งทันที + แจ้งเตือน)
   - ช่องชื่อ: ห้ามมีตัวเลข/อักษรอังกฤษ ควรมีคำนำหน้า
   - ช่องข้อความ: ตรวจคำสะกดผิดที่พบบ่อย, ลืมเปลี่ยนแป้นภาษา, ลำดับสระ/วรรณยุกต์ผิด
   ผลตรวจมี 2 ระดับ: "error" (ต้องแก้ก่อนดาวน์โหลด) และ "warn" (ควรตรวจ ไม่บังคับ)
   --------------------------------------------------------------------- */

// กฎของแต่ละชนิดช่อง (ใส่ไว้ใน HTML ด้วย data-rule="...")
const INPUT_FILTER = {
  money: /[^0-9.,]/g, // จำนวนเงิน: ตัวเลข จุดทศนิยม และจุลภาค
  int: /[^0-9]/g, // จำนวนเต็ม
  plan: /[^0-9./-]/g, // เลขที่ตามแผน เช่น 122 หรือ 3.1
};

// คำที่มักสะกดผิดในเอกสารราชการ  [คำผิด, คำถูก]
const COMMON_TYPOS = [
  ["อนุญาติ", "อนุญาต"],
  ["ประมาน", "ประมาณ"],
  ["พิจรณา", "พิจารณา"],
  ["ปฎิบัติ", "ปฏิบัติ"],
  ["สังเกตุ", "สังเกต"],
  ["โอกาศ", "โอกาส"],
  ["ใช่จ่าย", "ใช้จ่าย"],
  ["อินเตอร์เน็ต", "อินเทอร์เน็ต"],
  ["อินเตอร์เน็ท", "อินเทอร์เน็ต"],
  ["ซ่อมแซ่ม", "ซ่อมแซม"],
  ["เบี้ยเลี่ยง", "เบี้ยเลี้ยง"],
  ["เบี้ยเลียง", "เบี้ยเลี้ยง"],
  ["พาหะนะ", "พาหนะ"],
  ["ปรับอากาส", "ปรับอากาศ"],
  ["ผู้อำนวนการ", "ผู้อำนวยการ"],
  ["กรณีย์", "กรณี"],
  ["เชื่อเพลิง", "เชื้อเพลิง"],
  ["สัมนา", "สัมมนา"],
  ["ลายเซ็นต์", "ลายเซ็น"],
  ["ผลลัพท์", "ผลลัพธ์"],
  ["ประสิทธภาพ", "ประสิทธิภาพ"],
  ["เกียรติบัติ", "เกียรติบัตร"],
  ["กระดาด", "กระดาษ"],
  ["คอมพิวเตอ ", "คอมพิวเตอร์ "],
  ["อนุเคาระห์", "อนุเคราะห์"],
  ["บริการณ์", "บริการ"],
  ["ทรัพยากรณ์", "ทรัพยากร"],
  ["จัดสรรค์", "จัดสรร"],
  ["งบประมาน", "งบประมาณ"],
  ["วัสดุุ", "วัสดุ"],
  ["ครุภัน", "ครุภัณฑ์"],
  ["รถยนต(?!์)", "รถยนต์"],
  ["ครุภัณฑ(?!์)", "ครุภัณฑ์"],
  ["อุปกรณ(?!์)", "อุปกรณ์"],
];

// แป้นพิมพ์เกษมณี: ตัวอักษรอังกฤษ -> ตัวไทยบนปุ่มเดียวกัน (ใช้ตรวจ "ลืมเปลี่ยนภาษา")
const EN =
  "1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?";
const TH =
  'ๅ/-ภถุึคตจขชๆไำพะัีรนยบลฃฟหกดเ้่าสวงผปแอิืทมใฝ+๑๒๓๔ู฿๕๖๗๘๙๐"ฎฑธํ๊ณฯญฐ,ฅฤฆฏโฌ็๋ษศซ.()ฉฮฺ์?ฒฬฦ';
const toThaiLayout = (s) =>
  [...s]
    .map((c) => {
      const i = EN.indexOf(c);
      return i >= 0 ? TH[i] : c;
    })
    .join("");

const THAI_CHAR = /[฀-๿]/;
const UPLOW_VOWEL = "ิีึืุูั็";
const TONE = "่้๊๋";
const FOLLOW_VOWEL = "ะาำ";

/** หาจุดที่ลำดับสระ/วรรณยุกต์ผิดหลักภาษาไทย คืนข้อความอธิบาย หรือ null */
function badThaiSequence(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s[i],
      prev = s[i - 1] || " ";
    const n = s[i + 1] || "\u0000"; // ห้ามเป็น "" เพราะ "abc".includes("") ได้ true
    const isMark =
      UPLOW_VOWEL.includes(c) ||
      TONE.includes(c) ||
      c === "์" ||
      c === "ำ" ||
      c === "ะ";
    if (isMark && (prev === " " || i === 0)) return "สระหรือวรรณยุกต์อยู่ต้นคำ";
    if (UPLOW_VOWEL.includes(c) && UPLOW_VOWEL.includes(n))
      return "มีสระบน/ล่างซ้อนกัน";
    if (TONE.includes(c) && TONE.includes(n)) return "มีวรรณยุกต์ซ้อนกัน";
    if (TONE.includes(c) && "ิีึืุู".includes(n))
      return "พิมพ์วรรณยุกต์ก่อนสระ";
    if (c === "ำ" && (UPLOW_VOWEL + TONE + FOLLOW_VOWEL).includes(n))
      return "มีสระตามหลังสระอำ";
    if (
      "เแโใไ".includes(c) &&
      ("เแโใไ" + UPLOW_VOWEL + TONE + FOLLOW_VOWEL + " \u0000").includes(n) &&
      !(c === "เ" && n === "เ")
    ) {
      return "สระหน้าไม่มีพยัญชนะตาม";
    }
  }
  return null;
}

/** ตรวจข้อความภาษาไทย คืน [{level, msg, fix?}] */
function checkThaiText(v) {
  const issues = [];
  if (!v) return issues;

  // 1) ลืมเปลี่ยนแป้นภาษา: ไม่มีตัวไทยเลย แต่แปลงตามแป้นแล้วได้ภาษาไทยที่อ่านได้
  //    ข้ามคำที่ขึ้นต้นด้วยตัวพิมพ์ใหญ่ (ชื่อเฉพาะ/ยี่ห้อ เช่น Canon, HP, Box)
  if (
    !THAI_CHAR.test(v) &&
    !/(^|\s)[A-Z]/.test(v) &&
    /[a-z;'\[\],./]/.test(v) &&
    v.replace(/[^A-Za-z;'\[\],./]/g, "").length >= 4
  ) {
    const th = toThaiLayout(v);
    if (!badThaiSequence(th)) {
      issues.push({
        level: "warn",
        msg: `ลืมเปลี่ยนภาษาหรือเปล่า? หมายถึง "${th}"`,
        fix: th,
      });
      return issues;
    }
  }
  // 2) ตัวอักษรที่พิมพ์ผิดแต่หน้าตาเหมือนกัน
  if (v.includes("เเ"))
    issues.push({
      level: "warn",
      msg: 'พิมพ์ "เ" สองตัวแทน "แ"',
      fix: v.replace(/เเ/g, "แ"),
    });
  if (v.includes("ํา"))
    issues.push({
      level: "warn",
      msg: 'พิมพ์ "ํ + า" แทนสระ "ำ"',
      fix: v.replace(/ํา/g, "ำ"),
    });
  // 3) สระ/วรรณยุกต์ซ้ำติดกัน เช่น "ก่่"
  if (/([ิีึืุูั็่้๊๋์])\1/.test(v)) {
    issues.push({
      level: "warn",
      msg: "มีสระหรือวรรณยุกต์ซ้ำติดกัน",
      fix: v.replace(/([ิีึืุูั็่้๊๋์])\1+/g, "$1"),
    });
  }
  // 4) วรรณยุกต์ก่อนสระ เช่น "ก้ี" -> "กี้"
  if (/[่้๊๋][ิีึืุู]/.test(v)) {
    issues.push({
      level: "warn",
      msg: "พิมพ์วรรณยุกต์ก่อนสระ (อาจแสดงผลเพี้ยนใน PDF)",
      fix: v.replace(/([่้๊๋])([ิีึืุู])/g, "$2$1"),
    });
  }
  // 5) คำที่มักสะกดผิด
  for (const [wrong, right] of COMMON_TYPOS) {
    const re = new RegExp(wrong, "g");
    if (re.test(v)) {
      const shown = wrong.replace(/\(\?!.*?\)/, "");
      issues.push({
        level: "warn",
        msg: `"${shown.trim()}" น่าจะสะกดว่า "${right.trim()}"`,
        fix: v.replace(new RegExp(wrong, "g"), right),
      });
    }
  }
  // 6) ลำดับสระผิดอื่น ๆ (ไม่มีวิธีแก้อัตโนมัติ)
  if (!issues.length) {
    const bad = badThaiSequence(v.replace(/[^฀-๿ ]+/g, " "));
    if (bad) issues.push({ level: "warn", msg: `ตรวจการสะกด: ${bad}` });
  }
  return issues;
}

const NAME_TITLES =
  /^(นาย|นางสาว|นาง|ว่าที่|ดร\.|ผศ\.|รศ\.|ศ\.|ร\.ต\.|พ\.ต\.|จ\.ส\.|ส\.อ\.|ด\.ต\.)/;

/** ตรวจค่าช่องเดียวตามกฎ คืน [{level, msg, fix?}] */
function checkField(rule, raw) {
  const v = clean(raw);
  if (!v) return [];
  const issues = [];
  switch (rule) {
    case "money": {
      const t = v.replace(/,/g, "");
      if (!/^\d+(\.\d+)?$/.test(t))
        issues.push({
          level: "error",
          msg: "กรอกเป็นตัวเลขเท่านั้น เช่น 3,500 หรือ 3500.50",
        });
      else if (/\.\d{3,}$/.test(t))
        issues.push({
          level: "error",
          msg: "ทศนิยมได้ไม่เกิน 2 ตำแหน่ง (สตางค์)",
        });
      else if (Number(t) === 0)
        issues.push({ level: "error", msg: "จำนวนเงินต้องมากกว่า 0" });
      break;
    }
    case "int":
      if (!/^\d+$/.test(v))
        issues.push({ level: "error", msg: "กรอกเป็นจำนวนเต็มเท่านั้น" });
      else if (Number(v) === 0)
        issues.push({ level: "error", msg: "ต้องมากกว่า 0" });
      break;
    case "plan":
      if (!/^\d+([./-]\d+)*$/.test(v))
        issues.push({ level: "error", msg: "กรอกเป็นตัวเลขเท่านั้น เช่น 122" });
      break;
    case "qty":
      if (!/^\d+(\.\d+)?(\s*\S.*)?$/.test(thaiDigits(v).replace(/,/g, ""))) {
        issues.push({
          level: "error",
          msg: 'ขึ้นต้นด้วยตัวเลข แล้วตามด้วยหน่วย เช่น "3 คัน" หรือ "10 รีม"',
        });
      } else if (!/\D/.test(v.replace(/[\d.,\s]/g, "") || "")) {
        issues.push({ level: "warn", msg: 'ควรใส่หน่วยนับด้วย เช่น "3 คัน"' });
      } else {
        issues.push(...checkThaiText(v.replace(/^[\d.,\s]+/, "")));
      }
      break;
    case "name": {
      if (/[0-9๐-๙]/.test(v)) {
        issues.push({ level: "error", msg: "ชื่อห้ามมีตัวเลข" });
        break;
      }
      if (/[A-Za-z]/.test(v)) {
        const th = toThaiLayout(v);
        if (!THAI_CHAR.test(v) && !badThaiSequence(th))
          issues.push({
            level: "error",
            msg: `ลืมเปลี่ยนภาษาหรือเปล่า? หมายถึง "${th}"`,
            fix: th,
          });
        else issues.push({ level: "error", msg: "ชื่อต้องเป็นภาษาไทย" });
        break;
      }
      if (/[^฀-๿ .]/.test(v)) {
        issues.push({ level: "error", msg: "ชื่อมีสัญลักษณ์ที่ไม่ควรมี" });
        break;
      }
      if (!NAME_TITLES.test(v))
        issues.push({
          level: "warn",
          msg: "ควรมีคำนำหน้าชื่อ เช่น นาย นาง นางสาว",
        });
      else if (!/\S+\s+\S+/.test(v.replace(NAME_TITLES, "").trim()))
        issues.push({
          level: "warn",
          msg: "ควรมีทั้งชื่อและนามสกุล (เว้นวรรคระหว่างกัน)",
        });
      issues.push(...checkThaiText(v));
      break;
    }
    case "text":
      issues.push(...checkThaiText(v));
      break;
  }
  return issues;
}

/** กรองช่องตัวเลขขณะพิมพ์: เปลี่ยนเลขไทยเป็นเลขอารบิก ตัดตัวอื่นทิ้ง (คงตำแหน่งเคอร์เซอร์) */
function filterNumberInput(el) {
  const re = INPUT_FILTER[el.dataset.rule];
  if (!re) return false;
  const before = el.value;
  const caret = el.selectionStart ?? before.length;
  const conv = thaiDigits(before);
  const after = conv.replace(re, "");
  if (after === before) return false;
  const removedBeforeCaret =
    conv.slice(0, caret).length - conv.slice(0, caret).replace(re, "").length;
  el.value = after;
  try {
    el.setSelectionRange(
      caret - removedBeforeCaret,
      caret - removedBeforeCaret,
    );
  } catch (e) {
    /* บางชนิดช่องไม่รองรับ */
  }
  return conv.replace(re, "") !== conv; // true = มีตัวที่ไม่ใช่ตัวเลขถูกตัดทิ้ง
}

// ใส่จุลภาคหลักพัน
function formatMoneyInput(el) {
  if (el.dataset.rule !== "money") return;
  const n = parseMoney(el.value);
  if (n !== null && !Number.isNaN(n)) el.value = fmtMoney(n);
}

// แสดงผลตรวจ
function msgBoxFor(el) {
  const host = el;
  let box = host.nextElementSibling;
  if (!box || !box.classList.contains("field-msg")) {
    box = document.createElement("div");
    box.className = "field-msg";
    host.insertAdjacentElement("afterend", box);
  }
  return box;
}

function showFieldIssues(el, issues) {
  const box = msgBoxFor(el);
  el.classList.toggle(
    "invalid",
    issues.some((i) => i.level === "error"),
  );
  el.classList.toggle(
    "warning",
    !issues.some((i) => i.level === "error") && issues.length > 0,
  );
  box.innerHTML = "";
  for (const it of issues) {
    const line = document.createElement("div");
    line.className = it.level;
    line.textContent = (it.level === "error" ? "✖ " : "⚠ ") + it.msg;
    if (it.fix !== undefined) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fix";
      btn.textContent = "แก้ให้";
      btn.addEventListener("click", () => {
        el.value = it.fix;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
      line.appendChild(btn);
    }
    box.appendChild(line);
  }
}

// ป้ายชื่อช่อง
function fieldLabel(el) {
  const item = el.closest(".item");
  if (item) {
    const no = item.querySelector(".i-no").textContent;
    const names = {
      name: "ชื่อรายการ",
      qty: "จำนวนหน่วย",
      price: "ราคาต่อหน่วย",
      total: "ราคารวม",
      note: "หมายเหตุ",
    };
    return `รายการที่ ${no} (${names[el.dataset.k]})`;
  }
  const lbl = el.closest("label");
  const text = lbl
    ? [...lbl.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join("")
        .trim()
    : "";
  return text || el.placeholder || el.name;
}

/** ตรวจทุกช่องที่มี data-rule (เฉพาะช่องที่มองเห็นอยู่) คืน {errors[], warns[]} */
function runFieldChecks() {
  const errors = [],
    warns = [];
  form.querySelectorAll("[data-rule]").forEach((el) => {
    const visible = el.offsetParent !== null;
    const issues = visible ? checkField(el.dataset.rule, el.value) : [];
    showFieldIssues(el, issues);
    for (const it of issues)
      (it.level === "error" ? errors : warns).push(
        `${fieldLabel(el)}: ${it.msg}`,
      );
  });
  return { errors, warns };
}

// ข้อความเตือนชั่วคราว เมื่อตัวเลข
function flashNumberOnly(el) {
  const box = msgBoxFor(el);
  const line = document.createElement("div");
  line.className = "error flash";
  line.textContent = "✖ ช่องนี้กรอกได้เฉพาะตัวเลข";
  box.prepend(line);
  setTimeout(() => line.remove(), 1800);
}

/* ---------------------------------------------------------------------
   ส่วนที่ 7 : หน้าเว็บ (แถวรายการ, ตัวอย่าง, ปุ่ม, บันทึกร่าง)
   --------------------------------------------------------------------- */
const STORAGE_KEY = "school-purchase-draft-v1";
const frame = document.getElementById("pdfFrame");
const btnDownload = document.getElementById("btnDownload");
const errorsBox = document.getElementById("errors");
let currentUrl = null;
let currentReady = false;

function addItemRow(r = {}) {
  const el = document.createElement("div");
  el.className = "item";
  el.innerHTML = `
    <span class="i-no"></span>
    <div class="i-name"><input data-k="name" data-rule="text" placeholder="ชื่อรายการ"></div>
    <label class="i-qty">จำนวนหน่วย<input data-k="qty" data-rule="qty" placeholder="เช่น 3 คัน"></label>
    <label class="i-price">ราคาต่อหน่วย<input data-k="price" data-rule="money" inputmode="decimal"></label>
    <label class="i-total">ราคารวม<input data-k="total" data-rule="money" inputmode="decimal"></label>
    <div class="i-note"><input data-k="note" data-rule="text" placeholder="หมายเหตุ (ถ้ามี)"></div>
    <button type="button" class="i-del" title="ลบรายการนี้">✕</button>`;
  for (const k of ["name", "qty", "price", "total", "note"]) {
    if (r[k]) el.querySelector(`[data-k="${k}"]`).value = r[k];
  }
  el.querySelector(".i-del").addEventListener("click", () => {
    el.remove();
    if (!itemsBox.children.length) addItemRow();
    refresh();
  });
  itemsBox.appendChild(el);
  numberRows();
  return el;
}

function numberRows() {
  [...itemsBox.children].forEach((el, i) => {
    el.querySelector(".i-no").textContent = i + 1;
    // ราคารวมอัตโนมัติ
    const q = numPrefix(el.querySelector('[data-k="qty"]').value);
    const p = parseMoney(el.querySelector('[data-k="price"]').value);
    el.querySelector('[data-k="total"]').placeholder =
      q !== null && p > 0 ? fmtMoney(q * p) : "";
  });
}

function toggleSections() {
  const subject = radio("subject");
  document.getElementById("materialBox").style.display =
    subject === "ซื้อ" ? "" : "none";
  document.getElementById("activityDateBox").style.display = radio(
    "activity_kind",
  )
    ? ""
    : "none";
  form.elements.dept_other.style.display =
    val("dept") === "__other__" ? "" : "none";
  form.elements.group_other.style.display =
    val("subject_group") === "__other__" ? "" : "none";
  form.elements.exception_note.style.display =
    radio("exception") === "อื่นๆ" ? "" : "none";
  const quote = radio("table_mode") === "quote";
  document.getElementById("tableMode").style.display = quote ? "none" : "";
  document.getElementById("quoteMode").style.display = quote ? "" : "none";
}

function showErrors(list, warns = []) {
  const esc = (e) =>
    e.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  errorsBox.classList.toggle("ok", list.length === 0);
  // สีแดง = ต้องแก้ก่อนดาวน์โหลด / สีส้ม = แจ้งเตือนเฉย ๆ (เช่น ตรวจคำผิด ชื่อเฉพาะ) ดาวน์โหลดได้
  let html = list.length
    ? list.map((e) => `<li>${esc(e)}</li>`).join("")
    : warns.length
      ? "<li>ข้อมูลครบ ดาวน์โหลด PDF ได้ (รายการสีส้มด้านล่างเป็นแค่คำแนะนำ ไม่ต้องแก้ก็ได้)</li>"
      : "<li>ข้อมูลครบ พร้อมดาวน์โหลด PDF</li>";
  html += warns.map((w) => `<li class="warn">แจ้งเตือน: ${esc(w)}</li>`).join("");
  errorsBox.innerHTML = html;
}

let timer = null;
let running = 0;
// ปีงบประมาณตามวันที่: ต.ค.-ธ.ค. นับเป็นปีงบถัดไป
function fiscalYearOf(p) {
  return p ? (p.m >= 10 ? p.y + 1 : p.y) : null;
}

// เปลี่ยนข้อความบนหน้าเว็บตามปีที่เลือก + เตือนถ้าวันที่ไม่ตรงปีงบ
function updateYearTexts() {
  const y = FORM_YEARS[val("form_year")] ? val("form_year") : "2570";
  document.querySelectorAll(".yr").forEach((el) => (el.textContent = y));
  document.querySelectorAll(".yr-pages").forEach((el) => (el.textContent = FORM_YEARS[y].planPages));
  const fy = fiscalYearOf(parseDate(val("memo_date")));
  const sel = form.elements.form_year;
  const issues = fy && String(fy) !== y
    ? [{ level: "warn", msg: `วันที่เขียนบันทึกอยู่ในปีงบประมาณ ${fy} แต่เลือกแบบฟอร์มปี ${y}` }]
    : [];
  showFieldIssues(sel, issues);
  return issues.map((i) => `แบบฟอร์มปีงบประมาณ: ${i.msg}`);
}

function refresh() {
  updateYearTexts();
  toggleSections();
  numberRows();
  runFieldChecks(); // ตรวจรายช่อง (ไม่รอสร้าง PDF) ปุ่ม "แก้ให้"
  saveDraft();
  clearTimeout(timer);
  timer = setTimeout(render, 350);
}

async function render() {
  const myRun = ++running;
  const { errs, data, items } = validate();
  document.getElementById("sumCount").textContent = data.item_count;
  document.getElementById("sumTotal").textContent = fmtMoney(data.total);
  document.getElementById("calcNow").textContent = data.total
    ? fmtMoney(data.total)
    : "-";
  document.getElementById("calcAfter").textContent =
    data.remaining_prev !== null && data.total
      ? fmtMoney(data.remaining_prev - data.total)
      : "-";
  try {
    const { bytes, fitErrs } = await buildPdf(data, items);
    if (myRun !== running) return; // มีการพิมพ์ใหม่ระหว่างสร้าง  ทิ้งผลเก่า
    const fc = runFieldChecks();
    const all = errs.concat(
      fc.errors.filter((e) => !errs.includes(e)),
      fitErrs,
    );
    showErrors(all, fc.warns.concat(updateYearTexts()));
    currentReady = all.length === 0;
    currentFileName = makeFileName(data);
    btnDownload.disabled = !currentReady;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    frame.src = currentUrl + "#view=Fit";
  } catch (e) {
    console.error(e);
    showErrors(errs.concat([`สร้าง PDF ไม่สำเร็จ: ${e.message}`]));
    btnDownload.disabled = true;
  }
}

// ชื่อไฟล์ PDF: "ฝ่าย งาน/กลุ่มสาระ ยอดเงิน บาท.pdf"
// เช่น "บริหารงานวิชาการ คณิตศาสตร์ 90,000 บาท.pdf"
let currentFileName = "";
function makeFileName(data) {
  // ตัดอักษรที่ใช้ในชื่อไฟล์ Windows ไม่ได้ ( \ / : * ? " < > | )
  const safe = (t) => clean(t).replace(/[\\/:*?"<>|]+/g, "-");
  const parts = [safe(data.dept), safe(data.subject_group)].filter(Boolean);
  if (parts.length === 2 && parts[0] === parts[1]) parts.pop();
  const amount = data.total ? `${fmtMoney(data.total)} บาท` : "";
  const name = [...parts, amount].filter(Boolean).join(" ");
  return `${name || "จัดซื้อจ้าง_" + fileStamp()}.pdf`;
}

function fileStamp() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

btnDownload.addEventListener("click", () => {
  if (!currentReady || !currentUrl) return;
  const a = document.createElement("a");
  a.href = currentUrl;
  a.download = currentFileName || `จัดซื้อจ้าง_${fileStamp()}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
});

document.getElementById("btnOpen").addEventListener("click", () => {
  if (currentUrl) window.open(currentUrl, "_blank");
});

document.getElementById("btnAddRow").addEventListener("click", () => {
  if (itemsBox.children.length >= MAX_ITEMS) {
    alert(
      `ตารางในแบบฟอร์มมี ${MAX_ITEMS} แถว ถ้ารายการมากกว่านี้ให้เลือก "แนบใบเสนอราคาแทน"`,
    );
    return;
  }
  addItemRow().querySelector('[data-k="name"]').focus();
  refresh();
});

document.getElementById("btnClear").addEventListener("click", () => {
  if (!confirm("ล้างข้อมูลทั้งหมดในฟอร์ม?")) return;
  form.reset();
  itemsBox.innerHTML = "";
  addItemRow();
  form.elements.memo_date.value = todayIso();
  refresh();
});

form.addEventListener("input", (e) => {
  if (e.target.dataset?.rule && filterNumberInput(e.target))
    flashNumberOnly(e.target);
  refresh();
});
form.addEventListener("change", refresh);
form.addEventListener("focusout", (e) => {
  if (e.target.dataset?.rule === "money") {
    formatMoneyInput(e.target);
    refresh();
  }
});

/* บันทึกร่างไว้ในเบราว์เซอร์ (ไม่รวมไฟล์แนบ) */
function saveDraft() {
  try {
    const fields = {};
    for (const el of form.elements) {
      if (!el.name || el.type === "file") continue;
      if (el.type === "radio") {
        if (el.checked) fields[el.name] = el.value;
      } else fields[el.name] = el.value;
    }
    const items = [...itemsBox.querySelectorAll(".item")].map((el) => {
      const o = {};
      el.querySelectorAll("[data-k]").forEach(
        (i) => (o[i.dataset.k] = i.value),
      );
      return o;
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ fields, items }));
  } catch (e) {
    /* บางเบราว์เซอร์ปิด localStorage ไว้ */
  }
}

function loadDraft() {
  let draft = null;
  try {
    draft = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch (e) {
    draft = null;
  }
  if (!draft) return false;
  for (const [name, value] of Object.entries(draft.fields || {})) {
    const els = form.querySelectorAll(`[name="${name}"]`);
    els.forEach((el) => {
      if (el.type === "radio") el.checked = el.value === value;
      else el.value = value;
    });
  }
  (draft.items?.length ? draft.items : [{}]).forEach((r) => addItemRow(r));
  return true;
}

/* ---------------------------------------------------------------------
   ส่วนที่ 8 : เผื่อไว้สำหรับอนาคต — ส่งเอกสารทุกฉบับมารวมที่ส่วนกลาง
   ยังไม่เปิดใช้: ใส่ URL ปลายทาง (เช่น Google Apps Script) แล้วเรียก submitToServer()
   --------------------------------------------------------------------- */
const SUBMIT_URL = "";
async function submitToServer(pdfBytes, data) {
  if (!SUBMIT_URL) return;
  const body = new FormData();
  body.append("data", JSON.stringify(data));
  body.append(
    "pdf",
    new Blob([pdfBytes], { type: "application/pdf" }),
    `จัดซื้อจ้าง_${fileStamp()}.pdf`,
  );
  await fetch(SUBMIT_URL, { method: "POST", body });
}

/* เริ่มต้น */
if (!loadDraft()) {
  addItemRow();
  form.elements.memo_date.value = todayIso();
}
// ร่างเก่าที่ยังไม่มีปีงบ หรือเปิดครั้งแรก: เลือกปีงบตามวันนี้ (ถ้ามีแบบฟอร์มปีนั้น)
if (!FORM_YEARS[form.elements.form_year.value]) form.elements.form_year.value = "2570";
if (!localStorage.getItem("form_year_chosen")) {
  const fy = String(fiscalYearOf(parseDate(todayIso())));
  if (FORM_YEARS[fy]) form.elements.form_year.value = fy;
}
form.elements.form_year.addEventListener("change", () => {
  try { localStorage.setItem("form_year_chosen", "1"); } catch (e) { /* ไม่มี localStorage */ }
});
refresh();
