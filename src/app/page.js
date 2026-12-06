import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getUser, audit } from '@/lib/auth';
import { listCases, getMaster } from '@/lib/cases';
import AppLoader from './AppLoader';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getUser();
  if (!user) redirect('/login');
  const nonce = headers().get('x-nonce') || '';
  const cases = await listCases(user);
  if (user.role !== 'ad') await audit(user, 'case.list', null, String(cases.length));
  const boot = { user: { name: user.name, role: user.role, doctorId: user.doctor_id, staffName: user.staff_name }, master: await getMaster(), cases };
  // "<" is escaped so patient text can never close the script tag
  const data = JSON.stringify(boot).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
  return (
    <>
      <link rel="stylesheet" href="/app/app.css" />
      <header>
        <div className="hd row between">
          <h1>Medical &amp; OR</h1>
          <div className="row">
            <label>โทนสี<select id="theme"><option value="">ตามเครื่อง</option><option value="light">สว่าง</option><option value="dark">มืด</option></select></label>
            <span id="who">{user.name}</span><button id="logout">ออกจากระบบ</button>
          </div>
        </div>
        <div className="note"><div className="hd"><span id="saved">บันทึกอัตโนมัติ</span> · ห้ามจดหรือถ่ายข้อมูลผู้ป่วยออกนอกระบบ</div></div>
      </header>
      <main><div id="msg" role="status" aria-live="polite"></div><div id="app"></div></main>
      <dialog id="viewer" aria-label="ภาพเต็ม"><form method="dialog"><button>ปิด</button></form><img id="big" alt="" /></dialog>
      <script id="boot" type="application/json" dangerouslySetInnerHTML={{ __html: data }} />
      <AppLoader nonce={nonce} />
    </>
  );
}
