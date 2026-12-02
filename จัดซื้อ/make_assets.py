import base64,sys
import os
P=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__))
b=lambda f: base64.b64encode(open(f,'rb').read()).decode()
open(P+'/js/assets.js','w').write(
"// ไฟล์นี้สร้างอัตโนมัติจาก templates/purchase_blank.pdf, purchase_blank_2570.pdf และ templates/THSarabun.ttf\n"
"// (ฝังไว้ในรูป base64 เพื่อให้ดับเบิลคลิก index.html เปิดได้เลยโดยไม่ต้องมีเซิร์ฟเวอร์)\n"
"// ถ้าเปลี่ยนไฟล์ใน templates/ ให้รัน: python make_assets.py\n"
f"window.ASSETS = {{\n  templatePdf: \"{b(P+'/templates/purchase_blank.pdf')}\",\n  templatePdf2570: \"{b(P+'/templates/purchase_blank_2570.pdf')}\",\n  font: \"{b(P+'/templates/THSarabun.ttf')}\"\n}};\n")
