/* =====================================================================
   ใบขออนุญาตใช้รถส่วนกลาง  —  โรงเรียนเบญจมราชูทิศ จังหวัดจันทบุรี

   หลักการ: ไม่วาดแบบฟอร์มขึ้นใหม่ แต่เปิด "PDF เปล่าต้นฉบับ" (templates/vehicle_blank.pdf)
   แล้วเขียนข้อความทับลงบนเส้นจุด ณ พิกัดที่วัดจากต้นฉบับ  ->  ฟอร์มตรงต้นฉบับ 100%
   พิกัดทั้งหมดย้ายมาจาก vehicle_pdf.py (ระบบเดิม รุ่น F35 ที่ยืนยันแล้วว่าความสูงตรง)
   ห้ามแก้พิกัดถ้ายังไม่ได้วัดใหม่ และห้ามกลับไปใช้พิกัดรุ่น F27/F29/F30

   ข้อกำหนดเดิมที่ยังคงไว้:
   - รายการรถคงตามแบบฟอร์ม ไม่มีช่องให้เลือกหมายเลขรถ และไม่มีช่องชื่อพนักงานขับรถ
   - ไฟล์แนบต่อท้าย PDF โดยไม่แก้ไขไฟล์แนบ

   ระบบพิกัด: หน่วย pt, จุดเริ่มซ้ายบน, y = baseline ของตัวอักษร
   pdf-lib ใช้จุดเริ่มซ้ายล่าง จึงแปลงด้วย  yPdf = PAGE_H - y  ในคลาส PageDrawer
   ===================================================================== */

const { PDFDocument, rgb } = PDFLib;

/* ---------------------------------------------------------------------
   ส่วนที่ 1 : ค่าคงที่ (วัดจาก PDF เปล่าต้นฉบับ รุ่น F35)
   --------------------------------------------------------------------- */
const PAGE_H = 841.92;
const FONT_SIZE = 15.96;
const SMALL = 15.5; // ผู้โดยสาร / วันที่ / เวลา
const MIN_FONT_SIZE = 11.5; // ย่อได้ต่ำสุด (ค่าเดียวกับระบบเดิม)
const ASCENDER = 0.85; // TH SarabunPSK v1.1 (hhea)
const DESCENDER = -0.25;
const MAX_PASSENGERS = 14; // ช่องรายชื่อในแบบฟอร์ม
const MAX_SEATS = 99; // ช่องจำนวนคนกว้างพอสำหรับ 2 หลัก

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

// ช่องชิดซ้าย: x, baseline, ความกว้างสูงสุด
const FIELDS = {
  destination: { x: 106.0, y: 212.2, maxWidth: 431.0 },
  purpose: { x: 72.5, y: 234.9, maxWidth: 465.0 },
};

// ช่องกึ่งกลาง: จุดกึ่งกลาง x, baseline, ความกว้างสูงสุด
const CENTERED = {
  requester: { cx: 224.0, y: 144.4, maxWidth: 198.0 },
  position: { cx: 451.0, y: 144.4, maxWidth: 173.0 },
  passenger_count: { cx: 156.25, y: 257.5, maxWidth: 30.0 },
};

// รายชื่อผู้โดยสาร 14 ช่อง: [x, baseline, ความกว้างสูงสุด]
const PASSENGERS = [
  [108.0, 280.2, 146.0],
  [271.1, 280.2, 135.0],
  [424.6, 280.2, 111.0],
  [108.0, 302.8, 146.0],
  [271.0, 302.8, 135.0],
  [424.2, 302.8, 111.0],
  [108.0, 325.4, 146.0],
  [271.0, 325.4, 135.0],
  [424.6, 325.4, 111.0],
  [108.0, 348.0, 146.0],
  [271.0, 348.0, 135.0],
  [427.2, 348.0, 109.0],
  [108.0, 370.6, 146.0],
  [273.2, 370.6, 133.0], // ช่อง 13 กว้างสุด 146 กันทับเลข "14."
];

// วันที่/เวลา: [จุดกึ่งกลาง x, baseline, ความกว้างสูงสุด]
const DATE_FIELDS = {
  depart_day: [129.31, 393.2, 25.0],
  depart_month: [264.665, 393.2, 75.0],
  depart_year: [395.33, 393.2, 48.0],
  depart_time: [490.525, 393.2, 42.0],
  return_day: [129.49, 415.9, 25.0],
  return_month: [266.305, 415.9, 75.0],
  return_year: [396.89, 415.9, 48.0],
  return_time: [494.555, 415.9, 42.0],
};

