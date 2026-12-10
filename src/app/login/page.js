'use client';
import { useState } from 'react';
import ThemeToggle from '../ThemeToggle';

export default function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false), [need2, setNeed2] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.target);
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: f.get('u'), password: f.get('p'), code: f.get('c') || '' }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) location.href = '/';
    else { if (j.need2fa) setNeed2(true); setErr(j.error || (j.need2fa ? 'ใส่รหัส 6 หลักจากแอป Authenticator' : 'เข้าสู่ระบบไม่สำเร็จ')); setBusy(false); }
  }
  return (
    <>
    <ThemeToggle fixed />
    <form className="box" onSubmit={submit}>
      <img className="brand-logo" src="/brand/logo.png" alt="BEQ Hair Clinic" width="720" height="487" />
      <h1>BEQ D&amp;R Report</h1>
      <p className="sub">เข้าสู่ระบบเพื่อใช้งาน</p>
      <label htmlFor="u">ชื่อผู้ใช้</label><input id="u" name="u" autoComplete="username" autoCapitalize="none" required />
      <label htmlFor="p">รหัสผ่าน</label>
      <div className="pw">
        <input id="p" name="p" type={show ? 'text' : 'password'} autoComplete="current-password" required />
        <button type="button" className="eye" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} title={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      {need2 && <><label htmlFor="c">รหัส 6 หลัก (Authenticator)</label><input id="c" name="c" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required /></>}
      <p className="err" role="alert">{err}</p>
      <button className="go" disabled={busy}>{busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</button>
      <p className="mut">ระบบนี้มีข้อมูลสุขภาพ การเข้าใช้ทุกครั้งถูกบันทึก</p>
    </form>
    </>
  );
}
