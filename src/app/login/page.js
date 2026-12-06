'use client';
import { useState } from 'react';

export default function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.target);
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: f.get('u'), password: f.get('p') }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) location.href = '/';
    else { setErr(j.error || 'เข้าสู่ระบบไม่สำเร็จ'); setBusy(false); }
  }
  return (
    <form className="box" onSubmit={submit}>
      <h1>Medical &amp; OR · เข้าสู่ระบบ</h1>
      <label htmlFor="u">ชื่อผู้ใช้</label><input id="u" name="u" autoComplete="username" autoCapitalize="none" required />
      <label htmlFor="p">รหัสผ่าน</label><input id="p" name="p" type="password" autoComplete="current-password" required />
      <p className="err" role="alert">{err}</p>
      <button disabled={busy}>{busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</button>
      <p className="mut">ระบบนี้มีข้อมูลสุขภาพ การเข้าใช้ทุกครั้งถูกบันทึก</p>
    </form>
  );
}