// วันที่ใต้ "ลงชื่อ...ผู้ขออนุญาต" (บรรทัด "...... /...... / ......" บรรทัดแรก)
// วัดจากเส้นจุดใน PDF เปล่า: [จุดกึ่งกลาง x, baseline, ความกว้างเส้นจุด]
// baseline = top ของบรรทัด (517.10) + 11.88 ซึ่งเป็นระยะเดียวกับบรรทัด "ถึงวันที่" (404.02 -> 415.90)
const SIGN_DATE = {
  day: [313.66, 528.98, 28.4],
  month: [349.86, 528.98, 28.4],
  year: [389.44, 528.98, 28.4],
};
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

/* ---------------------------------------------------------------------
   ส่วนที่ 2 : ตัวช่วยข้อความ / ตัวเลข / วันที่ / เวลา
   --------------------------------------------------------------------- */
class FitError extends Error {}

const clean = (v) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
const thaiDigits = (s) =>
  String(s ?? "").replace(/[๐-๙]/g, (d) => "๐๑๒๓๔๕๖๗๘๙".indexOf(d));

function parseMoney(text) {
  const t = thaiDigits(text).replace(/,/g, "").replace("บาท", "").trim();
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}
function fmtMoney(v) {
  const s = Number(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return s.endsWith(".00") ? s.slice(0, -3) : s;
}

// "2026-12-05" -> {d, m, y(พ.ศ.), key} ; ปีต้องอยู่ช่วง ค.ศ. 2020-2100 (เหมือนระบบเดิม)
function parseDate(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  let y = +m[1];
  if (y >= 2400) y -= 543;
  if (y < 2020 || y > 2100) return null;
  const dt = new Date(y, +m[2] - 1, +m[3]);
  if (dt.getMonth() !== +m[2] - 1) return null;
  return {
    d: +m[3],
    m: +m[2],
    y: y + 543,
    key: y * 10000 + +m[2] * 100 + +m[3],
  };
}

// "4.00" / "04:00" / "16.30 น." -> [ชั่วโมง, นาที] หรือ null
function parseTime(text) {
  const m = thaiDigits(clean(text)).match(
    /^(\d{1,2})\s*[.:]\s*(\d{2})\s*(?:น\.?)?$/,
  );
  if (!m) return null;
  const h = +m[1],
    mi = +m[2];
  return h > 23 || mi > 59 ? null : [h, mi];
}
const fmtTime = (t) =>
  `${String(t[0]).padStart(2, "0")}.${String(t[1]).padStart(2, "0")}`;

function todayIso() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ---------------------------------------------------------------------
   ส่วนที่ 3 : ตัววาดลงหน้า PDF
   --------------------------------------------------------------------- */
class PageDrawer {
  constructor(page, font) {
    this.page = page;
    this.font = font;
  }
  rectWhite(x0, top, x1, bottom) {
    this.page.drawRectangle({
      x: x0,
      y: PAGE_H - bottom,
      width: x1 - x0,
      height: bottom - top,
      color: rgb(1, 1, 1),
    });
  }
  text(x, baseline, str, size) {
    this.page.drawText(str, {
      x,
      y: PAGE_H - baseline,
      size,
      font: this.font,
      color: rgb(0, 0, 0),
    });
  }
}

function fitSize(text, maxW, font, size) {
  if (!text || !maxW) return size;
  if (font.widthOfTextAtSize(text, size) <= maxW) return size;
  let s = size;
  while (s >= MIN_FONT_SIZE && font.widthOfTextAtSize(text, s) > maxW)
    s -= 0.25;
  if (font.widthOfTextAtSize(text, s) <= maxW) return s;
  throw new FitError(text);
}

// เขียนข้อความเริ่มที่ x แล้วบังเฉพาะจุดใต้ตัวอักษร (ไม่ลบเส้นทั้งช่อง)
function drawCleanField(pd, text, x, y, size, maxW, padX = 1.2, padY = 1.0) {
  text = clean(text);
  if (!text) return;
  const sz = fitSize(text, maxW, pd.font, size);
  const w = pd.font.widthOfTextAtSize(text, sz);
  pd.rectWhite(
    x - padX,
    y - ASCENDER * sz - padY,
    x + w + padX,
    y - DESCENDER * sz + padY,
  );
  pd.text(x, y, text, sz);
}

// เขียนข้อความกึ่งกลางที่จุด cx
function drawCenteredField(
  pd,
  text,
  cx,
  y,
  size,
  maxW,
  padX = 1.2,
  padY = 1.0,
) {
  text = clean(text);
  if (!text) return;
  const sz = fitSize(text, maxW, pd.font, size);
  const w = pd.font.widthOfTextAtSize(text, sz);
  const x = cx - w / 2;
  pd.rectWhite(
    x - padX,
    y - ASCENDER * sz - padY,
    x + w + padX,
    y - DESCENDER * sz + padY,
  );
  pd.text(x, y, text, sz);
}

/* ---------------------------------------------------------------------
   ส่วนที่ 4 : อ่านฟอร์ม + ตรวจข้อมูล (กฎเดียวกับระบบเดิม)
   --------------------------------------------------------------------- */
const form = document.getElementById("form");
const itemsBox = document.getElementById("items");
const val = (name) => clean(form.elements[name]?.value);

function readPassengers() {
  return [...itemsBox.querySelectorAll('[data-k="name"]')]
    .map((i) => clean(i.value))
    .filter(Boolean);
}

const FIELD_LABELS = {
  requester: "ชื่อผู้ขออนุญาต",
  position: "ตำแหน่ง",
  destination: "ไปราชการที่",
  purpose: "เพื่อ",
  passenger_count: "จำนวนคนนั่ง",
  depart_date: "วันที่เดินทางไป",
  depart_time: "เวลาออกเดินทาง",
  return_date: "วันที่เดินทางกลับ",
  return_time: "เวลาถึงกลับ",
  request_date: "วันที่กรอกเอกสาร",
};

function validate() {
  const errs = [];
  const data = {};
  for (const k of Object.keys(FIELD_LABELS)) data[k] = val(k);
  data.passengers = readPassengers();

  const missing = Object.keys(FIELD_LABELS)
    .filter((k) => !data[k])
    .map((k) => FIELD_LABELS[k]);
  if (missing.length)
    errs.push(
      "กรุณากรอกข้อมูลที่มีเครื่องหมาย * ให้ครบ: " + missing.join(", "),
    );

  if (data.passenger_count) {
    const c = thaiDigits(data.passenger_count);
    if (!/^\d+$/.test(c)) errs.push("จำนวนคนนั่งต้องเป็นตัวเลข");
    else if (+c < 1 || +c > MAX_SEATS)
      errs.push(`จำนวนคนนั่งต้องอยู่ระหว่าง 1 ถึง ${MAX_SEATS} คน`);
    else if (data.passengers.length > +c)
      errs.push(
        `รายชื่อผู้โดยสาร (${data.passengers.length} คน) มากกว่าจำนวนคนนั่ง (${+c} คน)`,
      );
    data.passenger_count = c;
  }
  if (data.passengers.length > MAX_PASSENGERS)
    errs.push(
      `รายชื่อผู้โดยสารเกิน ${MAX_PASSENGERS} คน (ตอนนี้ ${data.passengers.length} คน)`,
    );

  let depart = null,
    ret = null;
  if (data.depart_date) {
    depart = parseDate(data.depart_date);
    if (!depart)
      errs.push("วันที่เดินทางไป ไม่ถูกต้อง กรุณาตรวจวัน เดือน ปี อีกครั้ง");
  }
  if (data.return_date) {
    ret = parseDate(data.return_date);
    if (!ret)
      errs.push("วันที่เดินทางกลับ ไม่ถูกต้อง กรุณาตรวจวัน เดือน ปี อีกครั้ง");
  }
  if (depart && ret && ret.key < depart.key)
    errs.push("วันที่เดินทางกลับต้องไม่อยู่ก่อนวันที่เดินทางไป");
  data.depart = depart;
  data.ret = ret;
  data.request = data.request_date ? parseDate(data.request_date) : null;
  if (data.request_date && !data.request)
    errs.push("วันที่กรอกเอกสาร ไม่ถูกต้อง กรุณาตรวจวัน เดือน ปี อีกครั้ง");

  const times = {};
  for (const k of ["depart_time", "return_time"]) {
    if (!data[k]) continue;
    const t = parseTime(data[k]);
    if (!t)
      errs.push(
        `${FIELD_LABELS[k]} ใส่เป็น ชั่วโมง.นาที เช่น 04.00 หรือ 16.30`,
      );
    else {
      times[k] = t;
      data[k] = fmtTime(t);
    }
  }
  if (
    depart &&
    ret &&
    depart.key === ret.key &&
    times.depart_time &&
    times.return_time
  ) {
    const a = times.depart_time[0] * 60 + times.depart_time[1];
    const b = times.return_time[0] * 60 + times.return_time[1];
    if (b <= a)
      errs.push("ไป-กลับวันเดียวกัน เวลาถึงกลับต้องอยู่หลังเวลาออกเดินทาง");
  }
  return { errs, data };
}

/* ---------------------------------------------------------------------
   ส่วนที่ 5 : สร้าง PDF จากแบบฟอร์มเปล่าต้นฉบับ
   --------------------------------------------------------------------- */
const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const TEMPLATE_BYTES = b64ToBytes(window.ASSETS.templatePdf);
const FONT_BYTES = b64ToBytes(window.ASSETS.font);

function drawAll(pd, data) {
  const fitErrs = [];
  const tryDraw = (label, fn) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof FitError) fitErrs.push(label);
      else throw e;
    }
  };

  for (const k of ["requester", "position", "passenger_count"]) {
    const f = CENTERED[k];
    tryDraw(`${FIELD_LABELS[k]}ยาวเกินช่องในแบบฟอร์ม กรุณาย่อให้สั้นลง`, () =>
      drawCenteredField(pd, data[k], f.cx, f.y, FONT_SIZE, f.maxWidth),
    );
  }
  for (const k of ["destination", "purpose"]) {
    const f = FIELDS[k];
    tryDraw(
      `"${FIELD_LABELS[k]}" ยาวเกิน 1 บรรทัดของแบบฟอร์ม กรุณาเขียนให้สั้นลง`,
      () => drawCleanField(pd, data[k], f.x, f.y, FONT_SIZE, f.maxWidth),
    );
  }

  data.passengers.slice(0, MAX_PASSENGERS).forEach((name, i) => {
    const [x, y, w] = PASSENGERS[i];
    tryDraw(`ผู้โดยสารคนที่ ${i + 1}: ชื่อยาวเกินช่อง`, () =>
      drawCleanField(pd, name, x, y, SMALL, w, 1.0, 0.8),
    );
  });

  const vals = {};
  if (data.depart)
    Object.assign(vals, {
      depart_day: String(data.depart.d),
      depart_month: MONTHS[data.depart.m - 1],
      depart_year: String(data.depart.y),
    });
  if (data.ret)
    Object.assign(vals, {
      return_day: String(data.ret.d),
      return_month: MONTHS[data.ret.m - 1],
      return_year: String(data.ret.y),
    });
  if (parseTime(data.depart_time)) vals.depart_time = data.depart_time;
  if (parseTime(data.return_time)) vals.return_time = data.return_time;
  for (const [k, v] of Object.entries(vals)) {
    const [cx, y, w] = DATE_FIELDS[k];
    tryDraw(`${k} ยาวเกินช่อง`, () =>
      drawCenteredField(pd, v, cx, y, SMALL, w, 1.0, 0.8),
    );
  }

  // วันที่กรอกเอกสาร ใต้ช่องลงชื่อผู้ขออนุญาต เช่น 4 / มิ.ย. / 2569 (แบบเดียวกับตัวอย่างจริง)
  if (data.request) {
    const sv = {
      day: String(data.request.d),
      month: MONTHS_SHORT[data.request.m - 1],
      year: String(data.request.y),
    };
    for (const [k, v] of Object.entries(sv)) {
      const [cx, y, w] = SIGN_DATE[k];
      tryDraw("วันที่กรอกเอกสารยาวเกินช่อง", () =>
        drawCenteredField(pd, v, cx, y, SMALL, w, 1.0, 0.8),
      );
    }
  }
  return fitErrs;
}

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

