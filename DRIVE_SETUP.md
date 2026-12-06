# เปิดใช้ Google Drive เก็บรูปและวิดีโอ

ถ้าไม่ตั้งค่าอะไร ระบบเก็บไฟล์ในฐานข้อมูลเหมือนเดิม (คลิปละไม่เกิน 4 MB) เมื่อใส่ค่า 4 ตัวด้านล่างครบ ไฟล์ใหม่จะไปอยู่ใน Drive: `โฟลเดอร์หลัก / ปี-เดือน / รหัสเคส /` (ภาพ ≤ 15 MB, วิดีโอ ≤ 500 MB, วิดีโอ 3 คลิปต่อเคส) ไฟล์เก่าในฐานข้อมูลยังเปิดดูได้ตามปกติ

## ขั้นตอน (ทำครั้งเดียว)
1. ไปที่ Google Cloud Console สร้างโปรเจกต์ใหม่ แล้วเปิดใช้ **Google Drive API**
2. ตั้งค่า OAuth consent screen แล้วสร้าง **OAuth client ID** ชนิด Web application
   - Authorized redirect URI: `https://developers.google.com/oauthplayground`
3. เปิด OAuth Playground (ใส่ Client ID/Secret ของตัวเองในไอคอนฟันเฟือง) เลือก scope `https://www.googleapis.com/auth/drive` แล้วกด Authorize ด้วยบัญชีที่เป็นเจ้าของโฟลเดอร์ จากนั้นกด Exchange authorization code เพื่อได้ **Refresh token**
4. สร้างโฟลเดอร์หลักใน Drive (ทดสอบ: Drive ส่วนตัว / ใช้จริง: Shared Drive ของบริษัท) แล้วคัดลอก ID จาก URL (ส่วนท้ายหลัง `/folders/`)
5. ใส่ค่าใน Vercel (Settings → Environment Variables) แล้ว redeploy

| ตัวแปร | ค่า |
|---|---|
| `GOOGLE_CLIENT_ID` | จากขั้น 2 |
| `GOOGLE_CLIENT_SECRET` | จากขั้น 2 (เก็บลับ ห้ามใส่ในโค้ด) |
| `GOOGLE_REFRESH_TOKEN` | จากขั้น 3 (เก็บลับ) |
| `DRIVE_ROOT_FOLDER_ID` | จากขั้น 4 |

## ควรรู้
- โหมด Testing ของ OAuth consent screen ทำให้ refresh token หมดอายุใน 7 วัน ถ้าใช้จริงให้เปลี่ยนเป็น In production (หรือใช้บัญชี Workspace ภายในองค์กร)
- จำกัดคนที่เข้าโฟลเดอร์หลักใน Drive ให้น้อยที่สุด คนที่มีสิทธิ์เปิดไฟล์ใน Drive ได้โดยตรงจะไม่ถูกบันทึกในประวัติของแอป
- ลบไฟล์ในแอป = ย้ายไปถังขยะของ Drive (กู้คืนได้ 30 วัน)
- ข้อมูลผู้ป่วยจะอยู่กับ Google ควรให้ฝ่ายที่ดูแล PDPA ตรวจก่อนใช้จริง
- ยังไม่มีส่วน PDF รายงานอัตโนมัติ (ขั้นที่สอง)