async function buildPdf(data) {
  const doc = await PDFDocument.load(TEMPLATE_BYTES);
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(FONT_BYTES, { subset: true });
  const fitErrs = drawAll(new PageDrawer(doc.getPages()[0], font), data);
  await appendFiles(doc, document.getElementById("attachFiles").files);
  doc.setTitle("ใบขออนุญาตใช้รถส่วนกลาง");
  return { bytes: await doc.save(), fitErrs };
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
  time: /[^0-9.:]/g, // เวลา เช่น 04.00
  return_time: /[^0-9.:]/g,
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
  if (
    !THAI_CHAR.test(v) &&
    /[a-z;'\[\],./]/.test(v) &&
    v.replace(/[^A-Za-z;'\[\],./]/g, "").length >= 3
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
  /^(นาย|นางสาว|นาง|ว่าที่|ดร\.|ผศ\.|รศ\.|ศ\.|ร\.ต\.|พ\.ต\.|จ\.ส\.|ส\.อ\.|ด\.ต\.|เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.)/;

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
    case "time":
      if (!parseTime(v))
        issues.push({
          level: "error",
          msg: "ใส่เป็น ชั่วโมง.นาที เช่น 04.00 หรือ 16.30",
        });
      break;
    case "return_date": {
      // วันกลับต้องไม่อยู่ก่อนวันไป
      const dep = parseDate(form.elements.depart_date.value),
        ret = parseDate(v);
      if (dep && ret && ret.key < dep.key)
        issues.push({
          level: "error",
          msg: "วันที่กลับอยู่ก่อนวันที่ไป — เลือกวันที่ใหม่",
        });
      break;
    }
    case "request_date": {
      // วันที่กรอกเอกสาร ปกติต้องไม่หลังวันเดินทางไป
      const dep = parseDate(form.elements.depart_date.value),
        rq = parseDate(v);
      if (dep && rq && rq.key > dep.key)
        issues.push({
          level: "warn",
          msg: "วันที่กรอกเอกสารอยู่หลังวันเดินทางไป — ตรวจอีกครั้ง",
        });
      break;
    }
    case "return_time": {
      const t = parseTime(v);
      if (!t) {
        issues.push({
          level: "error",
          msg: "ใส่เป็น ชั่วโมง.นาที เช่น 04.00 หรือ 16.30",
        });
        break;
      }
      // ไป-กลับวันเดียวกัน เวลากลับต้องหลังเวลาไป
      const dep = parseDate(form.elements.depart_date.value),
        ret = parseDate(form.elements.return_date.value);
      const t0 = parseTime(form.elements.depart_time.value);
      if (
        dep &&
        ret &&
        dep.key === ret.key &&
        t0 &&
        t[0] * 60 + t[1] <= t0[0] * 60 + t0[1]
      ) {
        issues.push({
          level: "error",
          msg: "ไป-กลับวันเดียวกัน เวลาถึงกลับต้องหลังเวลาออกเดินทาง",
        });
      }
      break;
    }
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

// ใส่จุลภาคหลักพันให้ช่องเงิน เมื่อกรอกเสร็จ (ออกจากช่อง)
function formatMoneyInput(el) {
  if (el.dataset.rule !== "money") return;
  const n = parseMoney(el.value);
  if (n !== null && !Number.isNaN(n)) el.value = fmtMoney(n);
}

// แสดงผลตรวจใต้ช่อง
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

// ป้ายชื่อช่อง สำหรับสรุปผลด้านบน
function fieldLabel(el) {
  const item = el.closest(".item");
  if (item) {
    const no = item.querySelector(".i-no").textContent;
    return `ผู้โดยสารคนที่ ${no}`;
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

// ข้อความเตือนชั่วคราว เมื่อพิมพ์ตัวที่ไม่ใช่ตัวเลขลงช่องตัวเลข
function flashNumberOnly(el) {
  const box = msgBoxFor(el);
  const line = document.createElement("div");
  line.className = "error flash";
  line.textContent = "✖ ช่องนี้กรอกได้เฉพาะตัวเลข";
  box.prepend(line);
  setTimeout(() => line.remove(), 1800);
}

/* ---------------------------------------------------------------------
   ส่วนที่ 7 : หน้าเว็บ (แถวผู้โดยสาร, ตัวอย่าง, ปุ่ม, บันทึกร่าง)
   --------------------------------------------------------------------- */
const STORAGE_KEY = "school-vehicle-draft-v1";
const frame = document.getElementById("pdfFrame");
const btnDownload = document.getElementById("btnDownload");
const errorsBox = document.getElementById("errors");
let currentUrl = null;
let currentReady = false;

function addPassengerRow(name = "") {
  const el = document.createElement("div");
  el.className = "item passenger";
  el.innerHTML = `
    <span class="i-no"></span>
    <div class="i-name"><input data-k="name" data-rule="name" placeholder="นาย/นาง/นางสาว/ด.ช./ด.ญ. ชื่อ นามสกุล"></div>
    <button type="button" class="i-del" title="ลบผู้โดยสารคนนี้">✕</button>`;
  el.querySelector("input").value = name;
  el.querySelector(".i-del").addEventListener("click", () => {
    el.remove();
    if (!itemsBox.children.length) addPassengerRow();
    refresh();
  });
  itemsBox.appendChild(el);
  numberRows();
  return el;
}

/** ปรับจำนวนช่องรายชื่อให้เท่ากับ "จำนวนคนนั่ง" (สูงสุด 14 ช่องตามแบบฟอร์ม)
 *  ลดจำนวน: ลบเฉพาะช่องว่างท้ายรายการ ช่องที่พิมพ์ชื่อไว้แล้วจะไม่ถูกลบ */
function syncRowsToCount() {
  const c = parseInt(thaiDigits(form.elements.passenger_count.value), 10);
  const note = document.getElementById("countNote");
  if (!(c >= 1)) {
    note.textContent = "";
    return;
  }
  const want = Math.min(c, MAX_PASSENGERS);
  while (itemsBox.children.length < want) addPassengerRow();
  while (itemsBox.children.length > want) {
    const last = itemsBox.lastElementChild;
    if (clean(last.querySelector("input").value)) break; // มีชื่อแล้ว ไม่ลบ
    last.remove();
  }
  note.textContent =
    c > MAX_PASSENGERS
      ? `แบบฟอร์มมีช่องรายชื่อ ${MAX_PASSENGERS} ช่อง ใส่ได้ ${MAX_PASSENGERS} คนแรก (จำนวนคนนั่งยังพิมพ์ ${c} คนได้)`
      : "";
}

/** วันกลับ: ปฏิทินเลือกวันก่อนวันไปไม่ได้ และถ้ายังไม่ได้เลือก ให้ตั้งเป็นวันเดียวกับวันไป */
function syncReturnDate() {
  const dep = form.elements.depart_date.value;
  const ret = form.elements.return_date;
  ret.min = dep || "";
  if (dep && !ret.value) ret.value = dep;
}

function numberRows() {
  [...itemsBox.children].forEach(
    (el, i) => (el.querySelector(".i-no").textContent = i + 1),
  );
}

function showErrors(list, warns = []) {
  const esc = (e) =>
    e.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  errorsBox.classList.toggle("ok", list.length === 0);
  let html = list.length
    ? list.map((e) => `<li>${esc(e)}</li>`).join("")
    : "<li>✔ ข้อมูลครบ พร้อมดาวน์โหลด PDF</li>";
  html += warns.map((w) => `<li class="warn">⚠ ${esc(w)}</li>`).join("");
  errorsBox.innerHTML = html;
}

let timer = null;
let running = 0;
function refresh() {
  numberRows();
  runFieldChecks(); // ตรวจรายช่องทันที ปุ่ม "แก้ให้" จึงใช้ค่าล่าสุดเสมอ
  saveDraft();
  clearTimeout(timer);
  timer = setTimeout(render, 350);
}

async function render() {
  const myRun = ++running;
  const { errs, data } = validate();
  try {
    const { bytes, fitErrs } = await buildPdf(data);
    if (myRun !== running) return; // มีการพิมพ์ใหม่ระหว่างสร้าง -> ทิ้งผลเก่า
    const fc = runFieldChecks();
    const all = errs.concat(
      fc.errors.filter((e) => !errs.includes(e)),
      fitErrs,
    );
    showErrors(all, fc.warns);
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

// ชื่อไฟล์ PDF: "ใบขออนุญาตใช้รถส่วนกลาง ชื่อผู้ขอ วันที่เดินทาง.pdf"
// เช่น "ใบขออนุญาตใช้รถส่วนกลาง นายภูศิษฐ์ บรรจงการ 25 มิ.ย. 2569.pdf"
// ไปหลายวัน: "... 5-6 ธ.ค. 2569.pdf" หรือ "... 30 พ.ย.-1 ธ.ค. 2569.pdf"
let currentFileName = "";
function tripDateText(dep, ret) {
  if (!dep) return "";
  const short = (p) => `${p.d} ${MONTHS_SHORT[p.m - 1]}`;
  if (!ret || ret.key === dep.key) return `${short(dep)} ${dep.y}`;
  if (dep.y !== ret.y) return `${short(dep)} ${dep.y}-${short(ret)} ${ret.y}`;
  if (dep.m === ret.m) return `${dep.d}-${ret.d} ${MONTHS_SHORT[dep.m - 1]} ${dep.y}`;
  return `${short(dep)}-${short(ret)} ${dep.y}`;
}
function makeFileName(data) {
  // ตัดอักษรที่ใช้ในชื่อไฟล์ Windows ไม่ได้ ( \ / : * ? " < > | )
  const safe = (t) => clean(t).replace(/[\\/:*?"<>|]+/g, "-");
  const parts = ["ใบขออนุญาตใช้รถส่วนกลาง", safe(data.requester), tripDateText(data.depart, data.ret)];
  return `${parts.filter(Boolean).join(" ")}.pdf`;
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
  a.download = currentFileName || `รถ_${fileStamp()}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
});

document.getElementById("btnOpen").addEventListener("click", () => {
  if (currentUrl) window.open(currentUrl, "_blank");
});

document.getElementById("btnAddRow").addEventListener("click", () => {
  if (itemsBox.children.length >= MAX_PASSENGERS) {
    alert(`แบบฟอร์มมีช่องรายชื่อผู้โดยสาร ${MAX_PASSENGERS} ช่อง`);
    return;
  }
  addPassengerRow().querySelector("input").focus();
  refresh();
});

document.getElementById("btnClear").addEventListener("click", () => {
  if (!confirm("ล้างข้อมูลทั้งหมดในฟอร์ม?")) return;
  form.reset();
  form.elements.request_date.value = todayIso();
  itemsBox.innerHTML = "";
  addPassengerRow();
  refresh();
});

form.addEventListener("input", (e) => {
  if (e.target.dataset?.rule && filterNumberInput(e.target))
    flashNumberOnly(e.target);
  if (e.target.name === "passenger_count") syncRowsToCount();
  if (e.target.name === "depart_date") syncReturnDate();
  refresh();
});
form.addEventListener("change", refresh);
form.addEventListener("focusout", (e) => {
  // เวลา: เปลี่ยน 4.0 / 4:00 / 16.30 น. เป็นรูปแบบ 04.00 เมื่อกรอกเสร็จ
  if (["time", "return_time"].includes(e.target.dataset?.rule)) {
    const t = parseTime(e.target.value);
    if (t) {
      e.target.value = fmtTime(t);
      refresh();
    }
  }
});

/* บันทึกร่างไว้ในเบราว์เซอร์ (ไม่รวมไฟล์แนบ) */
function saveDraft() {
  try {
    const fields = {};
    for (const el of form.elements) {
      if (el.name && el.type !== "file") fields[el.name] = el.value;
    }
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ fields, passengers: readPassengersRaw() }),
    );
  } catch (e) {
    /* บางเบราว์เซอร์ปิด localStorage ไว้ */
  }
}
const readPassengersRaw = () =>
  [...itemsBox.querySelectorAll('[data-k="name"]')].map((i) => i.value);

function loadDraft() {
  let draft = null;
  try {
    draft = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch (e) {
    draft = null;
  }
  if (!draft) return false;
  for (const [name, value] of Object.entries(draft.fields || {})) {
    if (form.elements[name]) form.elements[name].value = value;
  }
  (draft.passengers?.length ? draft.passengers : [""]).forEach((n) =>
    addPassengerRow(n),
  );
  return true;
}

/* ---------------------------------------------------------------------
   ส่วนที่ 8 : เผื่อไว้สำหรับอนาคต — ส่งเอกสารทุกฉบับมารวมที่ส่วนกลาง
   ยังไม่เปิดใช้: ใส่ URL ปลายทาง (เช่น Code.gs ของ Google Apps Script) แล้วเรียก submitToServer()
   --------------------------------------------------------------------- */
const SUBMIT_URL = "";
async function submitToServer(pdfBytes, data) {
  if (!SUBMIT_URL) return;
  const body = new FormData();
  body.append("data", JSON.stringify(data));
  body.append(
    "pdf",
    new Blob([pdfBytes], { type: "application/pdf" }),
    `รถ_${fileStamp()}.pdf`,
  );
  await fetch(SUBMIT_URL, { method: "POST", body });
}

/* เริ่มต้น */
if (!loadDraft()) addPassengerRow();
if (!form.elements.request_date.value)
  form.elements.request_date.value = todayIso();
form.elements.return_date.min = form.elements.depart_date.value || "";
refresh();
